import type {
  BarcodeFormatId,
  PrintSheetConfig,
  QrPayloadState,
  QrStyleConfig,
  SavedDesignSlot,
  StudioMode,
  SubstratePreview,
  ThemeMode,
  WorkspaceSnapshot,
} from '../types/barcode';
import {
  cloneDefaultPrintSheet,
  cloneDefaultQrPayload,
  cloneDefaultQrStyle,
} from './samplePresets';

export const WORKSPACE_STORAGE_KEY = 'tactilqr_workspace_v1';

const VALID_MODES = new Set<StudioMode>(['qr', 'barcode', 'scan', 'print']);
const VALID_THEMES = new Set<ThemeMode>(['light', 'dark']);
const VALID_SUBSTRATES = new Set<SubstratePreview>([
  'vector',
  'matte-card',
  'foil-badge',
  'thermal-sticker',
  'poster',
]);
const VALID_BARCODES = new Set<BarcodeFormatId>([
  'EAN-13',
  'EAN-8',
  'UPC-A',
  'Code128',
  'Code39',
  'ITF',
  'PDF417',
  'DataMatrix',
  'Aztec',
  'QRCode',
  'MicroQRCode',
]);

export function createDefaultWorkspace(): WorkspaceSnapshot {
  return {
    schemaVersion: 1,
    app: 'TactilQR',
    updatedAt: new Date().toISOString(),
    theme: 'light',
    activeMode: 'qr',
    substrate: 'matte-card',
    qrPayload: cloneDefaultQrPayload(),
    qrStyle: cloneDefaultQrStyle(),
    barcodeFormat: 'EAN-13',
    barcodeValue: '5901234123457',
    printSheet: cloneDefaultPrintSheet(),
    savedDesigns: [],
    recentPresetIds: ['studio-guest-wifi'],
  };
}

function getStorage(): Storage | null {
  try {
    if (typeof globalThis === 'undefined' || !('localStorage' in globalThis)) {
      return null;
    }
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function mergeQrPayload(raw: unknown): QrPayloadState {
  const base = cloneDefaultQrPayload();
  if (!isRecord(raw)) return base;

  const validKinds = new Set([
    'url',
    'wifi',
    'vcard',
    'upi',
    'email',
    'sms',
    'text',
  ]);
  if (typeof raw.kind === 'string' && validKinds.has(raw.kind)) {
    base.kind = raw.kind as QrPayloadState['kind'];
  }
  if (isRecord(raw.url)) base.url = { ...base.url, ...raw.url } as QrPayloadState['url'];
  if (isRecord(raw.wifi)) base.wifi = { ...base.wifi, ...raw.wifi } as QrPayloadState['wifi'];
  if (isRecord(raw.vcard)) base.vcard = { ...base.vcard, ...raw.vcard } as QrPayloadState['vcard'];
  if (isRecord(raw.upi)) base.upi = { ...base.upi, ...raw.upi } as QrPayloadState['upi'];
  if (isRecord(raw.email)) base.email = { ...base.email, ...raw.email } as QrPayloadState['email'];
  if (isRecord(raw.sms)) base.sms = { ...base.sms, ...raw.sms } as QrPayloadState['sms'];
  if (isRecord(raw.text)) base.text = { ...base.text, ...raw.text } as QrPayloadState['text'];
  return base;
}

function mergeQrStyle(raw: unknown): QrStyleConfig {
  const base = cloneDefaultQrStyle();
  if (!isRecord(raw)) return base;
  return {
    ...base,
    ...(raw as Partial<QrStyleConfig>),
    quietZone:
      typeof raw.quietZone === 'number'
        ? Math.min(8, Math.max(2, Math.round(raw.quietZone)))
        : base.quietZone,
    logoScale:
      typeof raw.logoScale === 'number'
        ? Math.min(0.55, Math.max(0.12, raw.logoScale))
        : base.logoScale,
  };
}

function mergePrintSheet(raw: unknown): PrintSheetConfig {
  const base = cloneDefaultPrintSheet();
  if (!isRecord(raw)) return base;
  return {
    ...base,
    ...(raw as Partial<PrintSheetConfig>),
  };
}

function sanitizeSavedDesigns(raw: unknown): SavedDesignSlot[] {
  if (!Array.isArray(raw)) return [];
  const valid: SavedDesignSlot[] = [];
  for (const item of raw.slice(0, 24)) {
    if (!isRecord(item) || typeof item.id !== 'string' || typeof item.name !== 'string') {
      continue;
    }
    valid.push({
      id: item.id,
      name: item.name.slice(0, 80),
      savedAt: typeof item.savedAt === 'string' ? item.savedAt : new Date().toISOString(),
      mode:
        typeof item.mode === 'string' && VALID_MODES.has(item.mode as StudioMode)
          ? (item.mode as StudioMode)
          : 'qr',
      qrPayload: mergeQrPayload(item.qrPayload),
      qrStyle: mergeQrStyle(item.qrStyle),
      barcodeFormat:
        typeof item.barcodeFormat === 'string' &&
        VALID_BARCODES.has(item.barcodeFormat as BarcodeFormatId)
          ? (item.barcodeFormat as BarcodeFormatId)
          : 'EAN-13',
      barcodeValue:
        typeof item.barcodeValue === 'string'
          ? item.barcodeValue
          : '5901234123457',
      printSheet: mergePrintSheet(item.printSheet),
      substrate:
        typeof item.substrate === 'string' &&
        VALID_SUBSTRATES.has(item.substrate as SubstratePreview)
          ? (item.substrate as SubstratePreview)
          : 'matte-card',
    });
  }
  return valid;
}

function hydrateWorkspace(raw: unknown): WorkspaceSnapshot | null {
  if (!isRecord(raw)) return null;
  if (raw.app !== undefined && raw.app !== 'TactilQR') return null;

  const base = createDefaultWorkspace();
  return {
    schemaVersion: 1,
    app: 'TactilQR',
    updatedAt:
      typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    theme:
      typeof raw.theme === 'string' && VALID_THEMES.has(raw.theme as ThemeMode)
        ? (raw.theme as ThemeMode)
        : base.theme,
    activeMode:
      typeof raw.activeMode === 'string' &&
      VALID_MODES.has(raw.activeMode as StudioMode)
        ? (raw.activeMode as StudioMode)
        : base.activeMode,
    substrate:
      typeof raw.substrate === 'string' &&
      VALID_SUBSTRATES.has(raw.substrate as SubstratePreview)
        ? (raw.substrate as SubstratePreview)
        : base.substrate,
    qrPayload: mergeQrPayload(raw.qrPayload),
    qrStyle: mergeQrStyle(raw.qrStyle),
    barcodeFormat:
      typeof raw.barcodeFormat === 'string' &&
      VALID_BARCODES.has(raw.barcodeFormat as BarcodeFormatId)
        ? (raw.barcodeFormat as BarcodeFormatId)
        : base.barcodeFormat,
    barcodeValue:
      typeof raw.barcodeValue === 'string' ? raw.barcodeValue : base.barcodeValue,
    printSheet: mergePrintSheet(raw.printSheet),
    savedDesigns: sanitizeSavedDesigns(raw.savedDesigns),
    recentPresetIds: Array.isArray(raw.recentPresetIds)
      ? raw.recentPresetIds
          .filter((id): id is string => typeof id === 'string')
          .slice(0, 10)
      : base.recentPresetIds,
  };
}

export function loadWorkspace(): WorkspaceSnapshot {
  const storage = getStorage();
  if (!storage) return createDefaultWorkspace();

  try {
    const rawText = storage.getItem(WORKSPACE_STORAGE_KEY);
    if (!rawText) return createDefaultWorkspace();
    const parsed: unknown = JSON.parse(rawText);
    return hydrateWorkspace(parsed) ?? createDefaultWorkspace();
  } catch {
    return createDefaultWorkspace();
  }
}

export function saveWorkspace(snapshot: WorkspaceSnapshot): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    const stamped: WorkspaceSnapshot = {
      ...snapshot,
      schemaVersion: 1,
      app: 'TactilQR',
      updatedAt: new Date().toISOString(),
    };
    storage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(stamped));
    return true;
  } catch {
    return false;
  }
}

export function exportWorkspaceBackupJson(snapshot: WorkspaceSnapshot): string {
  const stamped: WorkspaceSnapshot = {
    ...snapshot,
    schemaVersion: 1,
    app: 'TactilQR',
    updatedAt: new Date().toISOString(),
  };
  return JSON.stringify(stamped, null, 2);
}

export function parseWorkspaceBackupJson(
  jsonText: string,
): { ok: true; snapshot: WorkspaceSnapshot } | { ok: false; error: string } {
  try {
    const parsed: unknown = JSON.parse(jsonText);
    if (!isRecord(parsed) || parsed.app !== 'TactilQR') {
      return {
        ok: false,
        error: 'Backup JSON is not a valid TactilQR workspace export.',
      };
    }
    const hydrated = hydrateWorkspace(parsed);
    if (!hydrated) {
      return {
        ok: false,
        error: 'Workspace backup schema could not be validated.',
      };
    }
    return { ok: true, snapshot: hydrated };
  } catch {
    return {
      ok: false,
      error: 'Malformed JSON file — unable to parse TactilQR backup.',
    };
  }
}

export function clearWorkspaceStorage(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(WORKSPACE_STORAGE_KEY);
  } catch {
    // Ignore restricted storage exceptions
  }
}
