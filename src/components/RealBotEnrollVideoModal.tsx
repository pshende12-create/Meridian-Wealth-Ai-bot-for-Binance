import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  CreditCard,
  Film,
  Globe,
  KeyRound,
  Lock,
  Pause,
  Play,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from 'lucide-react';
import {
  REAL_BOT_ENROLL_VIDEO_STEPS,
  type EnrollVideoLang,
  type EnrollVideoStep,
} from '../data/enrollVideoScript';

interface Props {
  open: boolean;
  onClose: () => void;
  onEnrollNow?: () => void;
}

const StepVisualMock: React.FC<{ step: EnrollVideoStep; lang: EnrollVideoLang }> = ({
  step,
  lang,
}) => {
  const isHi = lang === 'hinglish';
  switch (step.visualKind) {
    case 'overview':
      return (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full">
          {[
            { icon: ShieldCheck, title: isHi ? '15 Din Free' : '15 Days Free', sub: '$0 Base · 0% Fuel', tone: 'emerald' },
            { icon: Wallet, title: isHi ? 'Paisa Binance Me' : 'Funds on Binance', sub: isHi ? 'Kabhi withdraw nahi' : 'Zero withdrawals', tone: 'amber' },
            { icon: CheckCircle2, title: isHi ? 'VIP / Custom' : 'VIP / Custom', sub: isHi ? 'Admin allowlist ready' : 'Admin allowlist ready', tone: 'sky' },
          ].map((c) => (
            <div
              key={c.title}
              className="rounded-xl border border-white/10 bg-white/5 p-3.5 text-center space-y-1.5"
            >
              <c.icon className="w-6 h-6 mx-auto text-emerald-400" />
              <p className="text-xs font-extrabold text-white">{c.title}</p>
              <p className="text-[11px] text-slate-300">{c.sub}</p>
            </div>
          ))}
        </div>
      );
    case 'google_login':
      return (
        <div className="w-full max-w-sm mx-auto rounded-xl border border-white/15 bg-slate-900/90 p-4 space-y-3">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>{isHi ? 'Top Header → Sign In' : 'Top Header → Sign In'}</span>
            <span className="text-emerald-400 font-bold">SSL Secure</span>
          </div>
          <div className="h-10 rounded-lg bg-white text-slate-900 font-bold text-xs flex items-center justify-center gap-2 shadow">
            <Globe className="w-4 h-4 text-emerald-600" />
            <span>Continue with Google</span>
          </div>
          <p className="text-[11px] text-center text-slate-300">
            {isHi
              ? 'Trial timer + settings + VIP access email se bind hota hai'
              : 'Syncs trial timer, settings & VIP allowlist to your email'}
          </p>
        </div>
      );
    case 'binance_account':
      return (
        <div className="w-full max-w-md mx-auto rounded-xl border border-amber-400/30 bg-amber-500/10 p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold text-amber-200">
            <span>Binance Spot / USD-M Futures</span>
            <span>USDT Ready</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 text-[11px]">
            <div className="rounded-lg bg-slate-950/60 p-2.5 border border-white/10">
              <p className="text-slate-400">Spot Wallet</p>
              <p className="font-mono-num font-bold text-white mt-0.5">$50 – $500+ USDT</p>
            </div>
            <div className="rounded-lg bg-slate-950/60 p-2.5 border border-white/10">
              <p className="text-slate-400">Futures Wallet</p>
              <p className="font-mono-num font-bold text-emerald-300 mt-0.5">Isolated Margin</p>
            </div>
          </div>
        </div>
      );
    case 'api_keys':
      return (
        <div className="w-full max-w-md mx-auto rounded-xl border border-white/15 bg-slate-900/90 p-4 space-y-2 text-xs">
          <div className="flex items-center justify-between py-1.5 border-b border-white/10">
            <span className="text-slate-200 inline-flex items-center gap-2"><KeyRound className="w-3.5 h-3.5 text-emerald-400" /> Enable Reading</span>
            <span className="font-bold text-emerald-400">ON ✓</span>
          </div>
          <div className="flex items-center justify-between py-1.5 border-b border-white/10">
            <span className="text-slate-200">Enable Spot / Futures</span>
            <span className="font-bold text-emerald-400">ON ✓</span>
          </div>
          <div className="flex items-center justify-between py-1.5">
            <span className="text-rose-200 font-bold inline-flex items-center gap-2"><Lock className="w-3.5 h-3.5 text-rose-400" /> Enable Withdrawals</span>
            <span className="font-extrabold text-rose-400">OFF ✕</span>
          </div>
        </div>
      );
    case 'ip_whitelist':
      return (
        <div className="w-full max-w-md mx-auto rounded-xl border border-sky-400/30 bg-sky-500/10 p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between text-sky-200 font-bold">
            <span>{isHi ? 'Server Outbound IP' : 'Server Outbound IP'}</span>
            <span className="inline-flex items-center gap-1"><Copy className="w-3 h-3" /> Copy</span>
          </div>
          <div className="rounded-lg bg-slate-950/75 border border-white/10 px-3 py-2 font-mono-num text-emerald-300 font-bold text-center tracking-wider">
            34.XX.XXX.X → Paste in Binance Trusted IPs
          </div>
          <p className="text-[11px] text-slate-300 text-center">
            {isHi ? '"Restrict access to trusted IPs only" select karke Save karein' : 'Select "Restrict access to trusted IPs only" & Save'}
          </p>
        </div>
      );
    case 'auto_connect':
      return (
        <div className="w-full max-w-md mx-auto rounded-xl border border-emerald-400/35 bg-emerald-500/10 p-4 space-y-2 text-xs">
          <div className="flex items-center gap-2 text-emerald-300 font-bold">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{isHi ? 'Auto-Connect Verified!' : 'Auto-Connect Verified!'}</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="rounded-lg bg-slate-950/60 p-2 border border-white/10 text-slate-200">
              Withdrawals: <strong className="text-emerald-400">OFF ✓</strong>
            </div>
            <div className="rounded-lg bg-slate-950/60 p-2 border border-white/10 text-slate-200">
              Rate-Limit Shield: <strong className="text-emerald-400">ON ✓</strong>
            </div>
          </div>
        </div>
      );
    case 'plan_payment':
      return (
        <div className="w-full max-w-md mx-auto rounded-xl border border-amber-400/30 bg-slate-900/90 p-4 grid grid-cols-2 gap-3 text-[11px]">
          <div className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 p-3 text-center space-y-1">
            <QrCode className="w-6 h-6 mx-auto text-emerald-300" />
            <p className="font-bold text-white">BEP20 USDT QR</p>
            <p className="text-slate-300">{isHi ? 'TX Hash Auto-Approve' : 'TX Hash Auto-Verify'}</p>
          </div>
          <div className="rounded-lg border border-amber-400/30 bg-amber-500/10 p-3 text-center space-y-1">
            <CreditCard className="w-6 h-6 mx-auto text-amber-300" />
            <p className="font-bold text-white">Binance Pay / USD</p>
            <p className="text-slate-300">{isHi ? 'Loss par 0% Profit Fee' : '0% Fuel on Losses'}</p>
          </div>
        </div>
      );
    case 'risk_launch':
      return (
        <div className="w-full max-w-md mx-auto rounded-xl border border-emerald-400/30 bg-slate-900/90 p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between text-emerald-300 font-bold">
            <span className="inline-flex items-center gap-1.5"><Sliders className="w-3.5 h-3.5" /> Safe Launch Checklist</span>
            <span>Ready</span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-[11px] text-center">
            <div className="rounded-lg bg-white/5 p-2 text-slate-100 font-bold">2x–3x Lev</div>
            <div className="rounded-lg bg-white/5 p-2 text-slate-100 font-bold">Daily Max Loss</div>
            <div className="rounded-lg bg-white/5 p-2 text-slate-100 font-bold">Break-Even Lock</div>
          </div>
        </div>
      );
  }
};

export const RealBotEnrollVideoModal: React.FC<Props> = ({ open, onClose, onEnrollNow }) => {
  const [stepIdx, setStepIdx] = React.useState(0);
  const [playing, setPlaying] = React.useState(true);
  const [lang, setLang] = React.useState<EnrollVideoLang>('hinglish');
  const [voiceEnabled, setVoiceEnabled] = React.useState(true);
  const [playbackRate, setPlaybackRate] = React.useState<1 | 1.25 | 1.5>(1);
  const [progressPct, setProgressPct] = React.useState(0);
  const [audioLoading, setAudioLoading] = React.useState(false);

  const audioRef = React.useRef<HTMLAudioElement | null>(null);
  const blobCacheRef = React.useRef<Map<string, string>>(new Map());
  const elapsedRef = React.useRef(0);

  const currentStep = REAL_BOT_ENROLL_VIDEO_STEPS[stepIdx] ?? REAL_BOT_ENROLL_VIDEO_STEPS[0];
  const isHi = lang === 'hinglish';

  const stopAudio = React.useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  }, []);

  React.useEffect(() => {
    if (!open) {
      stopAudio();
      return;
    }
    setStepIdx(0);
    setPlaying(true);
    elapsedRef.current = 0;
    setProgressPct(0);
  }, [open, stopAudio]);

  // Fetch & play free studio neural voiceover for the active step
  React.useEffect(() => {
    if (!open || !playing || !voiceEnabled) {
      stopAudio();
      return;
    }
    let cancelled = false;
    const key = `${currentStep.id}:${lang}`;
    const playBlobUrl = (url: string) => {
      if (cancelled) return;
      if (!audioRef.current) {
        audioRef.current = new Audio();
      }
      const audio = audioRef.current;
      audio.src = url;
      audio.playbackRate = playbackRate;
      audio.onended = () => {
        if (cancelled) return;
        setStepIdx((prev) => (prev + 1) % REAL_BOT_ENROLL_VIDEO_STEPS.length);
        elapsedRef.current = 0;
        setProgressPct(0);
      };
      void audio.play().catch(() => {
        // Autoplay may be blocked on mobile — visual timer still advances smoothly!
      });
    };

    const cached = blobCacheRef.current.get(key);
    if (cached) {
      playBlobUrl(cached);
      return () => {
        cancelled = true;
      };
    }

    setAudioLoading(true);
    fetch('/api/real-bot/enroll-video/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stepId: currentStep.id, lang }),
    })
      .then(async (res) => {
        if (!res.ok) return null;
        return res.blob();
      })
      .then((blob) => {
        if (cancelled || !blob || blob.size < 500) return;
        const url = URL.createObjectURL(blob);
        blobCacheRef.current.set(key, url);
        playBlobUrl(url);
      })
      .catch(() => null)
      .finally(() => {
        if (!cancelled) setAudioLoading(false);
      });

    return () => {
      cancelled = true;
      stopAudio();
    };
  }, [open, playing, voiceEnabled, currentStep.id, lang, playbackRate, stopAudio]);

  // Visual progress timer (works even if muted or autoplay blocked)
  React.useEffect(() => {
    if (!open || !playing) return;
    const totalMs = (currentStep.durationSec * 1000) / playbackRate;
    elapsedRef.current = 0;
    setProgressPct(0);
    const id = window.setInterval(() => {
      elapsedRef.current += 200;
      const pct = Math.min(100, (elapsedRef.current / totalMs) * 100);
      setProgressPct(pct);
      if (elapsedRef.current >= totalMs && !voiceEnabled) {
        elapsedRef.current = 0;
        setStepIdx((prev) => (prev + 1) % REAL_BOT_ENROLL_VIDEO_STEPS.length);
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [open, playing, currentStep.id, currentStep.durationSec, playbackRate, voiceEnabled]);

  React.useEffect(() => {
    return () => {
      stopAudio();
      for (const url of blobCacheRef.current.values()) {
        URL.revokeObjectURL(url);
      }
      blobCacheRef.current.clear();
    };
  }, [stopAudio]);

  if (!open) return null;

  const goTo = (nextIdx: number) => {
    elapsedRef.current = 0;
    setProgressPct(0);
    setStepIdx((nextIdx + REAL_BOT_ENROLL_VIDEO_STEPS.length) % REAL_BOT_ENROLL_VIDEO_STEPS.length);
  };

  return (
    <div
      data-testid="real-bot-enroll-video-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Step-by-Step Real Bot Enrollment Video Guide"
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[94vh] flex flex-col rounded-2xl bg-[#070D1B] border border-amber-500/35 shadow-2xl overflow-hidden text-white">
        {/* Top Bar */}
        <div className="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 bg-[#0B1326]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-center shrink-0">
              <Film className="w-4 h-4 text-amber-300" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold truncate">
                {isHi
                  ? 'Real Bot Enrollment · Step-by-Step Video Guide'
                  : 'Real Bot Enrollment · Step-by-Step Video Guide'}
              </p>
              <p className="text-[11px] text-slate-400">
                Step {currentStep.stepNumber} / {REAL_BOT_ENROLL_VIDEO_STEPS.length} ·{' '}
                {audioLoading ? 'Loading voiceover...' : isHi ? 'Hinglish Voiceover' : 'English Voiceover'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setLang((l) => (l === 'hinglish' ? 'en' : 'hinglish'))}
              className="h-8 px-2.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-[11px] font-bold"
            >
              {isHi ? 'Hinglish' : 'English'}
            </button>
            <button
              type="button"
              onClick={() =>
                setPlaybackRate((r) => (r === 1 ? 1.25 : r === 1.25 ? 1.5 : 1))
              }
              className="h-8 px-2.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-[11px] font-mono-num font-bold"
            >
              {playbackRate}x
            </button>
            <button
              type="button"
              onClick={() => setVoiceEnabled((v) => !v)}
              aria-label={voiceEnabled ? 'Mute voiceover' : 'Enable voiceover'}
              className="h-8 w-8 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 inline-flex items-center justify-center"
            >
              {voiceEnabled ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close enrollment video"
              className="h-8 w-8 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 inline-flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Video Stage */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-8 flex flex-col justify-between gap-6 bg-gradient-to-br from-[#070D1B] via-[#0B152A] to-[#081A18]">
          <div className="text-center space-y-2 max-w-2xl mx-auto">
            <p className="text-[11px] font-extrabold tracking-widest text-amber-300 uppercase">
              {currentStep.badge[lang]}
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white">
              {currentStep.title[lang]}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {currentStep.summary[lang]}
            </p>
          </div>

          <StepVisualMock step={currentStep} lang={lang} />

          <div className="max-w-2xl mx-auto w-full space-y-2">
            {currentStep.checklist[lang].map((line) => (
              <div
                key={line}
                className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-100 bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{line}</span>
              </div>
            ))}
            {currentStep.warning && (
              <div className="flex items-start gap-2 text-xs font-bold text-amber-200 bg-amber-500/15 border border-amber-400/30 rounded-xl px-3.5 py-2">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>{currentStep.warning[lang]}</span>
              </div>
            )}
          </div>
        </div>

        {/* Progress Bar */}
        <div className="h-1.5 bg-slate-800 w-full">
          <div
            className="h-full bg-gradient-to-r from-emerald-400 to-amber-400 transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Step Dots + Controls */}
        <div className="px-4 py-3 bg-[#0B1326] border-t border-white/10 space-y-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {REAL_BOT_ENROLL_VIDEO_STEPS.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => goTo(idx)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 border transition-colors ${
                  idx === stepIdx
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                    : 'border-white/10 bg-white/5 text-slate-400 hover:text-white'
                }`}
              >
                {s.stepNumber}. {s.title[lang].split(' ').slice(0, 2).join(' ')}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => goTo(stepIdx - 1)}
                className="h-9 px-3 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-bold inline-flex items-center gap-1"
              >
                <ChevronLeft className="w-4 h-4" /> Prev
              </button>
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                data-testid="enroll-video-play-toggle"
                className="h-9 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{playing ? 'Pause' : 'Play'}</span>
              </button>
              <button
                type="button"
                onClick={() => goTo(stepIdx + 1)}
                className="h-9 px-3 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-bold inline-flex items-center gap-1"
              >
                Next <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => goTo(0)}
                aria-label="Restart video"
                className="h-9 w-9 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 inline-flex items-center justify-center"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            {onEnrollNow && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEnrollNow();
                }}
                className="h-9 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                <span>{isHi ? 'Ab Real Bot Enroll Karein' : 'Enroll Real Bot Now'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
