import { useEffect, useRef, useState } from 'react';
import {
  Barcode,
  Bookmark,
  Check,
  Download,
  FileText,
  Grid2x2,
  Moon,
  QrCode,
  ScanLine,
  Sun,
  Trash2,
  Upload,
  WifiOff,
  X,
} from 'lucide-react';
import type { SavedDesignSlot, StudioMode, ThemeMode } from '../types/barcode';

interface SwissHeaderProps {
  activeMode: StudioMode;
  onModeChange: (mode: StudioMode) => void;
  theme: ThemeMode;
  onToggleTheme: (event: React.MouseEvent<HTMLButtonElement>) => void;
  onOpenTerms: () => void;
  savedDesigns: SavedDesignSlot[];
  onSaveDesign: (name: string) => void;
  onLoadDesign: (slot: SavedDesignSlot) => void;
  onDeleteDesign: (id: string) => void;
  onExportWorkspace: () => void;
  onImportWorkspace: (jsonText: string) => { ok: boolean; error?: string };
  onClearWorkspace: () => void;
}

const MODE_TABS: ReadonlyArray<{
  id: StudioMode;
  label: string;
  shortLabel: string;
  icon: typeof QrCode;
}> = [
  { id: 'qr', label: 'QR Studio', shortLabel: 'QR Studio', icon: QrCode },
  { id: 'barcode', label: '1D/2D Barcodes', shortLabel: 'Barcodes', icon: Barcode },
  { id: 'scan', label: 'Scan & Trap-Check', shortLabel: 'Scan', icon: ScanLine },
  { id: 'print', label: 'Print Sheet', shortLabel: 'Print', icon: Grid2x2 },
];

export function SwissHeader({
  activeMode,
  onModeChange,
  theme,
  onToggleTheme,
  onOpenTerms,
  savedDesigns,
  onSaveDesign,
  onLoadDesign,
  onDeleteDesign,
  onExportWorkspace,
  onImportWorkspace,
  onClearWorkspace,
}: SwissHeaderProps) {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [slotName, setSlotName] = useState('');
  const [importFeedback, setImportFeedback] = useState<{ ok: boolean; message: string } | null>(
    null,
  );
  const popoverRef = useRef<HTMLDivElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!popoverOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setPopoverOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPopoverOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [popoverOpen]);

  const handleSaveSlotSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = slotName.trim();
    onSaveDesign(trimmed || `Proof ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);
    setSlotName('');
    setImportFeedback({ ok: true, message: 'Saved to local browser storage.' });
  };

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const result = onImportWorkspace(text);
      if (result.ok) {
        setImportFeedback({ ok: true, message: 'Workspace backup restored.' });
      } else {
        setImportFeedback({ ok: false, message: result.error ?? 'Invalid JSON backup.' });
      }
    } catch {
      setImportFeedback({ ok: false, message: 'Could not read backup file.' });
    }
  };

  return (
    <header className="no-print sticky top-0 z-40 border-b-2 border-[var(--border-rule)] bg-[var(--bg-canvas)]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-3 py-2 lg:h-14 lg:flex-nowrap lg:px-5 lg:py-0">
        {/* Left: Swiss Brand Mark + Live Offline Pill */}
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <div className="flex items-center gap-2">
            <svg
              width="28"
              height="28"
              viewBox="0 0 64 64"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect width="64" height="64" fill="var(--bg-canvas)" />
              <rect
                x="2"
                y="2"
                width="60"
                height="60"
                fill="none"
                stroke="var(--border-rule)"
                strokeWidth="4"
              />
              <rect
                x="10"
                y="10"
                width="18"
                height="18"
                fill="none"
                stroke="var(--ink-primary)"
                strokeWidth="4"
              />
              <rect x="16" y="16" width="6" height="6" fill="var(--ink-primary)" />
              <rect
                x="36"
                y="10"
                width="18"
                height="18"
                fill="none"
                stroke="var(--ink-primary)"
                strokeWidth="4"
              />
              <rect x="42" y="16" width="6" height="6" fill="var(--ink-primary)" />
              <rect
                x="10"
                y="36"
                width="18"
                height="18"
                fill="none"
                stroke="var(--ink-primary)"
                strokeWidth="4"
              />
              <rect x="16" y="42" width="6" height="6" fill="var(--ink-primary)" />
              <rect x="36" y="36" width="8" height="8" fill="var(--accent-primary)" />
              <rect x="46" y="36" width="8" height="8" fill="var(--ink-primary)" />
              <rect x="36" y="46" width="8" height="8" fill="var(--ink-primary)" />
              <rect x="46" y="46" width="8" height="8" fill="var(--accent-primary)" />
            </svg>
            <div className="leading-none">
              <span className="block text-base font-bold tracking-[-0.03em] text-[var(--ink-primary)] sm:text-lg">
                TactilQR
              </span>
              <span className="hidden font-mono text-[10px] tracking-[0.06em] text-[var(--ink-secondary)] uppercase sm:block">
                Static Print Studio
              </span>
            </div>
          </div>

          <div
            data-testid="offline-status-pill"
            className="inline-flex items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-surface-1)] px-2 py-1 font-mono text-[10px] font-bold tracking-[0.03em] text-[var(--ink-primary)] sm:text-[11px]"
            title="All encoding, rendering, and zxing-wasm decoding execute locally in your browser."
          >
            {isOnline ? (
              <span
                className="h-2 w-2 shrink-0 bg-[var(--status-ok)]"
                aria-hidden="true"
              />
            ) : (
              <WifiOff className="h-3 w-3 shrink-0 text-[var(--status-ok)]" aria-hidden="true" />
            )}
            <span className="tnum truncate">
              {isOnline ? '0 Bytes Uploaded · Works Offline' : 'Air-Gapped Offline · 0 Bytes Uploaded'}
            </span>
          </div>
        </div>

        {/* Center: 4-Mode Swiss Segmented Bar */}
        <nav
          aria-label="Studio modes"
          className="order-3 grid w-full grid-cols-4 border border-[var(--border-rule)] bg-[var(--bg-surface-1)] lg:order-2 lg:flex lg:w-auto"
        >
          {MODE_TABS.map((tab, idx) => {
            const Icon = tab.icon;
            const active = activeMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`mode-tab-${tab.id}`}
                onClick={() => onModeChange(tab.id)}
                className={`relative flex cursor-pointer items-center justify-center gap-1.5 px-2 py-2 text-[11px] font-semibold tracking-[-0.01em] transition-colors sm:px-3.5 sm:text-xs ${
                  idx > 0 ? 'border-l border-[var(--border-hairline)]' : ''
                } ${
                  active
                    ? 'bg-[var(--ink-primary)] text-[var(--bg-canvas)]'
                    : 'bg-transparent text-[var(--ink-secondary)] hover:bg-[var(--bg-surface-2)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">{tab.label}</span>
                <span className="truncate sm:hidden">{tab.shortLabel}</span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[3px] bg-[var(--accent-primary)]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Browser Storage Popover + Light/Dark + Terms */}
        <div className="order-2 flex items-center gap-1.5 lg:order-3">
          <div className="relative" ref={popoverRef}>
            <button
              type="button"
              data-testid="workspace-popover-btn"
              onClick={() => {
                setPopoverOpen((prev) => !prev);
                setImportFeedback(null);
              }}
              aria-expanded={popoverOpen}
              aria-haspopup="dialog"
              className="swiss-btn inline-flex h-8 cursor-pointer items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-surface-1)] px-2.5 font-mono text-[11px] font-bold text-[var(--ink-primary)] hover:border-[var(--border-rule)]"
            >
              <Bookmark className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
              <span className="hidden sm:inline">Saved</span>
              <span className="tnum border-l border-[var(--border-hairline)] pl-1.5 text-[10px] text-[var(--ink-secondary)]">
                {savedDesigns.length}
              </span>
            </button>

            {popoverOpen && (
              <div
                role="dialog"
                aria-label="Saved in Browser Workspace"
                className="fixed inset-x-3 top-[60px] z-50 border-2 border-[var(--border-rule)] bg-[var(--bg-canvas)] p-4 shadow-xl sm:absolute sm:inset-x-auto sm:top-10 sm:right-0 sm:w-[340px]"
              >
                <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-2.5">
                  <div>
                    <p className="font-mono text-[11px] font-bold tracking-[0.06em] text-[var(--ink-primary)] uppercase">
                      Saved in Browser
                    </p>
                    <p className="text-[11px] text-[var(--ink-secondary)]">
                      Local storage only · zero cloud sync
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPopoverOpen(false)}
                    aria-label="Close saved workspace popover"
                    className="flex h-6 w-6 cursor-pointer items-center justify-center border border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:border-[var(--border-rule)] hover:text-[var(--ink-primary)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <form onSubmit={handleSaveSlotSubmit} className="mt-3 flex gap-1.5">
                  <input
                    type="text"
                    value={slotName}
                    onChange={(event) => setSlotName(event.target.value)}
                    placeholder="Slot label (e.g. Storefront QR)"
                    aria-label="Design slot name"
                    className="min-w-0 flex-1 border border-[var(--border-hairline)] bg-[var(--bg-surface-1)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)] focus:border-[var(--border-rule)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    data-testid="save-design-slot-btn"
                    className="swiss-btn cursor-pointer border border-[var(--border-rule)] bg-[var(--ink-primary)] px-3 py-1.5 font-mono text-[11px] font-bold text-[var(--bg-canvas)]"
                  >
                    Save
                  </button>
                </form>

                {importFeedback && (
                  <div
                    className={`mt-2 flex items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[11px] ${
                      importFeedback.ok
                        ? 'border-[var(--status-ok)] bg-[var(--status-ok-bg)] text-[var(--status-ok)]'
                        : 'border-[var(--status-danger)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{importFeedback.message}</span>
                  </div>
                )}

                <div className="mt-3 max-h-44 space-y-1.5 overflow-y-auto">
                  {savedDesigns.length === 0 ? (
                    <p className="border border-dashed border-[var(--border-hairline)] px-3 py-4 text-center font-mono text-[11px] text-[var(--ink-secondary)]">
                      No saved slots yet. Save the active proof above.
                    </p>
                  ) : (
                    savedDesigns.map((slot) => (
                      <div
                        key={slot.id}
                        className="flex items-center justify-between gap-2 border border-[var(--border-hairline)] bg-[var(--bg-surface-1)] px-2.5 py-1.5"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onLoadDesign(slot);
                            setPopoverOpen(false);
                          }}
                          className="min-w-0 flex-1 cursor-pointer text-left"
                        >
                          <p className="truncate text-xs font-semibold text-[var(--ink-primary)] hover:underline">
                            {slot.name}
                          </p>
                          <p className="tnum font-mono text-[10px] text-[var(--ink-secondary)] uppercase">
                            {slot.mode} · {slot.mode === 'barcode' ? slot.barcodeFormat : slot.qrPayload.kind}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteDesign(slot.id)}
                          aria-label={`Delete saved design ${slot.name}`}
                          className="cursor-pointer p-1 text-[var(--ink-secondary)] hover:text-[var(--status-danger)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>

                <div className="mt-3 grid grid-cols-3 gap-1.5 border-t border-[var(--border-hairline)] pt-3">
                  <button
                    type="button"
                    data-testid="workspace-export-btn"
                    onClick={onExportWorkspace}
                    className="swiss-btn inline-flex cursor-pointer items-center justify-center gap-1 border border-[var(--border-hairline)] bg-[var(--bg-surface-1)] px-2 py-1.5 font-mono text-[10px] font-bold text-[var(--ink-primary)] hover:border-[var(--border-rule)]"
                  >
                    <Download className="h-3 w-3" aria-hidden="true" />
                    Backup
                  </button>
                  <button
                    type="button"
                    data-testid="workspace-import-btn"
                    onClick={() => importInputRef.current?.click()}
                    className="swiss-btn inline-flex cursor-pointer items-center justify-center gap-1 border border-[var(--border-hairline)] bg-[var(--bg-surface-1)] px-2 py-1.5 font-mono text-[10px] font-bold text-[var(--ink-primary)] hover:border-[var(--border-rule)]"
                  >
                    <Upload className="h-3 w-3" aria-hidden="true" />
                    Restore
                  </button>
                  <button
                    type="button"
                    data-testid="workspace-clear-btn"
                    onClick={() => {
                      onClearWorkspace();
                      setImportFeedback({ ok: true, message: 'Local browser cache cleared.' });
                    }}
                    className="swiss-btn inline-flex cursor-pointer items-center justify-center gap-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1.5 font-mono text-[10px] font-bold text-[var(--status-danger)] hover:border-[var(--status-danger)]"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    Clear
                  </button>
                  <input
                    ref={importInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleImportFile}
                    className="sr-only"
                    aria-label="Import workspace backup JSON"
                  />
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            data-testid="theme-toggle-btn"
            onClick={onToggleTheme}
            aria-label={theme === 'light' ? 'Switch to Obsidian Dark mode' : 'Switch to Swiss Light mode'}
            title={theme === 'light' ? 'Switch to Obsidian Dark' : 'Switch to Swiss Light'}
            className="swiss-btn flex h-8 w-8 cursor-pointer items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-surface-1)] text-[var(--ink-primary)] hover:border-[var(--border-rule)]"
          >
            {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>

          <button
            type="button"
            data-testid="terms-open-btn"
            onClick={onOpenTerms}
            className="swiss-btn inline-flex h-8 cursor-pointer items-center gap-1 border border-[var(--border-hairline)] bg-[var(--bg-surface-1)] px-2.5 font-mono text-[11px] font-bold text-[var(--ink-primary)] hover:border-[var(--border-rule)]"
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Terms</span>
          </button>
        </div>
      </div>
    </header>
  );
}
