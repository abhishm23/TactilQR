import type {
  AuditCheckItem,
  AuditSeverity,
  BuiltPayloadResult,
  DecodedBarcodeResult,
  QrErrorCorrectionLevel,
  QrStyleConfig,
  ScannabilityAuditReport,
} from '../types/barcode';

export function parseHexColor(
  hex: string,
): { r: number; g: number; b: number } | null {
  const cleaned = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const r = parseInt(cleaned[0] + cleaned[0], 16);
    const g = parseInt(cleaned[1] + cleaned[1], 16);
    const b = parseInt(cleaned[2] + cleaned[2], 16);
    return { r, g, b };
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    const r = parseInt(cleaned.slice(0, 2), 16);
    const g = parseInt(cleaned.slice(2, 4), 16);
    const b = parseInt(cleaned.slice(4, 6), 16);
    return { r, g, b };
  }
  return null;
}

function linearizeChannel(channel255: number): number {
  const s = channel255 / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

/**
 * Exact WCAG 2.1 relative luminance (0.0 for #000000 to 1.0 for #FFFFFF).
 */
export function relativeLuminance(hex: string): number {
  const rgb = parseHexColor(hex);
  if (!rgb) return 0;
  const r = linearizeChannel(rgb.r);
  const g = linearizeChannel(rgb.g);
  const b = linearizeChannel(rgb.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Exact WCAG 2.1 contrast ratio between two hex colors (1.0 to 21.0).
 */
export function computeContrastRatio(fgHex: string, bgHex: string): number {
  const lum1 = relativeLuminance(fgHex);
  const lum2 = relativeLuminance(bgHex);
  const lighter = Math.max(lum1, lum2);
  const darker = Math.min(lum1, lum2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export interface ScannabilityAuditParams {
  payload: BuiltPayloadResult;
  style: QrStyleConfig;
  moduleCount: number;
  logoAreaPercent: number;
  roundTripResult?: DecodedBarcodeResult | null;
}

export function auditQrScannability(
  params: ScannabilityAuditParams,
): ScannabilityAuditReport {
  const { payload, style, moduleCount, logoAreaPercent, roundTripResult } =
    params;

  const effectiveBg = style.transparentBg ? '#FFFFFF' : style.bgColor;
  const primaryContrast = computeContrastRatio(style.fgColor, effectiveBg);
  const worstContrast =
    style.fillMode === 'solid'
      ? primaryContrast
      : Math.min(
          primaryContrast,
          computeContrastRatio(style.fgColorEnd, effectiveBg),
        );

  const checks: AuditCheckItem[] = [];
  let score = 100;

  // 1. Contrast ratio (worst gradient stop vs background)
  const wcagPass = worstContrast >= 4.5;
  let contrastStatus: AuditSeverity = 'pass';
  let contrastDetail = style.transparentBg
    ? 'Evaluated against white paper backing; ensure final print substrate remains high contrast.'
    : 'Exceeds WCAG AA optical contrast threshold for fast phone autofocus.';
  let contrastSuggestion: string | undefined;

  if (worstContrast < 3.0) {
    contrastStatus = 'fail';
    score -= 45;
    contrastDetail =
      'Contrast below 3.0:1 — standard smartphone cameras are likely to fail detection.';
    contrastSuggestion =
      'Darken foreground ink (or lighten paper background) to reach >= 4.5:1.';
  } else if (worstContrast < 4.5) {
    contrastStatus = 'warn';
    score -= 18;
    contrastDetail =
      'Marginal contrast (3.0–4.4:1) — may hesitate under dim café lighting or gloss lamination.';
    contrastSuggestion =
      'Increase foreground/background luminance separation to >= 4.5:1.';
  } else if (worstContrast >= 7.0) {
    contrastDetail = style.transparentBg
      ? 'AAA-grade contrast on white substrate; verify backing surface if printed transparent.'
      : 'AAA-grade optical contrast (>= 7.0:1) — reliable across matte, foil, and thermal stock.';
  }

  // Flag inverted dark-background codes lightly if fg is lighter than bg
  if (!style.transparentBg && relativeLuminance(style.fgColor) > relativeLuminance(effectiveBg) && contrastStatus === 'pass') {
    contrastDetail += ' Inverted polarity detected — modern scanners read it, though dark-on-light scans fastest.';
  }

  checks.push({
    id: 'contrast',
    label: 'Optical Contrast (WCAG)',
    status: contrastStatus,
    valueLabel: `${worstContrast.toFixed(2)}:1`,
    detail: contrastDetail,
    suggestion: contrastSuggestion,
  });

  // 2. Quiet zone check (ISO/IEC 18004 requires >= 4 modules)
  const quietZone = Math.round(style.quietZone);
  let quietStatus: AuditSeverity = 'pass';
  let quietDetail = 'Meets ISO/IEC 18004 4-module quiet zone standard.';
  let quietSuggestion: string | undefined;

  if (quietZone < 3) {
    quietStatus = 'fail';
    score -= 25;
    quietDetail =
      'Quiet zone under 3 modules risks adjacent ink merging into finder patterns.';
    quietSuggestion = 'Raise quiet zone margin to at least 4 modules.';
  } else if (quietZone < 4) {
    quietStatus = 'warn';
    score -= 10;
    quietDetail =
      '3-module border is slightly below ISO 4-module spec; safe only with wide exterior padding.';
    quietSuggestion = 'Use 4 modules for bulletproof print margins.';
  }

  checks.push({
    id: 'quiet-zone',
    label: 'ISO Quiet Zone',
    status: quietStatus,
    valueLabel: `${quietZone} mod`,
    detail: quietDetail,
    suggestion: quietSuggestion,
  });

  // 3. Logo coverage & ECC recommendation
  const hasLogo = Boolean(style.logoDataUrl);
  let logoStatus: AuditSeverity = 'pass';
  let recommendedEcLevel: QrErrorCorrectionLevel | null = null;
  let logoDetail = 'No center obstruction — 100% of matrix modules preserved.';
  let logoSuggestion: string | undefined;

  if (hasLogo) {
    if (logoAreaPercent > 24) {
      logoStatus = 'fail';
      score -= 35;
      recommendedEcLevel = style.ecLevel !== 'H' ? 'H' : null;
      logoDetail = `Center logo knocks out ${logoAreaPercent.toFixed(1)}% of modules (exceeds 24% safe cap).`;
      logoSuggestion =
        'Reduce logo scale below 24% area coverage and lock Error Correction to H (30%).';
    } else if (style.ecLevel !== 'H') {
      logoStatus = 'warn';
      score -= 15;
      recommendedEcLevel = 'H';
      logoDetail = `Center logo covers ${logoAreaPercent.toFixed(1)}% while ECC is "${style.ecLevel}".`;
      logoSuggestion =
        'Switch Error Correction to H (30% recovery) whenever embedding a center logo.';
    } else {
      logoDetail = `Center logo covers ${logoAreaPercent.toFixed(1)}% (<= 24% cap) protected by ECC H (30% recovery).`;
    }
  }

  checks.push({
    id: 'logo-coverage',
    label: 'Center Logo Coverage',
    status: logoStatus,
    valueLabel: hasLogo ? `${logoAreaPercent.toFixed(1)}%` : '0%',
    detail: logoDetail,
    suggestion: logoSuggestion,
  });

  // 4. Payload density & print scale guidance
  let densityStatus: AuditSeverity = 'pass';
  let densityDetail = `${moduleCount}×${moduleCount} matrix (${payload.byteLength} B) — prints cleanly down to 20 mm.`;
  let densitySuggestion: string | undefined;

  if (moduleCount > 97 || payload.byteLength > 800) {
    densityStatus = 'warn';
    score -= 12;
    densityDetail = `Very dense ${moduleCount}×${moduleCount} matrix (${payload.byteLength} B).`;
    densitySuggestion =
      'Shorten payload text or print at >= 50 mm width using vector SVG.';
  } else if (moduleCount > 61 || payload.byteLength > 320) {
    densityStatus = 'warn';
    score -= 6;
    densityDetail = `Moderately dense ${moduleCount}×${moduleCount} matrix (${payload.byteLength} B).`;
    densitySuggestion = 'Print at >= 32 mm width and prefer square or rounded dots.';
  }

  checks.push({
    id: 'payload-density',
    label: 'Matrix Density',
    status: densityStatus,
    valueLabel: `${moduleCount}×${moduleCount}`,
    detail: densityDetail,
    suggestion: densitySuggestion,
  });

  // 5. Static vs Dynamic Redirect Trap check
  const trapStatus: AuditSeverity = payload.trapReport.isDynamicTrap
    ? 'warn'
    : 'pass';
  if (trapStatus === 'warn') {
    score -= 15;
  }
  checks.push({
    id: 'dynamic-trap',
    label: 'Permanence Check',
    status: trapStatus,
    valueLabel: payload.trapReport.isDynamicTrap ? 'REDIRECT' : 'STATIC',
    detail: payload.trapReport.reason,
    suggestion: payload.trapReport.isDynamicTrap
      ? payload.trapReport.recommendation
      : undefined,
  });

  // 6. Optional real zxing-wasm round-trip decode check
  let roundTripVerified: boolean | null = null;
  let roundTripText: string | undefined;

  if (roundTripResult !== undefined && roundTripResult !== null) {
    if (roundTripResult.isValid && roundTripResult.text === payload.rawText) {
      roundTripVerified = true;
      roundTripText = roundTripResult.text;
      checks.push({
        id: 'round-trip-decode',
        label: 'Offline WASM Scan Verify',
        status: 'pass',
        valueLabel: `${roundTripResult.elapsedMs} ms`,
        detail: `Decoded locally via zxing-wasm (${roundTripResult.format}) — exact bit-for-bit match.`,
      });
    } else if (roundTripResult.isValid) {
      roundTripVerified = false;
      roundTripText = roundTripResult.text;
      score -= 35;
      checks.push({
        id: 'round-trip-decode',
        label: 'Offline WASM Scan Verify',
        status: 'fail',
        valueLabel: 'MISMATCH',
        detail: 'Decoded string did not match generated payload.',
        suggestion: 'Re-run verification after adjusting dot style or logo scale.',
      });
    } else {
      roundTripVerified = false;
      score -= 40;
      checks.push({
        id: 'round-trip-decode',
        label: 'Offline WASM Scan Verify',
        status: 'fail',
        valueLabel: 'UNREADABLE',
        detail:
          roundTripResult.error ??
          'zxing-wasm could not decode this rendered QR image.',
        suggestion:
          'Increase contrast, simplify dot shape to square/rounded, or shrink the center logo.',
      });
    }
  }

  const clampedScore = Math.max(0, Math.min(100, score));
  let overallStatus: AuditSeverity = 'pass';
  if (checks.some((c) => c.status === 'fail')) {
    overallStatus = 'fail';
  } else if (checks.some((c) => c.status === 'warn')) {
    overallStatus = 'warn';
  }

  return {
    overallStatus,
    score: clampedScore,
    contrastRatio: worstContrast,
    wcagPass,
    quietZoneModules: quietZone,
    logoAreaPercent,
    recommendedEcLevel,
    checks,
    roundTripVerified,
    roundTripText,
  };
}
