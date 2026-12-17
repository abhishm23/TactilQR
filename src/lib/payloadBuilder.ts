import type {
  BarcodeCheckDigitBreakdown,
  BarcodeFormatId,
  BarcodeFormatMeta,
  BarcodeValidationResult,
  BuiltPayloadResult,
  DynamicTrapReport,
  EmailPayloadInput,
  QrPayloadState,
  SmsPayloadInput,
  TextPayloadInput,
  UpiPayloadInput,
  UrlPayloadInput,
  VCardPayloadInput,
  WifiPayloadInput,
} from '../types/barcode';

export const DYNAMIC_REDIRECT_DOMAINS: readonly string[] = [
  'qrco.de',
  'me-qr.com',
  'qr.io',
  'qr-code-generator.com',
  'flowcode.com',
  'bit.ly',
  'tinyurl.com',
  'qrfy.com',
  'qrcode-tiger.com',
  'qrcodes.pro',
  'uniqode.com',
  'beaconstac.com',
  'rebrand.ly',
  't.ly',
  'cutt.ly',
];

export const BARCODE_FORMATS: readonly BarcodeFormatMeta[] = [
  {
    id: 'EAN-13',
    label: 'EAN-13',
    category: '1D-Retail',
    description: 'Global retail product barcode (12 data digits + Mod-10 check digit).',
    example: '5901234123457',
    supportsCheckDigit: true,
    expectedLengthLabel: '12 or 13 digits',
    is2D: false,
  },
  {
    id: 'EAN-8',
    label: 'EAN-8',
    category: '1D-Retail',
    description: 'Compact retail barcode for small packaging (7 data digits + check digit).',
    example: '96385074',
    supportsCheckDigit: true,
    expectedLengthLabel: '7 or 8 digits',
    is2D: false,
  },
  {
    id: 'UPC-A',
    label: 'UPC-A',
    category: '1D-Retail',
    description: 'North American retail POS standard (11 data digits + Mod-10 check digit).',
    example: '036000291452',
    supportsCheckDigit: true,
    expectedLengthLabel: '11 or 12 digits',
    is2D: false,
  },
  {
    id: 'Code128',
    label: 'Code 128',
    category: '1D-Logistics',
    description: 'High-density full ASCII shipping, inventory & GS1-128 warehouse barcode.',
    example: 'SHIP-2026-8841A',
    supportsCheckDigit: false,
    expectedLengthLabel: '1–80 ASCII chars',
    is2D: false,
  },
  {
    id: 'Code39',
    label: 'Code 39',
    category: '1D-Logistics',
    description: 'Industrial asset tag barcode (uppercase A-Z, 0-9, and - . $ / + % space).',
    example: 'ASSET-4092',
    supportsCheckDigit: false,
    expectedLengthLabel: '1–43 Code39 chars',
    is2D: false,
  },
  {
    id: 'ITF',
    label: 'ITF (Interleaved 2 of 5)',
    category: '1D-Logistics',
    description: 'Carton & corrugated box barcode requiring an even number of digits.',
    example: '10012345678902',
    supportsCheckDigit: false,
    expectedLengthLabel: 'Even digit count (6–30)',
    is2D: false,
  },
  {
    id: 'PDF417',
    label: 'PDF417',
    category: '2D-Matrix',
    description: 'Stacked 2D linear symbol used on boarding passes, shipping manifests & IDs.',
    example: 'MANIFEST:ZRH-04|LOT:2026-09|QTY:48',
    supportsCheckDigit: false,
    expectedLengthLabel: '1–900 chars',
    is2D: true,
  },
  {
    id: 'DataMatrix',
    label: 'Data Matrix',
    category: '2D-Matrix',
    description: 'Compact ECC-200 square matrix for electronics, PCB & pharma direct part marking.',
    example: 'DM-PCB-REV4-008412',
    supportsCheckDigit: false,
    expectedLengthLabel: '1–1200 chars',
    is2D: true,
  },
  {
    id: 'Aztec',
    label: 'Aztec Code',
    category: '2D-Matrix',
    description: 'Bullseye-finder 2D matrix requiring zero outer quiet zone (rail & transit tickets).',
    example: 'TICKET|ZRH-BSL|CAR4|SEAT18A',
    supportsCheckDigit: false,
    expectedLengthLabel: '1–1200 chars',
    is2D: true,
  },
  {
    id: 'QRCode',
    label: 'QR Code (ZXing)',
    category: '2D-Matrix',
    description: 'ISO/IEC 18004 standard square matrix generated directly by zxing-wasm.',
    example: 'https://tactilqr.pages.dev',
    supportsCheckDigit: false,
    expectedLengthLabel: '1–2000 chars',
    is2D: true,
  },
  {
    id: 'MicroQRCode',
    label: 'Micro QR',
    category: '2D-Matrix',
    description: 'Miniature single-finder QR for tiny hardware labels (max ~21–35 chars).',
    example: 'PCB-2026-A1',
    supportsCheckDigit: false,
    expectedLengthLabel: '1–21 alphanumeric chars',
    is2D: true,
  },
];

export function getBarcodeFormatMeta(format: BarcodeFormatId): BarcodeFormatMeta {
  return BARCODE_FORMATS.find((item) => item.id === format) ?? BARCODE_FORMATS[0];
}

function utf8ByteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

function extractCandidateHostnames(text: string): string[] {
  const hosts = new Set<string>();
  const trimmed = text.trim();
  if (!trimmed) return [];

  // Match explicit URLs anywhere in text (e.g. direct URL, vCard URL, SMS text)
  const urlMatches = trimmed.match(/https?:\/\/[^\s"'<>]+/gi) ?? [];
  for (const match of urlMatches) {
    try {
      const parsed = new URL(match);
      if (parsed.hostname) {
        hosts.add(parsed.hostname.toLowerCase());
      }
    } catch {
      // Ignore malformed embedded URLs
    }
  }

  // Also check bare domain inputs like "me-qr.com/abc" or "bit.ly/xyz"
  if (urlMatches.length === 0 && /^[a-z0-9.-]+\.[a-z]{2,}(\/|$|\?)/i.test(trimmed)) {
    try {
      const parsed = new URL(`https://${trimmed}`);
      if (parsed.hostname) {
        hosts.add(parsed.hostname.toLowerCase());
      }
    } catch {
      // Ignore non-URL strings
    }
  }

  return [...hosts];
}

export function detectDynamicRedirectTrap(text: string): DynamicTrapReport {
  const hostnames = extractCandidateHostnames(text);

  for (const host of hostnames) {
    for (const trapDomain of DYNAMIC_REDIRECT_DOMAINS) {
      if (host === trapDomain || host.endsWith(`.${trapDomain}`)) {
        return {
          status: 'dynamic-redirect-warning',
          isDynamicTrap: true,
          matchedDomain: trapDomain,
          label: 'Dynamic Redirect Warning',
          reason: `Points through middleman redirector "${trapDomain}" which can expire after a trial paywall or break printed materials.`,
          recommendation:
            'Replace with the final direct destination URL (e.g., https://yourdomain.com/page) so your printed code stays active forever.',
        };
      }
    }
  }

  return {
    status: 'static-forever',
    isDynamicTrap: false,
    matchedDomain: null,
    label: '100% Static Forever-Active',
    reason:
      'Data is encoded directly inside the symbol with zero third-party redirector or subscription expiration risk.',
    recommendation: 'Safe for permanent print packaging, cards, menus, and signage.',
  };
}

/**
 * Escapes special characters per ZXing Wi-Fi QR specification: \ ; , : "
 */
export function escapeWifiField(value: string): string {
  return value.replace(/([\\;,:"])/g, '\\$1');
}

/**
 * Escapes vCard 3.0 text values (\, ;, , and newlines).
 */
export function escapeVCardField(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

/**
 * RFC 2425 / vCard 3.0 safe line folding (max 75 octets per line, CRLF + single space).
 */
function foldVCardLine(line: string): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;
  const chunks: string[] = [];
  let current = '';
  let currentBytes = 0;
  const limitForChunk = () => (chunks.length === 0 ? 75 : 74);

  for (const char of line) {
    const charBytes = encoder.encode(char).length;
    if (currentBytes + charBytes > limitForChunk() && current.length > 0) {
      chunks.push(current);
      current = char;
      currentBytes = charBytes;
    } else {
      current += char;
      currentBytes += charBytes;
    }
  }
  if (current.length > 0) chunks.push(current);
  return chunks.join('\r\n ');
}

function buildUrlPayload(input: UrlPayloadInput): {
  rawText: string;
  errors: string[];
  warnings: string[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];
  const trimmed = input.url.trim();

  if (!trimmed) {
    errors.push('Enter a destination URL (for example, https://example.org).');
    return { rawText: '', errors, warnings };
  }

  let normalized = trimmed;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(normalized)) {
    normalized = `https://${normalized}`;
    warnings.push('Prepended https:// automatically for reliable camera recognition.');
  }

  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      errors.push('URL must use http:// or https:// protocol.');
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      warnings.push('Hostname appears local or missing a top-level domain.');
    }
  } catch {
    errors.push('URL format is invalid. Check for spaces or malformed characters.');
  }

  return { rawText: normalized, errors, warnings };
}

function buildWifiPayload(input: WifiPayloadInput): {
  rawText: string;
  errors: string[];
  warnings: string[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];
  const ssid = input.ssid.trim();

  if (!ssid) {
    errors.push('Wi-Fi network name (SSID) is required.');
  }
  if (input.encryption !== 'nopass' && !input.password) {
    errors.push(`Password is required when encryption is set to ${input.encryption}.`);
  }
  if (input.encryption === 'WEP') {
    warnings.push('WEP is legacy encryption; WPA/WPA2/WPA3 is strongly recommended.');
  }
  if (input.encryption === 'nopass' && input.password.length > 0) {
    warnings.push('Password is omitted because security is set to Open (nopass).');
  }

  const escapedSsid = escapeWifiField(ssid);
  const escapedPass =
    input.encryption === 'nopass' ? '' : escapeWifiField(input.password);
  const hiddenFlag = input.hidden ? 'H:true;' : '';
  const rawText = `WIFI:T:${input.encryption};S:${escapedSsid};P:${escapedPass};${hiddenFlag};`;

  return { rawText, errors, warnings };
}

function buildVCardPayload(input: VCardPayloadInput): {
  rawText: string;
  errors: string[];
  warnings: string[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];

  const first = input.firstName.trim();
  const last = input.lastName.trim();
  const org = input.organization.trim();

  if (!first && !last && !org) {
    errors.push('Provide at least a First Name, Last Name, or Organization for vCard 3.0.');
  }

  const fullName = [first, last].filter(Boolean).join(' ') || org;
  const lines: string[] = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${escapeVCardField(last)};${escapeVCardField(first)};;;`,
    `FN:${escapeVCardField(fullName)}`,
  ];

  if (org) lines.push(`ORG:${escapeVCardField(org)}`);
  if (input.title.trim()) lines.push(`TITLE:${escapeVCardField(input.title.trim())}`);
  if (input.phone.trim()) {
    lines.push(`TEL;TYPE=CELL,VOICE:${input.phone.trim().replace(/[\r\n]/g, '')}`);
  }
  if (input.email.trim()) {
    lines.push(`EMAIL;TYPE=INTERNET:${input.email.trim().replace(/[\r\n]/g, '')}`);
  }
  if (input.website.trim()) {
    const cleanWeb = input.website.trim().replace(/[\r\n]/g, '');
    lines.push(`URL:${cleanWeb}`);
  }
  if (input.street.trim() || input.city.trim() || input.country.trim()) {
    lines.push(
      `ADR;TYPE=WORK:;;${escapeVCardField(input.street.trim())};${escapeVCardField(input.city.trim())};;;${escapeVCardField(input.country.trim())}`,
    );
  }
  if (input.note.trim()) {
    lines.push(`NOTE:${escapeVCardField(input.note.trim())}`);
  }
  lines.push('END:VCARD');

  const rawText = lines.map(foldVCardLine).join('\r\n');
  if (utf8ByteLength(rawText) > 450) {
    warnings.push('Dense vCard payload: keep print size >= 30 mm for effortless scanning.');
  }

  return { rawText, errors, warnings };
}

function buildUpiPayload(input: UpiPayloadInput): {
  rawText: string;
  errors: string[];
  warnings: string[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];
  const pa = input.pa.trim();
  const pn = input.pn.trim();
  const am = input.am.trim();
  const cu = (input.cu.trim() || 'INR').toUpperCase();
  const tn = input.tn.trim();

  if (!pa) {
    errors.push('UPI Virtual Payment Address (pa, e.g. merchant@bank) is required.');
  } else if (!/^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9]{2,}$/.test(pa)) {
    errors.push('UPI ID must follow handle@provider format (for example, studio@okaxis).');
  }

  if (!pn) {
    errors.push('Payee Name (pn) is required for UPI QR payment payloads.');
  }

  if (am) {
    const numeric = Number(am);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      errors.push('Amount (am) must be a positive number when specified.');
    } else if (!/^\d+(\.\d{1,2})?$/.test(am)) {
      warnings.push('UPI amount should have at most 2 decimal places.');
    }
  }

  const params = new URLSearchParams();
  params.set('pa', pa);
  params.set('pn', pn);
  if (am) params.set('am', am);
  params.set('cu', cu);
  if (tn) params.set('tn', tn);

  const rawText = `upi://pay?${params.toString()}`;
  return { rawText, errors, warnings };
}

function buildEmailPayload(input: EmailPayloadInput): {
  rawText: string;
  errors: string[];
  warnings: string[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];
  const to = input.to.trim();

  if (!to) {
    errors.push('Recipient email address is required.');
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    errors.push('Enter a valid recipient email address.');
  }

  const queryParts: string[] = [];
  if (input.subject.trim()) {
    queryParts.push(`subject=${encodeURIComponent(input.subject.trim())}`);
  }
  if (input.body.trim()) {
    queryParts.push(`body=${encodeURIComponent(input.body.trim())}`);
  }

  const rawText =
    queryParts.length > 0 ? `mailto:${to}?${queryParts.join('&')}` : `mailto:${to}`;
  return { rawText, errors, warnings };
}

function buildSmsPayload(input: SmsPayloadInput): {
  rawText: string;
  errors: string[];
  warnings: string[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];
  const phone = input.phone.trim().replace(/\s+/g, '');

  if (!phone) {
    errors.push('Phone number is required for SMS QR payload.');
  } else if (!/^\+?[0-9()-]{5,20}$/.test(phone)) {
    errors.push('Phone number may contain only digits, +, hyphens, or parentheses.');
  }

  const msg = input.message.trim();
  const rawText = `SMSTO:${phone}:${msg}`;
  return { rawText, errors, warnings };
}

function buildTextPayload(input: TextPayloadInput): {
  rawText: string;
  errors: string[];
  warnings: string[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (input.useGeo) {
    const lat = Number(input.geoLat.trim());
    const lng = Number(input.geoLng.trim());
    if (!input.geoLat.trim() || !input.geoLng.trim() || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      errors.push('Valid numeric latitude and longitude are required for geo: coordinates.');
    } else if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      errors.push('Latitude must be between -90 and 90; longitude between -180 and 180.');
    }
    const rawText = `geo:${input.geoLat.trim()},${input.geoLng.trim()}`;
    return { rawText, errors, warnings };
  }

  const text = input.text;
  if (!text.trim()) {
    errors.push('Enter plain UTF-8 text or enable geo: coordinates.');
  }
  return { rawText: text, errors, warnings };
}

export function buildQrPayload(state: QrPayloadState): BuiltPayloadResult {
  let result: { rawText: string; errors: string[]; warnings: string[] };

  switch (state.kind) {
    case 'url':
      result = buildUrlPayload(state.url);
      break;
    case 'wifi':
      result = buildWifiPayload(state.wifi);
      break;
    case 'vcard':
      result = buildVCardPayload(state.vcard);
      break;
    case 'upi':
      result = buildUpiPayload(state.upi);
      break;
    case 'email':
      result = buildEmailPayload(state.email);
      break;
    case 'sms':
      result = buildSmsPayload(state.sms);
      break;
    case 'text':
      result = buildTextPayload(state.text);
      break;
  }

  const byteLength = utf8ByteLength(result.rawText);
  if (byteLength > 2953) {
    result.errors.push(
      `Payload exceeds QR Version 40 maximum byte capacity (${byteLength} / 2953 bytes).`,
    );
  }

  const trapReport = detectDynamicRedirectTrap(result.rawText);
  if (trapReport.isDynamicTrap) {
    result.warnings.push(trapReport.reason);
  }

  return {
    kind: state.kind,
    rawText: result.rawText,
    byteLength,
    valid: result.errors.length === 0 && result.rawText.length > 0,
    errors: result.errors,
    warnings: result.warnings,
    trapReport,
  };
}

function computeGs1Mod10(digits: string, evenWeightFirst: boolean): { checkDigit: number; weightedSum: number } {
  let sum = 0;
  for (let i = 0; i < digits.length; i += 1) {
    const digit = digits.charCodeAt(i) - 48;
    const weight = evenWeightFirst ? (i % 2 === 0 ? 3 : 1) : (i % 2 === 0 ? 1 : 3);
    sum += digit * weight;
  }
  const checkDigit = (10 - (sum % 10)) % 10;
  return { checkDigit, weightedSum: sum };
}

export function computeEan13CheckDigit(digits12: string): number {
  if (!/^\d{12}$/.test(digits12)) {
    throw new Error('EAN-13 check digit requires exactly 12 numeric digits.');
  }
  return computeGs1Mod10(digits12, false).checkDigit;
}

export function computeEan8CheckDigit(digits7: string): number {
  if (!/^\d{7}$/.test(digits7)) {
    throw new Error('EAN-8 check digit requires exactly 7 numeric digits.');
  }
  return computeGs1Mod10(digits7, true).checkDigit;
}

export function computeUpcaCheckDigit(digits11: string): number {
  if (!/^\d{11}$/.test(digits11)) {
    throw new Error('UPC-A check digit requires exactly 11 numeric digits.');
  }
  return computeGs1Mod10(digits11, true).checkDigit;
}

const NO_CHECK_DIGIT: BarcodeCheckDigitBreakdown = {
  applicable: false,
  algorithm: 'None',
  dataDigits: '',
  computedCheckDigit: null,
  providedCheckDigit: null,
  matches: true,
  weightedSum: 0,
  normalizedCode: '',
};

function validateFixedLengthMod10(
  format: 'EAN-13' | 'EAN-8' | 'UPC-A',
  rawInput: string,
  dataLen: number,
  evenWeightFirst: boolean,
): BarcodeValidationResult {
  const cleaned = rawInput.trim().replace(/[\s-]/g, '');
  const errors: string[] = [];
  const warnings: string[] = [];
  const algorithm =
    format === 'EAN-13'
      ? 'EAN-13 (Mod 10)'
      : format === 'EAN-8'
        ? 'EAN-8 (Mod 10)'
        : 'UPC-A (Mod 10)';

  if (!cleaned) {
    errors.push(`Enter ${dataLen} or ${dataLen + 1} numeric digits for ${format}.`);
    return {
      format,
      input: rawInput,
      normalizedValue: '',
      valid: false,
      errors,
      warnings,
      checkDigit: {
        applicable: true,
        algorithm,
        dataDigits: '',
        computedCheckDigit: null,
        providedCheckDigit: null,
        matches: false,
        weightedSum: 0,
        normalizedCode: '',
      },
    };
  }

  if (!/^\d+$/.test(cleaned)) {
    errors.push(`${format} accepts numeric digits 0–9 only (found non-digit characters).`);
    return {
      format,
      input: rawInput,
      normalizedValue: cleaned,
      valid: false,
      errors,
      warnings,
      checkDigit: {
        applicable: true,
        algorithm,
        dataDigits: cleaned.replace(/\D/g, '').slice(0, dataLen),
        computedCheckDigit: null,
        providedCheckDigit: null,
        matches: false,
        weightedSum: 0,
        normalizedCode: cleaned,
      },
    };
  }

  if (cleaned.length !== dataLen && cleaned.length !== dataLen + 1) {
    errors.push(
      `${format} requires ${dataLen} data digits (auto check-digit) or ${dataLen + 1} full digits; received ${cleaned.length}.`,
    );
    const partial = cleaned.slice(0, dataLen);
    return {
      format,
      input: rawInput,
      normalizedValue: cleaned,
      valid: false,
      errors,
      warnings,
      checkDigit: {
        applicable: true,
        algorithm,
        dataDigits: partial,
        computedCheckDigit:
          partial.length === dataLen
            ? String(computeGs1Mod10(partial, evenWeightFirst).checkDigit)
            : null,
        providedCheckDigit: cleaned.length > dataLen ? cleaned[dataLen] : null,
        matches: false,
        weightedSum:
          partial.length === dataLen
            ? computeGs1Mod10(partial, evenWeightFirst).weightedSum
            : 0,
        normalizedCode: cleaned,
      },
    };
  }

  const dataDigits = cleaned.slice(0, dataLen);
  const { checkDigit, weightedSum } = computeGs1Mod10(dataDigits, evenWeightFirst);
  const computedStr = String(checkDigit);
  const normalizedCode = `${dataDigits}${computedStr}`;

  if (cleaned.length === dataLen) {
    warnings.push(
      `Auto-computed ${format} Mod-10 check digit "${computedStr}" -> ${normalizedCode}.`,
    );
    return {
      format,
      input: rawInput,
      normalizedValue: normalizedCode,
      valid: true,
      errors,
      warnings,
      checkDigit: {
        applicable: true,
        algorithm,
        dataDigits,
        computedCheckDigit: computedStr,
        providedCheckDigit: null,
        matches: true,
        weightedSum,
        normalizedCode,
      },
    };
  }

  const providedStr = cleaned[dataLen];
  const matches = providedStr === computedStr;
  if (!matches) {
    errors.push(
      `Invalid ${format} check digit: got "${providedStr}", expected "${computedStr}" (valid code: ${normalizedCode}).`,
    );
  }

  return {
    format,
    input: rawInput,
    normalizedValue: matches ? cleaned : cleaned,
    valid: matches,
    errors,
    warnings,
    checkDigit: {
      applicable: true,
      algorithm,
      dataDigits,
      computedCheckDigit: computedStr,
      providedCheckDigit: providedStr,
      matches,
      weightedSum,
      normalizedCode,
    },
  };
}

export function validateBarcodePayload(
  format: BarcodeFormatId,
  rawInput: string,
): BarcodeValidationResult {
  if (format === 'EAN-13') {
    return validateFixedLengthMod10('EAN-13', rawInput, 12, false);
  }
  if (format === 'EAN-8') {
    return validateFixedLengthMod10('EAN-8', rawInput, 7, true);
  }
  if (format === 'UPC-A') {
    return validateFixedLengthMod10('UPC-A', rawInput, 11, true);
  }

  const trimmed = rawInput.trim();
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!trimmed) {
    errors.push(`Enter payload content for ${format}.`);
    return {
      format,
      input: rawInput,
      normalizedValue: '',
      valid: false,
      errors,
      warnings,
      checkDigit: { ...NO_CHECK_DIGIT, normalizedCode: '' },
    };
  }

  let normalizedValue = trimmed;

  switch (format) {
    case 'Code128': {
      if (!/^[\x20-\x7E]+$/.test(trimmed)) {
        errors.push('Code 128 supports printable ASCII characters (0x20–0x7E) only.');
      }
      if (trimmed.length > 80) {
        warnings.push('Long Code 128 symbols become wide; verify thermal label width.');
      }
      break;
    }
    case 'Code39': {
      const upper = trimmed.toUpperCase();
      if (upper !== trimmed) {
        warnings.push('Converted lowercase letters to uppercase for standard Code 39.');
      }
      normalizedValue = upper;
      if (!/^[0-9A-Z\- .$/+%]+$/.test(upper)) {
        errors.push(
          'Code 39 supports uppercase A–Z, 0–9, space, and - . $ / + % only.',
        );
      }
      if (upper.length > 43) {
        warnings.push('Code 39 payloads above 43 characters may exceed standard scanner width.');
      }
      break;
    }
    case 'ITF': {
      const digitsOnly = trimmed.replace(/[\s-]/g, '');
      normalizedValue = digitsOnly;
      if (!/^\d+$/.test(digitsOnly)) {
        errors.push('ITF (Interleaved 2 of 5) accepts numeric digits 0–9 only.');
      } else if (digitsOnly.length < 2) {
        errors.push('ITF requires at least 2 numeric digits.');
      } else if (digitsOnly.length % 2 !== 0) {
        errors.push(
          `ITF requires an EVEN number of digits (received ${digitsOnly.length}; prepend 0 to make ${digitsOnly.length + 1}).`,
        );
      }
      break;
    }
    case 'PDF417': {
      if (utf8ByteLength(trimmed) > 1100) {
        errors.push('PDF417 payload exceeds practical 1,100-byte print density limit.');
      }
      break;
    }
    case 'DataMatrix': {
      if (utf8ByteLength(trimmed) > 1556) {
        errors.push('Data Matrix ECC-200 payload exceeds 1,556-byte limit.');
      }
      break;
    }
    case 'Aztec': {
      if (utf8ByteLength(trimmed) > 1914) {
        errors.push('Aztec payload exceeds 1,914-byte capacity.');
      }
      break;
    }
    case 'QRCode': {
      if (utf8ByteLength(trimmed) > 2953) {
        errors.push('QR Code payload exceeds 2,953-byte Version 40 capacity.');
      }
      break;
    }
    case 'MicroQRCode': {
      if (utf8ByteLength(trimmed) > 15 && !/^\d{1,35}$/.test(trimmed) && !/^[0-9A-Z $%*+\-./:]{1,21}$/.test(trimmed)) {
        errors.push(
          'Micro QR holds max 35 numeric digits, 21 uppercase alphanumeric chars, or 15 UTF-8 bytes.',
        );
      }
      break;
    }
  }

  return {
    format,
    input: rawInput,
    normalizedValue,
    valid: errors.length === 0,
    errors,
    warnings,
    checkDigit: {
      ...NO_CHECK_DIGIT,
      normalizedCode: normalizedValue,
    },
  };
}

export function autoCompleteBarcodeCheckDigit(
  format: BarcodeFormatId,
  rawInput: string,
): string {
  const digits = rawInput.replace(/\D/g, '');
  if (format === 'EAN-13' && digits.length >= 12) {
    const base = digits.slice(0, 12);
    return `${base}${computeEan13CheckDigit(base)}`;
  }
  if (format === 'EAN-8' && digits.length >= 7) {
    const base = digits.slice(0, 7);
    return `${base}${computeEan8CheckDigit(base)}`;
  }
  if (format === 'UPC-A' && digits.length >= 11) {
    const base = digits.slice(0, 11);
    return `${base}${computeUpcaCheckDigit(base)}`;
  }
  if (format === 'ITF' && digits.length > 0 && digits.length % 2 !== 0) {
    return `0${digits}`;
  }
  if (format === 'Code39') {
    return rawInput.trim().toUpperCase();
  }
  return rawInput.trim();
}
