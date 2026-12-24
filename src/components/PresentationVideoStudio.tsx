import React from 'react';
import {
  Captions,
  CheckCircle2,
  Film,
  Globe,
  Layers,
  Loader2,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Monitor,
  Music,
  Pause,
  Play,
  RotateCcw,
  Smartphone,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { CountryCode } from '../types';
import { GEM_SCORING_FACTORS } from '../utils/presentationDeck';
import {
  DEFAULT_VIDEO_VOICE_GENDER,
  PRESENTATION_VIDEO_SCENES,
  VIDEO_LANGUAGE_OPTIONS,
  buildDynamicVideoTimeline,
  formatVideoClock,
  getCanvasDimensionsForOrientation,
  getSceneText,
  getStaticVoiceoverUrl,
  getStudioNeuralVoiceId,
  getStudioPersonaLabel,
  getVideoLanguageOption,
  resolveDefaultVideoLanguageForCountry,
  resolveDynamicVideoSceneAtTime,
  splitCaptionForProgress,
  type DynamicVideoSceneSlot,
  type DynamicVideoTimeline,
  type PresentationVideoScene,
  type VideoOrientation,
  type VideoVoiceGender,
  type VideoVoiceLanguage,
} from '../utils/presentationVideoScript';
import { InfoGuideButton } from './InfoGuideButton';

interface Props {
  preferredCountry?: CountryCode;
  /** Autoplay video, AI voiceover, and background music when the player enters the viewport. Defaults to true. */
  autoPlayOnVisible?: boolean;
  /** Externally pause autoplay (e.g., when a full-screen overlay modal opens over the Home tab). */
  suppressAutoplay?: boolean;
}

const COUNTRY_DISPLAY_LABELS: Record<CountryCode, string> = {
  US: 'United States',
  GB: 'United Kingdom',
  IN: 'India',
  EU: 'Europe (Eurozone)',
  JP: 'Japan',
  CH: 'Switzerland',
  GLOBAL: 'Global',
};

/* -------------------------------------------------------------------------- */
/*  Mixed Studio Voiceover + Motivational Synth Audio Engine                  */
/*  - Both Voiceover WAV buffers and Background Music route to Speakers AND   */
/*    MediaStreamAudioDestinationNode so downloaded .webm includes BOTH!      */
/* -------------------------------------------------------------------------- */
class MotivationalAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private voiceGain: GainNode | null = null;
  private recordDest: MediaStreamAudioDestinationNode | null = null;
  private activeVoiceSource: AudioBufferSourceNode | null = null;
  private stepTimer: number | null = null;
  private stepCount = 0;
  private running = false;
  private musicMuted = false;
  private voiceMuted = false;
  private voiceSpeaking = false;

  // Uplifting cinematic progression: Fmaj9 -> Cmaj9 -> Gsus4 -> Am9
  private readonly chords: number[][] = [
    [174.61, 220.0, 261.63, 329.63],
    [130.81, 196.0, 246.94, 293.66],
    [196.0, 246.94, 293.66, 392.0],
    [220.0, 261.63, 329.63, 392.0],
  ];

  public ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 1.0;

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicMuted ? 0 : 0.2;

      this.voiceGain = this.ctx.createGain();
      this.voiceGain.gain.value = this.voiceMuted ? 0 : 1.05;

      this.recordDest = this.ctx.createMediaStreamDestination();

      this.musicGain.connect(this.masterGain);
      this.voiceGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.masterGain.connect(this.recordDest);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public isContextSuspended(): boolean {
    if (!this.ctx) return true;
    return this.ctx.state !== 'running';
  }

  public async unlockAudio(): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return false;
      }
    }
    return ctx.state === 'running';
  }

  public getRecordingStream(): MediaStream | null {
    this.ensureContext();
    return this.recordDest?.stream ?? null;
  }

  private applyMusicGain() {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const target = this.musicMuted ? 0 : this.voiceSpeaking ? 0.07 : 0.2;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setTargetAtTime(target, now, 0.08);
  }

  public setMusicMuted(muted: boolean) {
    this.musicMuted = muted;
    this.applyMusicGain();
  }

  public setVoiceMuted(muted: boolean) {
    this.voiceMuted = muted;
    if (muted) {
      this.stopVoiceBuffer();
    }
    if (this.ctx && this.voiceGain) {
      const now = this.ctx.currentTime;
      this.voiceGain.gain.cancelScheduledValues(now);
      this.voiceGain.gain.setTargetAtTime(muted ? 0 : 1.05, now, 0.04);
    }
  }

  public async decodeWavArrayBuffer(arrayBuffer: ArrayBuffer): Promise<AudioBuffer | null> {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    try {
      // Slice creates a fresh copy because decodeAudioData detaches the buffer
      return await ctx.decodeAudioData(arrayBuffer.slice(0));
    } catch {
      return null;
    }
  }

  public isVoicePlaying(): boolean {
    return this.voiceSpeaking && this.ctx?.state === 'running';
  }

  public stopVoiceBuffer() {
    if (this.activeVoiceSource) {
      try {
        this.activeVoiceSource.onended = null;
        this.activeVoiceSource.stop();
        this.activeVoiceSource.disconnect();
      } catch {
        // Ignore already-stopped source
      }
      this.activeVoiceSource = null;
    }
    this.voiceSpeaking = false;
    this.applyMusicGain();
  }

  public playVoiceBuffer(buffer: AudioBuffer, offsetSec = 0, onEnded?: () => void) {
    if (this.voiceMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.voiceGain) return;

    this.stopVoiceBuffer();
    const safeOffset = Math.max(0, Math.min(Math.max(0, buffer.duration - 0.12), offsetSec));
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(this.voiceGain);

    this.voiceSpeaking = true;
    this.applyMusicGain();

    src.onended = () => {
      if (this.activeVoiceSource === src) {
        this.activeVoiceSource = null;
        this.voiceSpeaking = false;
        this.applyMusicGain();
        onEnded?.();
      }
    };

    this.activeVoiceSource = src;
    src.start(0, safeOffset);
  }

  public startMusic() {
    if (this.running) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain) return;

    this.running = true;
    this.playStep();
    this.stepTimer = window.setInterval(() => {
      if (!this.running) return;
      this.playStep();
    }, 500);
  }

  public stopMusic() {
    this.running = false;
    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
  }

  public stopAll() {
    this.stopMusic();
    this.stopVoiceBuffer();
  }

  public triggerSceneChime(sceneIndex: number) {
    if (this.musicMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain) return;

    const now = ctx.currentTime;
    const baseFreqs = [523.25, 587.33, 659.25, 783.99, 880.0, 987.77, 1046.5, 1174.66];
    const freq = baseFreqs[sceneIndex % baseFreqs.length];

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.005, now + 0.55);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);

    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + 0.68);
  }

  private playStep() {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const barIndex = Math.floor(this.stepCount / 8) % this.chords.length;
    const beatInBar = this.stepCount % 8;
    const chord = this.chords[barIndex];

    if (beatInBar === 0) {
      for (const freq of chord) {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(880, now);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.06, now + 0.45);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 3.9);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 4.0);
      }
    }

    const arpNote = chord[beatInBar % chord.length] * (beatInBar >= 4 ? 2 : 1);
    const arpOsc = this.ctx.createOscillator();
    const arpGain = this.ctx.createGain();
    arpOsc.type = 'triangle';
    arpOsc.frequency.setValueAtTime(arpNote, now);

    arpGain.gain.setValueAtTime(0.001, now);
    arpGain.gain.linearRampToValueAtTime(0.05, now + 0.02);
    arpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

    arpOsc.connect(arpGain);
    arpGain.connect(this.musicGain);
    arpOsc.start(now);
    arpOsc.stop(now + 0.48);

    if (beatInBar === 0 || beatInBar === 4) {
      const subOsc = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(chord[0] / 2, now);

      subGain.gain.setValueAtTime(0.001, now);
      subGain.gain.linearRampToValueAtTime(0.1, now + 0.04);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);

      subOsc.connect(subGain);
      subGain.connect(this.musicGain);
      subOsc.start(now);
      subOsc.stop(now + 0.75);
    }

    this.stepCount += 1;
  }

  public dispose() {
    this.stopAll();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.musicGain = null;
      this.voiceGain = null;
      this.recordDest = null;
    }
  }
}

/* -------------------------------------------------------------------------- */
/*  HD Canvas Motion Graphics Renderer (Horizontal 1280x720 + Vertical 720x1280) */
/* -------------------------------------------------------------------------- */
function easeOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - clamped, 3);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 3,
): number {
  // Handle both spaced languages (EN/HI/DE/FR) and CJK (Japanese) smoothly
  const hasSpaces = text.includes(' ');
  const tokens = hasSpaces ? text.split(' ') : Array.from(text);
  const sep = hasSpaces ? ' ' : '';

  let line = '';
  let linesDrawn = 0;

  for (let i = 0; i < tokens.length; i += 1) {
    const testLine = line ? `${line}${sep}${tokens[i]}` : tokens[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, y + linesDrawn * lineHeight);
      linesDrawn += 1;
      line = tokens[i];
      if (linesDrawn >= maxLines - 1) {
        const remaining = tokens.slice(i).join(sep);
        ctx.fillText(remaining, x, y + linesDrawn * lineHeight, maxWidth);
        return linesDrawn + 1;
      }
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, y + linesDrawn * lineHeight);
    linesDrawn += 1;
  }
  return linesDrawn;
}

/**
 * Draws the animated visual stage inside a canonical 566x420 coordinate frame,
 * scaled & positioned cleanly into either Horizontal (right panel) or Vertical (center panel).
 */
function drawSceneVisual(
  ctx: CanvasRenderingContext2D,
  scene: PresentationVideoScene,
  p: number,
  timeSec: number,
  targetX: number,
  targetY: number,
  targetW: number,
  targetH: number,
) {
  const BASE_W = 566;
  const BASE_H = 420;
  const enter = easeOutCubic(Math.min(1, p * 2.4));

  ctx.save();
  ctx.translate(targetX, targetY);
  ctx.scale(targetW / BASE_W, targetH / BASE_H);

  drawRoundedRect(ctx, 0, 0, BASE_W, BASE_H, 20);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  if (scene.visualType === 'hero_hook') {
    const cx = BASE_W / 2;
    const cy = BASE_H / 2;

    for (let i = 0; i < 4; i += 1) {
      const r = (62 + i * 38) * (0.85 + 0.15 * enter);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle =
        i === 0 ? 'rgba(245, 158, 11, 0.55)' : `rgba(56, 189, 248, ${0.28 - i * 0.05})`;
      ctx.lineWidth = i === 0 ? 2.5 : 1.5;
      ctx.stroke();

      const angle = timeSec * (0.9 - i * 0.16) + i * 1.4;
      const bx = cx + Math.cos(angle) * r;
      const by = cy + Math.sin(angle) * r;
      ctx.beginPath();
      ctx.arc(bx, by, 5, 0, Math.PI * 2);
      ctx.fillStyle = i % 2 === 0 ? '#F59E0B' : '#10B981';
      ctx.fill();
    }

    drawRoundedRect(ctx, cx - 72, cy - 42, 144, 84, 16);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
    ctx.fill();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#FDE68A';
    ctx.font = '800 22px system-ui, -apple-system, sans-serif';
    ctx.fillText('QUANT AI', cx, cy - 4);
    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 12px monospace';
    ctx.fillText('1,400+ PAIRS · 24/7', cx, cy + 20);
    ctx.textAlign = 'left';
  } else if (scene.visualType === 'retail_problem') {
    ctx.fillStyle = '#94A3B8';
    ctx.font = '700 13px monospace';
    ctx.fillText('RETAIL EMOTIONAL TRAPS (BLOCKED BY BOT)', 26, 36);

    const pts = [
      [0.05, 0.72],
      [0.18, 0.65],
      [0.32, 0.2],
      [0.45, 0.45],
      [0.58, 0.78],
      [0.72, 0.88],
      [0.86, 0.68],
      [0.95, 0.52],
    ];

    const revealCount = Math.max(2, Math.floor(pts.length * Math.min(1, p * 1.45)));
    ctx.beginPath();
    for (let i = 0; i < revealCount; i += 1) {
      const px = 28 + pts[i][0] * (BASE_W - 56);
      const py = 62 + pts[i][1] * (BASE_H - 120);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = '#FB7185';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.stroke();

    if (p > 0.22) {
      const fx = 28 + 0.32 * (BASE_W - 56);
      const fy = 62 + 0.2 * (BASE_H - 120);
      ctx.beginPath();
      ctx.arc(fx, fy, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#EF4444';
      ctx.fill();
      drawRoundedRect(ctx, fx - 76, fy - 42, 152, 28, 8);
      ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
      ctx.fill();
      ctx.strokeStyle = '#FB7185';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#FECDD3';
      ctx.font = '700 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('FOMO TOP · BLOCKED', fx, fy - 24);
      ctx.textAlign = 'left';
    }

    if (p > 0.48) {
      const kx = 28 + 0.58 * (BASE_W - 56);
      const ky = 62 + 0.78 * (BASE_H - 120);
      ctx.beginPath();
      ctx.arc(kx, ky, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#F97316';
      ctx.fill();
      drawRoundedRect(ctx, kx - 92, ky + 14, 184, 28, 8);
      ctx.fillStyle = 'rgba(249, 115, 22, 0.22)';
      ctx.fill();
      ctx.strokeStyle = '#FB923C';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#FED7AA';
      ctx.font = '700 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('FALLING KNIFE · SHIELDED', kx, ky + 32);
      ctx.textAlign = 'left';
    }
  } else if (scene.visualType === 'five_layer_pipeline') {
    const gates = [
      { num: '01', name: 'Market Radar', sub: '1,400+ Pairs · Volume Filter', color: '#38BDF8' },
      { num: '02', name: '7-Point Sniper', sub: '15m EMA-9/21 · 1H/4H Trend', color: '#10B981' },
      { num: '03', name: '6 Safety Shields', sub: 'Zero FOMO · Anti-Knife · Squeeze', color: '#F59E0B' },
      { num: '04', name: 'CFO Risk Sizing', sub: '30% Vault · Half-Kelly Caps', color: '#A78BFA' },
      { num: '05', name: '3-Stage Exit', sub: '35/35/30 · Zero-Loss Break-Even', color: '#34D399' },
    ];

    gates.forEach((gate, i) => {
      const gateProgress = easeOutCubic(Math.min(1, Math.max(0, (p - i * 0.12) * 2.5)));
      const y = 26 + i * 74;
      const offsetX = (1 - gateProgress) * 40;

      ctx.save();
      ctx.globalAlpha = Math.max(0.14, gateProgress);
      drawRoundedRect(ctx, 26 + offsetX, y, BASE_W - 52, 60, 12);
      ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
      ctx.fill();
      ctx.strokeStyle = gate.color;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      drawRoundedRect(ctx, 38 + offsetX, y + 12, 42, 36, 8);
      ctx.fillStyle = `${gate.color}28`;
      ctx.fill();
      ctx.fillStyle = gate.color;
      ctx.font = '800 15px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(gate.num, 59 + offsetX, y + 35);
      ctx.textAlign = 'left';

      ctx.fillStyle = '#F8FAFC';
      ctx.font = '700 17px system-ui, -apple-system, sans-serif';
      ctx.fillText(gate.name, 94 + offsetX, y + 27);

      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 13px monospace';
      ctx.fillText(gate.sub, 94 + offsetX, y + 47);

      ctx.fillStyle = '#34D399';
      ctx.font = '800 12px monospace';
      ctx.textAlign = 'right';
      ctx.fillText('PASS ✓', BASE_W - 42 + offsetX, y + 35);
      ctx.textAlign = 'left';
      ctx.restore();
    });
  } else if (scene.visualType === 'gem_donut') {
    const cx = 148;
    const cy = BASE_H / 2;
    const radius = 92;
    const sweepTotal = Math.PI * 2 * easeOutCubic(Math.min(1, p * 1.4));
    let currentAngle = -Math.PI / 2;

    const palette = ['#10B981', '#38BDF8', '#F59E0B', '#A78BFA', '#FB7185', '#14B8A6'];

    GEM_SCORING_FACTORS.forEach((factor, idx) => {
      const segSpan = (factor.maxPoints / 100) * sweepTotal;
      if (segSpan > 0.01) {
        ctx.beginPath();
        ctx.arc(cx, cy, radius, currentAngle, currentAngle + segSpan - 0.02);
        ctx.strokeStyle = palette[idx % palette.length];
        ctx.lineWidth = 22;
        ctx.stroke();
        currentAngle += segSpan;
      }
    });

    const shownScore = Math.round(88 * easeOutCubic(Math.min(1, p * 1.35)));
    ctx.textAlign = 'center';
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '800 34px monospace';
    ctx.fillText(`${shownScore}`, cx, cy + 4);
    ctx.fillStyle = '#10B981';
    ctx.font = '700 12px monospace';
    ctx.fillText('>= 84 = GEM FLAG', cx, cy + 26);
    ctx.textAlign = 'left';

    const barStartX = 278;
    const barW = 258;
    const shortLabels = [
      '200-EMA Discount / Leader',
      'Multi-Bagger Upside & R:R',
      'Oversold Daily/Weekly RSI',
      'Macro Fear & Whale Signal',
      'Sector Tailwind & Catalysts',
      'Cap-Tier Convexity Bonus',
    ];
    GEM_SCORING_FACTORS.forEach((factor, idx) => {
      const by = 42 + idx * 58;
      const barFill = easeOutCubic(Math.min(1, Math.max(0, (p - idx * 0.08) * 1.9)));

      ctx.fillStyle = '#E2E8F0';
      ctx.font = '700 12.5px system-ui, -apple-system, sans-serif';
      ctx.fillText(shortLabels[idx] ?? factor.label, barStartX, by, barW - 58);

      ctx.fillStyle = palette[idx % palette.length];
      ctx.font = '800 13px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`${factor.maxPoints} pts`, barStartX + barW, by);
      ctx.textAlign = 'left';

      drawRoundedRect(ctx, barStartX, by + 10, barW, 10, 5);
      ctx.fillStyle = 'rgba(51, 65, 85, 0.8)';
      ctx.fill();

      const fillWidth = Math.max(8, (factor.maxPoints / 26) * barW * barFill);
      drawRoundedRect(ctx, barStartX, by + 10, fillWidth, 10, 5);
      ctx.fillStyle = palette[idx % palette.length];
      ctx.fill();
    });
  } else if (scene.visualType === 'lower_circuit_candles') {
    ctx.fillStyle = '#FDBA74';
    ctx.font = '800 13px monospace';
    ctx.fillText('LOWER CIRCUIT REBOUND · FLOOR CONFIRMATION', 24, 34);

    const floorY = 324;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.moveTo(24, floorY);
    ctx.lineTo(BASE_W - 24, floorY);
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#7DD3FC';
    ctx.font = '700 12px monospace';
    ctx.fillText('CONFIRMED 24H FLOOR (-12% TO -42%)', 26, floorY + 22);

    const candles = [
      { x: 64, o: 120, c: 195, h: 108, l: 210, bull: false },
      { x: 126, o: 195, c: 265, h: 185, l: 278, bull: false },
      { x: 188, o: 265, c: 318, h: 256, l: 325, bull: false, label: 'KNIFE BLOCKED' },
      { x: 280, o: 304, c: 278, h: 270, l: 324, bull: true, label: 'WICK >= 0.34' },
      { x: 356, o: 276, c: 222, h: 210, l: 284, bull: true, label: 'BUY CONFIRMED' },
      { x: 432, o: 222, c: 162, h: 148, l: 230, bull: true, label: 'TP1 45%' },
      { x: 500, o: 162, c: 126, h: 112, l: 174, bull: true },
    ];

    const visibleCount = Math.max(2, Math.ceil(candles.length * Math.min(1, p * 1.4)));
    candles.slice(0, visibleCount).forEach((c) => {
      const topY = Math.min(c.o, c.c);
      const bodyH = Math.max(12, Math.abs(c.c - c.o));
      const color = c.bull ? '#10B981' : '#EF4444';

      ctx.beginPath();
      ctx.moveTo(c.x, c.h);
      ctx.lineTo(c.x, c.l);
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.stroke();

      drawRoundedRect(ctx, c.x - 16, topY, 32, bodyH, 4);
      ctx.fillStyle = color;
      ctx.fill();

      if (c.label) {
        ctx.textAlign = 'center';
        ctx.fillStyle = c.bull ? '#6EE7B7' : '#FCA5A5';
        ctx.font = '800 11px monospace';
        ctx.fillText(c.label, c.x, c.h - 14);
        ctx.textAlign = 'left';
      }
    });

    drawRoundedRect(ctx, 24, 362, BASE_W - 48, 38, 10);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#A7F3D0';
    ctx.font = '700 12px monospace';
    ctx.fillText('SPOT: >= +1.2% BOUNCE · FUTURES: >= +2.5% BOUNCE OR SHORT', 38, 386);
  } else if (scene.visualType === 'three_stage_ladder') {
    ctx.fillStyle = '#A7F3D0';
    ctx.font = '800 13px monospace';
    ctx.fillText('3-STAGE EXIT LADDER + FEE-CLEARED BREAK-EVEN', 24, 34);

    const beY = 270;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(24, beY);
    ctx.lineTo(BASE_W - 24, beY);
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#FDE68A';
    ctx.font = '800 12px monospace';
    ctx.fillText('FEE-CLEARED ZERO-LOSS BE (+0.32% SPOT / +0.25% FUTURES)', 26, beY + 22);

    const curvePts = [
      [34, 336],
      [115, 294],
      [205, 232],
      [310, 174],
      [428, 126],
      [524, 84],
    ];
    const maxSeg = Math.max(2, Math.ceil(curvePts.length * Math.min(1, p * 1.45)));
    ctx.beginPath();
    for (let i = 0; i < maxSeg; i += 1) {
      const x = curvePts[i][0];
      const y = curvePts[i][1];
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 4.5;
    ctx.lineJoin = 'round';
    ctx.stroke();

    const milestones = [
      { idx: 2, tag: 'TP1 · 35% BOOKED', sub: 'LOCK ZERO-LOSS BE', color: '#38BDF8' },
      { idx: 3, tag: 'TP2 · 35% BOOKED', sub: 'TRAIL TIGHTENS', color: '#A78BFA' },
      { idx: 5, tag: 'TP3 · 30% RUNNER', sub: 'UNCAPPED PROFIT TRAIL', color: '#34D399' },
    ];

    milestones.forEach((m) => {
      if (maxSeg > m.idx) {
        const mx = curvePts[m.idx][0];
        const my = curvePts[m.idx][1];
        ctx.beginPath();
        ctx.arc(mx, my, 8, 0, Math.PI * 2);
        ctx.fillStyle = m.color;
        ctx.fill();

        const boxX = Math.min(BASE_W - 188, Math.max(24, mx - 88));
        const boxY = my - 52;
        drawRoundedRect(ctx, boxX, boxY, 176, 40, 8);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
        ctx.fill();
        ctx.strokeStyle = m.color;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = '#F8FAFC';
        ctx.font = '800 11px monospace';
        ctx.fillText(m.tag, boxX + 10, boxY + 17);
        ctx.fillStyle = m.color;
        ctx.font = '700 10px monospace';
        ctx.fillText(m.sub, boxX + 10, boxY + 32);
      }
    });

    drawRoundedRect(ctx, 24, 356, BASE_W - 48, 42, 10);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#FDE68A';
    ctx.font = '800 13px monospace';
    ctx.fillText('CFO RESERVE: 30% SAFETY VAULT NEVER DEPLOYED IN TRADES', 42, 382);
  } else if (scene.visualType === 'super_brain_orbit') {
    const cx = BASE_W / 2;
    const cy = BASE_H / 2;
    const orbitR = 132;

    ctx.beginPath();
    ctx.arc(cx, cy, orbitR, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(167, 139, 250, 0.4)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 6]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(139, 92, 246, 0.2)';
    ctx.fill();
    ctx.strokeStyle = '#A78BFA';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#F5F3FF';
    ctx.font = '800 16px system-ui, -apple-system, sans-serif';
    ctx.fillText('SUPER', cx, cy - 4);
    ctx.fillText('BRAIN', cx, cy + 16);

    const nodes = [
      { label: 'POST-MORTEM', color: '#38BDF8' },
      { label: '10 SHIELDS', color: '#FB7185' },
      { label: 'COOLDOWN', color: '#F59E0B' },
      { label: '1.25x BOOST', color: '#10B981' },
      { label: '$10K PAPER', color: '#34D399' },
    ];

    nodes.forEach((node, idx) => {
      const a = timeSec * 0.45 + (idx * Math.PI * 2) / nodes.length - Math.PI / 2;
      const nx = cx + Math.cos(a) * orbitR;
      const ny = cy + Math.sin(a) * orbitR;

      drawRoundedRect(ctx, nx - 56, ny - 20, 112, 40, 10);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
      ctx.fill();
      ctx.strokeStyle = node.color;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = node.color;
      ctx.font = '800 11px monospace';
      ctx.fillText(node.label, nx, ny + 4);
    });
    ctx.textAlign = 'left';
  } else {
    const cx = BASE_W / 2;
    const cy = BASE_H / 2;

    const pulse = 1 + Math.sin(timeSec * 3.2) * 0.04;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);
    ctx.beginPath();
    ctx.arc(0, 0, 134, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.12)';
    ctx.fill();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();

    const pillars = [
      '✓ 100-Point Asymmetric Gem Scanner',
      '✓ Falling-Knife Shielded Lower Circuit',
      '✓ 30% Safety Vault + Zero-Loss Break-Even',
      '✓ Non-Custodial Binance (Withdrawals OFF)',
      '✓ 1:1 $10,000 Paper Bot Verification Lab',
    ];

    ctx.fillStyle = '#FDE68A';
    ctx.font = '800 18px system-ui, -apple-system, sans-serif';
    ctx.fillText('READY FOR INSTITUTIONAL EDGE', 42, 72);

    pillars.forEach((item, i) => {
      const rowAlpha = easeOutCubic(Math.min(1, Math.max(0, (p - i * 0.11) * 2.5)));
      ctx.save();
      ctx.globalAlpha = Math.max(0.15, rowAlpha);
      const y = 114 + i * 52;
      drawRoundedRect(ctx, 38, y, BASE_W - 76, 40, 10);
      ctx.fillStyle = 'rgba(30, 41, 59, 0.85)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#F8FAFC';
      ctx.font = '700 14px system-ui, -apple-system, sans-serif';
      ctx.fillText(item, 54, y + 25);
      ctx.restore();
    });
  }

  ctx.restore();
}

/**
 * Draws multi-line broadcast captions with progressive spoken-word highlighting
 * synced directly to the active Studio Voiceover progress.
 */
function drawExplainerCaptionText(
  ctx: CanvasRenderingContext2D,
  fullText: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
  voiceProgress: number,
  isPlaying: boolean,
  accentHex: string,
) {
  const hasSpaces = fullText.includes(' ');
  const tokens = hasSpaces ? fullText.split(/\s+/).filter(Boolean) : Array.from(fullText);
  const sep = hasSpaces ? ' ' : '';

  // Build wrapped lines of tokens without dropping words
  const lines: string[][] = [];
  let currentLine: string[] = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const candidate = [...currentLine, tokens[i]].join(sep);
    if (ctx.measureText(candidate).width > maxWidth && currentLine.length > 0) {
      lines.push(currentLine);
      currentLine = [tokens[i]];
      if (lines.length >= maxLines - 1) {
        lines.push(tokens.slice(i));
        currentLine = [];
        break;
      }
    } else {
      currentLine.push(tokens[i]);
    }
  }
  if (currentLine.length > 0) {
    lines.push(currentLine);
  }

  // When paused previewing a slide, display full crisp bright text
  if (!isPlaying) {
    ctx.fillStyle = '#F8FAFC';
    lines.forEach((lineTokens, lineIdx) => {
      ctx.fillText(lineTokens.join(sep), x, y + lineIdx * lineHeight, maxWidth);
    });
    return;
  }

  const split = splitCaptionForProgress(fullText, voiceProgress);
  const spokenCount = split.spoken
    ? hasSpaces
      ? split.spoken.split(/\s+/).filter(Boolean).length
      : Array.from(split.spoken).length
    : 0;

  let tokenGlobalIdx = 0;
  lines.forEach((lineTokens, lineIdx) => {
    const lineY = y + lineIdx * lineHeight;
    const lineStr = lineTokens.join(sep);
    const lineTotalWidth = ctx.measureText(lineStr).width;
    const scaleX = lineTotalWidth > maxWidth ? maxWidth / lineTotalWidth : 1;

    ctx.save();
    if (scaleX < 1) {
      ctx.translate(x, 0);
      ctx.scale(scaleX, 1);
      ctx.translate(-x, 0);
    }

    let drawX = x;
    lineTokens.forEach((tok, idxInLine) => {
      const displayTok = idxInLine < lineTokens.length - 1 ? `${tok}${sep}` : tok;
      const isSpoken = tokenGlobalIdx < spokenCount;
      const isCurrentLead = tokenGlobalIdx === Math.max(0, spokenCount - 1) && spokenCount > 0;

      ctx.fillStyle = isCurrentLead ? accentHex : isSpoken ? '#FFFFFF' : '#94A3B8';
      ctx.fillText(displayTok, drawX, lineY);
      drawX += ctx.measureText(displayTok).width;
      tokenGlobalIdx += 1;
    });
    ctx.restore();
  });
}

function renderVideoFrame(
  ctx: CanvasRenderingContext2D,
  timeSec: number,
  timeline: DynamicVideoTimeline,
  lang: VideoVoiceLanguage,
  showCaptions: boolean,
  orientation: VideoOrientation,
  isPlaying: boolean,
  voiceBufferingLabel: string | null,
  activePartOnly: number | null,
) {
  const { width: W, height: H } = getCanvasDimensionsForOrientation(orientation);
  const frame = resolveDynamicVideoSceneAtTime(timeSec, timeline);
  const { scene, overallProgress, partNumber, voiceProgress, slot } = frame;
  // Show crisp full-brightness populated preview when paused right at a scene start
  const sceneProgress = !isPlaying && frame.sceneProgress < 0.08 ? 0.85 : frame.sceneProgress;
  const copy = getSceneText(scene, lang);
  const langMeta = getVideoLanguageOption(lang);
  const progressBarRatio =
    activePartOnly !== null ? frame.sceneProgress : overallProgress;

  // 1. Deep institutional backdrop
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#040814');
  bg.addColorStop(0.55, '#091224');
  bg.addColorStop(1, '#070D1B');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Ambient glow
  const glowX = orientation === 'vertical' ? W / 2 : 940;
  const glowY = orientation === 'vertical' ? 700 : 320;
  const glow = ctx.createRadialGradient(glowX, glowY, 40, glowX, glowY, 460);
  glow.addColorStop(0, `${scene.accentHex}2B`);
  glow.addColorStop(1, 'rgba(9, 15, 30, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Structural subtle grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
  ctx.lineWidth = 1;
  for (let gx = 64; gx < W; gx += 64) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, H);
    ctx.stroke();
  }
  for (let gy = 64; gy < H; gy += 64) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(W, gy);
    ctx.stroke();
  }

  const slideUp = (1 - easeOutCubic(Math.min(1, sceneProgress * 2.8))) * 16;
  const textAlpha = easeOutCubic(Math.min(1, sceneProgress * 3.2));

  if (orientation === 'horizontal') {
    // Top Header (1280x720)
    ctx.fillStyle = '#F59E0B';
    drawRoundedRect(ctx, 64, 36, 10, 28, 4);
    ctx.fill();

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '800 17px system-ui, -apple-system, sans-serif';
    ctx.fillText('SMART INVESTMENT · AI RESEARCH', 86, 55);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '700 13px monospace';
    ctx.textAlign = 'right';
    const timeReadout =
      activePartOnly !== null
        ? `PART 0${partNumber}/0${PRESENTATION_VIDEO_SCENES.length}  ·  ${formatVideoClock(frame.sceneElapsedSec)} / ${formatVideoClock(slot.durationSec)}`
        : `${langMeta.label.toUpperCase()}  ·  PART 0${partNumber}/0${PRESENTATION_VIDEO_SCENES.length}  ·  ${formatVideoClock(frame.clampedTimeSec)} / ${formatVideoClock(timeline.totalDurationSec)}`;
    ctx.fillText(timeReadout, W - 64, 54);
    ctx.textAlign = 'left';

    // Left narrative editorial column
    ctx.save();
    ctx.globalAlpha = Math.max(0.15, textAlpha);

    ctx.fillStyle = scene.accentHex;
    ctx.font = '800 15px monospace';
    ctx.fillText(`PART 0${partNumber} · ${copy.kicker}`, 64, 144 + slideUp, 540);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 40px system-ui, -apple-system, sans-serif';
    const headlineLines = wrapCanvasText(ctx, copy.headline, 64, 200 + slideUp, 540, 50, 3);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '500 19px system-ui, -apple-system, sans-serif';
    const subStartY = 200 + headlineLines * 50 + 20 + slideUp;
    wrapCanvasText(ctx, copy.subline, 64, subStartY, 535, 29, 3);

    const badgeY = Math.min(474, subStartY + 106);
    drawRoundedRect(ctx, 64, badgeY, 520, 48, 12);
    ctx.fillStyle = `${scene.accentHex}1A`;
    ctx.fill();
    ctx.strokeStyle = `${scene.accentHex}66`;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = scene.accentHex;
    ctx.font = '800 14px monospace';
    ctx.fillText(copy.statBadge, 84, badgeY + 29, 480);
    ctx.restore();

    // Right animated stage
    drawSceneVisual(ctx, scene, sceneProgress, timeSec, 650, 108, 566, 418);

    // Broadcast Explainer Subtitles (generous 3-line height with progressive word highlight)
    if (showCaptions) {
      drawRoundedRect(ctx, 64, 548, W - 128, 114, 14);
      ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
      ctx.fill();
      ctx.strokeStyle = isPlaying ? `${scene.accentHex}66` : 'rgba(148, 163, 184, 0.28)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Subtle voice status strip at top of caption box
      ctx.fillStyle = scene.accentHex;
      ctx.font = '800 11px monospace';
      const statusTxt = voiceBufferingLabel
        ? voiceBufferingLabel.toUpperCase()
        : `PART 0${partNumber}/08 · ${langMeta.nativeLabel.toUpperCase()} · COMPLETE EXPLAINER VOICEOVER`;
      ctx.fillText(statusTxt, 86, 569, W - 240);

      // Animated speaking equalizer bars on right side of caption header
      if (isPlaying && !voiceBufferingLabel) {
        for (let b = 0; b < 5; b += 1) {
          const barH = 4 + Math.abs(Math.sin(timeSec * 8 + b * 1.1)) * 10;
          ctx.fillStyle = scene.accentHex;
          drawRoundedRect(ctx, W - 124 + b * 7, 571 - barH, 4, barH, 2);
          ctx.fill();
        }
      }

      ctx.font = '600 17.5px system-ui, -apple-system, sans-serif';
      drawExplainerCaptionText(
        ctx,
        copy.voiceover,
        86,
        596,
        W - 172,
        24,
        3,
        voiceProgress,
        isPlaying,
        scene.accentHex,
      );
    }

    // Progress bar
    drawRoundedRect(ctx, 64, 678, W - 128, 8, 4);
    ctx.fillStyle = 'rgba(51, 65, 85, 0.85)';
    ctx.fill();
    const barW = Math.max(8, (W - 128) * progressBarRatio);
    drawRoundedRect(ctx, 64, 678, barW, 8, 4);
    ctx.fillStyle = scene.accentHex;
    ctx.fill();
  } else {
    // Dedicated Vertical 9:16 Layout (720x1280 Reels / Shorts / Mobile Fullscreen)
    ctx.fillStyle = '#F59E0B';
    drawRoundedRect(ctx, 44, 40, 10, 28, 4);
    ctx.fill();

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '800 18px system-ui, -apple-system, sans-serif';
    ctx.fillText('SMART INVESTMENT · AI RESEARCH', 66, 59);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '700 14px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(
      `PART 0${partNumber}/0${PRESENTATION_VIDEO_SCENES.length} · ${formatVideoClock(activePartOnly !== null ? frame.sceneElapsedSec : frame.clampedTimeSec)}`,
      W - 44,
      58,
    );
    ctx.textAlign = 'left';

    // Top narrative section
    ctx.save();
    ctx.globalAlpha = Math.max(0.15, textAlpha);

    ctx.fillStyle = scene.accentHex;
    ctx.font = '800 15px monospace';
    ctx.fillText(`PART 0${partNumber} · ${copy.kicker}`, 44, 126 + slideUp, W - 88);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 38px system-ui, -apple-system, sans-serif';
    const headlineLines = wrapCanvasText(ctx, copy.headline, 44, 178 + slideUp, W - 88, 47, 3);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '500 21px system-ui, -apple-system, sans-serif';
    const subStartY = 178 + headlineLines * 47 + 16 + slideUp;
    wrapCanvasText(ctx, copy.subline, 44, subStartY, W - 88, 30, 3);

    const badgeY = Math.min(416, subStartY + 106);
    drawRoundedRect(ctx, 44, badgeY, W - 88, 50, 12);
    ctx.fillStyle = `${scene.accentHex}1A`;
    ctx.fill();
    ctx.strokeStyle = `${scene.accentHex}66`;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = scene.accentHex;
    ctx.font = '800 15px monospace';
    ctx.fillText(copy.statBadge, 64, badgeY + 31, W - 128);
    ctx.restore();

    // Centered full-width animated graphic stage (632 x 448)
    drawSceneVisual(ctx, scene, sceneProgress, timeSec, 44, 492, W - 88, 448);

    // Broadcast Subtitles (generous 5-line area with progressive spoken-word highlight)
    if (showCaptions) {
      drawRoundedRect(ctx, 44, 964, W - 88, 224, 16);
      ctx.fillStyle = 'rgba(2, 6, 23, 0.94)';
      ctx.fill();
      ctx.strokeStyle = isPlaying ? `${scene.accentHex}70` : 'rgba(148, 163, 184, 0.3)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = scene.accentHex;
      ctx.font = '800 12px monospace';
      const verticalStatus = voiceBufferingLabel
        ? voiceBufferingLabel.toUpperCase()
        : `PART 0${partNumber}/08 · ${langMeta.nativeLabel.toUpperCase()} · COMPLETE VOICEOVER`;
      ctx.fillText(verticalStatus, 66, 991, W - 180);

      if (isPlaying && !voiceBufferingLabel) {
        for (let b = 0; b < 5; b += 1) {
          const barH = 4 + Math.abs(Math.sin(timeSec * 8 + b * 1.1)) * 11;
          ctx.fillStyle = scene.accentHex;
          drawRoundedRect(ctx, W - 102 + b * 7, 993 - barH, 4, barH, 2);
          ctx.fill();
        }
      }

      ctx.font = '600 21px system-ui, -apple-system, sans-serif';
      drawExplainerCaptionText(
        ctx,
        copy.voiceover,
        66,
        1026,
        W - 132,
        32,
        5,
        voiceProgress,
        isPlaying,
        scene.accentHex,
      );
    }

    // Bottom Progress Bar + Language tag
    ctx.fillStyle = '#94A3B8';
    ctx.font = '700 13px monospace';
    ctx.fillText(
      `VOICEOVER: ${langMeta.nativeLabel.toUpperCase()} · ${formatVideoClock(slot.durationSec)} PART`,
      44,
      1218,
    );

    drawRoundedRect(ctx, 44, 1232, W - 88, 10, 5);
    ctx.fillStyle = 'rgba(51, 65, 85, 0.85)';
    ctx.fill();
    const barW = Math.max(10, (W - 88) * progressBarRatio);
    drawRoundedRect(ctx, 44, 1232, barW, 10, 5);
    ctx.fillStyle = scene.accentHex;
    ctx.fill();
  }
}

/* -------------------------------------------------------------------------- */
/*  Interactive HD Motivational Presentation Video Studio Component           */
/* -------------------------------------------------------------------------- */
export const PresentationVideoStudio: React.FC<Props> = ({
  preferredCountry = 'GLOBAL',
  autoPlayOnVisible = true,
  suppressAutoplay = false,
}) => {
  const playerContainerRef = React.useRef<HTMLDivElement | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const audioRef = React.useRef<MotivationalAudioEngine | null>(null);
  const rafRef = React.useRef<number | null>(null);
  const lastFrameTsRef = React.useRef<number | null>(null);
  const timeRef = React.useRef<number>(0);
  const lastSpokenSceneKeyRef = React.useRef<string | null>(null);
  const awaitingVoiceSceneIdRef = React.useRef<string | null>(null);
  const voiceRequestSeqRef = React.useRef<number>(0);
  const voiceBufferCacheRef = React.useRef<Map<string, AudioBuffer>>(new Map());
  const inFlightTtsRef = React.useRef<Map<string, Promise<AudioBuffer | null>>>(new Map());
  const voiceDurationsRef = React.useRef<Record<string, Record<string, number>>>({});
  const recorderRef = React.useRef<MediaRecorder | null>(null);
  const recordedChunksRef = React.useRef<Blob[]>([]);
  const recordStopResolverRef = React.useRef<(() => void) | null>(null);
  const batchAbortRef = React.useRef<boolean>(false);
  const userManuallyPausedRef = React.useRef<boolean>(false);
  const isPlayerInViewRef = React.useRef<boolean>(false);

  const [videoLang, setVideoLang] = React.useState<VideoVoiceLanguage>(() =>
    resolveDefaultVideoLanguageForCountry(preferredCountry),
  );
  const [voiceGender, setVoiceGender] = React.useState<VideoVoiceGender>(
    DEFAULT_VIDEO_VOICE_GENDER,
  );
  const [regionSynced, setRegionSynced] = React.useState(true);
  const [orientation, setOrientation] = React.useState<VideoOrientation>('horizontal');
  const [isFullscreen, setIsFullscreen] = React.useState(false);

  // Dynamic measured durations per language -> sceneId (triggers timeline recalculation without truncation)
  const [voiceDurationsByLang, setVoiceDurationsByLang] = React.useState<
    Record<string, Record<string, number>>
  >({});

  // Single-part focus (null = Full Complete Explainer Parts 1-8, 0..7 = single Part playback/recording)
  const [activePartIndexOnly, setActivePartIndexOnly] = React.useState<number | null>(null);
  const activePartOnlyRef = React.useRef<number | null>(null);

  const [isPlaying, setIsPlaying] = React.useState(false);
  const [currentTime, setCurrentTime] = React.useState(0);
  const [musicEnabled, setMusicEnabled] = React.useState(true);
  const [voiceEnabled, setVoiceEnabled] = React.useState(true);
  const [captionsEnabled, setCaptionsEnabled] = React.useState(true);
  const [voiceStatus, setVoiceStatus] = React.useState<'idle' | 'loading' | 'studio' | 'browser'>(
    'idle',
  );
  const [voiceBufferingLabel, setVoiceBufferingLabel] = React.useState<string | null>(null);
  const voiceBufferingLabelRef = React.useRef<string | null>(null);

  const [preparingProgress, setPreparingProgress] = React.useState<{
    done: number;
    total: number;
    label: string;
  } | null>(null);
  const [isRecording, setIsRecording] = React.useState(false);
  const [recordingModeLabel, setRecordingModeLabel] = React.useState<string | null>(null);
  const [isBatchExportingParts, setIsBatchExportingParts] = React.useState(false);
  const [exportNotice, setExportNotice] = React.useState<string | null>(null);
  const [audioNeedsUnlock, setAudioNeedsUnlock] = React.useState(false);

  // Sync default video language automatically whenever Country Region changes in the app
  React.useEffect(() => {
    const mapped = resolveDefaultVideoLanguageForCountry(preferredCountry);
    setVideoLang(mapped);
    setRegionSynced(true);
    lastSpokenSceneKeyRef.current = null;
    awaitingVoiceSceneIdRef.current = null;
  }, [preferredCountry]);

  const voiceBucketKey = `${voiceGender}:${videoLang}`;
  const langMeasuredDurations = voiceDurationsByLang[voiceBucketKey];
  const timeline = React.useMemo(
    () => buildDynamicVideoTimeline(langMeasuredDurations, videoLang),
    [langMeasuredDurations, videoLang],
  );
  const timelineRef = React.useRef<DynamicVideoTimeline>(timeline);
  timelineRef.current = timeline;

  const readyVoiceCount = React.useMemo(
    () => timeline.slots.filter((s) => s.hasMeasuredVoice).length,
    [timeline],
  );

  const { width: canvasW, height: canvasH } = getCanvasDimensionsForOrientation(orientation);
  const frameState = resolveDynamicVideoSceneAtTime(currentTime, timeline);
  const activeScene = frameState.scene;
  const activeSlot = frameState.slot;
  const activeCopy = getSceneText(activeScene, videoLang);
  const activeLangOption = getVideoLanguageOption(videoLang);
  const activeVoiceId = getStudioNeuralVoiceId(videoLang, voiceGender);
  const activePersonaLabel = getStudioPersonaLabel(videoLang, voiceGender);

  const getAudioEngine = React.useCallback(() => {
    if (!audioRef.current) {
      audioRef.current = new MotivationalAudioEngine();
    }
    return audioRef.current;
  }, []);

  const stopBrowserSpeech = React.useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore restricted browser speech APIs
      }
    }
  }, []);

  const setBufferingNotice = React.useCallback((label: string | null) => {
    voiceBufferingLabelRef.current = label;
    setVoiceBufferingLabel(label);
  }, []);

  const recordMeasuredDuration = React.useCallback(
    (lang: VideoVoiceLanguage, gender: VideoVoiceGender, sceneId: string, durationSec: number) => {
      if (!Number.isFinite(durationSec) || durationSec <= 0.5) return;
      const rounded = Number(durationSec.toFixed(2));
      const bucketKey = `${gender}:${lang}`;
      const existingLangMap = voiceDurationsRef.current[bucketKey] ?? {};
      if (existingLangMap[sceneId] === rounded) return;

      const nextLangMap = { ...existingLangMap, [sceneId]: rounded };
      voiceDurationsRef.current = {
        ...voiceDurationsRef.current,
        [bucketKey]: nextLangMap,
      };
      // Synchronously update timelineRef before React re-renders so the RAF loop immediately sees the full duration
      if (lang === videoLang && gender === voiceGender) {
        timelineRef.current = buildDynamicVideoTimeline(nextLangMap, lang);
      }
      setVoiceDurationsByLang((prev) => ({
        ...prev,
        [bucketKey]: nextLangMap,
      }));
    },
    [videoLang, voiceGender],
  );

  const speakWithBrowserFallback = React.useCallback(
    (scene: PresentationVideoScene, lang: VideoVoiceLanguage) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      try {
        window.speechSynthesis.cancel();
        const opt = getVideoLanguageOption(lang);
        const text = getSceneText(scene, lang).voiceover;
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = opt.bcp47;
        utter.rate = 0.94;
        utter.pitch = 1.0;
        const voices = window.speechSynthesis.getVoices();
        if (voices.length > 0) {
          const exact = voices.find((v) => v.lang.toLowerCase() === opt.bcp47.toLowerCase());
          const prefix = voices.find((v) =>
            v.lang.toLowerCase().startsWith(opt.bcp47.split('-')[0].toLowerCase()),
          );
          if (exact || prefix) {
            utter.voice = exact ?? prefix ?? null;
          }
        }
        setVoiceStatus('browser');
        window.speechSynthesis.speak(utter);
      } catch {
        // Optional fallback
      }
    },
    [],
  );

  // Fetch + decode single-voice locked Studio MP3 (pre-generated static file first, live locked endpoint fallback)
  const fetchSceneVoiceBuffer = React.useCallback(
    async (
      sceneId: string,
      lang: VideoVoiceLanguage,
      gender: VideoVoiceGender = voiceGender,
    ): Promise<AudioBuffer | null> => {
      const cacheKey = `${gender}:${lang}:${sceneId}`;
      const cached = voiceBufferCacheRef.current.get(cacheKey);
      if (cached) {
        recordMeasuredDuration(lang, gender, sceneId, cached.duration);
        return cached;
      }

      const existingPromise = inFlightTtsRef.current.get(cacheKey);
      if (existingPromise) return existingPromise;

      const task = (async (): Promise<AudioBuffer | null> => {
        // 1. Instant pre-generated static single-voice MP3 (0ms latency, 100% locked presenter voice)
        try {
          const staticRes = await fetch(getStaticVoiceoverUrl(lang, sceneId, gender));
          const contentType = staticRes.headers.get('content-type') ?? '';
          if (staticRes.ok && contentType.includes('audio')) {
            const arrayBuf = await staticRes.arrayBuffer();
            if (arrayBuf.byteLength >= 1024) {
              const decoded = await getAudioEngine().decodeWavArrayBuffer(arrayBuf);
              if (decoded && decoded.duration > 0.5) {
                voiceBufferCacheRef.current.set(cacheKey, decoded);
                recordMeasuredDuration(lang, gender, sceneId, decoded.duration);
                return decoded;
              }
            }
          }
        } catch {
          // Fall through to locked server TTS endpoint
        }

        // 2. Fallback to locked server-side Studio Neural TTS (same exact voiceId & gender)
        for (let attempt = 1; attempt <= 2; attempt += 1) {
          try {
            const res = await fetch('/api/presentation/tts', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ sceneId, lang, voiceGender: gender }),
            });
            if (!res.ok) {
              if (attempt === 1) {
                await new Promise((r) => setTimeout(r, 500));
                continue;
              }
              return null;
            }
            const arrayBuf = await res.arrayBuffer();
            if (arrayBuf.byteLength < 512) {
              if (attempt === 1) {
                await new Promise((r) => setTimeout(r, 500));
                continue;
              }
              return null;
            }
            const decoded = await getAudioEngine().decodeWavArrayBuffer(arrayBuf);
            if (decoded && decoded.duration > 0.5) {
              voiceBufferCacheRef.current.set(cacheKey, decoded);
              recordMeasuredDuration(lang, gender, sceneId, decoded.duration);
              return decoded;
            }
          } catch {
            if (attempt === 1) {
              await new Promise((r) => setTimeout(r, 500));
            }
          }
        }
        return null;
      })().finally(() => {
        inFlightTtsRef.current.delete(cacheKey);
      });

      inFlightTtsRef.current.set(cacheKey, task);
      return task;
    },
    [voiceGender, getAudioEngine, recordMeasuredDuration],
  );

  // Prepare all 8 single-voice locked Studio MP3 tracks so timeline is 100% measured & instant
  const prepareAllVoicesForLanguage = React.useCallback(
    async (
      lang: VideoVoiceLanguage,
      gender: VideoVoiceGender = voiceGender,
    ): Promise<number> => {
      const langName = getVideoLanguageOption(lang).label;
      const persona = getStudioPersonaLabel(lang, gender);
      let loadedCount = 0;

      for (let i = 0; i < PRESENTATION_VIDEO_SCENES.length; i += 1) {
        const sc = PRESENTATION_VIDEO_SCENES[i];
        setPreparingProgress({
          done: i,
          total: PRESENTATION_VIDEO_SCENES.length,
          label: `Preparing Part ${i + 1}/${PRESENTATION_VIDEO_SCENES.length} (${langName} · ${persona})...`,
        });
        const buf = await fetchSceneVoiceBuffer(sc.id, lang, gender);
        if (buf) loadedCount += 1;
      }

      setPreparingProgress(null);
      return loadedCount;
    },
    [voiceGender, fetchSceneVoiceBuffer],
  );

  const playVoiceoverForSlot = React.useCallback(
    async (
      slot: DynamicVideoSceneSlot,
      lang: VideoVoiceLanguage,
      offsetWithinVoiceSec = 0,
      gender: VideoVoiceGender = voiceGender,
    ) => {
      if (!voiceEnabled) return;
      const reqId = ++voiceRequestSeqRef.current;
      stopBrowserSpeech();
      getAudioEngine().stopVoiceBuffer();

      const cacheKey = `${gender}:${lang}:${slot.scene.id}`;
      const cached = voiceBufferCacheRef.current.get(cacheKey);

      if (cached) {
        awaitingVoiceSceneIdRef.current = null;
        setBufferingNotice(null);
        setVoiceStatus('studio');
        recordMeasuredDuration(lang, gender, slot.scene.id, cached.duration);
        getAudioEngine().playVoiceBuffer(cached, offsetWithinVoiceSec);
      } else {
        // Hold the scene clock cleanly while Studio Voiceover loads so the narration never starts late or gets cut off!
        awaitingVoiceSceneIdRef.current = slot.scene.id;
        setVoiceStatus('loading');
        setBufferingNotice(`Loading Part 0${slot.partNumber} Studio Voice...`);

        const decoded = await fetchSceneVoiceBuffer(slot.scene.id, lang, gender);
        if (voiceRequestSeqRef.current !== reqId) return; // Stale request

        awaitingVoiceSceneIdRef.current = null;
        setBufferingNotice(null);

        if (decoded) {
          // Re-anchor playhead to exact start of this updated slot + leadIn so voice & visuals start in 1:1 sync
          const updatedSlot = timelineRef.current.slots[slot.partNumber - 1];
          if (updatedSlot && offsetWithinVoiceSec <= 0.25) {
            timeRef.current = updatedSlot.startSec + updatedSlot.leadInSec;
            setCurrentTime(timeRef.current);
          }
          setVoiceStatus('studio');
          getAudioEngine().playVoiceBuffer(decoded, offsetWithinVoiceSec);
        } else {
          speakWithBrowserFallback(slot.scene, lang);
        }
      }

      // Gently pre-warm the next part using the exact same locked gender voice
      const nextScene = PRESENTATION_VIDEO_SCENES[slot.partNumber];
      if (nextScene && activePartOnlyRef.current === null) {
        void fetchSceneVoiceBuffer(nextScene.id, lang, gender);
      }
    },
    [
      voiceGender,
      voiceEnabled,
      stopBrowserSpeech,
      getAudioEngine,
      setBufferingNotice,
      recordMeasuredDuration,
      fetchSceneVoiceBuffer,
      speakWithBrowserFallback,
    ],
  );

  // Paint frame whenever paused time, timeline, language, captions, or orientation change
  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderVideoFrame(
      ctx,
      currentTime,
      timeline,
      videoLang,
      captionsEnabled,
      orientation,
      isPlaying,
      voiceBufferingLabel,
      activePartIndexOnly,
    );
  }, [
    currentTime,
    timeline,
    videoLang,
    captionsEnabled,
    orientation,
    isPlaying,
    voiceBufferingLabel,
    activePartIndexOnly,
  ]);

  // Sync mute controls
  React.useEffect(() => {
    audioRef.current?.setMusicMuted(!musicEnabled);
  }, [musicEnabled]);

  React.useEffect(() => {
    audioRef.current?.setVoiceMuted(!voiceEnabled);
    if (!voiceEnabled) {
      awaitingVoiceSceneIdRef.current = null;
      setBufferingNotice(null);
      stopBrowserSpeech();
    }
  }, [voiceEnabled, stopBrowserSpeech, setBufferingNotice]);

  // Sync native browser fullscreen exit + Escape key
  React.useEffect(() => {
    const handleFsChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        e.stopPropagation();
        setIsFullscreen(false);
        if (document.fullscreenElement) {
          void document.exitFullscreen().catch(() => {});
        }
      }
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isFullscreen]);

  // Cleanup on unmount
  React.useEffect(() => {
    return () => {
      batchAbortRef.current = true;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      stopBrowserSpeech();
      audioRef.current?.dispose();
      audioRef.current = null;
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (document.fullscreenElement) {
        void document.exitFullscreen().catch(() => {});
      }
    };
  }, [stopBrowserSpeech]);

  const finishRecordingIfActive = React.useCallback(() => {
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        setIsRecording(false);
        setRecordingModeLabel(null);
      }
    }
  }, []);

  // Zero-Truncation Audio-Synchronized Playback Loop
  React.useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      lastFrameTsRef.current = null;
      awaitingVoiceSceneIdRef.current = null;
      setBufferingNotice(null);
      audioRef.current?.stopAll();
      stopBrowserSpeech();
      return;
    }

    const audio = getAudioEngine();
    audio.setMusicMuted(!musicEnabled);
    audio.setVoiceMuted(!voiceEnabled);
    void audio.unlockAudio().then((unlocked) => {
      setAudioNeedsUnlock(!unlocked && (musicEnabled || voiceEnabled));
      if (unlocked) {
        audio.startMusic();
      }
    });
    audio.startMusic();

    const initialFrame = resolveDynamicVideoSceneAtTime(timeRef.current, timelineRef.current);
    const initialKey = `${voiceGender}:${videoLang}:${initialFrame.scene.id}`;
    lastSpokenSceneKeyRef.current = initialKey;
    const initialVoiceOffset = Math.max(0, initialFrame.sceneElapsedSec - initialFrame.slot.leadInSec);
    void playVoiceoverForSlot(initialFrame.slot, videoLang, initialVoiceOffset, voiceGender);

    let lastReactSync = 0;

    const tick = (ts: number) => {
      if (lastFrameTsRef.current === null) {
        lastFrameTsRef.current = ts;
      }
      const dtSec = Math.min(0.25, Math.max(0, (ts - lastFrameTsRef.current) / 1000));
      lastFrameTsRef.current = ts;

      const curTimeline = timelineRef.current;
      const partOnlyIdx = activePartOnlyRef.current;
      const endBoundarySec =
        partOnlyIdx !== null
          ? (curTimeline.slots[partOnlyIdx]?.endSec ?? curTimeline.totalDurationSec)
          : curTimeline.totalDurationSec;

      const beforeFrame = resolveDynamicVideoSceneAtTime(timeRef.current, curTimeline);
      let nextTime = timeRef.current;

      // 1. If we are waiting for this Part's Studio AI Voiceover WAV to finish downloading/decoding,
      // gently animate the intro without advancing past lead-in so ZERO seconds of audio are ever lost.
      if (voiceEnabled && awaitingVoiceSceneIdRef.current === beforeFrame.scene.id) {
        const holdAt = beforeFrame.slot.startSec + Math.min(0.2, beforeFrame.slot.leadInSec);
        nextTime = Math.min(holdAt, timeRef.current + dtSec * 0.25);
      } else {
        const proposed = Math.min(endBoundarySec, timeRef.current + dtSec);

        // 2. Hard Zero-Truncation Guard: NEVER cross into the next part (or stop a part) while Studio Voiceover is still speaking!
        const slotEndGuard = beforeFrame.slot.endSec - 0.28;
        if (voiceEnabled && audio.isVoicePlaying() && proposed >= slotEndGuard) {
          nextTime = Math.max(timeRef.current, slotEndGuard);
        } else {
          nextTime = proposed;
        }
      }

      timeRef.current = nextTime;

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        renderVideoFrame(
          ctx,
          nextTime,
          curTimeline,
          videoLang,
          captionsEnabled,
          orientation,
          true,
          voiceBufferingLabelRef.current,
          partOnlyIdx,
        );
      }

      // Trigger next Part voiceover cleanly only after previous Part's voice has completed
      if (nextTime < endBoundarySec - 0.02) {
        const nextFrame = resolveDynamicVideoSceneAtTime(nextTime, curTimeline);
        const nextSceneKey = `${voiceGender}:${videoLang}:${nextFrame.scene.id}`;
        if (nextSceneKey !== lastSpokenSceneKeyRef.current) {
          lastSpokenSceneKeyRef.current = nextSceneKey;
          audio.triggerSceneChime(nextFrame.sceneIndexZeroBased);
          void playVoiceoverForSlot(nextFrame.slot, videoLang, 0, voiceGender);
        }
      }

      if (ts - lastReactSync > 80 || nextTime >= endBoundarySec) {
        lastReactSync = ts;
        setCurrentTime(nextTime);
      }

      // Stop cleanly only when playhead reaches boundary AND active voiceover has finished 100%
      if (nextTime >= endBoundarySec && (!voiceEnabled || !audio.isVoicePlaying())) {
        setIsPlaying(false);
        finishRecordingIfActive();
        return;
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [
    isPlaying,
    videoLang,
    voiceGender,
    captionsEnabled,
    orientation,
    musicEnabled,
    voiceEnabled,
    getAudioEngine,
    playVoiceoverForSlot,
    stopBrowserSpeech,
    setBufferingNotice,
    finishRecordingIfActive,
  ]);

  // Autoplay Video + Voice + Music whenever the player enters the user's viewport
  React.useEffect(() => {
    if (suppressAutoplay) {
      if (!isRecording && !isBatchExportingParts) {
        setIsPlaying(false);
      }
      return;
    }
    if (!autoPlayOnVisible) return;

    const el = playerContainerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      if (!userManuallyPausedRef.current && !isRecording && !isBatchExportingParts) {
        setIsPlaying(true);
      }
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const visible = entry.isIntersecting && entry.intersectionRatio >= 0.25;
        isPlayerInViewRef.current = visible;

        if (visible) {
          if (!userManuallyPausedRef.current && !isRecording && !isBatchExportingParts) {
            const curTl = timelineRef.current;
            if (timeRef.current >= curTl.totalDurationSec - 0.15) {
              timeRef.current = 0;
              setCurrentTime(0);
              lastSpokenSceneKeyRef.current = null;
            }
            setIsPlaying(true);
          }
        } else if (!isFullscreen && !isRecording && !isBatchExportingParts) {
          // Auto-pause cleanly when user scrolls down to read Slides or portfolio below
          setIsPlaying(false);
        }
      },
      { threshold: [0, 0.25, 0.5] },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [autoPlayOnVisible, suppressAutoplay, isFullscreen, isRecording, isBatchExportingParts]);

  // If the browser's autoplay policy initially suspended AudioContext on cold load,
  // unlock Voice + Music instantaneously on the user's very first pointer/key gesture!
  const handleUnlockAudioGesture = React.useCallback(async () => {
    const audio = getAudioEngine();
    const unlocked = await audio.unlockAudio();
    if (!unlocked) return;
    setAudioNeedsUnlock(false);
    audio.setMusicMuted(!musicEnabled);
    audio.setVoiceMuted(!voiceEnabled);
    if (isPlaying) {
      audio.startMusic();
      const curFrame = resolveDynamicVideoSceneAtTime(timeRef.current, timelineRef.current);
      // Restart active part cleanly from its start if user tapped early so zero words are missed
      if (voiceEnabled && curFrame.sceneElapsedSec < curFrame.slot.durationSec * 0.45) {
        timeRef.current = curFrame.slot.startSec + curFrame.slot.leadInSec;
        setCurrentTime(timeRef.current);
        lastSpokenSceneKeyRef.current = `${voiceGender}:${videoLang}:${curFrame.scene.id}`;
        void playVoiceoverForSlot(curFrame.slot, videoLang, 0, voiceGender);
      } else if (voiceEnabled && !audio.isVoicePlaying()) {
        const voiceOffset = Math.max(0, curFrame.sceneElapsedSec - curFrame.slot.leadInSec);
        void playVoiceoverForSlot(curFrame.slot, videoLang, voiceOffset, voiceGender);
      }
    }
  }, [
    getAudioEngine,
    isPlaying,
    musicEnabled,
    voiceEnabled,
    videoLang,
    voiceGender,
    playVoiceoverForSlot,
  ]);

  React.useEffect(() => {
    if (!audioNeedsUnlock || !isPlaying) return;
    const onFirstGesture = () => {
      void handleUnlockAudioGesture();
    };
    window.addEventListener('pointerdown', onFirstGesture, { once: true, capture: true });
    window.addEventListener('touchstart', onFirstGesture, { once: true, capture: true });
    window.addEventListener('keydown', onFirstGesture, { once: true, capture: true });
    return () => {
      window.removeEventListener('pointerdown', onFirstGesture, true);
      window.removeEventListener('touchstart', onFirstGesture, true);
      window.removeEventListener('keydown', onFirstGesture, true);
    };
  }, [audioNeedsUnlock, isPlaying, handleUnlockAudioGesture]);

  const handleLanguageChange = (nextLang: VideoVoiceLanguage) => {
    const nextBucket = `${voiceGender}:${nextLang}`;
    const nextTimeline = buildDynamicVideoTimeline(voiceDurationsRef.current[nextBucket], nextLang);
    timelineRef.current = nextTimeline;
    const currentPartIdx = resolveDynamicVideoSceneAtTime(timeRef.current, timeline).sceneIndexZeroBased;
    const alignedStart = nextTimeline.slots[currentPartIdx]?.startSec ?? 0;

    setVideoLang(nextLang);
    setRegionSynced(false);
    lastSpokenSceneKeyRef.current = null;
    awaitingVoiceSceneIdRef.current = null;
    timeRef.current = alignedStart;
    setCurrentTime(alignedStart);

    if (isPlaying) {
      const targetSlot = nextTimeline.slots[currentPartIdx];
      if (targetSlot) {
        lastSpokenSceneKeyRef.current = `${voiceGender}:${nextLang}:${targetSlot.scene.id}`;
        void playVoiceoverForSlot(targetSlot, nextLang, 0, voiceGender);
      }
    }
  };

  const handleVoiceGenderChange = (nextGender: VideoVoiceGender) => {
    if (nextGender === voiceGender) return;
    const nextBucket = `${nextGender}:${videoLang}`;
    const nextTimeline = buildDynamicVideoTimeline(
      voiceDurationsRef.current[nextBucket],
      videoLang,
    );
    timelineRef.current = nextTimeline;
    const currentPartIdx = resolveDynamicVideoSceneAtTime(timeRef.current, timeline).sceneIndexZeroBased;
    const alignedStart = nextTimeline.slots[currentPartIdx]?.startSec ?? 0;

    setVoiceGender(nextGender);
    lastSpokenSceneKeyRef.current = null;
    awaitingVoiceSceneIdRef.current = null;
    timeRef.current = alignedStart;
    setCurrentTime(alignedStart);

    if (isPlaying) {
      const targetSlot = nextTimeline.slots[currentPartIdx];
      if (targetSlot) {
        lastSpokenSceneKeyRef.current = `${nextGender}:${videoLang}:${targetSlot.scene.id}`;
        void playVoiceoverForSlot(targetSlot, videoLang, 0, nextGender);
      }
    }
  };

  const handleTogglePlay = () => {
    if (isPlaying) {
      userManuallyPausedRef.current = true;
      setIsPlaying(false);
      return;
    }
    userManuallyPausedRef.current = false;
    void getAudioEngine().unlockAudio().then((ok) => {
      if (ok) setAudioNeedsUnlock(false);
    });
    const curTl = timelineRef.current;
    const partOnly = activePartOnlyRef.current;
    if (partOnly !== null) {
      const slot = curTl.slots[partOnly];
      if (slot && (timeRef.current < slot.startSec || timeRef.current >= slot.endSec - 0.15)) {
        timeRef.current = slot.startSec;
        setCurrentTime(slot.startSec);
      }
    } else if (timeRef.current >= curTl.totalDurationSec - 0.15) {
      timeRef.current = 0;
      setCurrentTime(0);
    }
    setExportNotice(null);
    setIsPlaying(true);
  };

  const handlePlayFullVideoFromStart = () => {
    userManuallyPausedRef.current = false;
    void getAudioEngine().unlockAudio().then((ok) => {
      if (ok) setAudioNeedsUnlock(false);
    });
    activePartOnlyRef.current = null;
    setActivePartIndexOnly(null);
    timeRef.current = 0;
    setCurrentTime(0);
    lastSpokenSceneKeyRef.current = null;
    setExportNotice(null);
    setIsPlaying(true);
  };

  const handlePlaySinglePart = (partIndexZeroBased: number) => {
    const slot = timelineRef.current.slots[partIndexZeroBased];
    if (!slot) return;
    userManuallyPausedRef.current = false;
    void getAudioEngine().unlockAudio().then((ok) => {
      if (ok) setAudioNeedsUnlock(false);
    });
    activePartOnlyRef.current = partIndexZeroBased;
    setActivePartIndexOnly(partIndexZeroBased);
    timeRef.current = slot.startSec;
    setCurrentTime(slot.startSec);
    lastSpokenSceneKeyRef.current = null;
    setExportNotice(
      `Playing Part ${slot.partNumber}/8 (${getSceneText(slot.scene, videoLang).headline}) with complete ${activeLangOption.label} voiceover.`,
    );
    if (isPlaying) {
      lastSpokenSceneKeyRef.current = `${voiceGender}:${videoLang}:${slot.scene.id}`;
      getAudioEngine().triggerSceneChime(partIndexZeroBased);
      void playVoiceoverForSlot(slot, videoLang, 0, voiceGender);
    } else {
      setIsPlaying(true);
    }
  };

  const handleRestart = () => {
    userManuallyPausedRef.current = false;
    void getAudioEngine().unlockAudio().then((ok) => {
      if (ok) setAudioNeedsUnlock(false);
    });
    const partOnly = activePartOnlyRef.current;
    const startSec = partOnly !== null ? (timelineRef.current.slots[partOnly]?.startSec ?? 0) : 0;
    timeRef.current = startSec;
    setCurrentTime(startSec);
    lastSpokenSceneKeyRef.current = null;
    setExportNotice(null);
    setIsPlaying(true);
  };

  const handleScrub = (val: number) => {
    const curTl = timelineRef.current;
    const partOnly = activePartOnlyRef.current;
    const minVal = partOnly !== null ? (curTl.slots[partOnly]?.startSec ?? 0) : 0;
    const maxVal =
      partOnly !== null ? (curTl.slots[partOnly]?.endSec ?? curTl.totalDurationSec) : curTl.totalDurationSec;
    const clamped = Math.max(minVal, Math.min(maxVal, val));
    timeRef.current = clamped;
    setCurrentTime(clamped);
    const fr = resolveDynamicVideoSceneAtTime(clamped, curTl);
    const key = `${voiceGender}:${videoLang}:${fr.scene.id}`;
    if (key !== lastSpokenSceneKeyRef.current) {
      lastSpokenSceneKeyRef.current = key;
      if (isPlaying) {
        const offset = Math.max(0, fr.sceneElapsedSec - fr.slot.leadInSec);
        void playVoiceoverForSlot(fr.slot, videoLang, offset, voiceGender);
      }
    }
  };

  const handlePrepareAllVoicesClick = async () => {
    if (preparingProgress || isRecording || isBatchExportingParts) return;
    setIsPlaying(false);
    setExportNotice(null);
    const loaded = await prepareAllVoicesForLanguage(videoLang, voiceGender);
    const updatedTotal = timelineRef.current.totalDurationSec;
    setExportNotice(
      `Complete ${activeLangOption.label} · ${activePersonaLabel} single-presenter voiceover ready (${loaded}/${PRESENTATION_VIDEO_SCENES.length} parts · ${formatVideoClock(updatedTotal)}). Zero voice mixing!`,
    );
  };

  const handleEnterFullscreenWithOrientation = (nextOrientation: VideoOrientation) => {
    setOrientation(nextOrientation);
    setIsFullscreen(true);
    const el = playerContainerRef.current;
    if (el && typeof el.requestFullscreen === 'function' && !document.fullscreenElement) {
      void el.requestFullscreen().catch(() => {
        // Cinema fixed-inset fallback remains active seamlessly inside iframes
      });
    }
    try {
      const screenOrientation = screen.orientation as unknown as {
        lock?: (o: string) => Promise<void>;
      };
      if (screenOrientation && typeof screenOrientation.lock === 'function') {
        void screenOrientation
          .lock(nextOrientation === 'horizontal' ? 'landscape' : 'portrait')
          .catch(() => {});
      }
    } catch {
      // Orientation lock is optional on desktop
    }
  };

  const handleExitFullscreen = () => {
    setIsFullscreen(false);
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    }
    try {
      const screenOrientation = screen.orientation as unknown as { unlock?: () => void };
      if (screenOrientation && typeof screenOrientation.unlock === 'function') {
        screenOrientation.unlock();
      }
    } catch {
      // ignore
    }
  };

  /**
   * Records either the Full Complete Video (partIndex = null) OR a single Part (partIndex = 0..7)
   * after guaranteeing its Studio AI Voiceover WAV(s) are 100% fetched & decoded first.
   */
  const recordVideoScope = React.useCallback(
    async (partIndexZeroBased: number | null): Promise<boolean> => {
      const canvas = canvasRef.current;
      if (
        !canvas ||
        typeof canvas.captureStream !== 'function' ||
        typeof MediaRecorder === 'undefined'
      ) {
        setExportNotice(
          'Direct WebM recording is unavailable in this browser. Play the complete explainer live or use Download Slides.',
        );
        return false;
      }

      setIsPlaying(false);
      await new Promise((r) => setTimeout(r, 80));

      // Step 1: Ensure single-presenter Studio Voiceover(s) are 100% loaded & measured BEFORE recording starts!
      if (voiceEnabled) {
        if (partIndexZeroBased === null) {
          await prepareAllVoicesForLanguage(videoLang, voiceGender);
        } else {
          const targetScene = PRESENTATION_VIDEO_SCENES[partIndexZeroBased];
          if (targetScene) {
            setPreparingProgress({
              done: 0,
              total: 1,
              label: `Preparing Part ${partIndexZeroBased + 1} (${activeLangOption.label} · ${activePersonaLabel})...`,
            });
            await fetchSceneVoiceBuffer(targetScene.id, videoLang, voiceGender);
            setPreparingProgress(null);
          }
        }
      }

      const freshTimeline = timelineRef.current;
      const targetSlot =
        partIndexZeroBased !== null ? freshTimeline.slots[partIndexZeroBased] : null;
      const startSec = targetSlot ? targetSlot.startSec : 0;
      const durationSec = targetSlot ? targetSlot.durationSec : freshTimeline.totalDurationSec;
      const fileSlug = targetSlot
        ? `Smart-Investment-Part-0${targetSlot.partNumber}-${targetSlot.scene.id}-${videoLang}-${voiceGender}-${orientation}.webm`
        : `Smart-Investment-Complete-Explainer-${videoLang}-${voiceGender}-${orientation}.webm`;
      const humanScope = targetSlot
        ? `Part ${targetSlot.partNumber}/8`
        : `Full Complete Explainer (Parts 1–8)`;

      return new Promise<boolean>((resolve) => {
        try {
          const videoStream = canvas.captureStream(30);
          const audio = getAudioEngine();
          audio.setMusicMuted(!musicEnabled);
          audio.setVoiceMuted(!voiceEnabled);
          const audioStream = audio.getRecordingStream();

          const combinedTracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
          if (audioStream) {
            combinedTracks.push(...audioStream.getAudioTracks());
          }
          const combinedStream = new MediaStream(combinedTracks);

          const mimeCandidates = [
            'video/webm;codecs=vp9,opus',
            'video/webm;codecs=vp8,opus',
            'video/webm',
          ];
          const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? '';

          const recorder = mimeType
            ? new MediaRecorder(combinedStream, { mimeType, videoBitsPerSecond: 3_500_000 })
            : new MediaRecorder(combinedStream);

          recordedChunksRef.current = [];
          recorder.ondataavailable = (ev) => {
            if (ev.data && ev.data.size > 0) {
              recordedChunksRef.current.push(ev.data);
            }
          };

          recordStopResolverRef.current = () => resolve(true);
          recorder.onstop = () => {
            setIsRecording(false);
            setRecordingModeLabel(null);
            const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
            if (blob.size > 0) {
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = fileSlug;
              document.body.appendChild(a);
              a.click();
              document.body.removeChild(a);
              URL.revokeObjectURL(url);
              setExportNotice(
                `Downloaded ${humanScope} (${formatVideoClock(durationSec)} · ${activeLangOption.label} complete voiceover + music · ${orientation === 'vertical' ? '9:16 Vertical' : '16:9 Horizontal'}).`,
              );
            }
            const done = recordStopResolverRef.current;
            recordStopResolverRef.current = null;
            done?.();
          };

          recorderRef.current = recorder;
          activePartOnlyRef.current = partIndexZeroBased;
          setActivePartIndexOnly(partIndexZeroBased);
          timeRef.current = startSec;
          setCurrentTime(startSec);
          lastSpokenSceneKeyRef.current = null;

          setIsRecording(true);
          setRecordingModeLabel(humanScope);
          setExportNotice(
            `Recording ${humanScope} (${formatVideoClock(durationSec)}) with 100% complete ${activeLangOption.label} voiceover + music... Auto-downloads when finished.`,
          );
          recorder.start(250);
          setIsPlaying(true);
        } catch {
          setPreparingProgress(null);
          setIsRecording(false);
          setRecordingModeLabel(null);
          setExportNotice(
            'Unable to start WebM recording in this browser — play the complete explainer directly here.',
          );
          resolve(false);
        }
      });
    },
    [
      voiceEnabled,
      prepareAllVoicesForLanguage,
      videoLang,
      voiceGender,
      activeLangOption.label,
      activePersonaLabel,
      fetchSceneVoiceBuffer,
      orientation,
      getAudioEngine,
      musicEnabled,
    ],
  );

  const handleRecordFullVideo = async () => {
    if (isRecording || isBatchExportingParts) {
      batchAbortRef.current = true;
      finishRecordingIfActive();
      setIsPlaying(false);
      setIsBatchExportingParts(false);
      return;
    }
    await recordVideoScope(null);
  };

  const handleDownloadSinglePart = async (partIndexZeroBased: number) => {
    if (isRecording || preparingProgress || isBatchExportingParts) return;
    await recordVideoScope(partIndexZeroBased);
  };

  const handleDownloadAllPartsSequentially = async () => {
    if (isBatchExportingParts) {
      batchAbortRef.current = true;
      finishRecordingIfActive();
      setIsPlaying(false);
      setIsBatchExportingParts(false);
      setExportNotice('Stopped sequential Part 1–8 export.');
      return;
    }
    if (isRecording || preparingProgress) return;

    batchAbortRef.current = false;
    setIsBatchExportingParts(true);
    await prepareAllVoicesForLanguage(videoLang, voiceGender);

    for (let i = 0; i < PRESENTATION_VIDEO_SCENES.length; i += 1) {
      if (batchAbortRef.current) break;
      const ok = await recordVideoScope(i);
      if (!ok || batchAbortRef.current) break;
      await new Promise((r) => setTimeout(r, 450));
    }

    setIsBatchExportingParts(false);
    if (!batchAbortRef.current) {
      setExportNotice(
        `All 8 explainer clips (Part 1 through Part 8) downloaded with 100% complete ${activeLangOption.label} voiceover!`,
      );
    }
  };

  const sliderMin = activePartIndexOnly !== null ? activeSlot.startSec : 0;
  const sliderMax =
    activePartIndexOnly !== null ? activeSlot.endSec : timeline.totalDurationSec;
  const displayElapsed =
    activePartIndexOnly !== null ? Math.max(0, currentTime - activeSlot.startSec) : currentTime;
  const displayTotal =
    activePartIndexOnly !== null ? activeSlot.durationSec : timeline.totalDurationSec;

  return (
    <div data-testid="presentation-video-studio" className="space-y-3.5">
      {/* Compact Royal Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
              Platform Explainer Video
            </h2>
            <InfoGuideButton
              title="Auto-Play Platform Explainer"
              summary="Continuous video, background music, and studio narration run automatically across all slides. Switch language or fullscreen orientation anytime."
              points={[
                `Default language: ${getVideoLanguageOption(resolveDefaultVideoLanguageForCountry(preferredCountry)).label}.`,
                'Toggle Horizontal 16:9 or Vertical 9:16 fullscreen view.',
              ]}
            />
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Auto-playing video, music &amp; narration · {formatVideoClock(timeline.totalDurationSec)}
          </p>
        </div>

        {/* Clean Language & Orientation Controls */}
        <div className="flex flex-wrap items-center gap-2 max-w-full">
          <div className="inline-flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
            <label htmlFor="video-voice-language-select" className="sr-only">
              Language
            </label>
            <select
              id="video-voice-language-select"
              data-testid="video-language-select"
              value={videoLang}
              onChange={(e) => handleLanguageChange(e.target.value as VideoVoiceLanguage)}
              className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#090F1E] text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500 max-w-[190px]"
            >
              {VIDEO_LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.nativeLabel}
                </option>
              ))}
            </select>
          </div>

          <div
            role="group"
            aria-label="Video orientation"
            className="inline-flex items-center p-0.5 rounded-lg bg-slate-200/80 dark:bg-slate-900 border border-slate-300/60 dark:border-slate-700"
          >
            <button
              type="button"
              data-testid="video-orient-horizontal"
              onClick={() => setOrientation('horizontal')}
              className={`px-2 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                orientation === 'horizontal'
                  ? 'bg-white dark:bg-amber-500 text-slate-900 dark:text-slate-950 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>16:9</span>
            </button>
            <button
              type="button"
              data-testid="video-orient-vertical"
              onClick={() => setOrientation('vertical')}
              className={`px-2 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                orientation === 'vertical'
                  ? 'bg-white dark:bg-amber-500 text-slate-900 dark:text-slate-950 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>9:16</span>
            </button>
          </div>
        </div>
      </div>

      {exportNotice && (
        <div
          data-testid="video-export-notice"
          className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2"
        >
          <Film className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>{exportNotice}</span>
        </div>
      )}

      {/* HD Animated Canvas Player Container (Supports Fullscreen Horizontal & Vertical Cinema Mode) */}
      <div
        ref={playerContainerRef}
        data-testid="video-player-container"
        data-fullscreen={isFullscreen ? 'true' : 'false'}
        data-orientation={orientation}
        data-total-duration={timeline.totalDurationSec}
        data-ready-voices={readyVoiceCount}
        data-voice-gender={voiceGender}
        data-voice-id={activeVoiceId}
        data-autoplay={autoPlayOnVisible ? 'true' : 'false'}
        data-audio-state={audioNeedsUnlock ? 'tap-to-unlock' : 'unlocked'}
        onContextMenu={(e) => e.preventDefault()}
        className={
          isFullscreen
            ? 'fixed inset-0 z-[70] bg-black flex flex-col justify-between select-none'
            : `${orientation === 'vertical' ? 'max-w-sm' : 'max-w-4xl'} mx-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-950 overflow-hidden shadow-xl select-none`
        }
      >
        {/* Fullscreen Top Overlay Bar */}
        {isFullscreen && (
          <div className="px-4 py-2.5 bg-slate-950/90 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
              <Film className="w-4 h-4" />
              <span>
                Explainer · {activeLangOption.nativeLabel} ·{' '}
                {orientation === 'vertical' ? '9:16' : '16:9'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <select
                aria-label="Fullscreen language"
                value={videoLang}
                onChange={(e) => handleLanguageChange(e.target.value as VideoVoiceLanguage)}
                className="h-8 px-2 rounded-lg border border-slate-700 bg-slate-900 text-xs font-semibold text-slate-100"
              >
                {VIDEO_LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.nativeLabel}
                  </option>
                ))}
              </select>

              <button
                type="button"
                data-testid="video-fs-switch-horizontal"
                onClick={() => handleEnterFullscreenWithOrientation('horizontal')}
                className={`h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 ${
                  orientation === 'horizontal'
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>16:9</span>
              </button>

              <button
                type="button"
                data-testid="video-fs-switch-vertical"
                onClick={() => handleEnterFullscreenWithOrientation('vertical')}
                className={`h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 ${
                  orientation === 'vertical'
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>9:16</span>
              </button>

              <button
                type="button"
                data-testid="video-exit-fullscreen-btn"
                onClick={handleExitFullscreen}
                className="h-8 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Exit</span>
              </button>
            </div>
          </div>
        )}

        {/* Canvas Viewport */}
        <div
          className={
            isFullscreen
              ? 'relative flex-1 min-h-0 w-full flex items-center justify-center bg-black p-2 sm:p-4 overflow-hidden'
              : `relative w-full ${
                  orientation === 'vertical'
                    ? 'aspect-[9/16] max-h-[62vh]'
                    : 'aspect-video max-h-[50vh]'
                } bg-[#040814] flex items-center justify-center`
          }
        >
          <canvas
            ref={canvasRef}
            width={canvasW}
            height={canvasH}
            data-testid="presentation-video-canvas"
            data-scene-id={activeScene.id}
            data-part-number={activeSlot.partNumber}
            data-lang={videoLang}
            data-orientation={orientation}
            data-playing={isPlaying ? 'true' : 'false'}
            className={
              isFullscreen
                ? 'max-w-full max-h-full w-auto h-auto object-contain rounded-lg shadow-2xl'
                : 'w-full h-full block object-contain'
            }
          />

          {isPlaying && audioNeedsUnlock && (musicEnabled || voiceEnabled) && (
            <button
              type="button"
              data-testid="video-unlock-audio-btn"
              onClick={() => void handleUnlockAudioGesture()}
              className="absolute top-3 right-3 z-10 h-9 px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold shadow-lg inline-flex items-center gap-1.5 animate-pulse"
            >
              <Volume2 className="w-4 h-4 shrink-0" />
              <span>Tap for Sound</span>
            </button>
          )}

          {!isPlaying && currentTime === 0 && activePartIndexOnly === null && (
            <button
              type="button"
              onClick={handlePlayFullVideoFromStart}
              aria-label="Play presentation video"
              className="absolute inset-0 flex items-center justify-center bg-slate-950/35 hover:bg-slate-950/20 transition-colors group"
            >
              <span className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-amber-500 group-hover:scale-105 transition-transform flex items-center justify-center shadow-2xl text-slate-950">
                <Play className="w-7 h-7 sm:w-8 sm:h-8 ml-1 fill-current" />
              </span>
            </button>
          )}
        </div>

        {/* Clean Transport & Audio Controls Bar */}
        <div className="px-3.5 sm:px-5 py-3 bg-[#0B1222] border-t border-slate-800 space-y-2.5 shrink-0">
          <div className="flex items-center gap-3">
            <span
              data-testid="video-clock-display"
              className="text-xs font-mono-num font-bold text-slate-200 tabular-nums shrink-0 w-24"
            >
              {formatVideoClock(displayElapsed)} / {formatVideoClock(displayTotal)}
            </span>
            <input
              type="range"
              min={sliderMin}
              max={sliderMax}
              step={0.1}
              value={Math.max(sliderMin, Math.min(sliderMax, currentTime))}
              onChange={(e) => handleScrub(Number(e.target.value))}
              aria-label="Video timeline scrubber"
              className="flex-1 accent-amber-500 h-1.5 bg-slate-700 rounded-lg cursor-pointer"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="video-play-pause-btn"
                onClick={handleTogglePlay}
                className="h-9 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-3.5 h-3.5 fill-current" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Play</span>
                  </>
                )}
              </button>

              <button
                type="button"
                data-testid="video-restart-btn"
                onClick={handleRestart}
                className="h-9 px-3 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Restart</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                data-testid="video-toggle-voice-btn"
                onClick={() => {
                  const nextOn = !(voiceEnabled || musicEnabled);
                  setVoiceEnabled(nextOn);
                  setMusicEnabled(nextOn);
                }}
                aria-pressed={voiceEnabled || musicEnabled}
                className={`h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  voiceEnabled || musicEnabled
                    ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                    : 'border-slate-700 bg-slate-900 text-slate-400'
                }`}
              >
                {voiceEnabled || musicEnabled ? (
                  <Volume2 className="w-3.5 h-3.5" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5" />
                )}
                <span>{voiceEnabled || musicEnabled ? 'Audio ON' : 'Muted'}</span>
              </button>

              <button
                type="button"
                data-testid="video-toggle-captions-btn"
                onClick={() => setCaptionsEnabled((prev) => !prev)}
                aria-pressed={captionsEnabled}
                className={`h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  captionsEnabled
                    ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                    : 'border-slate-700 bg-slate-900 text-slate-400'
                }`}
              >
                <Captions className="w-3.5 h-3.5" />
                <span>Subtitles</span>
              </button>

              {!isFullscreen && (
                <button
                  type="button"
                  data-testid="video-fullscreen-toggle-btn"
                  onClick={() => handleEnterFullscreenWithOrientation(orientation)}
                  aria-label="Enter fullscreen video player"
                  className="h-8 px-2.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Fullscreen</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
