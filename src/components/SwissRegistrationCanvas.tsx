import { useEffect, useRef } from 'react';

/**
 * Swiss Registration-Mark Drafting Canvas
 * Subtle cursor-reactive architectural grid & printer registration crosshairs.
 * Strictly GPU-composited (transform: translate3d), zero particles/neon slop,
 * and disabled gracefully when prefers-reduced-motion is active.
 */
export function SwissRegistrationCanvas() {
  const layerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = layerRef.current;
    if (!el) return;

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) return;

    let rafId = 0;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;

    const onMove = (event: PointerEvent) => {
      const nx = event.clientX / Math.max(window.innerWidth, 1) - 0.5;
      const ny = event.clientY / Math.max(window.innerHeight, 1) - 0.5;
      targetX = nx * -7;
      targetY = ny * -5;
      if (!rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const tick = () => {
      rafId = 0;
      currentX += (targetX - currentX) * 0.14;
      currentY += (targetY - currentY) * 0.14;
      el.style.transform = `translate3d(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px, 0)`;
      if (Math.abs(targetX - currentX) > 0.05 || Math.abs(targetY - currentY) > 0.05) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="no-print pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      <div
        ref={layerRef}
        className="absolute -inset-4 will-change-transform"
        style={{
          backgroundImage:
            'linear-gradient(to right, var(--stage-grid) 1px, transparent 1px), linear-gradient(to bottom, var(--stage-grid) 1px, transparent 1px)',
          backgroundSize: '72px 72px',
          opacity: 0.6,
        }}
      />
      {/* Corner Printmaker Registration Crosshairs */}
      <svg
        className="absolute top-[68px] left-3 h-5 w-5 opacity-45"
        viewBox="0 0 24 24"
        fill="none"
        stroke="var(--border-rule)"
        strokeWidth="1.25"
      >
        <circle cx="12" cy="12" r="5" />
        <line x1="12" y1="1" x2="12" y2="23" />
        <line x1="1" y1="12" x2="23" y2="12" />
      </svg>
      <svg
        className="absolute top-[68px] right-3 h-5 w-5 opacity-45"
        viewBox="0 0 24 24"
        fill="none"
        stroke="var(--border-rule)"
        strokeWidth="1.25"
      >
        <circle cx="12" cy="12" r="5" />
        <line x1="12" y1="1" x2="12" y2="23" />
        <line x1="1" y1="12" x2="23" y2="12" />
      </svg>
      <svg
        className="absolute bottom-3 left-3 h-5 w-5 opacity-45"
        viewBox="0 0 24 24"
        fill="none"
        stroke="var(--border-rule)"
        strokeWidth="1.25"
      >
        <circle cx="12" cy="12" r="5" />
        <line x1="12" y1="1" x2="12" y2="23" />
        <line x1="1" y1="12" x2="23" y2="12" />
      </svg>
      <svg
        className="absolute right-3 bottom-3 h-5 w-5 opacity-45"
        viewBox="0 0 24 24"
        fill="none"
        stroke="var(--accent-primary)"
        strokeWidth="1.25"
      >
        <circle cx="12" cy="12" r="5" />
        <line x1="12" y1="1" x2="12" y2="23" />
        <line x1="1" y1="12" x2="23" y2="12" />
      </svg>
    </div>
  );
}
