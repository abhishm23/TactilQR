import { useCallback, useEffect, useMemo, useState } from 'react';
import { ExternalLink, ShieldCheck } from 'lucide-react';
import type {
  BarcodeFormatId,
  DecodedBarcodeResult,
  PrintSheetConfig,
  QrPayloadState,
  QrStyleConfig,
  SamplePreset,
  SavedDesignSlot,
  StudioMode,
  SubstratePreview,
  ThemeMode,
  WorkspaceSnapshot,
} from './types/barcode';
import { buildQrPayload } from './lib/payloadBuilder';
import {
  renderStyledQrImageData,
  renderStyledQrPngBlob,
  renderStyledQrSvg,
} from './lib/qrStyleRenderer';
import { auditQrScannability } from './lib/scannabilityAudit';
import { decodeBarcodeInput, initZxingEngine } from './lib/zxingEngine';
import {
  clearWorkspaceStorage,
  createDefaultWorkspace,
  exportWorkspaceBackupJson,
  loadWorkspace,
  parseWorkspaceBackupJson,
  saveWorkspace,
} from './lib/workspaceStorage';
import { SwissRegistrationCanvas } from './components/SwissRegistrationCanvas';
import { SwissHeader } from './components/SwissHeader';
import { SamplePresetStrip } from './components/SamplePresetStrip';
import { QrPayloadForm } from './components/QrPayloadForm';
import { QrGeometryControls } from './components/QrGeometryControls';
import { PrintmakerStage3D } from './components/PrintmakerStage3D';
import { BarcodeStudioPanel } from './components/BarcodeStudioPanel';
import { ScanTrapCheckPanel } from './components/ScanTrapCheckPanel';
import { PrintSheetPanel } from './components/PrintSheetPanel';
import { TermsModal } from './components/TermsModal';

export default function App() {
  const [initial] = useState<WorkspaceSnapshot>(() => loadWorkspace());

  const [theme, setTheme] = useState<ThemeMode>(initial.theme);
  const [activeMode, setActiveMode] = useState<StudioMode>(initial.activeMode);
  const [substrate, setSubstrate] = useState<SubstratePreview>(initial.substrate);
  const [qrPayload, setQrPayload] = useState<QrPayloadState>(initial.qrPayload);
  const [qrStyle, setQrStyle] = useState<QrStyleConfig>(initial.qrStyle);
  const [barcodeFormat, setBarcodeFormat] = useState<BarcodeFormatId>(initial.barcodeFormat);
  const [barcodeValue, setBarcodeValue] = useState<string>(initial.barcodeValue);
  const [barcodeCaption, setBarcodeCaption] = useState<string>('NORDIC ROAST 250G SINGLE ORIGIN');
  const [printSheet, setPrintSheet] = useState<PrintSheetConfig>(initial.printSheet);
  const [printSourceKind, setPrintSourceKind] = useState<'qr' | 'barcode'>('qr');
  const [savedDesigns, setSavedDesigns] = useState<SavedDesignSlot[]>(initial.savedDesigns);
  const [recentPresetIds, setRecentPresetIds] = useState<string[]>(initial.recentPresetIds);
  const [activePresetId, setActivePresetId] = useState<string | null>(
    initial.recentPresetIds[0] ?? 'studio-guest-wifi',
  );
  const [termsOpen, setTermsOpen] = useState(false);

  const [latestBarcodeSvg, setLatestBarcodeSvg] = useState<string | null>(null);
  const [verifyState, setVerifyState] = useState<{
    status: 'idle' | 'verifying' | 'verified' | 'failed';
    result: DecodedBarcodeResult | null;
  }>({ status: 'idle', result: null });

  // Sync theme attribute to <html>
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Pre-warm self-hosted local zxing-wasm binary (0 external CDN calls)
  useEffect(() => {
    void initZxingEngine();
  }, []);

  // Persist workspace snapshot in browser localStorage
  const currentSnapshot = useMemo<WorkspaceSnapshot>(
    () => ({
      schemaVersion: 1,
      app: 'TactilQR',
      updatedAt: new Date().toISOString(),
      theme,
      activeMode,
      substrate,
      qrPayload,
      qrStyle,
      barcodeFormat,
      barcodeValue,
      printSheet,
      savedDesigns,
      recentPresetIds,
    }),
    [
      theme,
      activeMode,
      substrate,
      qrPayload,
      qrStyle,
      barcodeFormat,
      barcodeValue,
      printSheet,
      savedDesigns,
      recentPresetIds,
    ],
  );

  useEffect(() => {
    saveWorkspace(currentSnapshot);
  }, [currentSnapshot]);

  // Deterministic QR Payload + Vector SVG Synthesis
  const builtPayload = useMemo(() => buildQrPayload(qrPayload), [qrPayload]);

  const qrRender = useMemo(() => {
    if (!builtPayload.valid || !builtPayload.rawText) return null;
    try {
      return renderStyledQrSvg(builtPayload.rawText, qrStyle);
    } catch {
      return null;
    }
  }, [builtPayload.valid, builtPayload.rawText, qrStyle]);

  // Reset round-trip verification state whenever QR content or geometry changes
  useEffect(() => {
    setVerifyState({ status: 'idle', result: null });
  }, [builtPayload.rawText, qrStyle]);

  const auditReport = useMemo(
    () =>
      auditQrScannability({
        payload: builtPayload,
        style: qrStyle,
        moduleCount: qrRender?.moduleCount ?? 29,
        logoAreaPercent: qrRender?.logoAreaPercent ?? 0,
        roundTripResult: verifyState.result,
      }),
    [builtPayload, qrStyle, qrRender?.moduleCount, qrRender?.logoAreaPercent, verifyState.result],
  );

  // Smooth Circular View-Transition Theme Toggle (honors prefers-reduced-motion)
  const handleToggleTheme = (event: React.MouseEvent<HTMLButtonElement>) => {
    const nextTheme: ThemeMode = theme === 'light' ? 'dark' : 'light';
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (typeof document.startViewTransition !== 'function' || reducedMotion) {
      setTheme(nextTheme);
      return;
    }

    const x = event.clientX || window.innerWidth - 60;
    const y = event.clientY || 28;
    const maxRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );
    document.documentElement.style.setProperty('--vt-x', `${x}px`);
    document.documentElement.style.setProperty('--vt-y', `${y}px`);
    document.documentElement.style.setProperty('--vt-r', `${Math.ceil(maxRadius)}px`);

    document.startViewTransition(() => {
      document.documentElement.setAttribute('data-theme', nextTheme);
      setTheme(nextTheme);
    });
  };

  // Apply 1-click Sample Preset
  const handleSelectPreset = (preset: SamplePreset) => {
    setActivePresetId(preset.id);
    setRecentPresetIds((prev) => [preset.id, ...prev.filter((id) => id !== preset.id)].slice(0, 8));

    if (preset.targetMode === 'barcode' && preset.barcode) {
      setBarcodeFormat(preset.barcode.format);
      setBarcodeValue(preset.barcode.value);
      setBarcodeCaption(preset.barcode.caption);
      setActiveMode('barcode');
      return;
    }

    if (preset.qrPayload) {
      setQrPayload((prev) => ({
        ...prev,
        ...preset.qrPayload,
        kind: preset.qrPayload!.kind,
        url: preset.qrPayload!.url ? { ...prev.url, ...preset.qrPayload!.url } : prev.url,
        wifi: preset.qrPayload!.wifi ? { ...prev.wifi, ...preset.qrPayload!.wifi } : prev.wifi,
        vcard: preset.qrPayload!.vcard
          ? { ...prev.vcard, ...preset.qrPayload!.vcard }
          : prev.vcard,
        upi: preset.qrPayload!.upi ? { ...prev.upi, ...preset.qrPayload!.upi } : prev.upi,
        email: preset.qrPayload!.email
          ? { ...prev.email, ...preset.qrPayload!.email }
          : prev.email,
        sms: preset.qrPayload!.sms ? { ...prev.sms, ...preset.qrPayload!.sms } : prev.sms,
        text: preset.qrPayload!.text ? { ...prev.text, ...preset.qrPayload!.text } : prev.text,
      }));
    }
    if (preset.qrStyle) {
      setQrStyle((prev) => ({ ...prev, ...preset.qrStyle }));
    }
    setSubstrate(preset.substrate);
    setActiveMode('qr');
  };

  // Real Offline zxing-wasm Round-Trip Verification for QR Studio
  const handleVerifyQrOffline = async () => {
    if (!qrRender || !builtPayload.valid) return;
    setVerifyState({ status: 'verifying', result: null });
    try {
      const imageData = await renderStyledQrImageData(builtPayload.rawText, qrStyle, 768);
      const decoded = await decodeBarcodeInput(imageData);
      const exactMatch = decoded.isValid && decoded.text === builtPayload.rawText;
      setVerifyState({
        status: exactMatch ? 'verified' : 'failed',
        result: decoded,
      });
    } catch (err) {
      setVerifyState({
        status: 'failed',
        result: {
          isValid: false,
          text: '',
          format: 'None',
          ecLevel: '',
          version: '',
          contentType: 'Unknown',
          dynamicTrapWarning: builtPayload.trapReport,
          elapsedMs: 0,
          error: err instanceof Error ? err.message : 'Local decode failed.',
        },
      });
    }
  };

  // QR SVG / PNG / Clipboard Export
  const handleDownloadQrSvg = () => {
    if (!qrRender) return;
    const blob = new Blob([qrRender.svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tactilqr-${qrPayload.kind}-static.svg`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadQrPng = async (sizePx: 512 | 1024 | 2048) => {
    if (!builtPayload.valid || !builtPayload.rawText) return;
    const blob = await renderStyledQrPngBlob(builtPayload.rawText, qrStyle, sizePx);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tactilqr-${qrPayload.kind}-${sizePx}px.png`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleCopyQrSvg = async (): Promise<boolean> => {
    if (!qrRender) return false;
    try {
      await navigator.clipboard.writeText(qrRender.svg);
      return true;
    } catch {
      return false;
    }
  };

  // Saved Design Slots & Workspace Backup / Restore / Clear
  const handleSaveDesign = (name: string) => {
    const slot: SavedDesignSlot = {
      id: `slot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      savedAt: new Date().toISOString(),
      mode: activeMode,
      qrPayload,
      qrStyle,
      barcodeFormat,
      barcodeValue,
      printSheet,
      substrate,
    };
    setSavedDesigns((prev) => [slot, ...prev].slice(0, 24));
  };

  const handleLoadDesign = (slot: SavedDesignSlot) => {
    setActiveMode(slot.mode);
    setQrPayload(slot.qrPayload);
    setQrStyle(slot.qrStyle);
    setBarcodeFormat(slot.barcodeFormat);
    setBarcodeValue(slot.barcodeValue);
    setPrintSheet(slot.printSheet);
    setSubstrate(slot.substrate);
  };

  const handleDeleteDesign = (id: string) => {
    setSavedDesigns((prev) => prev.filter((item) => item.id !== id));
  };

  const handleExportWorkspace = () => {
    const json = exportWorkspaceBackupJson(currentSnapshot);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tactilqr-workspace-backup.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleImportWorkspace = (jsonText: string) => {
    const parsed = parseWorkspaceBackupJson(jsonText);
    if (!parsed.ok) {
      return { ok: false, error: parsed.error };
    }
    const snap = parsed.snapshot;
    setTheme(snap.theme);
    setActiveMode(snap.activeMode);
    setSubstrate(snap.substrate);
    setQrPayload(snap.qrPayload);
    setQrStyle(snap.qrStyle);
    setBarcodeFormat(snap.barcodeFormat);
    setBarcodeValue(snap.barcodeValue);
    setPrintSheet(snap.printSheet);
    setSavedDesigns(snap.savedDesigns);
    setRecentPresetIds(snap.recentPresetIds);
    return { ok: true };
  };

  const handleClearWorkspace = () => {
    clearWorkspaceStorage();
    const fresh = createDefaultWorkspace();
    setTheme(fresh.theme);
    setActiveMode(fresh.activeMode);
    setSubstrate(fresh.substrate);
    setQrPayload(fresh.qrPayload);
    setQrStyle(fresh.qrStyle);
    setBarcodeFormat(fresh.barcodeFormat);
    setBarcodeValue(fresh.barcodeValue);
    setPrintSheet(fresh.printSheet);
    setSavedDesigns([]);
    setRecentPresetIds(fresh.recentPresetIds);
    setActivePresetId('studio-guest-wifi');
  };

  const handleBarcodeRendered = useCallback((svg: string | null) => {
    setLatestBarcodeSvg(svg);
  }, []);

  const handleSendBarcodeToPrintSheet = useCallback((svg: string, label: string) => {
    setLatestBarcodeSvg(svg);
    setPrintSourceKind('barcode');
    setPrintSheet((prev) => ({
      ...prev,
      caption: label.slice(0, 48),
    }));
    setActiveMode('print');
  }, []);

  const activeScanStudioSvg =
    activeMode === 'barcode' && latestBarcodeSvg
      ? latestBarcodeSvg
      : qrRender?.svg ?? latestBarcodeSvg;

  const activeScanStudioLabel =
    activeMode === 'barcode' && latestBarcodeSvg
      ? `${barcodeFormat} ${barcodeValue}`
      : `QR ${qrPayload.kind.toUpperCase()}`;

  return (
    <div className="relative flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <SwissRegistrationCanvas />

      <SwissHeader
        activeMode={activeMode}
        onModeChange={setActiveMode}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onOpenTerms={() => setTermsOpen(true)}
        savedDesigns={savedDesigns}
        onSaveDesign={handleSaveDesign}
        onLoadDesign={handleLoadDesign}
        onDeleteDesign={handleDeleteDesign}
        onExportWorkspace={handleExportWorkspace}
        onImportWorkspace={handleImportWorkspace}
        onClearWorkspace={handleClearWorkspace}
      />

      <main className="relative z-10 mx-auto w-full max-w-[1440px] flex-1 border-x border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
        {/* Compact Swiss Typographic Masthead (No-Print) */}
        <section className="no-print flex flex-wrap items-end justify-between gap-2 border-b-2 border-[var(--border-rule)] bg-[var(--bg-canvas)] px-3.5 py-2.5 sm:px-5 sm:py-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10px] font-bold tracking-[0.09em] text-[var(--accent-ink)] uppercase">
              <span className="whitespace-nowrap">SWISS PRINTMAKER BENCH</span>
              <span aria-hidden="true">/</span>
              <span className="whitespace-nowrap">100% STATIC FOREVER-ACTIVE</span>
            </div>
            <h1 className="mt-0.5 text-lg font-bold tracking-[-0.03em] text-[var(--ink-primary)] sm:text-2xl">
              {activeMode === 'qr' && 'Static QR Print Studio & 3D Substrate Proofer'}
              {activeMode === 'barcode' && '1D Retail & 2D Industrial Barcode Forge'}
              {activeMode === 'scan' && 'Offline Barcode Decoder & Dynamic Redirect Trap-Check'}
              {activeMode === 'print' && 'Multi-Label Vector Print Sheet Imposition'}
            </h1>
          </div>

          <div className="tnum flex flex-wrap items-center gap-3 font-mono text-[11px] text-[var(--ink-secondary)]">
            <span className="inline-flex items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-surface-1)] px-2.5 py-1">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--status-ok)]" aria-hidden="true" />
              <span>Zero 14-Day Expiry Traps</span>
            </span>
            <span className="hidden border border-[var(--border-hairline)] bg-[var(--bg-surface-1)] px-2.5 py-1 sm:inline-block">
              Self-Hosted zxing-wasm · MIT
            </span>
          </div>
        </section>

        {/* MODE 1: QR STUDIO — 5:7 ASYMMETRIC PRINTMAKER SPLIT BENCH */}
        {activeMode === 'qr' && (
          <div className="grid grid-cols-1 border-b-2 border-[var(--border-rule)] lg:grid-cols-12">
            <div className="min-w-0 border-b-2 border-[var(--border-rule)] bg-[var(--bg-canvas)] lg:col-span-5 lg:border-r-2 lg:border-b-0">
              <SamplePresetStrip
                activePresetId={activePresetId}
                onSelectPreset={handleSelectPreset}
              />
              <QrPayloadForm
                payload={qrPayload}
                built={builtPayload}
                onChange={(next) => {
                  setQrPayload(next);
                  setActivePresetId(null);
                }}
              />
              <QrGeometryControls
                style={qrStyle}
                logoAreaPercent={qrRender?.logoAreaPercent ?? 0}
                onChange={(next) => {
                  setQrStyle(next);
                  setActivePresetId(null);
                }}
              />
            </div>

            <div className="min-w-0 lg:col-span-7">
              <div className="lg:sticky lg:top-14">
                <PrintmakerStage3D
                  renderResult={qrRender}
                  builtPayload={builtPayload}
                  style={qrStyle}
                  audit={auditReport}
                  substrate={substrate}
                  onSubstrateChange={setSubstrate}
                  verifyState={verifyState}
                  onVerifyOffline={handleVerifyQrOffline}
                  onDownloadSvg={handleDownloadQrSvg}
                  onDownloadPng={handleDownloadQrPng}
                  onCopySvg={handleCopyQrSvg}
                  onQuickSave={() =>
                    handleSaveDesign(
                      qrStyle.caption.trim() || `QR ${qrPayload.kind.toUpperCase()} Proof`,
                    )
                  }
                  onRestoreContrast={() =>
                    setQrStyle((prev) => ({
                      ...prev,
                      fgColor: '#000000',
                      fgColorEnd: '#000000',
                      bgColor: '#FFFFFF',
                      fillMode: 'solid',
                      transparentBg: false,
                    }))
                  }
                  onBoostEccH={() =>
                    setQrStyle((prev) => ({ ...prev, ecLevel: 'H' }))
                  }
                  onFixQuietZone={() =>
                    setQrStyle((prev) => ({ ...prev, quietZone: 4 }))
                  }
                />
              </div>
            </div>
          </div>
        )}

        {/* MODE 2: 1D/2D BARCODES */}
        {activeMode === 'barcode' && (
          <>
            <SamplePresetStrip
              activePresetId={activePresetId}
              onSelectPreset={handleSelectPreset}
            />
            <BarcodeStudioPanel
              format={barcodeFormat}
              value={barcodeValue}
              caption={barcodeCaption}
              onFormatChange={setBarcodeFormat}
              onValueChange={setBarcodeValue}
              onCaptionChange={setBarcodeCaption}
              onBarcodeRendered={handleBarcodeRendered}
              onSendToPrintSheet={handleSendBarcodeToPrintSheet}
            />
          </>
        )}

        {/* MODE 3: SCAN & TRAP-CHECK */}
        {activeMode === 'scan' && (
          <ScanTrapCheckPanel
            activeStudioSvg={activeScanStudioSvg}
            activeStudioLabel={activeScanStudioLabel}
          />
        )}

        {/* MODE 4: PRINT SHEET */}
        {activeMode === 'print' && (
          <PrintSheetPanel
            config={printSheet}
            qrSvg={qrRender?.svg ?? null}
            barcodeSvg={latestBarcodeSvg}
            sourceKind={printSourceKind}
            onSourceKindChange={setPrintSourceKind}
            onChange={setPrintSheet}
          />
        )}
      </main>

      {/* Compact Swiss Footer (No-Print) */}
      <footer className="no-print relative z-10 border-t border-[var(--border-hairline)] bg-[var(--bg-surface-1)]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-3.5 py-3 font-mono text-[11px] text-[var(--ink-secondary)] sm:px-5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-bold text-[var(--ink-primary)]">
              TactilQR · MIT License (Copyright 2026 TactilQR Contributors)
            </span>
            <span>100% Browser-Local · Zero Analytics · Zero Server Uploads</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href="https://github.com/abhishm23/TactilQR"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-[var(--ink-primary)] hover:underline"
            >
              GitHub
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
            <a
              href="https://github.com/abhishm23/TactilQR/issues"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-[var(--ink-primary)] hover:underline"
            >
              Issues
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={() => setTermsOpen(true)}
              className="cursor-pointer hover:text-[var(--ink-primary)] hover:underline"
            >
              Terms &amp; Privacy
            </button>
          </div>
        </div>
      </footer>

      <TermsModal open={termsOpen} onClose={() => setTermsOpen(false)} />
    </div>
  );
}
