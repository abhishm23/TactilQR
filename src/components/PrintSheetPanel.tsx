import { useMemo } from 'react';
import { Download, Printer } from 'lucide-react';
import type { PrintSheetConfig, PrintSheetPresetId } from '../types/barcode';
import {
  PRINT_SHEET_PRESETS,
  generatePrintSheetSvg,
  getPrintSheetPreset,
} from '../lib/printSheet';

interface PrintSheetPanelProps {
  config: PrintSheetConfig;
  qrSvg: string | null;
  barcodeSvg: string | null;
  sourceKind: 'qr' | 'barcode';
  onSourceKindChange: (kind: 'qr' | 'barcode') => void;
  onChange: (next: PrintSheetConfig) => void;
}

export function PrintSheetPanel({
  config,
  qrSvg,
  barcodeSvg,
  sourceKind,
  onSourceKindChange,
  onChange,
}: PrintSheetPanelProps) {
  const effectiveSourceSvg =
    sourceKind === 'barcode' && barcodeSvg ? barcodeSvg : qrSvg ?? barcodeSvg ?? '';

  const sheetResult = useMemo(() => {
    if (!effectiveSourceSvg) return null;
    return generatePrintSheetSvg(effectiveSourceSvg, config);
  }, [effectiveSourceSvg, config]);

  const handleSelectPreset = (id: PrintSheetPresetId) => {
    const preset = getPrintSheetPreset(id);
    onChange({
      ...preset.config,
      caption: config.caption || preset.config.caption,
      subCaption: config.subCaption || preset.config.subCaption,
    });
  };

  const handleDownloadSheetSvg = () => {
    if (!sheetResult) return;
    const blob = new Blob([sheetResult.svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tactilqr-sheet-${config.presetId}-${config.columns}x${config.rows}.svg`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="grid grid-cols-1 border-b-2 border-[var(--border-rule)] lg:grid-cols-12">
      {/* Left Rail: Sheet Configurator (Hidden on @media print) */}
      <div className="no-print min-w-0 space-y-4 border-b-2 border-[var(--border-rule)] bg-[var(--bg-canvas)] p-3.5 sm:p-4 lg:col-span-5 lg:border-r-2 lg:border-b-0">
        <div className="flex items-center justify-between">
          <h2 className="font-mono text-[11px] font-bold tracking-[0.09em] text-[var(--ink-primary)] uppercase">
            01 / Print Sheet Imposition
          </h2>
          <span className="tnum font-mono text-[10px] text-[var(--ink-secondary)] uppercase">
            {config.pageWidthMm}×{config.pageHeightMm} mm
          </span>
        </div>

        {/* Source Symbol Switcher */}
        <div>
          <span className="mb-1.5 block font-mono text-[10px] font-bold tracking-[0.06em] text-[var(--ink-secondary)] uppercase">
            Active Symbol Source
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onSourceKindChange('qr')}
              disabled={!qrSvg}
              className={`swiss-btn cursor-pointer border py-2 font-mono text-[11px] font-bold uppercase disabled:opacity-40 ${
                sourceKind === 'qr'
                  ? 'border-[var(--border-rule)] bg-[var(--ink-primary)] text-[var(--bg-canvas)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface-1)] text-[var(--ink-primary)]'
              }`}
            >
              Active QR Studio
            </button>
            <button
              type="button"
              onClick={() => onSourceKindChange('barcode')}
              disabled={!barcodeSvg}
              className={`swiss-btn cursor-pointer border py-2 font-mono text-[11px] font-bold uppercase disabled:opacity-40 ${
                sourceKind === 'barcode'
                  ? 'border-[var(--border-rule)] bg-[var(--ink-primary)] text-[var(--bg-canvas)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface-1)] text-[var(--ink-primary)]'
              }`}
            >
              Active 1D/2D Barcode
            </button>
          </div>
        </div>

        {/* Sheet Presets */}
        <div>
          <span className="mb-1.5 block font-mono text-[10px] font-bold tracking-[0.06em] text-[var(--ink-secondary)] uppercase">
            Paper &amp; Thermal Sheet Presets
          </span>
          <div className="space-y-1.5">
            {PRINT_SHEET_PRESETS.map((preset) => {
              const active = config.presetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  data-testid={`sheet-preset-${preset.id}`}
                  onClick={() => handleSelectPreset(preset.id)}
                  className={`swiss-btn flex w-full cursor-pointer items-center justify-between gap-2 border px-3 py-2 text-left ${
                    active
                      ? 'border-[var(--border-rule)] bg-[var(--ink-primary)] text-[var(--bg-canvas)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface-1)] text-[var(--ink-primary)] hover:border-[var(--border-rule)]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold">{preset.label}</p>
                    <p
                      className={`truncate text-[11px] ${
                        active ? 'text-[var(--bg-canvas)]/75' : 'text-[var(--ink-secondary)]'
                      }`}
                    >
                      {preset.description}
                    </p>
                  </div>
                  <span className="tnum shrink-0 font-mono text-[10px] font-bold">
                    {preset.config.columns * preset.config.rows}×
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Grid & Margin Numeric Controls */}
        <div className="grid grid-cols-2 gap-2.5 border border-[var(--border-hairline)] bg-[var(--bg-surface-1)] p-3 sm:grid-cols-4">
          <label className="block">
            <span className="mb-1 block font-mono text-[10px] font-bold text-[var(--ink-secondary)] uppercase">
              Columns
            </span>
            <input
              type="number"
              data-testid="sheet-cols-input"
              min={1}
              max={6}
              value={config.columns}
              onChange={(event) =>
                onChange({
                  ...config,
                  columns: Math.max(1, Math.min(6, Number(event.target.value) || 1)),
                })
              }
              className="tnum w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1.5 font-mono text-xs font-bold text-[var(--ink-primary)]"
            />
          </label>
          <label className="block">
            <span className="mb-1 block font-mono text-[10px] font-bold text-[var(--ink-secondary)] uppercase">
              Rows
            </span>
            <input
              type="number"
              data-testid="sheet-rows-input"
              min={1}
              max={10}
              value={config.rows}
              onChange={(event) =>
                onChange({
                  ...config,
                  rows: Math.max(1, Math.min(10, Number(event.target.value) || 1)),
                })
              }
              className="tnum w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1.5 font-mono text-xs font-bold text-[var(--ink-primary)]"
            />
          </label>
          <label className="block">
            <span className="mb-1 block font-mono text-[10px] font-bold text-[var(--ink-secondary)] uppercase">
              Gap (mm)
            </span>
            <input
              type="number"
              min={0}
              max={15}
              value={config.gapXMm}
              onChange={(event) => {
                const gap = Math.max(0, Math.min(15, Number(event.target.value) || 0));
                onChange({ ...config, gapXMm: gap, gapYMm: gap });
              }}
              className="tnum w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1.5 font-mono text-xs font-bold text-[var(--ink-primary)]"
            />
          </label>
          <label className="block">
            <span className="mb-1 block font-mono text-[10px] font-bold text-[var(--ink-secondary)] uppercase">
              Margin
            </span>
            <input
              type="number"
              min={3}
              max={30}
              value={config.marginLeftMm}
              onChange={(event) => {
                const margin = Math.max(3, Math.min(30, Number(event.target.value) || 3));
                onChange({ ...config, marginLeftMm: margin, marginTopMm: margin });
              }}
              className="tnum w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1.5 font-mono text-xs font-bold text-[var(--ink-primary)]"
            />
          </label>
        </div>

        {/* Captions & Crop Marks */}
        <div className="space-y-2.5">
          <div>
            <label
              htmlFor="sheet-caption-input"
              className="mb-1 block font-mono text-[10px] font-bold text-[var(--ink-secondary)] uppercase"
            >
              Cell Caption Text
            </label>
            <input
              id="sheet-caption-input"
              type="text"
              value={config.caption}
              onChange={(event) => onChange({ ...config, caption: event.target.value })}
              className="w-full min-w-0 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-2 font-mono text-xs text-[var(--ink-primary)] focus:border-[var(--border-rule)] focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="sheet-subcaption-input"
              className="mb-1 block font-mono text-[10px] font-bold text-[var(--ink-secondary)] uppercase"
            >
              Secondary Footnote Line
            </label>
            <input
              id="sheet-subcaption-input"
              type="text"
              value={config.subCaption}
              onChange={(event) => onChange({ ...config, subCaption: event.target.value })}
              className="w-full min-w-0 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-2 font-mono text-xs text-[var(--ink-primary)] focus:border-[var(--border-rule)] focus:outline-none"
            />
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--ink-secondary)]">
            <input
              type="checkbox"
              checked={config.showCropMarks}
              onChange={(event) =>
                onChange({ ...config, showCropMarks: event.target.checked })
              }
              className="h-3.5 w-3.5 accent-[var(--accent-primary)]"
            />
            <span>Render precision millimeter crop marks around every label cell</span>
          </label>
        </div>

        {/* Sheet Summary Readout */}
        {sheetResult && (
          <dl className="tnum grid grid-cols-3 gap-2 border-t border-[var(--border-hairline)] pt-3 font-mono text-[11px]">
            <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface-1)] p-2">
              <dt className="text-[9px] text-[var(--ink-secondary)] uppercase">Total Labels</dt>
              <dd className="font-bold text-[var(--ink-primary)]">{sheetResult.totalLabels}</dd>
            </div>
            <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface-1)] p-2">
              <dt className="text-[9px] text-[var(--ink-secondary)] uppercase">Cell Size</dt>
              <dd className="font-bold text-[var(--ink-primary)]">
                {sheetResult.cellWidthMm.toFixed(1)}×{sheetResult.cellHeightMm.toFixed(1)} mm
              </dd>
            </div>
            <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface-1)] p-2">
              <dt className="text-[9px] text-[var(--ink-secondary)] uppercase">Crop Marks</dt>
              <dd className="font-bold text-[var(--ink-primary)]">
                {config.showCropMarks ? 'ENABLED' : 'OFF'}
              </dd>
            </div>
          </dl>
        )}
      </div>

      {/* Right Stage: Live Vector Sheet Proof + Print Isolation Target */}
      <div className="flex min-w-0 flex-col bg-[var(--bg-canvas)] lg:col-span-7">
        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-rule)] bg-[var(--bg-surface-1)] px-3.5 py-2.5 sm:px-4">
          <h2 className="font-mono text-[11px] font-bold tracking-[0.09em] text-[var(--ink-primary)] uppercase">
            02 / Live Vector Sheet Proof
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="download-sheet-svg-btn"
              disabled={!sheetResult}
              onClick={handleDownloadSheetSvg}
              className="swiss-btn swiss-primary-btn inline-flex cursor-pointer items-center gap-1.5 px-3 py-1.5 font-mono text-[11px] font-bold uppercase disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download Sheet .svg</span>
            </button>
            <button
              type="button"
              data-testid="print-sheet-btn"
              disabled={!sheetResult}
              onClick={handlePrint}
              className="swiss-btn inline-flex cursor-pointer items-center gap-1.5 border border-[var(--border-rule)] bg-[var(--bg-canvas)] px-3 py-1.5 font-mono text-[11px] font-bold text-[var(--ink-primary)] uppercase hover:bg-[var(--bg-surface-2)] disabled:opacity-40"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Print Sheet</span>
            </button>
          </div>
        </div>

        <div className="swiss-drafting-stage flex flex-1 items-center justify-center p-4 sm:p-8">
          {sheetResult ? (
            <div
              data-testid="print-sheet-preview"
              className="print-sheet-target w-full max-w-[490px] border-2 border-[var(--border-rule)] bg-white p-2 shadow-lg"
            >
              <div
                className="qr-svg-host w-full"
                dangerouslySetInnerHTML={{ __html: sheetResult.svg }}
              />
            </div>
          ) : (
            <p className="font-mono text-xs text-[var(--ink-secondary)]">
              Create a valid QR code or 1D/2D barcode first to compose a printable multi-label
              sheet.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
