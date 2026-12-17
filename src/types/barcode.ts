export type StudioMode = 'qr' | 'barcode' | 'scan' | 'print';

export type ThemeMode = 'light' | 'dark';

export type SubstratePreview =
  | 'vector'
  | 'matte-card'
  | 'foil-badge'
  | 'thermal-sticker'
  | 'poster';

export type QrPayloadKind =
  | 'url'
  | 'wifi'
  | 'vcard'
  | 'upi'
  | 'email'
  | 'sms'
  | 'text';

export type WifiEncryption = 'WPA' | 'WEP' | 'nopass';

export interface UrlPayloadInput {
  url: string;
}

export interface WifiPayloadInput {
  ssid: string;
  password: string;
  encryption: WifiEncryption;
  hidden: boolean;
}

export interface VCardPayloadInput {
  firstName: string;
  lastName: string;
  organization: string;
  title: string;
  phone: string;
  email: string;
  website: string;
  street: string;
  city: string;
  country: string;
  note: string;
}

export interface UpiPayloadInput {
  pa: string;
  pn: string;
  am: string;
  cu: string;
  tn: string;
}

export interface EmailPayloadInput {
  to: string;
  subject: string;
  body: string;
}

export interface SmsPayloadInput {
  phone: string;
  message: string;
}

export interface TextPayloadInput {
  text: string;
  useGeo: boolean;
  geoLat: string;
  geoLng: string;
}

export interface QrPayloadState {
  kind: QrPayloadKind;
  url: UrlPayloadInput;
  wifi: WifiPayloadInput;
  vcard: VCardPayloadInput;
  upi: UpiPayloadInput;
  email: EmailPayloadInput;
  sms: SmsPayloadInput;
  text: TextPayloadInput;
}

export type DynamicTrapStatus = 'static-forever' | 'dynamic-redirect-warning';

export interface DynamicTrapReport {
  status: DynamicTrapStatus;
  isDynamicTrap: boolean;
  matchedDomain: string | null;
  label: string;
  reason: string;
  recommendation: string;
}

export interface BuiltPayloadResult {
  kind: QrPayloadKind;
  rawText: string;
  byteLength: number;
  valid: boolean;
  errors: string[];
  warnings: string[];
  trapReport: DynamicTrapReport;
}

export type QrDotStyle = 'square' | 'rounded' | 'dots' | 'diamond' | 'classy';
export type QrEyeFrameStyle = 'square' | 'rounded' | 'dot';
export type QrEyeBallStyle = 'square' | 'rounded' | 'dot';
export type QrErrorCorrectionLevel = 'L' | 'M' | 'Q' | 'H';
export type QrFillMode =
  | 'solid'
  | 'linear-horizontal'
  | 'linear-vertical'
  | 'linear-diagonal';

export interface QrStyleConfig {
  dotStyle: QrDotStyle;
  eyeFrameStyle: QrEyeFrameStyle;
  eyeBallStyle: QrEyeBallStyle;
  fillMode: QrFillMode;
  fgColor: string;
  fgColorEnd: string;
  bgColor: string;
  transparentBg: boolean;
  ecLevel: QrErrorCorrectionLevel;
  quietZone: number;
  sizePx: number;
  includeCropMarks: boolean;
  logoDataUrl: string | null;
  /** Linear fraction of QR code inner width occupied by the center logo (0.12 - 0.55). */
  logoScale: number;
  caption: string;
}

export interface QrRenderResult {
  svg: string;
  moduleCount: number;
  totalModules: number;
  version: number;
  ecLevel: QrErrorCorrectionLevel;
  logoAreaPercent: number;
  quietZone: number;
  viewBoxSize: number;
}

export type BarcodeFormatId =
  | 'EAN-13'
  | 'EAN-8'
  | 'UPC-A'
  | 'Code128'
  | 'Code39'
  | 'ITF'
  | 'PDF417'
  | 'DataMatrix'
  | 'Aztec'
  | 'QRCode'
  | 'MicroQRCode';

export type BarcodeCategory = '1D-Retail' | '1D-Logistics' | '2D-Matrix';

export interface BarcodeFormatMeta {
  id: BarcodeFormatId;
  label: string;
  category: BarcodeCategory;
  description: string;
  example: string;
  supportsCheckDigit: boolean;
  expectedLengthLabel: string;
  is2D: boolean;
}

export interface BarcodeCheckDigitBreakdown {
  applicable: boolean;
  algorithm: 'EAN-13 (Mod 10)' | 'EAN-8 (Mod 10)' | 'UPC-A (Mod 10)' | 'None';
  dataDigits: string;
  computedCheckDigit: string | null;
  providedCheckDigit: string | null;
  matches: boolean;
  weightedSum: number;
  normalizedCode: string;
}

export interface BarcodeValidationResult {
  format: BarcodeFormatId;
  input: string;
  normalizedValue: string;
  valid: boolean;
  errors: string[];
  warnings: string[];
  checkDigit: BarcodeCheckDigitBreakdown;
}

export interface BarcodeWriteOptions {
  format: BarcodeFormatId;
  text: string;
  scale?: number;
  sizeHint?: number;
  withHRT?: boolean;
  withQuietZones?: boolean;
  ecLevel?: string;
  fgColor?: string;
  bgColor?: string;
}

export interface BarcodeWriteResult {
  format: BarcodeFormatId;
  text: string;
  svg: string;
  pngBytes: Uint8Array | null;
  width: number;
  height: number;
  error: string | null;
}

export interface DecodedBarcodeResult {
  isValid: boolean;
  text: string;
  format: string;
  ecLevel: string;
  version: string;
  contentType: string;
  dynamicTrapWarning: DynamicTrapReport;
  elapsedMs: number;
  error?: string;
}

export type AuditSeverity = 'pass' | 'warn' | 'fail';

export interface AuditCheckItem {
  id:
    | 'contrast'
    | 'quiet-zone'
    | 'logo-coverage'
    | 'payload-density'
    | 'dynamic-trap'
    | 'round-trip-decode';
  label: string;
  status: AuditSeverity;
  valueLabel: string;
  detail: string;
  suggestion?: string;
}

export interface ScannabilityAuditReport {
  overallStatus: AuditSeverity;
  score: number;
  contrastRatio: number;
  wcagPass: boolean;
  quietZoneModules: number;
  logoAreaPercent: number;
  recommendedEcLevel: QrErrorCorrectionLevel | null;
  checks: AuditCheckItem[];
  roundTripVerified: boolean | null;
  roundTripText?: string;
}

export type PrintSheetPresetId =
  | 'a4-3x7'
  | 'a4-2x4'
  | 'letter-2x5'
  | 'thermal-4x6-strip'
  | 'business-card-2x5';

export interface PrintSheetConfig {
  presetId: PrintSheetPresetId;
  pageWidthMm: number;
  pageHeightMm: number;
  columns: number;
  rows: number;
  marginTopMm: number;
  marginLeftMm: number;
  gapXMm: number;
  gapYMm: number;
  showCropMarks: boolean;
  cropMarkLengthMm: number;
  caption: string;
  subCaption: string;
  repeatCount?: number;
}

export interface PrintSheetPresetMeta {
  id: PrintSheetPresetId;
  label: string;
  description: string;
  config: PrintSheetConfig;
}

export interface PrintSheetResult {
  svg: string;
  pageWidthMm: number;
  pageHeightMm: number;
  cellWidthMm: number;
  cellHeightMm: number;
  totalLabels: number;
  columns: number;
  rows: number;
}

export interface SamplePreset {
  id: string;
  name: string;
  tagline: string;
  badge: string;
  targetMode: 'qr' | 'barcode';
  substrate: SubstratePreview;
  qrPayload?: Partial<QrPayloadState> & { kind: QrPayloadKind };
  qrStyle?: Partial<QrStyleConfig>;
  barcode?: {
    format: BarcodeFormatId;
    value: string;
    caption: string;
  };
}

export interface SavedDesignSlot {
  id: string;
  name: string;
  savedAt: string;
  mode: StudioMode;
  qrPayload: QrPayloadState;
  qrStyle: QrStyleConfig;
  barcodeFormat: BarcodeFormatId;
  barcodeValue: string;
  printSheet: PrintSheetConfig;
  substrate: SubstratePreview;
}

export interface WorkspaceSnapshot {
  schemaVersion: 1;
  app: 'TactilQR';
  updatedAt: string;
  theme: ThemeMode;
  activeMode: StudioMode;
  substrate: SubstratePreview;
  qrPayload: QrPayloadState;
  qrStyle: QrStyleConfig;
  barcodeFormat: BarcodeFormatId;
  barcodeValue: string;
  printSheet: PrintSheetConfig;
  savedDesigns: SavedDesignSlot[];
  recentPresetIds: string[];
}
