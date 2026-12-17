import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Grid2x2,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import type {
  BarcodeFormatId,
  BarcodeWriteResult,
  DecodedBarcodeResult,
} from '../types/barcode';
import {
  BARCODE_FORMATS,
  autoCompleteBarcodeCheckDigit,
  getBarcodeFormatMeta,
  validateBarcodePayload,
} from '../lib/payloadBuilder';
import {
  barcodeSvgToPngBlob,
  decodeSvgString,
  generateBarcode,
} from '../lib/zxingEngine';

interface BarcodeStudioPanelProps {
  format: BarcodeFormatId;
  value: string;
  caption: string;
  onFormatChange: (next: BarcodeFormatId) => void;
  onValueChange: (next: string) => void;
  onCaptionChange: (next: string) => void;
  onBarcodeRendered: (svg: string | null) => void;
  onSendToPrintSheet: (svg: string, label: string) => void;
}

const CATEGORIES: ReadonlyArray<{ id: '1D-Retail' | '1D-Logistics' | '2D-Matrix'; label: string }> = [
  { id: '1D-Retail', label: '1D Retail (GS1)' },
  { id: '1D-Logistics', label: '1D Logistics' },
  { id: '2D-Matrix', label: '2D Matrix' },
];

export function BarcodeStudioPanel({
  format,
  value,
  caption,
  onFormatChange,
  onValueChange,
  onCaptionChange,
  onBarcodeRendered,
  onSendToPrintSheet,
}: BarcodeStudioPanelProps) {
  const [withHRT, setWithHRT] = useState(true);
  const [withQuietZones, setWithQuietZones] = useState(true);
  const [previewMode, setPreviewMode] = useState<'thermal-3d' | 'vector'>('thermal-3d');
  const [writeResult, setWriteResult] = useState<BarcodeWriteResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [copiedSvg, setCopiedSvg] = useState(false);
  const [verifyState, setVerifyState] = useState<{
    status: 'idle' | 'verifying' | 'verified' | 'failed';
    result: DecodedBarcodeResult | null;
  }>({ status: 'idle', result: null });

  const tiltRef = useRef<HTMLDivElement>(null);
  const [isTilting, setIsTilting] = useState(false);

  const meta = useMemo(() => getBarcodeFormatMeta(format), [format]);
  const validation = useMemo(
    () => validateBarcodePayload(format, value),
    [format, value],
  );

  // Filter out standard QRCode (owned by QR Studio) while keeping MicroQRCode & all 1D/2D symbologies
  const availableFormats = useMemo(
    () => BARCODE_FORMATS.filter((item) => item.id !== 'QRCode'),
    [],
  );

  useEffect(() => {
    let cancelled = false;
    setVerifyState({ status: 'idle', result: null });

    if (!validation.valid || !validation.normalizedValue) {
      setWriteResult(null);
      onBarcodeRendered(null);
      return;
    }

    setLoading(true);
    generateBarcode({
      format,
      text: validation.normalizedValue,
      scale: meta.is2D ? 6 : 4,
      withHRT,
      withQuietZones,
    })
      .then((res) => {
        if (cancelled) return;
        setWriteResult(res);
        onBarcodeRendered(res.error ? null : res.svg);
      })
      .catch((err) => {
        if (cancelled) return;
        setWriteResult({
          format,
          text: validation.normalizedValue,
          svg: '',
          pngBytes: null,
          width: 0,
          height: 0,
          error: err instanceof Error ? err.message : 'WASM barcode encoding failed.',
        });
        onBarcodeRendered(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [format, validation.valid, validation.normalizedValue, withHRT, withQuietZones, meta.is2D, onBarcodeRendered]);

  const handleSelectFormat = (nextFormat: BarcodeFormatId) => {
    onFormatChange(nextFormat);
    const nextMeta = getBarcodeFormatMeta(nextFormat);
    const checkCurrent = validateBarcodePayload(nextFormat, value);
    if (!checkCurrent.valid) {
      onValueChange(nextMeta.example);
    }
  };

  const handleFixCheckDigit = () => {
    const fixed = autoCompleteBarcodeCheckDigit(format, value);
    onValueChange(fixed);
  };

  const handleVerifyOffline = async () => {
    if (!writeResult?.svg) return;
    setVerifyState({ status: 'verifying', result: null });
    const decoded = await decodeSvgString(writeResult.svg, 1024);
    const matched =
      decoded.isValid &&
      (decoded.text === validation.normalizedValue ||
        decoded.text.replace(/\s+/g, '') === validation.normalizedValue.replace(/\s+/g, ''));
    setVerifyState({
      status: matched ? 'verified' : 'failed',
      result: decoded,
    });
  };

  const handleDownloadSvg = () => {
    if (!writeResult?.svg) return;
    const blob = new Blob([writeResult.svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tactilqr-${format.toLowerCase()}-${validation.normalizedValue.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'code'}.svg`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadPng = async () => {
    if (!writeResult?.svg) return;
    const blob = await barcodeSvgToPngBlob(writeResult.svg, 1024);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tactilqr-${format.toLowerCase()}-${validation.normalizedValue.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'code'}.png`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleCopySvg = async () => {
    if (!writeResult?.svg) return;
    try {
      await navigator.clipboard.writeText(writeResult.svg);
      setCopiedSvg(true);
      window.setTimeout(() => setCopiedSvg(false), 1800);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (previewMode !== 'thermal-3d' || !tiltRef.current) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - rect.left) / Math.max(rect.width, 1);
    const py = (event.clientY - rect.top) / Math.max(rect.height, 1);
    tiltRef.current.style.setProperty('--tilt-x', `${((0.5 - py) * 14).toFixed(2)}deg`);
    tiltRef.current.style.setProperty('--tilt-y', `${((px - 0.5) * 16).toFixed(2)}deg`);
    if (!isTilting) setIsTilting(true);
  };

  const handlePointerLeave = () => {
    if (!tiltRef.current) return;
    tiltRef.current.style.setProperty('--tilt-x', '0deg');
    tiltRef.current.style.setProperty('--tilt-y', '0deg');
    setIsTilting(false);
  };

  const canAutoFix =
    (format === 'EAN-13' && value.replace(/\D/g, '').length >= 12) ||
    (format === 'EAN-8' && value.replace(/\D/g, '').length >= 7) ||
    (format === 'UPC-A' && value.replace(/\D/g, '').length >= 11) ||
    (format === 'ITF' && value.replace(/\D/g, '').length % 2 === 1) ||
    format === 'Code39';

  return (
    <div className="grid grid-cols-1 border-b-2 border-[var(--border-rule)] lg:grid-cols-12">
      {/* Left Rail: Format Matrix + Input + Check-Digit Breakdown */}
      <div className="min-w-0 border-b-2 border-[var(--border-rule)] bg-[var(--bg-canvas)] lg:col-span-5 lg:border-r-2 lg:border-b-0">
        <section className="border-b border-[var(--border-rule)] p-3.5 sm:p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-mono text-[11px] font-bold tracking-[0.09em] text-[var(--ink-primary)] uppercase">
              01 / Symbology Selector
            </h2>
            <span className="font-mono text-[10px] text-[var(--ink-secondary)] uppercase">
              Local zxing-wasm Writer
            </span>
          </div>

          <div className="space-y-3">
            {CATEGORIES.map((category) => {
              const items = availableFormats.filter((f) => f.category === category.id);
              return (
                <div key={category.id}>
                  <p className="mb-1.5 font-mono text-[10px] font-bold tracking-[0.06em] text-[var(--ink-secondary)] uppercase">
                    {category.label}
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {items.map((item) => {
                      const active = format === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          data-testid={`barcode-fmt-${item.id}`}
                          onClick={() => handleSelectFormat(item.id)}
                          className={`swiss-btn cursor-pointer border px-2 py-2 text-left font-mono text-[11px] font-bold ${
                            active
                              ? 'border-[var(--border-rule)] bg-[var(--ink-primary)] text-[var(--bg-canvas)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface-1)] text-[var(--ink-primary)] hover:border-[var(--border-rule)]'
                          }`}
                        >
                          <span className="block truncate">{item.label}</span>
                          <span
                            className={`mt-0.5 block truncate text-[9px] font-normal ${
                              active ? 'text-[var(--bg-canvas)]/75' : 'text-[var(--ink-secondary)]'
                            }`}
                          >
                            {item.expectedLengthLabel}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="space-y-3.5 p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-mono text-[11px] font-bold tracking-[0.09em] text-[var(--ink-primary)] uppercase">
              02 / Code Data &amp; Check-Digit Math
            </h2>
            <button
              type="button"
              onClick={() => onValueChange(meta.example)}
              className="cursor-pointer font-mono text-[10px] font-bold text-[var(--accent-ink)] underline uppercase"
            >
              Load Example
            </button>
          </div>

          <p className="text-xs text-[var(--ink-secondary)]">{meta.description}</p>

          <div>
            <label
              htmlFor="barcode-value-input"
              className="mb-1 block font-mono text-[10px] font-bold tracking-[0.06em] text-[var(--ink-secondary)] uppercase"
            >
              {meta.label} Value ({meta.expectedLengthLabel})
            </label>
            <div className="flex gap-1.5">
              <input
                id="barcode-value-input"
                data-testid="barcode-value-input"
                type="text"
                value={value}
                onChange={(event) => onValueChange(event.target.value)}
                placeholder={meta.example}
                className="tnum min-w-0 flex-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-sm font-bold text-[var(--ink-primary)] focus:border-[var(--border-rule)] focus:outline-none"
              />
              {meta.supportsCheckDigit && (
                <button
                  type="button"
                  data-testid="barcode-autofix-btn"
                  disabled={!canAutoFix}
                  onClick={handleFixCheckDigit}
                  className="swiss-btn inline-flex shrink-0 cursor-pointer items-center gap-1 border border-[var(--border-rule)] bg-[var(--bg-surface-1)] px-2.5 py-2 font-mono text-[10px] font-bold text-[var(--ink-primary)] uppercase hover:bg-[var(--bg-surface-2)] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Compute</span>
                </button>
              )}
            </div>
          </div>

          {/* Actionable Error Banner */}
          {validation.errors.length > 0 && (
            <div
              role="alert"
              data-testid="barcode-error-banner"
              className="border-l-4 border-[var(--status-danger)] bg-[var(--status-danger-bg)] p-3 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 space-y-1">
                  <p className="flex items-center gap-1.5 font-mono text-[11px] font-bold text-[var(--status-danger)] uppercase">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    Invalid {meta.label} Input
                  </p>
                  {validation.errors.map((err) => (
                    <p key={err} className="font-mono text-[11px] text-[var(--ink-primary)]">
                      {err}
                    </p>
                  ))}
                </div>
                {canAutoFix && (
                  <button
                    type="button"
                    data-testid="barcode-fix-inline-btn"
                    onClick={handleFixCheckDigit}
                    className="swiss-btn shrink-0 cursor-pointer border border-[var(--status-danger)] bg-[var(--bg-canvas)] px-2.5 py-1 font-mono text-[10px] font-bold text-[var(--status-danger)] uppercase hover:bg-[var(--status-danger)] hover:text-white"
                  >
                    Fix Check Digit
                  </button>
                )}
              </div>
            </div>
          )}

          {validation.warnings.length > 0 && (
            <div className="border-l-4 border-[var(--status-warn)] bg-[var(--status-warn-bg)] px-3 py-2 font-mono text-[11px] text-[var(--status-warn)]">
              {validation.warnings.map((warn) => (
                <p key={warn}>{warn}</p>
              ))}
            </div>
          )}

          {/* Mod-10 Check-Digit Breakdown Panel */}
          {validation.checkDigit.applicable && (
            <div
              data-testid="check-digit-breakdown"
              className="border border-[var(--border-hairline)] bg-[var(--bg-surface-1)] p-3"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold tracking-[0.06em] text-[var(--ink-primary)] uppercase">
                  {validation.checkDigit.algorithm} Breakdown
                </span>
                <span
                  className={`font-mono text-[10px] font-bold uppercase ${
                    validation.checkDigit.matches
                      ? 'text-[var(--status-ok)]'
                      : 'text-[var(--status-danger)]'
                  }`}
                >
                  {validation.checkDigit.matches ? 'Check-Digit Valid' : 'Mismatch'}
                </span>
              </div>
              <dl className="tnum grid grid-cols-2 gap-2 font-mono text-[11px]">
                <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5">
                  <dt className="text-[9px] text-[var(--ink-secondary)] uppercase">Data Digits</dt>
                  <dd className="font-bold text-[var(--ink-primary)]">
                    {validation.checkDigit.dataDigits || '—'}
                  </dd>
                </div>
                <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5">
                  <dt className="text-[9px] text-[var(--ink-secondary)] uppercase">Weighted Sum</dt>
                  <dd className="font-bold text-[var(--ink-primary)]">
                    {validation.checkDigit.weightedSum}
                  </dd>
                </div>
                <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5">
                  <dt className="text-[9px] text-[var(--ink-secondary)] uppercase">
                    Expected Check Digit
                  </dt>
                  <dd
                    data-testid="expected-check-digit"
                    className="font-bold text-[var(--status-ok)]"
                  >
                    {validation.checkDigit.computedCheckDigit ?? '—'}
                  </dd>
                </div>
                <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5">
                  <dt className="text-[9px] text-[var(--ink-secondary)] uppercase">
                    Normalized Code
                  </dt>
                  <dd className="truncate font-bold text-[var(--ink-primary)]">
                    {validation.checkDigit.normalizedCode || '—'}
                  </dd>
                </div>
              </dl>
            </div>
          )}

          {/* Label Options */}
          <div className="space-y-2.5 border-t border-[var(--border-hairline)] pt-3">
            <div>
              <label
                htmlFor="barcode-caption-input"
                className="mb-1 block font-mono text-[10px] font-bold tracking-[0.06em] text-[var(--ink-secondary)] uppercase"
              >
                Thermal Shelf Label Title
              </label>
              <input
                id="barcode-caption-input"
                type="text"
                value={caption}
                onChange={(event) => onCaptionChange(event.target.value)}
                placeholder="NORDIC ROAST 250G SINGLE ORIGIN"
                className="w-full min-w-0 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-2 font-mono text-xs text-[var(--ink-primary)] focus:border-[var(--border-rule)] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-[var(--ink-secondary)]">
                <input
                  type="checkbox"
                  checked={withHRT}
                  onChange={(event) => setWithHRT(event.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--accent-primary)]"
                />
                <span>Human-Readable Text</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-[var(--ink-secondary)]">
                <input
                  type="checkbox"
                  checked={withQuietZones}
                  onChange={(event) => setWithQuietZones(event.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--accent-primary)]"
                />
                <span>Include Quiet Zones</span>
              </label>
            </div>
          </div>
        </section>
      </div>

      {/* Right Stage: 3D Thermal Shelf Label & Vector Export Dock */}
      <div className="flex min-w-0 flex-col bg-[var(--bg-canvas)] lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-rule)] bg-[var(--bg-surface-1)] px-3.5 py-2.5 sm:px-4">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPreviewMode('thermal-3d')}
              className={`swiss-btn cursor-pointer border px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase ${
                previewMode === 'thermal-3d'
                  ? 'border-[var(--border-rule)] bg-[var(--ink-primary)] text-[var(--bg-canvas)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]'
              }`}
            >
              3D Thermal Label
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode('vector')}
              className={`swiss-btn cursor-pointer border px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase ${
                previewMode === 'vector'
                  ? 'border-[var(--border-rule)] bg-[var(--ink-primary)] text-[var(--bg-canvas)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]'
              }`}
            >
              Vector Proof
            </button>
          </div>
          <span className="tnum font-mono text-[10px] text-[var(--ink-secondary)] uppercase">
            {meta.label} · {validation.valid ? 'READY' : 'NEEDS VALID INPUT'}
          </span>
        </div>

        {/* 3D Stage Viewport */}
        <div
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          className="swiss-drafting-stage stage-3d-scene relative flex min-h-[340px] flex-1 flex-col items-center justify-center border-b border-[var(--border-rule)] p-6 sm:min-h-[390px]"
        >
          {loading ? (
            <div className="w-full max-w-sm border border-[var(--border-rule)] bg-[var(--bg-canvas)] p-6 text-center">
              <div className="relative mx-auto h-20 w-full overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface-1)]">
                <div className="swiss-shimmer-bar absolute inset-x-0 h-5 bg-[var(--accent-primary)]/20" />
              </div>
              <p className="mt-3 font-mono text-[11px] font-bold text-[var(--ink-secondary)] uppercase">
                Synthesizing {meta.label} via Local WASM...
              </p>
            </div>
          ) : writeResult?.error || !writeResult?.svg ? (
            <div className="max-w-sm border-2 border-[var(--status-danger)] bg-[var(--bg-canvas)] p-5 text-center">
              <AlertTriangle className="mx-auto h-6 w-6 text-[var(--status-danger)]" />
              <p className="mt-2 font-mono text-xs font-bold uppercase">
                {writeResult?.error ?? 'Enter valid barcode data to render.'}
              </p>
            </div>
          ) : (
            <div
              ref={tiltRef}
              className={`stage-3d-object w-full max-w-[400px] ${isTilting ? 'is-tilting' : ''}`}
            >
              {previewMode === 'thermal-3d' ? (
                <div className="substrate-thermal-liner p-5">
                  <div className="thermal-sticker-body p-5">
                    <div className="mb-3 flex items-center justify-between border-b border-dashed border-black/30 pb-1.5 font-mono text-[9px] text-[#40403E]">
                      <span className="font-bold text-black">
                        {meta.label} · 203 DPI DIRECT THERMAL
                      </span>
                      <span className="tnum">STATIC GS1/ISO</span>
                    </div>
                    <p className="mb-2 truncate text-xs font-bold tracking-[-0.01em] text-black uppercase">
                      {caption.trim() || `${meta.label} PRINT PROOF`}
                    </p>
                    <div
                      data-testid="barcode-svg-stage"
                      className={`qr-svg-host mx-auto flex items-center justify-center bg-white p-2 ${
                        meta.is2D ? 'max-w-[210px]' : 'w-full'
                      }`}
                      dangerouslySetInnerHTML={{ __html: writeResult.svg }}
                    />
                    <div className="mt-2.5 flex items-center justify-between border-t border-black/15 pt-1.5 pr-10 font-mono text-[9px] text-[#40403E]">
                      <span className="tnum truncate">{validation.normalizedValue}</span>
                      <span className="shrink-0 pl-2 font-bold text-black">TACTILQR</span>
                    </div>
                    <div className="thermal-sticker-peel" aria-hidden="true" />
                  </div>
                </div>
              ) : (
                <div className="border-2 border-[var(--border-rule)] bg-white p-6 text-black">
                  <div
                    data-testid="barcode-svg-stage"
                    className={`qr-svg-host mx-auto flex items-center justify-center ${
                      meta.is2D ? 'max-w-[230px]' : 'w-full'
                    }`}
                    dangerouslySetInnerHTML={{ __html: writeResult.svg }}
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* 03 / Barcode Verification & Export Dock */}
        <div className="space-y-3.5 p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border border-[var(--border-rule)] bg-[var(--bg-surface-1)] p-3">
            <div className="flex min-w-0 items-center gap-2.5">
              {verifyState.status === 'verified' ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-[var(--status-ok)]" />
              ) : verifyState.status === 'failed' ? (
                <AlertTriangle className="h-5 w-5 shrink-0 text-[var(--status-danger)]" />
              ) : verifyState.status === 'verifying' ? (
                <RefreshCw className="h-5 w-5 shrink-0 animate-spin text-[var(--accent-primary)]" />
              ) : (
                <ShieldCheck className="h-5 w-5 shrink-0 text-[var(--ink-primary)]" />
              )}
              <div className="min-w-0">
                <p className="font-mono text-[11px] font-bold text-[var(--ink-primary)] uppercase">
                  {verifyState.status === 'verified'
                    ? 'Barcode Round-Trip Verified Offline'
                    : verifyState.status === 'failed'
                      ? 'Barcode Decode Mismatch'
                      : 'Offline Symbology Verifier'}
                </p>
                <p className="tnum truncate font-mono text-[11px] text-[var(--ink-secondary)]">
                  {verifyState.status === 'verified' && verifyState.result
                    ? `Decoded ${verifyState.result.format}: "${verifyState.result.text}" (${verifyState.result.elapsedMs}ms)`
                    : verifyState.status === 'failed'
                      ? verifyState.result?.error ?? 'Could not confirm round-trip decode.'
                      : 'Rasterizes vector SVG and verifies decode via local zxing-wasm.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              data-testid="barcode-verify-btn"
              disabled={!writeResult?.svg || verifyState.status === 'verifying'}
              onClick={handleVerifyOffline}
              className="swiss-btn inline-flex cursor-pointer items-center gap-1.5 border border-[var(--border-rule)] bg-[var(--bg-canvas)] px-3 py-1.5 font-mono text-[11px] font-bold text-[var(--ink-primary)] uppercase hover:bg-[var(--bg-surface-2)] disabled:opacity-40"
            >
              <ScanLine className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              <span>Verify Offline</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="download-barcode-svg-btn"
              disabled={!writeResult?.svg}
              onClick={handleDownloadSvg}
              className="swiss-btn swiss-primary-btn inline-flex flex-1 cursor-pointer items-center justify-center gap-2 px-4 py-2.5 font-mono text-xs font-bold uppercase disabled:opacity-40 sm:flex-none"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Download Vector .svg</span>
            </button>

            <button
              type="button"
              data-testid="download-barcode-png-btn"
              disabled={!writeResult?.svg}
              onClick={handleDownloadPng}
              className="swiss-btn inline-flex cursor-pointer items-center gap-1.5 border border-[var(--border-rule)] bg-[var(--bg-canvas)] px-3.5 py-2.5 font-mono text-xs font-bold text-[var(--ink-primary)] uppercase hover:bg-[var(--bg-surface-2)] disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download .png</span>
            </button>

            <button
              type="button"
              disabled={!writeResult?.svg}
              onClick={handleCopySvg}
              className="swiss-btn inline-flex cursor-pointer items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-surface-1)] px-3 py-2.5 font-mono text-xs font-bold text-[var(--ink-primary)] uppercase hover:border-[var(--border-rule)] disabled:opacity-40"
            >
              {copiedSvg ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[var(--status-ok)]" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy SVG</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={!writeResult?.svg}
              onClick={() => {
                if (writeResult?.svg) {
                  onSendToPrintSheet(
                    writeResult.svg,
                    caption.trim() || `${meta.label} ${validation.normalizedValue}`,
                  );
                }
              }}
              className="swiss-btn inline-flex cursor-pointer items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2.5 font-mono text-xs font-bold text-[var(--ink-secondary)] uppercase hover:border-[var(--border-rule)] hover:text-[var(--ink-primary)] disabled:opacity-40"
            >
              <Grid2x2 className="h-3.5 w-3.5" />
              <span>Tile on Print Sheet</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
