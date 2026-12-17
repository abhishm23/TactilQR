import { useRef } from 'react';
import { ImagePlus, ShieldAlert, Trash2 } from 'lucide-react';
import type {
  QrDotStyle,
  QrErrorCorrectionLevel,
  QrEyeBallStyle,
  QrEyeFrameStyle,
  QrFillMode,
  QrStyleConfig,
} from '../types/barcode';
import { SWISS_COLOR_SWATCHES } from '../lib/samplePresets';

interface QrGeometryControlsProps {
  style: QrStyleConfig;
  logoAreaPercent: number;
  onChange: (next: QrStyleConfig) => void;
}

const DOT_STYLES: ReadonlyArray<{ id: QrDotStyle; label: string }> = [
  { id: 'square', label: 'Square' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'dots', label: 'Dots' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'classy', label: 'Classy' },
];

const EYE_STYLES: ReadonlyArray<{ id: QrEyeFrameStyle; label: string }> = [
  { id: 'square', label: 'Square' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'dot', label: 'Circle' },
];

const FILL_MODES: ReadonlyArray<{ id: QrFillMode; label: string }> = [
  { id: 'solid', label: 'Solid' },
  { id: 'linear-horizontal', label: 'Horiz' },
  { id: 'linear-vertical', label: 'Vert' },
  { id: 'linear-diagonal', label: 'Diag' },
];

const EC_LEVELS: ReadonlyArray<{
  level: QrErrorCorrectionLevel;
  recovery: string;
}> = [
  { level: 'L', recovery: '7%' },
  { level: 'M', recovery: '15%' },
  { level: 'Q', recovery: '25%' },
  { level: 'H', recovery: '30%' },
];

function DotGlyph({ kind }: { kind: QrDotStyle }) {
  if (kind === 'square') {
    return (
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <rect x="1" y="1" width="5" height="5" fill="currentColor" />
        <rect x="8" y="1" width="5" height="5" fill="currentColor" />
        <rect x="1" y="8" width="5" height="5" fill="currentColor" />
      </svg>
    );
  }
  if (kind === 'rounded') {
    return (
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <rect x="1" y="1" width="5" height="5" rx="1.5" fill="currentColor" />
        <rect x="8" y="1" width="5" height="5" rx="1.5" fill="currentColor" />
        <rect x="1" y="8" width="5" height="5" rx="1.5" fill="currentColor" />
      </svg>
    );
  }
  if (kind === 'dots') {
    return (
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <circle cx="3.5" cy="3.5" r="2.5" fill="currentColor" />
        <circle cx="10.5" cy="3.5" r="2.5" fill="currentColor" />
        <circle cx="3.5" cy="10.5" r="2.5" fill="currentColor" />
      </svg>
    );
  }
  if (kind === 'diamond') {
    return (
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <polygon points="3.5,0.8 6.2,3.5 3.5,6.2 0.8,3.5" fill="currentColor" />
        <polygon points="10.5,0.8 13.2,3.5 10.5,6.2 7.8,3.5" fill="currentColor" />
        <polygon points="3.5,7.8 6.2,10.5 3.5,13.2 0.8,10.5" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <path d="M1 3.5A2.5 2.5 0 0 1 3.5 1H6v2.5A2.5 2.5 0 0 1 3.5 6H1V3.5Z" fill="currentColor" />
      <path d="M8 3.5A2.5 2.5 0 0 1 10.5 1H13v2.5A2.5 2.5 0 0 1 10.5 6H8V3.5Z" fill="currentColor" />
      <path d="M1 10.5A2.5 2.5 0 0 1 3.5 8H6v2.5A2.5 2.5 0 0 1 3.5 13H1v-2.5Z" fill="currentColor" />
    </svg>
  );
}

export function QrGeometryControls({
  style,
  logoAreaPercent,
  onChange,
}: QrGeometryControlsProps) {
  const logoInputRef = useRef<HTMLInputElement>(null);

  const handleLogoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChange({
          ...style,
          logoDataUrl: reader.result,
          ecLevel: 'H',
          logoScale: Math.min(style.logoScale || 0.22, 0.26),
        });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <section className="space-y-4 p-3.5 sm:p-4">
      <div className="flex items-center justify-between">
        <h2 className="font-mono text-[11px] font-bold tracking-[0.09em] text-[var(--ink-primary)] uppercase">
          02 / Geometry &amp; Ink
        </h2>
        <span className="font-mono text-[10px] text-[var(--ink-secondary)] uppercase">
          Vector Matrix
        </span>
      </div>

      {/* Dot Geometry Picker */}
      <div>
        <span className="mb-1.5 block font-mono text-[10px] font-bold tracking-[0.06em] text-[var(--ink-secondary)] uppercase">
          Module Dot Geometry
        </span>
        <div className="grid grid-cols-5 gap-1">
          {DOT_STYLES.map((dot) => {
            const active = style.dotStyle === dot.id;
            return (
              <button
                key={dot.id}
                type="button"
                data-testid={`dot-style-${dot.id}`}
                onClick={() => onChange({ ...style, dotStyle: dot.id })}
                className={`swiss-btn flex cursor-pointer flex-col items-center justify-center gap-1 border px-1 py-2 font-mono text-[10px] font-bold ${
                  active
                    ? 'border-[var(--border-rule)] bg-[var(--ink-primary)] text-[var(--bg-canvas)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface-1)] text-[var(--ink-secondary)] hover:border-[var(--border-rule)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <DotGlyph kind={dot.id} />
                <span className="truncate">{dot.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Finder Eye Frame & Inner Pupil */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <span className="mb-1.5 block font-mono text-[10px] font-bold tracking-[0.06em] text-[var(--ink-secondary)] uppercase">
            Eye Frame
          </span>
          <div className="grid grid-cols-3 gap-1">
            {EYE_STYLES.map((eye) => {
              const active = style.eyeFrameStyle === eye.id;
              return (
                <button
                  key={eye.id}
                  type="button"
                  data-testid={`eye-frame-${eye.id}`}
                  onClick={() => onChange({ ...style, eyeFrameStyle: eye.id })}
                  className={`swiss-btn cursor-pointer border py-1.5 font-mono text-[10px] font-bold ${
                    active
                      ? 'border-[var(--border-rule)] bg-[var(--ink-primary)] text-[var(--bg-canvas)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface-1)] text-[var(--ink-secondary)] hover:border-[var(--border-rule)]'
                  }`}
                >
                  {eye.label}
                </button>
              );
            })}
          </div>
        </div>
        <div>
          <span className="mb-1.5 block font-mono text-[10px] font-bold tracking-[0.06em] text-[var(--ink-secondary)] uppercase">
            Eye Center
          </span>
          <div className="grid grid-cols-3 gap-1">
            {EYE_STYLES.map((eye) => {
              const active = style.eyeBallStyle === eye.id;
              return (
                <button
                  key={eye.id}
                  type="button"
                  data-testid={`eye-ball-${eye.id}`}
                  onClick={() =>
                    onChange({ ...style, eyeBallStyle: eye.id as QrEyeBallStyle })
                  }
                  className={`swiss-btn cursor-pointer border py-1.5 font-mono text-[10px] font-bold ${
                    active
                      ? 'border-[var(--border-rule)] bg-[var(--ink-primary)] text-[var(--bg-canvas)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface-1)] text-[var(--ink-secondary)] hover:border-[var(--border-rule)]'
                  }`}
                >
                  {eye.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Swiss Ink Swatches */}
      <div>
        <span className="mb-1.5 block font-mono text-[10px] font-bold tracking-[0.06em] text-[var(--ink-secondary)] uppercase">
          Swiss Ink Swatches
        </span>
        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
          {SWISS_COLOR_SWATCHES.map((swatch) => {
            const active =
              style.fgColor.toLowerCase() === swatch.fg.toLowerCase() &&
              style.bgColor.toLowerCase() === swatch.bg.toLowerCase() &&
              style.fillMode === swatch.fillMode;
            return (
              <button
                key={swatch.id}
                type="button"
                onClick={() =>
                  onChange({
                    ...style,
                    fgColor: swatch.fg,
                    fgColorEnd: swatch.fgEnd,
                    bgColor: swatch.bg,
                    fillMode: swatch.fillMode,
                    transparentBg: false,
                  })
                }
                title={swatch.label}
                className={`swiss-btn flex cursor-pointer flex-col items-center gap-1 border p-1.5 ${
                  active
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-bg)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface-1)] hover:border-[var(--border-rule)]'
                }`}
              >
                <span
                  className="flex h-4 w-full border border-black/20"
                  style={{
                    background:
                      swatch.fillMode === 'solid'
                        ? `linear-gradient(90deg, ${swatch.fg} 60%, ${swatch.bg} 60%)`
                        : `linear-gradient(135deg, ${swatch.fg} 0%, ${swatch.fgEnd} 65%, ${swatch.bg} 65%)`,
                  }}
                />
                <span className="w-full truncate text-center font-mono text-[9px] font-bold text-[var(--ink-primary)]">
                  {swatch.label.split(' ')[0]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Color & Fill Controls */}
      <div className="grid grid-cols-1 gap-2.5 border border-[var(--border-hairline)] bg-[var(--bg-surface-1)] p-2.5 sm:grid-cols-2">
        <div>
          <span className="mb-1 block font-mono text-[10px] font-bold text-[var(--ink-secondary)] uppercase">
            Fill Pattern
          </span>
          <div className="grid grid-cols-4 gap-1">
            {FILL_MODES.map((mode) => {
              const active = style.fillMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => onChange({ ...style, fillMode: mode.id })}
                  className={`cursor-pointer border py-1 font-mono text-[9px] font-bold uppercase ${
                    active
                      ? 'border-[var(--border-rule)] bg-[var(--ink-primary)] text-[var(--bg-canvas)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]'
                  }`}
                >
                  {mode.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="mb-1 block font-mono text-[10px] font-bold text-[var(--ink-secondary)] uppercase">
              Ink {style.fillMode !== 'solid' ? 'Start' : ''}
            </span>
            <div className="flex items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-1.5 py-1">
              <input
                type="color"
                data-testid="qr-fg-color"
                value={style.fgColor}
                onChange={(event) => onChange({ ...style, fgColor: event.target.value })}
                aria-label="Foreground ink color"
                className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
              />
              <span className="font-mono text-[10px] text-[var(--ink-primary)] uppercase">
                {style.fgColor}
              </span>
            </div>
          </label>

          {style.fillMode !== 'solid' ? (
            <label className="block">
              <span className="mb-1 block font-mono text-[10px] font-bold text-[var(--ink-secondary)] uppercase">
                Ink End
              </span>
              <div className="flex items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-1.5 py-1">
                <input
                  type="color"
                  value={style.fgColorEnd}
                  onChange={(event) =>
                    onChange({ ...style, fgColorEnd: event.target.value })
                  }
                  aria-label="Foreground gradient end color"
                  className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                />
                <span className="font-mono text-[10px] text-[var(--ink-primary)] uppercase">
                  {style.fgColorEnd}
                </span>
              </div>
            </label>
          ) : (
            <label className="block">
              <span className="mb-1 block font-mono text-[10px] font-bold text-[var(--ink-secondary)] uppercase">
                Paper Bg
              </span>
              <div className="flex items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-1.5 py-1">
                <input
                  type="color"
                  data-testid="qr-bg-color"
                  value={style.bgColor}
                  disabled={style.transparentBg}
                  onChange={(event) => onChange({ ...style, bgColor: event.target.value })}
                  aria-label="Background paper color"
                  className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0 disabled:opacity-40"
                />
                <span className="font-mono text-[10px] text-[var(--ink-primary)] uppercase">
                  {style.transparentBg ? 'NONE' : style.bgColor}
                </span>
              </div>
            </label>
          )}
        </div>

        {style.fillMode !== 'solid' && (
          <label className="block sm:col-span-2">
            <span className="mb-1 block font-mono text-[10px] font-bold text-[var(--ink-secondary)] uppercase">
              Paper Background
            </span>
            <div className="flex items-center gap-2 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1">
              <input
                type="color"
                data-testid="qr-bg-color"
                value={style.bgColor}
                disabled={style.transparentBg}
                onChange={(event) => onChange({ ...style, bgColor: event.target.value })}
                aria-label="Background paper color"
                className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0 disabled:opacity-40"
              />
              <span className="font-mono text-[10px] text-[var(--ink-primary)] uppercase">
                {style.transparentBg ? 'TRANSPARENT' : style.bgColor}
              </span>
            </div>
          </label>
        )}

        <div className="flex flex-wrap items-center gap-4 pt-0.5 sm:col-span-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-[var(--ink-secondary)]">
            <input
              type="checkbox"
              checked={style.transparentBg}
              onChange={(event) =>
                onChange({ ...style, transparentBg: event.target.checked })
              }
              className="h-3.5 w-3.5 accent-[var(--accent-primary)]"
            />
            <span>Transparent BG</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-[var(--ink-secondary)]">
            <input
              type="checkbox"
              checked={style.includeCropMarks}
              onChange={(event) =>
                onChange({ ...style, includeCropMarks: event.target.checked })
              }
              className="h-3.5 w-3.5 accent-[var(--accent-primary)]"
            />
            <span>SVG Crop Marks</span>
          </label>
        </div>
      </div>

      {/* ECC Level + Quiet Zone Slider */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <span className="mb-1.5 block font-mono text-[10px] font-bold tracking-[0.06em] text-[var(--ink-secondary)] uppercase">
            Error Correction (ECC)
          </span>
          <div className="grid grid-cols-4 gap-1">
            {EC_LEVELS.map((item) => {
              const active = style.ecLevel === item.level;
              return (
                <button
                  key={item.level}
                  type="button"
                  data-testid={`ec-level-${item.level}`}
                  onClick={() => onChange({ ...style, ecLevel: item.level })}
                  className={`swiss-btn flex cursor-pointer flex-col items-center border py-1.5 font-mono ${
                    active
                      ? 'border-[var(--border-rule)] bg-[var(--ink-primary)] text-[var(--bg-canvas)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface-1)] text-[var(--ink-secondary)] hover:border-[var(--border-rule)]'
                  }`}
                >
                  <span className="text-xs font-bold">{item.level}</span>
                  <span className="tnum text-[9px] opacity-80">{item.recovery}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="quiet-zone-range"
              className="font-mono text-[10px] font-bold tracking-[0.06em] text-[var(--ink-secondary)] uppercase"
            >
              Quiet Zone
            </label>
            <span className="tnum font-mono text-[11px] font-bold text-[var(--ink-primary)]">
              {style.quietZone} mod
            </span>
          </div>
          <div className="flex h-[42px] items-center border border-[var(--border-hairline)] bg-[var(--bg-surface-1)] px-3">
            <input
              id="quiet-zone-range"
              data-testid="quiet-zone-slider"
              type="range"
              min={2}
              max={8}
              step={1}
              value={style.quietZone}
              onChange={(event) =>
                onChange({ ...style, quietZone: Number(event.target.value) })
              }
              className="swiss-range"
            />
          </div>
        </div>
      </div>

      {/* Center Logo Upload (Local FileReader Only) */}
      <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface-1)] p-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="font-mono text-[10px] font-bold tracking-[0.06em] text-[var(--ink-primary)] uppercase">
              Center Brand Mark (Local Only)
            </p>
            <p className="text-[11px] text-[var(--ink-secondary)]">
              Auto-enables ECC-H (30% recovery). Max 24% module area.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="logo-upload-btn"
              onClick={() => logoInputRef.current?.click()}
              className="swiss-btn inline-flex cursor-pointer items-center gap-1.5 border border-[var(--border-rule)] bg-[var(--bg-canvas)] px-2.5 py-1.5 font-mono text-[10px] font-bold text-[var(--ink-primary)] hover:bg-[var(--bg-surface-2)]"
            >
              <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
              {style.logoDataUrl ? 'Replace' : 'Add Logo'}
            </button>
            {style.logoDataUrl && (
              <button
                type="button"
                data-testid="logo-clear-btn"
                onClick={() => onChange({ ...style, logoDataUrl: null })}
                aria-label="Remove center logo"
                className="swiss-btn flex h-7 w-7 cursor-pointer items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--status-danger)] hover:border-[var(--status-danger)]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <input
            ref={logoInputRef}
            data-testid="logo-file-input"
            type="file"
            accept="image/png,image/svg+xml,image/jpeg,image/webp"
            onChange={handleLogoUpload}
            className="sr-only"
          />
        </div>

        {style.logoDataUrl && (
          <div className="mt-2.5 space-y-2 border-t border-[var(--border-hairline)] pt-2.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="logo-scale-range"
                className="font-mono text-[10px] font-bold text-[var(--ink-secondary)] uppercase"
              >
                Logo Footprint
              </label>
              <span
                className={`tnum font-mono text-[10px] font-bold ${
                  logoAreaPercent > 24 ? 'text-[var(--status-danger)]' : 'text-[var(--status-ok)]'
                }`}
              >
                {logoAreaPercent.toFixed(1)}% area
              </span>
            </div>
            <input
              id="logo-scale-range"
              type="range"
              min={0.14}
              max={0.44}
              step={0.02}
              value={style.logoScale}
              onChange={(event) =>
                onChange({ ...style, logoScale: Number(event.target.value) })
              }
              className="swiss-range"
            />
            {style.ecLevel !== 'H' && (
              <div className="flex items-center justify-between gap-2 border border-[var(--status-warn)] bg-[var(--status-warn-bg)] px-2 py-1.5 text-[11px] text-[var(--status-warn)]">
                <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                  Use ECC-H with center logo
                </span>
                <button
                  type="button"
                  onClick={() => onChange({ ...style, ecLevel: 'H' })}
                  className="cursor-pointer border border-[var(--status-warn)] px-2 py-0.5 font-mono text-[10px] font-bold uppercase hover:bg-[var(--status-warn)] hover:text-white"
                >
                  Set H
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Caption Line for Physical Card & Print Sheet */}
      <div>
        <label
          htmlFor="qr-caption-input"
          className="mb-1 block font-mono text-[10px] font-bold tracking-[0.06em] text-[var(--ink-secondary)] uppercase"
        >
          Print Caption / Card Title
        </label>
        <input
          id="qr-caption-input"
          type="text"
          value={style.caption}
          onChange={(event) => onChange({ ...style, caption: event.target.value })}
          placeholder="ATELIERPRESS-GUEST5G"
          className="w-full min-w-0 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-2 font-mono text-xs text-[var(--ink-primary)] focus:border-[var(--border-rule)] focus:outline-none"
        />
      </div>
    </section>
  );
}
