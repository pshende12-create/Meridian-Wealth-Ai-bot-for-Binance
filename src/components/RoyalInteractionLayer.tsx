import React from 'react';

/**
 * Global royal tactile interaction layer:
 * 1. Delicate champagne-gold ripple wave on interactive button / link / tab clicks & taps.
 * 2. Smooth pointer-tracking metallic sheen (`--royal-x`, `--royal-y`) on luxury cards during hover or drag.
 * 3. Lightweight compositor-only transforms, zero layout shifts, respects `prefers-reduced-motion`.
 */
export const RoyalInteractionLayer: React.FC = () => {
  React.useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const prefersReducedMotion = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (prefersReducedMotion) return;

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const interactive = target.closest(
        'button, a, [role="tab"], input[type="range"], .royal-surface'
      ) as HTMLElement | null;
      if (!interactive) return;
      if (interactive instanceof HTMLButtonElement && interactive.disabled) return;

      // Spawn a subtle, fast golden tap ring at pointer coordinates
      const ripple = document.createElement('span');
      ripple.className = 'royal-tap-ripple';
      ripple.style.left = `${e.clientX}px`;
      ripple.style.top = `${e.clientY}px`;
      document.body.appendChild(ripple);
      window.setTimeout(() => {
        ripple.remove();
      }, 460);
    };

    let rafId = 0;
    let lastCard: HTMLElement | null = null;
    let lastX = 0;
    let lastY = 0;

    const handlePointerMove = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      const card = target?.closest(
        '.gem-gold-section, .gem-sapphire-section, .gem-emerald-section, .gem-ruby-section, .royal-surface'
      ) as HTMLElement | null;
      if (!card) return;
      lastCard = card;
      lastX = e.clientX;
      lastY = e.clientY;
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        if (!lastCard) return;
        const rect = lastCard.getBoundingClientRect();
        const relX = Math.max(0, Math.min(100, ((lastX - rect.left) / Math.max(1, rect.width)) * 100));
        const relY = Math.max(0, Math.min(100, ((lastY - rect.top) / Math.max(1, rect.height)) * 100));
        lastCard.style.setProperty('--royal-x', `${relX.toFixed(1)}%`);
        lastCard.style.setProperty('--royal-y', `${relY.toFixed(1)}%`);
      });
    };

    document.addEventListener('pointerdown', handlePointerDown, { passive: true });
    document.addEventListener('pointermove', handlePointerMove, { passive: true });

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('pointermove', handlePointerMove);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return null;
};
