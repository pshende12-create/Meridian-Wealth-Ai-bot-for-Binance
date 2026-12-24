import React from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Gift,
  MessageCircle,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import type { CountryCode } from '../types';
import {
  buildBinanceDecemberShareMessage,
  buildTelegramShareUrl,
  buildWhatsAppShareUrl,
  getBinanceDecemberPromoStatus,
  loadDecemberPromoManualStopped,
  saveDecemberPromoManualStopped,
} from '../utils/binanceDecemberPromo';
import { QrCodeSvg } from './QrCodeSvg';

interface Props {
  variant?: 'full' | 'compact';
  preferredCountry?: CountryCode;
  isAppAdmin?: boolean;
  onStatusNotice?: (msg: string) => void;
}

export const BinanceDecemberPromoCard: React.FC<Props> = ({
  variant = 'full',
  preferredCountry = 'GLOBAL',
  isAppAdmin = false,
  onStatusNotice,
}) => {
  const [nowMs, setNowMs] = React.useState<number>(() => Date.now());
  const [manualStopped, setManualStopped] = React.useState<boolean>(() =>
    loadDecemberPromoManualStopped()
  );
  const [lang, setLang] = React.useState<'hi' | 'en'>(() =>
    preferredCountry === 'IN' || preferredCountry === 'GLOBAL' ? 'hi' : 'en'
  );
  const [copiedItem, setCopiedItem] = React.useState<'code' | 'link' | 'message' | null>(null);
  const [downloadingQr, setDownloadingQr] = React.useState(false);

  // Re-check expiration every 60 seconds so the offer auto-hides the moment Dec 31 23:59:59 UTC passes
  React.useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
      setManualStopped(loadDecemberPromoManualStopped());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  // Sync manual stop state across tabs/components immediately
  React.useEffect(() => {
    const onCustomSync = () => {
      setManualStopped(loadDecemberPromoManualStopped());
    };
    window.addEventListener('binance-dec-promo-sync', onCustomSync);
    window.addEventListener('storage', onCustomSync);
    return () => {
      window.removeEventListener('binance-dec-promo-sync', onCustomSync);
      window.removeEventListener('storage', onCustomSync);
    };
  }, []);

  const status = React.useMemo(
    () => getBinanceDecemberPromoStatus(nowMs, manualStopped),
    [nowMs, manualStopped]
  );

  // STRICT AUTO-EXPIRY: When the December offer has ended by date, NEVER render or share it.
  if (status.expiredByDate) {
    return null;
  }

  // If Admin manually ended the offer early, hide completely from all regular users.
  if (!status.active) {
    if (!isAppAdmin || variant !== 'full') return null;
    return (
      <div
        data-testid="binance-dec-promo-admin-paused"
        className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1222] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-300"
      >
        <span>
          Binance December Referral Tournament promo is manually stopped (hidden from all users).
        </span>
        <button
          type="button"
          onClick={() => {
            saveDecemberPromoManualStopped(false);
            setManualStopped(false);
            window.dispatchEvent(new Event('binance-dec-promo-sync'));
          }}
          className="h-7 px-3 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-[11px]"
        >
          Resume December Offer
        </button>
      </div>
    );
  }

  const shareMessage = buildBinanceDecemberShareMessage(lang, nowMs, manualStopped);
  if (!shareMessage) return null;

  const isHi = lang === 'hi';
  const whatsAppUrl = buildWhatsAppShareUrl(shareMessage);
  const telegramUrl = buildTelegramShareUrl(status.url, shareMessage);

  const flashCopied = (kind: 'code' | 'link' | 'message', notice: string) => {
    setCopiedItem(kind);
    onStatusNotice?.(notice);
    window.setTimeout(() => {
      setCopiedItem((prev) => (prev === kind ? null : prev));
    }, 2200);
  };

  const copyTextSafe = async (text: string, kind: 'code' | 'link' | 'message', notice: string) => {
    try {
      await navigator.clipboard.writeText(text);
      flashCopied(kind, notice);
    } catch {
      flashCopied(kind, notice);
    }
  };

  const handleNativeShare = async () => {
    // Re-check live expiry right before sharing
    const freshMsg = buildBinanceDecemberShareMessage(lang, Date.now(), loadDecemberPromoManualStopped());
    if (!freshMsg) return;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Binance December Referral Tournament — Code 18377779',
          text: freshMsg,
          url: status.url,
        });
        return;
      } catch {
        // User cancelled or Web Share blocked inside iframe — fallback to copy invite message
      }
    }
    await copyTextSafe(
      freshMsg,
      'message',
      isHi
        ? 'December Binance invite message + link + code copy ho gaya — ab WhatsApp/Telegram par share karein!'
        : 'Copied December Binance invite message + referral link & code!'
    );
  };

  const handleDownloadQr = async () => {
    if (downloadingQr) return;
    setDownloadingQr(true);
    try {
      const dataUrl = await QRCode.toDataURL(status.url, {
        width: 560,
        margin: 2,
        color: { dark: '#0B1222', light: '#FFFFFF' },
      });
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `binance-december-tournament-qr-${status.code}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      onStatusNotice?.(
        isHi
          ? `Binance December QR Code (${status.code}) download ho gaya!`
          : `Downloaded Binance December QR Code (${status.code}).`
      );
    } catch {
      onStatusNotice?.('Unable to export QR PNG in this browser.');
    } finally {
      setDownloadingQr(false);
    }
  };

  const handleAdminStopEarly = () => {
    saveDecemberPromoManualStopped(true);
    setManualStopped(true);
    window.dispatchEvent(new Event('binance-dec-promo-sync'));
    onStatusNotice?.('Binance December Referral Tournament promo stopped & hidden for all users.');
  };

  if (variant === 'compact') {
    return (
      <div
        data-testid="binance-december-promo-compact"
        className="p-4 rounded-xl border border-amber-500/45 bg-amber-50/80 dark:bg-[#16120A] flex flex-col lg:flex-row lg:items-center justify-between gap-4"
      >
        <div className="flex items-start gap-3.5 min-w-0">
          <QrCodeSvg
            value={status.url}
            size={84}
            label="QR code for Binance December Referral Tournament"
          />
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-amber-800 dark:text-amber-300">
                <Trophy className="w-3.5 h-3.5" />
                Binance December Offer
              </span>
              <span className="text-[11px] font-mono-num font-semibold text-emerald-700 dark:text-emerald-300">
                · {status.countdownLabel}
              </span>
            </div>
            <p className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
              {isHi
                ? 'Naya Binance Account Kholein & December Tournament USDC Rewards Paayein'
                : 'Register on Binance — Unlock December Referral Tournament USDC Rewards'}
            </p>
            <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
              {isHi
                ? `QR scan karein ya Referral Code ${status.code} use karke KYC + $30+ deposit + trade karein (Ends 31 Dec 2026).`
                : `Scan QR or sign up with Referral Code ${status.code}, finish KYC + deposit $30+ & trade before 31 Dec 2026.`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              void copyTextSafe(status.code, 'code', `Copied Binance referral code ${status.code}`)
            }
            aria-label="Copy December referral code"
            className="h-9 px-3 rounded-lg border border-amber-500/40 bg-white dark:bg-[#0B1222] hover:bg-amber-50 dark:hover:bg-slate-800 text-xs font-mono-num font-bold text-slate-900 dark:text-amber-300 inline-flex items-center gap-1.5"
          >
            {copiedItem === 'code' ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                Copied {status.code}
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                Code: {status.code}
              </>
            )}
          </button>

          <a
            href={status.url}
            target="_blank"
            rel="noopener noreferrer"
            data-external-browser="true"
            className="h-9 px-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shadow-sm"
          >
            {isHi ? 'Binance Register Karein' : 'Register on Binance'}
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    );
  }

  return (
    <section
      id="binance-december-tournament-promo"
      data-testid="binance-december-promo-card"
      aria-label="Binance December Referral Tournament Offer"
      className="relative overflow-hidden rounded-2xl border border-amber-500/45 bg-gradient-to-br from-amber-50 via-white to-emerald-50/60 dark:from-[#17120A] dark:via-[#0B1325] dark:to-[#0A1A17] p-4 sm:p-6 shadow-sm"
    >
      {/* Top Bar: Tournament Label + Live Auto-Expiry Countdown + Language Switch */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-amber-500/25">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-800 dark:text-amber-300">
            <Trophy className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            Binance December Affiliate Tournament
          </span>
          <span
            data-testid="binance-dec-promo-countdown"
            className="inline-flex items-center gap-1.5 text-[11px] font-mono-num font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-500/12 border border-emerald-500/30 px-2.5 py-0.5 rounded-md"
          >
            <Clock className="w-3 h-3" />
            {status.countdownLabel} · Ends 31 Dec 2026
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="Promo language"
            className="inline-flex rounded-lg border border-amber-500/30 bg-white/80 dark:bg-[#0B1222] p-0.5"
          >
            <button
              type="button"
              data-testid="binance-dec-lang-hi"
              onClick={() => setLang('hi')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                isHi
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Hinglish
            </button>
            <button
              type="button"
              data-testid="binance-dec-lang-en"
              onClick={() => setLang('en')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                !isHi
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              English
            </button>
          </div>

          {isAppAdmin && (
            <button
              type="button"
              data-testid="binance-dec-admin-stop-btn"
              onClick={handleAdminStopEarly}
              title="Stop sharing this December offer early if Binance closes the campaign"
              className="h-7 px-2.5 rounded-lg border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 text-[11px] font-bold inline-flex items-center gap-1"
            >
              <XCircle className="w-3.5 h-3.5" />
              Stop Offer
            </button>
          )}
        </div>
      </div>

      {/* Main Content Grid: Motivational Pitch + QR Code Box */}
      <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        {/* Left: Motivational Headline, Steps, Code/Link & Share Controls */}
        <div className="lg:col-span-8 space-y-4 min-w-0">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white leading-tight">
              {isHi
                ? 'Binance Par Naya Account Kholein — December Referral Tournament USDC Rewards Paayein!'
                : 'Start on Binance Today — Unlock December Referral Tournament USDC Rewards!'}
            </h2>
            <p className="text-xs sm:text-[13px] text-slate-700 dark:text-slate-300 mt-1.5 leading-relaxed">
              {isHi
                ? 'Naye app users ke liye Golden December Mauka! Duniya ke #1 liquidity crypto exchange Binance par register karein, newcomer USDC tournament rewards claim karein aur humare AI Spot & Futures Bot se 24/7 safe automated trading shuru karein (Withdrawals hamesha OFF).'
                : 'Limited-time December launch bonus for new app users! Register on Binance — the world’s #1 liquidity crypto exchange — unlock December newcomer USDC rewards, and connect your non-custodial AI Spot & Futures Bot (Withdrawals always OFF).'}
            </p>
          </div>

          {/* 3-Step Registration Motivation */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-amber-500/25 bg-white/85 dark:bg-[#0D162B] p-3">
              <p className="text-[11px] font-extrabold text-amber-700 dark:text-amber-400">
                1 · {isHi ? 'Register & KYC (2 Min)' : 'Register & KYC (2 Min)'}
              </p>
              <p className="text-[11px] text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">
                {isHi
                  ? `QR scan karein ya Code ${status.code} daal kar free Binance account banaye aur fast KYC complete karein.`
                  : `Scan the QR or use Code ${status.code} to open your free Binance account and verify KYC in minutes.`}
              </p>
            </div>

            <div className="rounded-xl border border-emerald-500/25 bg-white/85 dark:bg-[#0D162B] p-3">
              <p className="text-[11px] font-extrabold text-emerald-700 dark:text-emerald-400">
                2 · {isHi ? '$30+ Deposit (0% Fee)' : 'Deposit $30+ (0% Fee)'}
              </p>
              <p className="text-[11px] text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">
                {isHi
                  ? 'Binance P2P se bina kisi buyer fee ke local currency me USDT/USDC add karein.'
                  : 'Fund USDT/USDC seamlessly via zero-fee Binance P2P or local bank/card rails.'}
              </p>
            </div>

            <div className="rounded-xl border border-sky-500/25 bg-white/85 dark:bg-[#0D162B] p-3">
              <p className="text-[11px] font-extrabold text-sky-700 dark:text-sky-300">
                3 · {isHi ? 'Trade & USDC Claim' : 'Trade & Claim USDC'}
              </p>
              <p className="text-[11px] text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">
                {isHi
                  ? 'Pehla Spot/Convert trade karke December rewards paayein aur app me AI Bot start karein.'
                  : 'Complete your first Spot/Convert trade to qualify for December USDC prizes & run the AI Bot.'}
              </p>
            </div>
          </div>

          {/* Referral Code + Full Link Strip */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white/90 dark:bg-[#091020] p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Gift className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  {isHi ? 'Official Referral Code:' : 'Official Referral Code:'}
                </span>
                <span
                  data-testid="binance-dec-promo-code"
                  className="font-mono-num text-sm font-extrabold text-slate-900 dark:text-amber-300 tracking-wide"
                >
                  {status.code}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="binance-dec-copy-code-btn"
                  onClick={() =>
                    void copyTextSafe(
                      status.code,
                      'code',
                      isHi
                        ? `Binance Referral Code ${status.code} copy ho gaya!`
                        : `Copied Binance Referral Code ${status.code}!`
                    )
                  }
                  className="h-8 px-3 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-xs font-bold text-amber-900 dark:text-amber-200 inline-flex items-center gap-1.5"
                >
                  {copiedItem === 'code' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy Code
                    </>
                  )}
                </button>

                <button
                  type="button"
                  data-testid="binance-dec-copy-link-btn"
                  onClick={() =>
                    void copyTextSafe(
                      status.url,
                      'link',
                      isHi
                        ? 'Binance December Referral Link copy ho gaya!'
                        : 'Copied Binance December Referral Link!'
                    )
                  }
                  className="h-8 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D162B] hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5"
                >
                  {copiedItem === 'link' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      Link Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy Link
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="text-[11px] font-mono-num text-slate-600 dark:text-slate-400 truncate bg-slate-50 dark:bg-[#060B16] border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1.5">
              {status.url}
            </div>
          </div>

          {/* Primary Registration CTA + Viral Share Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={status.url}
              target="_blank"
              rel="noopener noreferrer"
              data-external-browser="true"
              data-testid="binance-dec-register-cta"
              className="h-10 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-sm transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              {isHi ? 'Binance Par Abhi Register Karein' : 'Register on Binance Now'}
              <ExternalLink className="w-3.5 h-3.5" />
            </a>

            <button
              type="button"
              data-testid="binance-dec-share-btn"
              onClick={() => void handleNativeShare()}
              className="h-10 px-3.5 rounded-xl bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" />
              {copiedItem === 'message'
                ? isHi
                  ? 'Invite Copied!'
                  : 'Invite Copied!'
                : isHi
                  ? 'Friends Ko Share Karein'
                  : 'Share with Friends'}
            </button>

            <a
              href={whatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="binance-dec-whatsapp-btn"
              className="h-10 px-3.5 rounded-xl border border-emerald-600/40 bg-emerald-600/12 hover:bg-emerald-600/20 text-emerald-800 dark:text-emerald-300 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              WhatsApp
            </a>

            <a
              href={telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="binance-dec-telegram-btn"
              className="h-10 px-3.5 rounded-xl border border-sky-500/40 bg-sky-500/12 hover:bg-sky-500/20 text-sky-800 dark:text-sky-300 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              Telegram
            </a>
          </div>
        </div>

        {/* Right: High-Contrast Scannable QR Code Panel */}
        <div className="lg:col-span-4 flex flex-col items-center justify-center rounded-2xl border border-amber-500/35 bg-white/95 dark:bg-[#080E1C] p-4 text-center space-y-2.5">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
            {isHi ? 'Scan Karein & Register Karein' : 'Scan QR to Register'}
          </p>
          <div data-testid="binance-dec-promo-qr" className="p-2 rounded-xl bg-white shadow-sm">
            <QrCodeSvg
              value={status.url}
              size={148}
              label={`Scannable QR code for Binance December Referral Tournament (Code ${status.code})`}
              className="border-0 p-0"
            />
          </div>
          <div className="space-y-0.5">
            <p className="text-xs font-mono-num font-extrabold text-slate-900 dark:text-white">
              Referral Code: <span className="text-amber-600 dark:text-amber-400">{status.code}</span>
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              {isHi
                ? 'Offer 31 Dec 2026 ko auto-hide ho jayega'
                : 'Auto-stops sharing after 31 Dec 2026'}
            </p>
          </div>
          <button
            type="button"
            data-testid="binance-dec-download-qr-btn"
            onClick={() => void handleDownloadQr()}
            disabled={downloadingQr}
            className="w-full h-9 px-3 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-900 dark:text-amber-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            {downloadingQr
              ? 'Preparing QR...'
              : isHi
                ? 'QR Image Download / Share'
                : 'Download QR (PNG)'}
          </button>
          <div className="flex items-center justify-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Non-Custodial · Withdrawals Always OFF</span>
          </div>
        </div>
      </div>
    </section>
  );
};
