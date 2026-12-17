import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  autoCompleteBarcodeCheckDigit,
  BARCODE_FORMATS,
  buildQrPayload,
  computeEan13CheckDigit,
  computeEan8CheckDigit,
  computeUpcaCheckDigit,
  detectDynamicRedirectTrap,
  escapeVCardField,
  escapeWifiField,
  validateBarcodePayload,
} from '../../src/lib/payloadBuilder';
import {
  generatePrintSheetSvg,
  getPrintSheetPreset,
  PRINT_SHEET_PRESETS,
} from '../../src/lib/printSheet';
import {
  computeLogoAreaPercent,
  renderStyledQrSvg,
} from '../../src/lib/qrStyleRenderer';
import {
  cloneDefaultPrintSheet,
  cloneDefaultQrPayload,
  cloneDefaultQrStyle,
  SAMPLE_PRESETS,
} from '../../src/lib/samplePresets';
import {
  auditQrScannability,
  computeContrastRatio,
  relativeLuminance,
} from '../../src/lib/scannabilityAudit';
import {
  clearWorkspaceStorage,
  createDefaultWorkspace,
  exportWorkspaceBackupJson,
  loadWorkspace,
  parseWorkspaceBackupJson,
  saveWorkspace,
  WORKSPACE_STORAGE_KEY,
} from '../../src/lib/workspaceStorage';
import {
  decodeBarcodeInput,
  generateBarcode,
  initZxingEngine,
  isZxingReady,
} from '../../src/lib/zxingEngine';
import type { BarcodeFormatId, QrDotStyle } from '../../src/types/barcode';

// Tiny valid 1x1 PNG data URL for logo tests
const TINY_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    key(index: number) {
      return [...store.keys()][index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe('payloadBuilder — 7 static QR encoders & dynamic redirect trap detector', () => {
  it('encodes direct HTTPS URL as 100% Static Forever-Active', () => {
    const state = cloneDefaultQrPayload();
    state.kind = 'url';
    state.url.url = 'https://example.org/docs/spec';
    const res = buildQrPayload(state);
    expect(res.valid).toBe(true);
    expect(res.rawText).toBe('https://example.org/docs/spec');
    expect(res.trapReport.status).toBe('static-forever');
    expect(res.trapReport.isDynamicTrap).toBe(false);
  });

  it('auto-prepends https:// for bare domain URLs with warning', () => {
    const state = cloneDefaultQrPayload();
    state.kind = 'url';
    state.url.url = 'example.org/menu';
    const res = buildQrPayload(state);
    expect(res.valid).toBe(true);
    expect(res.rawText).toBe('https://example.org/menu');
    expect(res.warnings.length).toBeGreaterThan(0);
  });

  it('flags known expiring redirect trap domains (and subdomains)', () => {
    const trapUrls = [
      'https://qrco.de/bd8A12',
      'https://me-qr.com/abc123',
      'https://go.me-qr.com/xyz',
      'https://qr.io/r/9911',
      'https://qr-code-generator.com/demo',
      'https://flowcode.com/p/test',
      'https://bit.ly/3x9abc',
      'https://tinyurl.com/print123',
    ];
    for (const url of trapUrls) {
      const report = detectDynamicRedirectTrap(url);
      expect(report.isDynamicTrap).toBe(true);
      expect(report.status).toBe('dynamic-redirect-warning');
      expect(report.label).toBe('Dynamic Redirect Warning');
      expect(report.matchedDomain).toBeTruthy();
    }
  });

  it('escapes Wi-Fi special characters (\\ ; , : ") and supports hidden flag', () => {
    expect(escapeWifiField('Lab;A:B,C\\D"E')).toBe('Lab\\;A\\:B\\,C\\\\D\\"E');
    const state = cloneDefaultQrPayload();
    state.kind = 'wifi';
    state.wifi = {
      ssid: 'Cafe;North:5G',
      password: 'P@ss,word\\"1',
      encryption: 'WPA',
      hidden: true,
    };
    const res = buildQrPayload(state);
    expect(res.valid).toBe(true);
    expect(res.rawText).toBe(
      'WIFI:T:WPA;S:Cafe\\;North\\:5G;P:P@ss\\,word\\\\\\"1;H:true;;',
    );
  });

  it('omits password for open nopass Wi-Fi networks', () => {
    const state = cloneDefaultQrPayload();
    state.kind = 'wifi';
    state.wifi = {
      ssid: 'GalleryGuest',
      password: 'ignored-secret',
      encryption: 'nopass',
      hidden: false,
    };
    const res = buildQrPayload(state);
    expect(res.valid).toBe(true);
    expect(res.rawText).toBe('WIFI:T:nopass;S:GalleryGuest;P:;;');
  });

  it('rejects WPA Wi-Fi with empty password', () => {
    const state = cloneDefaultQrPayload();
    state.kind = 'wifi';
    state.wifi = {
      ssid: 'LockedNet',
      password: '',
      encryption: 'WPA',
      hidden: false,
    };
    const res = buildQrPayload(state);
    expect(res.valid).toBe(false);
    expect(res.errors[0]).toMatch(/Password is required/i);
  });

  it('builds valid vCard 3.0 with escaping and RFC 2425 line folding', () => {
    expect(escapeVCardField('A;B,C\\D\nE')).toBe('A\\;B\\,C\\\\D\\nE');
    const state = cloneDefaultQrPayload();
    state.kind = 'vcard';
    state.vcard.note =
      'Extremely long archival print studio specification note exceeding seventy-five octets to trigger vCard 3.0 folding cleanly.';
    const res = buildQrPayload(state);
    expect(res.valid).toBe(true);
    expect(res.rawText).toContain('BEGIN:VCARD\r\nVERSION:3.0');
    expect(res.rawText).toContain('END:VCARD');
    expect(res.rawText).toContain('\r\n ');
  });

  it('builds valid UPI payment URI and rejects malformed VPA', () => {
    const state = cloneDefaultQrPayload();
    state.kind = 'upi';
    state.upi = {
      pa: 'studio@okaxis',
      pn: 'Swiss Print Press',
      am: '250.50',
      cu: 'INR',
      tn: 'Edition 01',
    };
    const res = buildQrPayload(state);
    expect(res.valid).toBe(true);
    expect(res.rawText).toMatch(/^upi:\/\/pay\?/);
    expect(res.rawText).toContain('pa=studio%40okaxis');
    expect(res.rawText).toContain('cu=INR');

    state.upi.pa = 'invalid-vpa';
    const bad = buildQrPayload(state);
    expect(bad.valid).toBe(false);
  });

  it('encodes email (mailto:), SMS (SMSTO:), plain UTF-8 text, and geo: coordinates', () => {
    const state = cloneDefaultQrPayload();

    state.kind = 'email';
    state.email = {
      to: 'desk@atelier.example',
      subject: 'Swatch Request',
      body: 'Need matte card samples.',
    };
    const emailRes = buildQrPayload(state);
    expect(emailRes.valid).toBe(true);
    expect(emailRes.rawText).toBe(
      'mailto:desk@atelier.example?subject=Swatch%20Request&body=Need%20matte%20card%20samples.',
    );

    state.kind = 'sms';
    state.sms = { phone: '+41445550194', message: 'Arrived at reception' };
    const smsRes = buildQrPayload(state);
    expect(smsRes.valid).toBe(true);
    expect(smsRes.rawText).toBe('SMSTO:+41445550194:Arrived at reception');

    state.kind = 'text';
    state.text = { text: 'Zürich — 100% Static UTF-8', useGeo: false, geoLat: '', geoLng: '' };
    const textRes = buildQrPayload(state);
    expect(textRes.valid).toBe(true);
    expect(textRes.byteLength).toBeGreaterThan(textRes.rawText.length);

    state.text = { text: '', useGeo: true, geoLat: '47.3769', geoLng: '8.5417' };
    const geoRes = buildQrPayload(state);
    expect(geoRes.valid).toBe(true);
    expect(geoRes.rawText).toBe('geo:47.3769,8.5417');

    state.text.geoLat = '120';
    expect(buildQrPayload(state).valid).toBe(false);
  });
});

describe('payloadBuilder — 1D/2D barcode check digits & validation', () => {
  it('computes exact EAN-13, EAN-8, and UPC-A Mod-10 check digits', () => {
    expect(computeEan13CheckDigit('590123412345')).toBe(7);
    expect(computeEan13CheckDigit('400638133393')).toBe(1);
    expect(computeEan8CheckDigit('9638507')).toBe(4);
    expect(computeUpcaCheckDigit('03600029145')).toBe(2);
  });

  it('auto-completes 12-digit EAN-13 and rejects mismatched 13th digit', () => {
    const auto = validateBarcodePayload('EAN-13', '590123412345');
    expect(auto.valid).toBe(true);
    expect(auto.normalizedValue).toBe('5901234123457');
    expect(auto.checkDigit.computedCheckDigit).toBe('7');

    const bad = validateBarcodePayload('EAN-13', '5901234123450');
    expect(bad.valid).toBe(false);
    expect(bad.checkDigit.matches).toBe(false);
    expect(bad.errors[0]).toContain('expected "7"');

    expect(autoCompleteBarcodeCheckDigit('EAN-13', '5901234123450')).toBe('5901234123457');
  });

  it('validates EAN-8 and UPC-A check digits and rejects non-numeric input', () => {
    expect(validateBarcodePayload('EAN-8', '96385074').valid).toBe(true);
    expect(validateBarcodePayload('EAN-8', '96385079').valid).toBe(false);
    expect(validateBarcodePayload('UPC-A', '036000291452').valid).toBe(true);
    expect(validateBarcodePayload('UPC-A', '03600029145X').valid).toBe(false);
  });

  it('validates Code128, Code39, ITF (even digits), and MicroQR limits', () => {
    expect(validateBarcodePayload('Code128', 'SHIP-2026-A1').valid).toBe(true);
    expect(validateBarcodePayload('Code128', 'BAD-ÜMLAUT').valid).toBe(false);

    const c39 = validateBarcodePayload('Code39', 'asset-01');
    expect(c39.valid).toBe(true);
    expect(c39.normalizedValue).toBe('ASSET-01');
    expect(validateBarcodePayload('Code39', 'BAD@CHAR').valid).toBe(false);

    expect(validateBarcodePayload('ITF', '10012345678902').valid).toBe(true);
    expect(validateBarcodePayload('ITF', '12345').valid).toBe(false);
    expect(autoCompleteBarcodeCheckDigit('ITF', '12345')).toBe('012345');

    expect(validateBarcodePayload('MicroQRCode', 'PCB-2026-A1').valid).toBe(true);
    expect(
      validateBarcodePayload('MicroQRCode', 'THIS-IS-WAY-TOO-LONG-FOR-A-TINY-MICRO-QR-CODE')
        .valid,
    ).toBe(false);
    expect(BARCODE_FORMATS.length).toBe(11);
  });
});

describe('qrStyleRenderer — deterministic SVG vector geometry & security', () => {
  it('renders crisp self-contained SVG across all 5 dot styles and 3 eye styles', () => {
    const dotStyles: QrDotStyle[] = ['square', 'rounded', 'dots', 'diamond', 'classy'];
    for (const dotStyle of dotStyles) {
      const style = cloneDefaultQrStyle();
      style.dotStyle = dotStyle;
      style.eyeFrameStyle = dotStyle === 'dots' ? 'dot' : 'rounded';
      style.eyeBallStyle = dotStyle === 'diamond' ? 'dot' : 'square';
      const out = renderStyledQrSvg('https://tactilqr.pages.dev', style);

      expect(out.svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
      expect(out.svg).toContain(`viewBox="0 0 ${out.viewBoxSize} ${out.viewBoxSize}"`);
      expect(out.svg).not.toContain('<script');
      expect(out.moduleCount).toBeGreaterThanOrEqual(21);
      expect(out.totalModules).toBe(out.moduleCount + style.quietZone * 2);
    }
  });

  it('supports gradient fills, transparent background, and print crop marks', () => {
    const style = cloneDefaultQrStyle();
    style.fillMode = 'linear-diagonal';
    style.fgColor = '#000000';
    style.fgColorEnd = '#B91C00';
    style.transparentBg = true;
    style.includeCropMarks = true;

    const out = renderStyledQrSvg('https://example.org', style);
    expect(out.svg).toContain('<linearGradient id="tactilqr-fg" gradientUnits="userSpaceOnUse"');
    expect(out.svg).toContain('fill="url(#tactilqr-fg)"');
    expect(out.svg).not.toContain(`width="${out.viewBoxSize}" height="${out.viewBoxSize}" fill="#FFFFFF"`);
    expect(out.svg).toContain('<line ');
    expect(out.viewBoxSize).toBeGreaterThan(style.sizePx);
  });

  it('embeds safe center logo with knock-out coverage calculation and blocks SVG XSS logos', () => {
    const style = cloneDefaultQrStyle();
    style.ecLevel = 'H';
    style.logoDataUrl = TINY_PNG_DATA_URL;
    style.logoScale = 0.24;

    const safeOut = renderStyledQrSvg('https://example.org', style);
    expect(safeOut.svg).toContain('<image href="data:image/png;base64,');
    expect(safeOut.logoAreaPercent).toBeGreaterThan(0);
    expect(safeOut.logoAreaPercent).toBeLessThanOrEqual(24);

    // Oversized logo triggers >24% coverage
    expect(computeLogoAreaPercent(29, 0.52, true)).toBeGreaterThan(24);

    // Script-bearing SVG data URL must be blocked
    const evilSvg =
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>';
    style.logoDataUrl = evilSvg;
    const blockedOut = renderStyledQrSvg('https://example.org', style);
    expect(blockedOut.svg).not.toContain('<script');
    expect(blockedOut.svg).not.toContain('<image ');
    expect(blockedOut.logoAreaPercent).toBe(0);
  });
});

describe('scannabilityAudit — WCAG contrast, quiet zone, logo cap & round-trip', () => {
  it('computes exact WCAG 2.1 luminance & contrast ratio', () => {
    expect(relativeLuminance('#000000')).toBeCloseTo(0, 5);
    expect(relativeLuminance('#FFFFFF')).toBeCloseTo(1, 5);
    expect(computeContrastRatio('#000000', '#FFFFFF')).toBe(21);
    expect(computeContrastRatio('#FFFFFF', '#FFFFFF')).toBe(1);
    expect(computeContrastRatio('#767676', '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
  });

  it('evaluates worst gradient stop contrast and flags low-contrast designs as fail', () => {
    const payload = buildQrPayload(cloneDefaultQrPayload());
    const style = cloneDefaultQrStyle();
    style.fillMode = 'linear-diagonal';
    style.fgColor = '#000000';
    style.fgColorEnd = '#D9D9D9';
    style.bgColor = '#FFFFFF';

    const report = auditQrScannability({
      payload,
      style,
      moduleCount: 29,
      logoAreaPercent: 0,
    });
    expect(report.contrastRatio).toBeLessThan(2);
    expect(report.wcagPass).toBe(false);
    expect(report.overallStatus).toBe('fail');
  });

  it('enforces quiet-zone >= 4 modules, <= 24% logo cap, and ECC H suggestion', () => {
    const payload = buildQrPayload(cloneDefaultQrPayload());
    const style = cloneDefaultQrStyle();
    style.quietZone = 2;
    style.ecLevel = 'M';
    style.logoDataUrl = TINY_PNG_DATA_URL;

    const warnReport = auditQrScannability({
      payload,
      style,
      moduleCount: 29,
      logoAreaPercent: 14.5,
    });
    expect(warnReport.recommendedEcLevel).toBe('H');
    expect(warnReport.checks.find((c) => c.id === 'quiet-zone')?.status).toBe('fail');
    expect(warnReport.checks.find((c) => c.id === 'logo-coverage')?.status).toBe('warn');

    const failLogoReport = auditQrScannability({
      payload,
      style: { ...style, quietZone: 4, ecLevel: 'H' },
      moduleCount: 29,
      logoAreaPercent: 28.5,
    });
    expect(failLogoReport.checks.find((c) => c.id === 'logo-coverage')?.status).toBe('fail');
    expect(failLogoReport.overallStatus).toBe('fail');
  });

  it('incorporates round-trip decode pass, mismatch, and failure results', () => {
    const payload = buildQrPayload(cloneDefaultQrPayload());
    const style = cloneDefaultQrStyle();

    const passReport = auditQrScannability({
      payload,
      style,
      moduleCount: 29,
      logoAreaPercent: 0,
      roundTripResult: {
        isValid: true,
        text: payload.rawText,
        format: 'QRCode',
        ecLevel: 'M',
        version: '3',
        contentType: 'Text',
        dynamicTrapWarning: payload.trapReport,
        elapsedMs: 12,
      },
    });
    expect(passReport.roundTripVerified).toBe(true);
    expect(passReport.checks.find((c) => c.id === 'round-trip-decode')?.status).toBe('pass');

    const failReport = auditQrScannability({
      payload,
      style,
      moduleCount: 29,
      logoAreaPercent: 0,
      roundTripResult: {
        isValid: false,
        text: '',
        format: 'None',
        ecLevel: '',
        version: '',
        contentType: 'Unknown',
        dynamicTrapWarning: payload.trapReport,
        elapsedMs: 9,
        error: 'No readable symbol',
      },
    });
    expect(failReport.roundTripVerified).toBe(false);
    expect(failReport.overallStatus).toBe('fail');
  });
});

describe('printSheet — vector millimeter grid & zero-overlap layout', () => {
  it('generates crisp millimeter SVG grids for all 5 presets without overlap', () => {
    const qr = renderStyledQrSvg('https://tactilqr.pages.dev', cloneDefaultQrStyle());

    for (const preset of PRINT_SHEET_PRESETS) {
      const sheet = generatePrintSheetSvg(qr.svg, preset.config);
      expect(sheet.svg).toContain(`width="${preset.config.pageWidthMm}mm"`);
      expect(sheet.svg).toContain(`height="${preset.config.pageHeightMm}mm"`);
      expect(sheet.totalLabels).toBe(preset.config.columns * preset.config.rows);
      expect(sheet.cellWidthMm).toBeGreaterThan(15);
      expect(sheet.cellHeightMm).toBeGreaterThan(15);
      expect(sheet.svg).toContain('<symbol id="tactilqr-sheet-symbol"');
      expect(sheet.svg).not.toContain('<script');
    }
  });

  it('XML-escapes captions and toggles crop marks cleanly', () => {
    const qr = renderStyledQrSvg('https://example.org', cloneDefaultQrStyle());
    const config = cloneDefaultPrintSheet();
    config.caption = 'A&B <"Test">';
    config.showCropMarks = false;
    const sheet = generatePrintSheetSvg(qr.svg, config);
    expect(sheet.svg).toContain('A&amp;B &lt;&quot;Test&quot;&gt;');
    expect(sheet.svg).not.toContain('data-layer="crop-marks"');

    const preset = getPrintSheetPreset('business-card-2x5');
    expect(preset.config.columns).toBe(2);
    expect(preset.config.rows).toBe(5);
  });
});

describe('samplePresets & workspaceStorage — persistence & backup hygiene', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
    });
    clearWorkspaceStorage();
  });

  it('provides 4 clean synthetic presets with zero expiring redirectors', () => {
    expect(SAMPLE_PRESETS.length).toBe(4);
    for (const preset of SAMPLE_PRESETS) {
      expect(preset.id.length).toBeGreaterThan(0);
      expect(preset.name.length).toBeGreaterThan(0);
      if (preset.qrPayload) {
        const merged = { ...cloneDefaultQrPayload(), ...preset.qrPayload };
        const built = buildQrPayload(merged);
        expect(built.valid).toBe(true);
        expect(built.trapReport.isDynamicTrap).toBe(false);
      }
    }
    const serialized = JSON.stringify(SAMPLE_PRESETS).toLowerCase();
    expect(serialized).not.toContain('me-qr.com');
    expect(serialized).not.toContain('qrco.de');
    expect(serialized).not.toContain('bit.ly');
  });

  it('persists, restores, exports, imports, and clears tactilqr_workspace_v1 cleanly', () => {
    expect(WORKSPACE_STORAGE_KEY).toBe('tactilqr_workspace_v1');
    const snap = createDefaultWorkspace();
    snap.theme = 'dark';
    snap.barcodeValue = '4006381333931';
    expect(saveWorkspace(snap)).toBe(true);

    const loaded = loadWorkspace();
    expect(loaded.theme).toBe('dark');
    expect(loaded.barcodeValue).toBe('4006381333931');

    const backupJson = exportWorkspaceBackupJson(loaded);
    const restored = parseWorkspaceBackupJson(backupJson);
    expect(restored.ok).toBe(true);
    if (restored.ok) {
      expect(restored.snapshot.barcodeValue).toBe('4006381333931');
    }

    expect(parseWorkspaceBackupJson('{"app":"OtherTool"}').ok).toBe(false);
    expect(parseWorkspaceBackupJson('{corrupt').ok).toBe(false);

    clearWorkspaceStorage();
    expect(loadWorkspace().theme).toBe('light');
  });
});

describe('zxingEngine — real offline WASM write + round-trip decode across 1D/2D formats', () => {
  beforeAll(async () => {
    const wasmPath = path.resolve(process.cwd(), 'public', 'wasm', 'zxing_full.wasm');
    expect(fs.existsSync(wasmPath)).toBe(true);
    const wasmBytes = fs.readFileSync(wasmPath);
    // Cloudflare 25 MiB cap check on local WASM binary
    expect(wasmBytes.byteLength).toBeLessThan(24 * 1024 * 1024);
    await initZxingEngine({ wasmBinary: wasmBytes });
    expect(isZxingReady()).toBe(true);
  });

  const roundTripCases: Array<{
    format: BarcodeFormatId;
    payload: string;
    expectedDecoded?: string;
  }> = [
    { format: 'QRCode', payload: 'WIFI:T:WPA;S:AtelierPress-Guest5G;P:SwissGrid#2026!;;' },
    { format: 'EAN-13', payload: '5901234123457' },
    { format: 'EAN-8', payload: '96385074' },
    // GS1/ISO 15420: UPC-A is canonically decoded in GTIN-13 space with leading '0'
    { format: 'UPC-A', payload: '036000291452', expectedDecoded: '0036000291452' },
    { format: 'Code128', payload: 'SHIP-2026-8841A' },
    { format: 'Code39', payload: 'ASSET-4092' },
    { format: 'ITF', payload: '10012345678902' },
    { format: 'PDF417', payload: 'MANIFEST:ZRH-04|LOT:2026-09|QTY:48' },
    { format: 'DataMatrix', payload: 'DM-PCB-REV4-008412' },
    { format: 'Aztec', payload: 'TICKET|ZRH-BSL|CAR4|SEAT18A' },
    { format: 'MicroQRCode', payload: 'PCB-2026-A1' },
  ];

  for (const testCase of roundTripCases) {
    it(`round-trip writes and decodes ${testCase.format} offline via local WASM`, async () => {
      const written = await generateBarcode({
        format: testCase.format,
        text: testCase.payload,
        scale: 4,
      });

      expect(written.error).toBeNull();
      expect(written.svg).toContain('<svg');
      expect(written.pngBytes).not.toBeNull();
      // Valid PNG signature 89 50 4E 47
      expect(written.pngBytes?.slice(0, 4)).toEqual(new Uint8Array([0x89, 0x50, 0x4e, 0x47]));

      const decoded = await decodeBarcodeInput(written.pngBytes!);
      expect(decoded.isValid).toBe(true);
      expect(decoded.text).toBe(testCase.expectedDecoded ?? testCase.payload);
      expect(decoded.dynamicTrapWarning.isDynamicTrap).toBe(false);
    });
  }

  it('flags dynamic redirect traps when decoding a QR pointing to me-qr.com', async () => {
    const written = await generateBarcode({
      format: 'QRCode',
      text: 'https://me-qr.com/trial-expired-demo',
      scale: 4,
    });
    expect(written.pngBytes).not.toBeNull();

    const decoded = await decodeBarcodeInput(written.pngBytes!);
    expect(decoded.isValid).toBe(true);
    expect(decoded.text).toBe('https://me-qr.com/trial-expired-demo');
    expect(decoded.dynamicTrapWarning.isDynamicTrap).toBe(true);
    expect(decoded.dynamicTrapWarning.matchedDomain).toBe('me-qr.com');
  });

  it('fails gracefully on invalid barcode payload and corrupt image bytes', async () => {
    const badWrite = await generateBarcode({
      format: 'EAN-13',
      text: 'NOT-AN-EAN',
    });
    expect(badWrite.error).toBeTruthy();

    const corruptBytes = new Uint8Array([0x00, 0x11, 0x22, 0x33, 0x44]);
    const badDecode = await decodeBarcodeInput(corruptBytes);
    expect(badDecode.isValid).toBe(false);
    expect(badDecode.error).toBeTruthy();
  });

  it('supports custom foreground/background SVG tinting on 1D barcodes', async () => {
    const tinted = await generateBarcode({
      format: 'EAN-13',
      text: '5901234123457',
      fgColor: '#B91C00',
      bgColor: '#F6F6F4',
    });
    expect(tinted.error).toBeNull();
    expect(tinted.svg).toContain('#B91C00');
    expect(tinted.svg).toContain('#F6F6F4');
    expect(tinted.svg).not.toContain('<script');
  });
});
