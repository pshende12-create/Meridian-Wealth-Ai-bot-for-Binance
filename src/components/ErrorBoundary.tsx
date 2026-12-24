import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

const AUTO_RECOVER_KEY = 'smart_invest_eb_autorecover_ts';

function isChunkOrHookMismatchError(msg: string): boolean {
  return /reading 'useRef'|reading 'useState'|reading 'useEffect'|dynamically imported module|ChunkLoadError|Loading chunk/i.test(
    msg
  );
}

async function clearStaleCachesAndReload(): Promise<void> {
  try {
    if (typeof window !== 'undefined' && 'caches' in window) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((k) => window.caches.delete(k)));
    }
  } catch {
    // Ignore cache cleanup errors
  }
  if (typeof window !== 'undefined') {
    window.location.reload();
  }
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected application error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Smart Investment ErrorBoundary:', error);
    const msg = String(error?.message || '');
    if (isChunkOrHookMismatchError(msg) && typeof window !== 'undefined') {
      try {
        const lastTs = Number(window.sessionStorage.getItem(AUTO_RECOVER_KEY) || '0');
        const now = Date.now();
        if (!Number.isFinite(lastTs) || now - lastTs > 15_000) {
          window.sessionStorage.setItem(AUTO_RECOVER_KEY, String(now));
          void clearStaleCachesAndReload();
        }
      } catch {
        // Ignore sessionStorage errors in restricted frames
      }
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F8FA] dark:bg-[#060913] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xl">
            <div className="w-10 h-10 rounded-xl bg-red-500/10 text-red-600 dark:text-red-400 flex items-center justify-center mb-4">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h1 className="text-lg font-semibold text-slate-900 dark:text-white">
              Unable to render workspace
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => void clearStaleCachesAndReload()}
              className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0D6E4F] text-white text-sm font-medium hover:bg-[#09553C] transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
