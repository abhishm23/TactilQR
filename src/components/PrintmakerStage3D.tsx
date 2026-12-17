import { useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FlipHorizontal2,
  RefreshCw,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type {
  BuiltPayloadResult,
  DecodedBarcodeResult,
  QrRenderResult,
  QrStyleConfig,
  ScannabilityAuditReport,
  SubstratePreview,
} from '../types/barcode';

interface PrintmakerStage3DProps {
  renderResult: QrRenderResult | null;
  builtPayload: BuiltPayloadResult;
  style: QrStyleConfig;
  audit: ScannabilityAuditReport;
  substrate: SubstratePreview;
  onSubstrateChange: (substrate: SubstratePreview) => void;
  verifyState: {
    status: 'idle' | 'verifying' | 'verified' | 'failed';
    result: DecodedBarcodeResult | null;
  };
  onVerifyOffline: () => void;
  onDownloadSvg: () => void;
  onDownloadPng: (sizePx: 512 | 1024 | 2048) => void;
  onCopySvg: () => Promise<boolean>;
  onQuickSave: () => void;
  onRestoreContrast: () => void;
  onBoostEccH: () => void;
  onFixQuietZone: () => void;
}

const SUBSTRATES: ReadonlyArray<{ id: SubstratePreview; label: string }> = [
  { id: 'vector', label: 'Vector Proof' },
  { id: 'matte-card', label: '3D Matte Card' },
  { id: 'foil-badge', label: '3D Foil Badge' },
  { id: 'thermal-sticker', label: '3D Thermal Sticker' },
  { id: 'poster', label: '3D Poster' },
];

const RULER_X_TICKS = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140];
const RULER_Y_TICKS = [0, 20, 40, 60, 80, 100];

export function PrintmakerStage3D({
  renderResult,
  builtPayload,
  style,
  audit,
  substrate,
  onSubstrateChange,
  verifyState,
  onVerifyOffline,
  onDownloadSvg,
  onDownloadPng,
  onCopySvg,
  onQuickSave,
  onRestoreContrast,
  onBoostEccH,
  onFixQuietZone,
}: PrintmakerStage3DProps) {
  const objectRef = useRef<HTMLDivElement>(null);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isTilting, setIsTilting] = useState(false);
  const [pngSize, setPngSize] = useState<512 | 1024 | 2048>(1024);
  const [copiedSvg, setCopiedSvg] = useState(false);
  const [savedPulse, setSavedPulse] = useState(false);

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (substrate === 'vector') return;
    const el = objectRef.current;
    if (!el) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - rect.left) / Math.max(rect.width, 1);
    const py = (event.clientY - rect.top) / Math.max(rect.height, 1);
    const tiltY = (px - 0.5) * 18;
    const tiltX = (0.5 - py) * 16;
    const angle = 105 + px * 55;
    el.style.setProperty('--tilt-x', `${tiltX.toFixed(2)}deg`);
    el.style.setProperty('--tilt-y', `${tiltY.toFixed(2)}deg`);
    el.style.setProperty('--sheen-x', `${(px * 100).toFixed(1)}%`);
    el.style.setProperty('--sheen-y', `${(py * 100).toFixed(1)}%`);
    el.style.setProperty('--sheen-angle', `${angle.toFixed(1)}deg`);
    if (!isTilting) setIsTilting(true);
  };

  const handlePointerLeave = () => {
    const el = objectRef.current;
    if (!el) return;
    el.style.setProperty('--tilt-x', '0deg');
    el.style.setProperty('--tilt-y', '0deg');
    el.style.setProperty('--sheen-x', '50%');
    el.style.setProperty('--sheen-y', '35%');
    el.style.setProperty('--sheen-angle', '130deg');
    setIsTilting(false);
  };

  const handleToggleFlip = () => {
    if (substrate !== 'matte-card' && substrate !== 'foil-badge') {
      onSubstrateChange('matte-card');
      setIsFlipped(true);
      return;
    }
    setIsFlipped((prev) => !prev);
  };

  const handleSubstrateSelect = (next: SubstratePreview) => {
    onSubstrateChange(next);
    if (next !== 'matte-card' && next !== 'foil-badge') {
      setIsFlipped(false);
    }
  };

  const handleCopy = async () => {
    const ok = await onCopySvg();
    if (ok) {
      setCopiedSvg(true);
      window.setTimeout(() => setCopiedSvg(false), 1800);
    }
  };

  const handleSave = () => {
    onQuickSave();
    setSavedPulse(true);
    window.setTimeout(() => setSavedPulse(false), 1500);
  };

  const svgMarkup = renderResult?.svg ?? '';
  const captionDisplay = style.caption.trim() || 'TACTILQR STATIC PRINT PROOF';
  const contrastPercent = Math.min(100, (audit.contrastRatio / 21) * 100);

  return (
    <div className="flex min-w-0 flex-col bg-[var(--bg-canvas)]">
      {/* Stage Top Control Strip: Substrate Switcher + 180-deg Spec Flip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-rule)] bg-[var(--bg-surface-1)] px-3 py-2.5 sm:px-4">
        <div
          role="tablist"
          aria-label="Physical substrate preview"
          className="flex flex-wrap items-center gap-1"
        >
          {SUBSTRATES.map((item) => {
            const active = substrate === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`substrate-tab-${item.id}`}
                onClick={() => handleSubstrateSelect(item.id)}
                className={`swiss-btn cursor-pointer border px-2.5 py-1.5 font-mono text-[10px] font-bold tracking-[0.03em] uppercase ${
                  active
                    ? 'border-[var(--border-rule)] bg-[var(--ink-primary)] text-[var(--bg-canvas)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-rule)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          data-testid="flip-spec-sheet-btn"
          onClick={handleToggleFlip}
          aria-pressed={isFlipped}
          className={`swiss-btn inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase ${
            isFlipped
              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[#000000]'
              : 'border-[var(--border-rule)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] hover:bg-[var(--bg-surface-2)]'
          }`}
        >
          <FlipHorizontal2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isFlipped ? 'Flip to Front' : 'Flip to Spec Sheet'}</span>
        </button>
      </div>

      {/* Calibrated Millimeter Ruler Frame + Interactive 3D Printmaker Stage */}
      <div className="relative border-b border-[var(--border-rule)]">
        {/* Top Millimeter Ruler */}
        <div
          aria-hidden="true"
          className="flex h-6 items-end border-b border-[var(--border-hairline)] bg-[var(--bg-surface-2)] pl-7 select-none"
        >
          <div className="relative flex h-full w-full items-end justify-between overflow-hidden pr-3">
            {RULER_X_TICKS.map((mm) => (
              <div key={mm} className="flex flex-col items-center">
                <span className="tnum font-mono text-[8px] leading-none text-[var(--ink-secondary)]">
                  {mm}
                </span>
                <span className="mt-0.5 block h-2 w-px bg-[var(--border-rule)]/60" />
              </div>
            ))}
          </div>
          <span className="border-l border-[var(--border-hairline)] px-1.5 pb-1 font-mono text-[8px] font-bold text-[var(--ink-secondary)]">
            MM
          </span>
        </div>

        <div className="flex min-h-[340px] sm:min-h-[364px]">
          {/* Left Vertical Millimeter Ruler */}
          <div
            aria-hidden="true"
            className="flex w-7 shrink-0 flex-col items-end justify-between border-r border-[var(--border-hairline)] bg-[var(--bg-surface-2)] py-3 select-none"
          >
            {RULER_Y_TICKS.map((mm) => (
              <div key={mm} className="flex items-center gap-0.5">
                <span className="tnum font-mono text-[8px] leading-none text-[var(--ink-secondary)]">
                  {mm}
                </span>
                <span className="block h-px w-2 bg-[var(--border-rule)]/60" />
              </div>
            ))}
          </div>

          {/* Interactive 3D Bench Viewport */}
          <div
            data-testid="printmaker-stage"
            onPointerMove={handlePointerMove}
            onPointerLeave={handlePointerLeave}
            className="swiss-drafting-stage stage-3d-scene relative flex min-w-0 flex-1 flex-col items-center justify-center overflow-hidden p-4 sm:p-5"
          >
            {/* Stage Corner Spec Telemetry */}
            <div className="pointer-events-none absolute top-2.5 left-3 flex items-center gap-2 font-mono text-[10px] text-[var(--ink-secondary)]">
              <span className="h-1.5 w-1.5 bg-[var(--accent-primary)]" />
              <span className="tnum uppercase">
                {renderResult
                  ? `V${renderResult.version} · ${renderResult.moduleCount}×${renderResult.moduleCount} MOD · ECC-${renderResult.ecLevel}`
                  : 'AWAITING VALID PAYLOAD'}
              </span>
            </div>
            <div className="pointer-events-none absolute top-2.5 right-3 hidden font-mono text-[10px] text-[var(--ink-secondary)] uppercase sm:block">
              {substrate === 'vector' ? '1:1 Vector Proof' : 'Move Pointer to Tilt 3D'}
            </div>

            {!renderResult ? (
              <div className="max-w-sm border-2 border-[var(--status-danger)] bg-[var(--bg-canvas)] p-5 text-center">
                <AlertTriangle className="mx-auto h-6 w-6 text-[var(--status-danger)]" />
                <p className="mt-2 font-mono text-xs font-bold text-[var(--ink-primary)] uppercase">
                  Payload Incomplete
                </p>
                <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                  {builtPayload.errors[0] ?? 'Enter a valid payload on the left rail to synthesize a static QR matrix.'}
                </p>
              </div>
            ) : (
              <div
                ref={objectRef}
                data-testid="stage-3d-object"
                data-flipped={isFlipped ? 'true' : 'false'}
                style={
                  {
                    '--flip-y': isFlipped ? '180deg' : '0deg',
                  } as React.CSSProperties
                }
                className={`stage-3d-object relative w-full max-w-[330px] sm:max-w-[360px] ${
                  isTilting ? 'is-tilting' : ''
                } ${isFlipped ? 'is-flipped' : ''}`}
              >
                {/* SUBSTRATE 1: VECTOR PROOF */}
                {substrate === 'vector' && (
                  <div className="relative border-2 border-[var(--border-rule)] bg-[var(--bg-canvas)] p-4 shadow-sm">
                    <div
                      className="qr-svg-host mx-auto aspect-square w-full max-w-[268px] border border-[var(--border-hairline)]"
                      dangerouslySetInnerHTML={{ __html: svgMarkup }}
                    />
                    <div className="mt-3 flex items-center justify-between border-t border-[var(--border-hairline)] pt-2 font-mono text-[10px] text-[var(--ink-secondary)]">
                      <span className="truncate font-bold text-[var(--ink-primary)]">
                        {captionDisplay}
                      </span>
                      <span className="tnum shrink-0 pl-2">QZ {renderResult.quietZone}m</span>
                    </div>
                  </div>
                )}

                {/* SUBSTRATE 2: 3D MATTE CARD WITH 180-DEGREE FLIP TO SPEC SHEET */}
                {substrate === 'matte-card' && (
                  <div className="preserve-3d relative min-h-[316px] w-full">
                    {/* Front Face */}
                    <div className="card-face substrate-matte-card absolute inset-0 flex flex-col justify-between p-4 text-[#111111]">
                      <div className="flex items-start justify-between border-b border-black/15 pb-2">
                        <div>
                          <p className="font-mono text-[9px] font-bold tracking-[0.12em] text-[#C82800] uppercase">
                            350GSM COTTON PROOF
                          </p>
                          <p className="mt-0.5 text-sm font-bold tracking-[-0.02em] text-black">
                            {captionDisplay}
                          </p>
                        </div>
                        <span className="tnum border border-black px-1.5 py-0.5 font-mono text-[9px] font-bold">
                          STATIC
                        </span>
                      </div>

                      <div className="my-2 flex items-center justify-center">
                        <div
                          className="qr-svg-host aspect-square w-[176px] border border-black/10 bg-white p-1.5"
                          dangerouslySetInnerHTML={{ __html: svgMarkup }}
                        />
                      </div>

                      <div className="flex items-center justify-between border-t border-black/15 pt-2 font-mono text-[9px] text-[#40403E]">
                        <span>ZERO REDIRECT · NEVER EXPIRES</span>
                        <span className="tnum font-bold text-black">
                          ECC-{renderResult.ecLevel}
                        </span>
                      </div>
                    </div>

                    {/* Back Face: 180-Degree Swiss Spec Sheet Print Certificate */}
                    <div
                      data-testid="spec-sheet-backface"
                      className="card-face-back substrate-matte-card absolute inset-0 flex flex-col justify-between border-2 border-[#111111] p-4 text-[#111111]"
                    >
                      <div className="flex items-center justify-between border-b-2 border-[#111111] pb-2">
                        <div>
                          <p className="font-mono text-[9px] font-bold tracking-[0.12em] text-[#C82800] uppercase">
                            PRINT PRODUCTION SPEC SHEET
                          </p>
                          <p className="text-sm font-bold tracking-[-0.02em]">
                            TactilQR Pre-Press Certificate
                          </p>
                        </div>
                        <span className="bg-[#111111] px-2 py-0.5 font-mono text-[9px] font-bold text-white uppercase">
                          REV 1.0
                        </span>
                      </div>

                      <dl className="tnum my-2 grid grid-cols-2 gap-x-3 gap-y-2 font-mono text-[10px]">
                        <div className="border-b border-black/15 pb-1">
                          <dt className="text-[9px] text-[#40403E] uppercase">Matrix Grid</dt>
                          <dd className="font-bold text-black">
                            {renderResult.moduleCount}×{renderResult.moduleCount} (V{renderResult.version})
                          </dd>
                        </div>
                        <div className="border-b border-black/15 pb-1">
                          <dt className="text-[9px] text-[#40403E] uppercase">Error Correction</dt>
                          <dd className="font-bold text-black">Level {renderResult.ecLevel}</dd>
                        </div>
                        <div className="border-b border-black/15 pb-1">
                          <dt className="text-[9px] text-[#40403E] uppercase">WCAG Contrast</dt>
                          <dd className="font-bold text-black">
                            {audit.contrastRatio.toFixed(2)}:1 ({audit.wcagPass ? 'PASS' : 'LOW'})
                          </dd>
                        </div>
                        <div className="border-b border-black/15 pb-1">
                          <dt className="text-[9px] text-[#40403E] uppercase">Quiet Zone</dt>
                          <dd className="font-bold text-black">{renderResult.quietZone} modules</dd>
                        </div>
                        <div className="border-b border-black/15 pb-1">
                          <dt className="text-[9px] text-[#40403E] uppercase">Logo Footprint</dt>
                          <dd className="font-bold text-black">
                            {renderResult.logoAreaPercent.toFixed(1)}%
                          </dd>
                        </div>
                        <div className="border-b border-black/15 pb-1">
                          <dt className="text-[9px] text-[#40403E] uppercase">Payload Size</dt>
                          <dd className="font-bold text-black">{builtPayload.byteLength} bytes</dd>
                        </div>
                      </dl>

                      <div className="border border-black/20 bg-black/[0.04] p-2">
                        <p className="font-mono text-[9px] font-bold uppercase text-[#047857]">
                          {builtPayload.trapReport.isDynamicTrap
                            ? 'WARNING: DYNAMIC REDIRECT DOMAIN'
                            : 'CERTIFIED: 100% STATIC FOREVER-ACTIVE'}
                        </p>
                        <p className="mt-1 line-clamp-2 font-mono text-[9px] break-all text-[#40403E]">
                          {builtPayload.rawText}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* SUBSTRATE 3: 3D BRUSHED METALLIC FOIL BADGE (WITH 180-DEGREE FLIP) */}
                {substrate === 'foil-badge' && (
                  <div className="preserve-3d relative min-h-[316px] w-full">
                    <div className="card-face substrate-foil-badge absolute inset-0 flex flex-col justify-between overflow-hidden border border-white/15 p-4 text-[#F2E8D5]">
                      <div className="foil-specular-sweep absolute inset-0" />
                      <div className="relative z-10 flex items-center justify-between border-b border-white/15 pb-2">
                        <div>
                          <p className="font-mono text-[9px] font-bold tracking-[0.14em] text-[#FF4D1F] uppercase">
                            ANODIZED FOIL EDITION
                          </p>
                          <p className="mt-0.5 text-sm font-bold tracking-[-0.02em]">
                            {captionDisplay}
                          </p>
                        </div>
                        <span className="h-3 w-3 border border-[#F2E8D5]/60 bg-[#FF4D1F]" />
                      </div>

                      <div className="relative z-10 my-2 flex items-center justify-center">
                        <div
                          className="qr-svg-host aspect-square w-[176px] border border-white/30 bg-white p-2 shadow-lg"
                          dangerouslySetInnerHTML={{ __html: svgMarkup }}
                        />
                      </div>

                      <div className="relative z-10 flex items-center justify-between border-t border-white/15 pt-2 font-mono text-[9px] text-[#F2E8D5]/80">
                        <span>LASER ETCH READY · VECTOR SVG</span>
                        <span className="tnum font-bold text-white">
                          {audit.contrastRatio.toFixed(1)}:1
                        </span>
                      </div>
                    </div>

                    {/* Back Face for Foil Badge */}
                    <div
                      data-testid="spec-sheet-backface"
                      className="card-face-back substrate-foil-badge absolute inset-0 flex flex-col justify-between overflow-hidden border border-white/20 p-5 text-[#F2E8D5]"
                    >
                      <div className="foil-specular-sweep absolute inset-0" />
                      <div className="relative z-10 border-b border-white/20 pb-2">
                        <p className="font-mono text-[9px] font-bold tracking-[0.14em] text-[#FF4D1F] uppercase">
                          ENGRAVING SPEC CERTIFICATE
                        </p>
                        <p className="text-sm font-bold">Brushed Foil Plate Verification</p>
                      </div>
                      <dl className="tnum relative z-10 grid grid-cols-2 gap-3 font-mono text-[10px]">
                        <div>
                          <dt className="text-[9px] text-white/60 uppercase">Matrix</dt>
                          <dd className="font-bold">
                            {renderResult.moduleCount}×{renderResult.moduleCount} · V{renderResult.version}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[9px] text-white/60 uppercase">ECC / QZ</dt>
                          <dd className="font-bold">
                            {renderResult.ecLevel} / {renderResult.quietZone} mod
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[9px] text-white/60 uppercase">Contrast</dt>
                          <dd className="font-bold">{audit.contrastRatio.toFixed(2)}:1</dd>
                        </div>
                        <div>
                          <dt className="text-[9px] text-white/60 uppercase">Status</dt>
                          <dd className="font-bold text-[#10B981]">
                            {builtPayload.trapReport.isDynamicTrap ? 'TRAP WARN' : 'STATIC FOREVER'}
                          </dd>
                        </div>
                      </dl>
                      <p className="relative z-10 border border-white/15 bg-black/35 p-2 font-mono text-[9px] break-all text-white/80">
                        {builtPayload.rawText}
                      </p>
                    </div>
                  </div>
                )}

                {/* SUBSTRATE 4: 3D THERMAL STICKER WITH CORNER PEEL LIFT */}
                {substrate === 'thermal-sticker' && (
                  <div className="substrate-thermal-liner p-5">
                    <div className="thermal-sticker-body p-4">
                      <div className="mb-2 flex items-center justify-between border-b border-dashed border-black/30 pb-1.5 font-mono text-[9px] text-[#40403E]">
                        <span className="font-bold text-black">THERMAL 50×50MM · 203 DPI</span>
                        <span>DIRECT STATIC</span>
                      </div>
                      <div
                        className="qr-svg-host mx-auto aspect-square w-[196px] bg-white p-1"
                        dangerouslySetInnerHTML={{ __html: svgMarkup }}
                      />
                      <p className="mt-2 truncate text-center font-mono text-[10px] font-bold tracking-[0.04em] text-black uppercase">
                        {captionDisplay}
                      </p>
                      <p className="mt-0.5 pr-8 text-center font-mono text-[8px] text-[#40403E]">
                        HOVER TO INSPECT DIE-CUT PEEL CORNER
                      </p>
                      <div className="thermal-sticker-peel" aria-hidden="true" />
                    </div>
                  </div>
                )}

                {/* SUBSTRATE 5: 3D GALLERY FRAMED POSTER */}
                {substrate === 'poster' && (
                  <div className="substrate-poster-frame mx-auto max-w-[300px]">
                    <div className="substrate-poster-mat p-5 text-[#111111]">
                      <div className="mb-3 flex items-baseline justify-between border-b-2 border-black pb-1.5">
                        <span className="text-base font-bold tracking-[-0.03em] uppercase">
                          {captionDisplay.slice(0, 18)}
                        </span>
                        <span className="font-mono text-[9px] font-bold text-[#C82800]">
                          A3 PROOF
                        </span>
                      </div>
                      <div
                        className="qr-svg-host mx-auto aspect-square w-[184px] bg-white"
                        dangerouslySetInnerHTML={{ __html: svgMarkup }}
                      />
                      <div className="mt-3 flex items-center justify-between border-t border-black/20 pt-1.5 font-mono text-[8px] text-[#40403E] uppercase">
                        <span>SCAN WITH CAMERA</span>
                        <span className="tnum font-bold text-black">
                          V{renderResult.version} · STATIC
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 03 / PRINT PROOF AUDIT & EXPORT DOCK */}
      <div className="space-y-3 p-3 sm:p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-mono text-[11px] font-bold tracking-[0.09em] text-[var(--ink-primary)] uppercase">
            03 / Print Proof &amp; Export Dock
          </h2>
          <div className="flex items-center gap-2">
            <span
              data-testid="scannability-score"
              className={`tnum border px-2 py-0.5 font-mono text-[11px] font-bold ${
                audit.overallStatus === 'pass'
                  ? 'border-[var(--status-ok)] bg-[var(--status-ok-bg)] text-[var(--status-ok)]'
                  : audit.overallStatus === 'warn'
                    ? 'border-[var(--status-warn)] bg-[var(--status-warn-bg)] text-[var(--status-warn)]'
                    : 'border-[var(--status-danger)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]'
              }`}
            >
              SCORE {audit.score}/100
            </span>
          </div>
        </div>

        {/* Live WCAG Contrast Meter + Scannability Diagnostics */}
        <div className="grid grid-cols-1 gap-3 border border-[var(--border-hairline)] bg-[var(--bg-surface-1)] p-3 sm:grid-cols-12">
          <div className="sm:col-span-5">
            <div className="flex items-baseline justify-between">
              <span className="font-mono text-[10px] font-bold tracking-[0.05em] text-[var(--ink-secondary)] uppercase">
                WCAG Contrast Ratio
              </span>
              <span
                data-testid="wcag-contrast-value"
                className={`tnum font-mono text-sm font-bold ${
                  audit.wcagPass ? 'text-[var(--status-ok)]' : 'text-[var(--status-danger)]'
                }`}
              >
                {audit.contrastRatio.toFixed(2)}:1
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full bg-[var(--bg-surface-2)]">
              <div
                className="h-full transition-all duration-200"
                style={{
                  width: `${contrastPercent}%`,
                  backgroundColor: audit.wcagPass
                    ? 'var(--status-ok)'
                    : audit.contrastRatio >= 3
                      ? 'var(--status-warn)'
                      : 'var(--status-danger)',
                }}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-[var(--ink-secondary)]">
              <span>Min 4.5:1 Print Safe</span>
              {!audit.wcagPass && (
                <button
                  type="button"
                  data-testid="restore-contrast-btn"
                  onClick={onRestoreContrast}
                  className="cursor-pointer font-bold text-[var(--accent-ink)] underline"
                >
                  Restore High Contrast
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border-hairline)] pt-2.5 sm:col-span-7 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-3">
            {audit.checks.map((check) => (
              <div
                key={check.id}
                title={check.detail}
                className={`inline-flex items-center gap-1 border px-2 py-1 font-mono text-[10px] font-bold ${
                  check.status === 'pass'
                    ? 'border-[var(--status-ok)]/50 bg-[var(--bg-canvas)] text-[var(--status-ok)]'
                    : check.status === 'warn'
                      ? 'border-[var(--status-warn)] bg-[var(--status-warn-bg)] text-[var(--status-warn)]'
                      : 'border-[var(--status-danger)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]'
                }`}
              >
                {check.status === 'pass' ? (
                  <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
                ) : (
                  <ShieldAlert className="h-3 w-3 shrink-0" aria-hidden="true" />
                )}
                <span>{check.label}:</span>
                <span className="tnum">{check.valueLabel}</span>
              </div>
            ))}
            {audit.quietZoneModules < 4 && (
              <button
                type="button"
                onClick={onFixQuietZone}
                className="cursor-pointer border border-[var(--border-rule)] bg-[var(--bg-canvas)] px-2 py-1 font-mono text-[10px] font-bold text-[var(--ink-primary)] underline"
              >
                Set Quiet Zone 4
              </button>
            )}
            {audit.recommendedEcLevel === 'H' && style.ecLevel !== 'H' && (
              <button
                type="button"
                onClick={onBoostEccH}
                className="cursor-pointer border border-[var(--border-rule)] bg-[var(--bg-canvas)] px-2 py-1 font-mono text-[10px] font-bold text-[var(--ink-primary)] underline"
              >
                Boost ECC-H
              </button>
            )}
          </div>
        </div>

        {/* Real zxing-wasm Round-Trip Verification Bar with Animated SVG Ring */}
        <div
          data-testid="verify-scan-panel"
          className="flex flex-wrap items-center justify-between gap-3 border border-[var(--border-rule)] bg-[var(--bg-surface-1)] p-3"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center">
              <svg className="h-10 w-10 -rotate-90" viewBox="0 0 40 40" aria-hidden="true">
                <circle
                  cx="20"
                  cy="20"
                  r="18"
                  fill="none"
                  stroke="var(--border-hairline)"
                  strokeWidth="2.5"
                />
                {verifyState.status === 'verified' && (
                  <circle
                    cx="20"
                    cy="20"
                    r="18"
                    fill="none"
                    stroke="var(--status-ok)"
                    strokeWidth="2.5"
                    className="verify-ring-animate"
                  />
                )}
                {verifyState.status === 'failed' && (
                  <circle
                    cx="20"
                    cy="20"
                    r="18"
                    fill="none"
                    stroke="var(--status-danger)"
                    strokeWidth="2.5"
                  />
                )}
              </svg>
              <span className="absolute inset-0 flex items-center justify-center">
                {verifyState.status === 'verified' ? (
                  <CheckCircle2 className="h-4 w-4 text-[var(--status-ok)]" />
                ) : verifyState.status === 'failed' ? (
                  <AlertTriangle className="h-4 w-4 text-[var(--status-danger)]" />
                ) : verifyState.status === 'verifying' ? (
                  <RefreshCw className="h-4 w-4 animate-spin text-[var(--accent-primary)]" />
                ) : (
                  <ScanLine className="h-4 w-4 text-[var(--ink-primary)]" />
                )}
              </span>
            </div>

            <div className="min-w-0">
              <p className="font-mono text-[11px] font-bold tracking-[0.04em] text-[var(--ink-primary)] uppercase">
                {verifyState.status === 'verified'
                  ? 'Offline Round-Trip Verified'
                  : verifyState.status === 'failed'
                    ? 'Round-Trip Decode Failed'
                    : verifyState.status === 'verifying'
                      ? 'Decoding via Local zxing-wasm...'
                      : 'Local zxing-wasm Scan Verifier'}
              </p>
              <p
                data-testid="verify-scan-detail"
                className="tnum truncate font-mono text-[11px] text-[var(--ink-secondary)]"
              >
                {verifyState.status === 'verified' && verifyState.result
                  ? `${verifyState.result.format} · ${verifyState.result.elapsedMs}ms · Exact match (${verifyState.result.text.slice(0, 42)}${verifyState.result.text.length > 42 ? '...' : ''})`
                  : verifyState.status === 'failed'
                    ? verifyState.result?.error ?? 'Increase contrast or reduce logo area, then re-verify.'
                    : 'Renders to bitmap and decodes locally with zero network requests.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="verify-scan-offline-btn"
            disabled={!renderResult || verifyState.status === 'verifying'}
            onClick={onVerifyOffline}
            className="swiss-btn inline-flex cursor-pointer items-center gap-1.5 border-2 border-[var(--border-rule)] bg-[var(--bg-canvas)] px-3.5 py-2 font-mono text-xs font-bold text-[var(--ink-primary)] uppercase hover:bg-[var(--bg-surface-2)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ScanLine className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
            <span>{verifyState.status === 'verifying' ? 'Scanning...' : 'Verify Scan Offline'}</span>
          </button>
        </div>

        {/* Primary Export Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="download-qr-svg-btn"
            disabled={!renderResult}
            onClick={onDownloadSvg}
            className="swiss-btn swiss-primary-btn inline-flex flex-1 cursor-pointer items-center justify-center gap-2 px-4 py-2.5 font-mono text-xs font-bold tracking-[0.04em] uppercase disabled:cursor-not-allowed disabled:opacity-45 sm:flex-none"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Download Vector .svg</span>
          </button>

          <div className="inline-flex items-stretch border border-[var(--border-rule)] bg-[var(--bg-canvas)]">
            <select
              aria-label="PNG export resolution"
              data-testid="png-size-select"
              value={pngSize}
              onChange={(event) =>
                setPngSize(Number(event.target.value) as 512 | 1024 | 2048)
              }
              className="tnum cursor-pointer border-r border-[var(--border-hairline)] bg-[var(--bg-surface-1)] px-2 font-mono text-[11px] font-bold text-[var(--ink-primary)] focus:outline-none"
            >
              <option value={512}>512px</option>
              <option value={1024}>1024px</option>
              <option value={2048}>2048px</option>
            </select>
            <button
              type="button"
              data-testid="download-qr-png-btn"
              disabled={!renderResult}
              onClick={() => onDownloadPng(pngSize)}
              className="swiss-btn inline-flex cursor-pointer items-center gap-1.5 px-3 py-2.5 font-mono text-xs font-bold text-[var(--ink-primary)] uppercase hover:bg-[var(--bg-surface-2)] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>PNG</span>
            </button>
          </div>

          <button
            type="button"
            data-testid="copy-qr-svg-btn"
            disabled={!renderResult}
            onClick={handleCopy}
            className="swiss-btn inline-flex cursor-pointer items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-surface-1)] px-3 py-2.5 font-mono text-xs font-bold text-[var(--ink-primary)] uppercase hover:border-[var(--border-rule)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {copiedSvg ? (
              <>
                <Check className="h-3.5 w-3.5 text-[var(--status-ok)]" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy SVG</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="swiss-btn inline-flex cursor-pointer items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2.5 font-mono text-xs font-bold text-[var(--ink-secondary)] uppercase hover:border-[var(--border-rule)] hover:text-[var(--ink-primary)]"
          >
            {savedPulse ? (
              <>
                <Check className="h-3.5 w-3.5 text-[var(--status-ok)]" aria-hidden="true" />
                <span>Saved</span>
              </>
            ) : (
              <>
                <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Save Slot</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
