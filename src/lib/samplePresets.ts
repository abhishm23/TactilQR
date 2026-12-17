import type {
  PrintSheetConfig,
  QrPayloadState,
  QrStyleConfig,
  SamplePreset,
} from '../types/barcode';

export const DEFAULT_QR_PAYLOAD: QrPayloadState = {
  kind: 'wifi',
  url: {
    url: 'https://nordicroast.example/menu/seasonal',
  },
  wifi: {
    ssid: 'AtelierPress-Guest5G',
    password: 'SwissGrid#2026!',
    encryption: 'WPA',
    hidden: false,
  },
  vcard: {
    firstName: 'Hanna',
    lastName: 'Lindqvist',
    organization: 'Helvetia Print & Type Foundry',
    title: 'Lead Print Architect',
    phone: '+41-44-555-0194',
    email: 'hanna.lindqvist@helvetia-foundry.example',
    website: 'https://helvetia-foundry.example',
    street: 'Limmatquai 48',
    city: 'Zurich',
    country: 'Switzerland',
    note: 'Direct studio line — static vCard 3.0',
  },
  upi: {
    pa: 'atelierpress@okaxis',
    pn: 'Atelier Press Books',
    am: '480.00',
    cu: 'INR',
    tn: 'Monograph Edition #04',
  },
  email: {
    to: 'pressdesk@helvetia-foundry.example',
    subject: 'Print Proof Inquiry',
    body: 'Hello Print Desk, requesting paper sample swatch book.',
  },
  sms: {
    phone: '+41445550194',
    message: 'Requesting studio reception code for 14:00 appointment.',
  },
  text: {
    text: 'LOT-2026-04-SWISS-EDITION // ARCHIVAL STATIC CODE',
    useGeo: false,
    geoLat: '47.3769',
    geoLng: '8.5417',
  },
};

export const DEFAULT_QR_STYLE: QrStyleConfig = {
  dotStyle: 'square',
  eyeFrameStyle: 'square',
  eyeBallStyle: 'square',
  fillMode: 'solid',
  fgColor: '#000000',
  fgColorEnd: '#FF3300',
  bgColor: '#FFFFFF',
  transparentBg: false,
  ecLevel: 'M',
  quietZone: 4,
  sizePx: 512,
  includeCropMarks: false,
  logoDataUrl: null,
  logoScale: 0.22,
  caption: 'ATELIERPRESS-GUEST5G',
};

export const DEFAULT_PRINT_SHEET: PrintSheetConfig = {
  presetId: 'a4-3x7',
  pageWidthMm: 210,
  pageHeightMm: 297,
  columns: 3,
  rows: 7,
  marginTopMm: 15,
  marginLeftMm: 10,
  gapXMm: 4,
  gapYMm: 4,
  showCropMarks: true,
  cropMarkLengthMm: 3,
  caption: 'TACTILQR STATIC PRINT PROOF',
  subCaption: '100% STATIC · ZERO REDIRECT',
};

export const SWISS_COLOR_SWATCHES: ReadonlyArray<{
  id: string;
  label: string;
  fg: string;
  fgEnd: string;
  bg: string;
  fillMode: QrStyleConfig['fillMode'];
}> = [
  {
    id: 'swiss-ink',
    label: 'Swiss Ink',
    fg: '#000000',
    fgEnd: '#000000',
    bg: '#FFFFFF',
    fillMode: 'solid',
  },
  {
    id: 'vermilion-press',
    label: 'Vermilion Ink',
    fg: '#B91C00',
    fgEnd: '#000000',
    bg: '#FFFFFF',
    fillMode: 'linear-diagonal',
  },
  {
    id: 'obsidian-foil',
    label: 'Obsidian Foil',
    fg: '#111111',
    fgEnd: '#2F2F33',
    bg: '#F6F6F4',
    fillMode: 'linear-vertical',
  },
  {
    id: 'forest-press',
    label: 'Archival Pine',
    fg: '#064E3B',
    fgEnd: '#000000',
    bg: '#FFFFFF',
    fillMode: 'solid',
  },
  {
    id: 'cobalt-draft',
    label: 'Prussian Ink',
    fg: '#0F2A4A',
    fgEnd: '#1E3A8A',
    bg: '#FFFFFF',
    fillMode: 'linear-horizontal',
  },
  {
    id: 'inverted-noir',
    label: 'High-Key Noir',
    fg: '#FAFAFA',
    fgEnd: '#FAFAFA',
    bg: '#0A0A0B',
    fillMode: 'solid',
  },
];

export const SAMPLE_PRESETS: readonly SamplePreset[] = [
  {
    id: 'studio-guest-wifi',
    name: 'Studio Guest Wi-Fi Card',
    tagline: 'WPA2/WPA3 instant join — static tabletop tent card',
    badge: 'WI-FI · 3D CARD',
    targetMode: 'qr',
    substrate: 'matte-card',
    qrPayload: {
      kind: 'wifi',
      wifi: {
        ssid: 'AtelierPress-Guest5G',
        password: 'SwissGrid#2026!',
        encryption: 'WPA',
        hidden: false,
      },
    },
    qrStyle: {
      dotStyle: 'square',
      eyeFrameStyle: 'square',
      eyeBallStyle: 'square',
      fillMode: 'solid',
      fgColor: '#000000',
      fgColorEnd: '#000000',
      bgColor: '#FFFFFF',
      transparentBg: false,
      ecLevel: 'M',
      quietZone: 4,
      includeCropMarks: false,
      logoDataUrl: null,
      caption: 'STUDIO WI-FI · ATELIERPRESS-GUEST5G',
    },
  },
  {
    id: 'lead-architect-vcard',
    name: 'Lead Architect vCard Badge',
    tagline: 'Offline vCard 3.0 contact badge — metallic foil finish',
    badge: 'VCARD · 3D FOIL',
    targetMode: 'qr',
    substrate: 'foil-badge',
    qrPayload: {
      kind: 'vcard',
      vcard: {
        firstName: 'Hanna',
        lastName: 'Lindqvist',
        organization: 'Helvetia Print & Type Foundry',
        title: 'Lead Print Architect',
        phone: '+41-44-555-0194',
        email: 'hanna.lindqvist@helvetia-foundry.example',
        website: 'https://helvetia-foundry.example',
        street: 'Limmatquai 48',
        city: 'Zurich',
        country: 'Switzerland',
        note: 'Static offline vCard 3.0 — never expires',
      },
    },
    qrStyle: {
      dotStyle: 'rounded',
      eyeFrameStyle: 'rounded',
      eyeBallStyle: 'dot',
      fillMode: 'linear-diagonal',
      fgColor: '#0A0A0B',
      fgColorEnd: '#33333A',
      bgColor: '#FFFFFF',
      transparentBg: false,
      ecLevel: 'Q',
      quietZone: 4,
      includeCropMarks: false,
      logoDataUrl: null,
      caption: 'HANNA LINDQVIST · PRINT ARCHITECT',
    },
  },
  {
    id: 'retail-ean13-coffee',
    name: 'Retail EAN-13 Coffee Tin',
    tagline: 'GS1 EAN-13 with Mod-10 check digit — thermal shelf label',
    badge: 'EAN-13 · THERMAL',
    targetMode: 'barcode',
    substrate: 'thermal-sticker',
    barcode: {
      format: 'EAN-13',
      value: '5901234123457',
      caption: 'NORDIC ROAST 250G SINGLE ORIGIN',
    },
  },
  {
    id: 'artisan-menu-static',
    name: 'Artisan Menu Static QR',
    tagline: 'Direct HTTPS URL with zero middleman redirect trap',
    badge: 'URL · POSTER',
    targetMode: 'qr',
    substrate: 'poster',
    qrPayload: {
      kind: 'url',
      url: {
        url: 'https://nordicroast.example/menu/seasonal-2026',
      },
    },
    qrStyle: {
      dotStyle: 'classy',
      eyeFrameStyle: 'rounded',
      eyeBallStyle: 'square',
      fillMode: 'solid',
      fgColor: '#111111',
      fgColorEnd: '#B91C00',
      bgColor: '#FFFFFF',
      transparentBg: false,
      ecLevel: 'H',
      quietZone: 4,
      includeCropMarks: true,
      logoDataUrl: null,
      caption: 'SEASONAL ROAST MENU · DIRECT LINK',
    },
  },
];

export function cloneDefaultQrPayload(): QrPayloadState {
  return {
    kind: DEFAULT_QR_PAYLOAD.kind,
    url: { ...DEFAULT_QR_PAYLOAD.url },
    wifi: { ...DEFAULT_QR_PAYLOAD.wifi },
    vcard: { ...DEFAULT_QR_PAYLOAD.vcard },
    upi: { ...DEFAULT_QR_PAYLOAD.upi },
    email: { ...DEFAULT_QR_PAYLOAD.email },
    sms: { ...DEFAULT_QR_PAYLOAD.sms },
    text: { ...DEFAULT_QR_PAYLOAD.text },
  };
}

export function cloneDefaultQrStyle(): QrStyleConfig {
  return { ...DEFAULT_QR_STYLE };
}

export function cloneDefaultPrintSheet(): PrintSheetConfig {
  return { ...DEFAULT_PRINT_SHEET };
}

export function getPresetById(id: string): SamplePreset | undefined {
  return SAMPLE_PRESETS.find((preset) => preset.id === id);
}
