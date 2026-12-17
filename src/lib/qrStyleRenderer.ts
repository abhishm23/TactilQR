import QRCode from 'qrcode';
import type {
  QrDotStyle,
  QrEyeBallStyle,
  QrEyeFrameStyle,
  QrRenderResult,
  QrStyleConfig,
} from '../types/barcode';

function escapeXmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function sanitizeHexColor(value: string, fallback: string): string {
  const trimmed = value.trim();
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}

function isSafeImageDataUrl(value: string | null): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  if (!/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);(base64|charset=[^;,]+;base64|utf8),/i.test(trimmed)) {
    return false;
  }
  // Guard against embedded scripts inside SVG data URLs
  if (/data:image\/svg\+xml/i.test(trimmed)) {
    try {
      const commaIdx = trimmed.indexOf(',');
      const raw = trimmed.slice(commaIdx + 1);
      const decoded = /;base64,/i.test(trimmed)
        ? atob(raw)
        : decodeURIComponent(raw);
      if (/<script[\s>]|on[a-z]+\s*=/i.test(decoded)) {
        return false;
      }
    } catch {
      return false;
    }
  }
  return true;
}

function isInsideFinder(row: number, col: number, size: number): boolean {
  const topLeft = row < 7 && col < 7;
  const topRight = row < 7 && col >= size - 7;
  const bottomLeft = row >= size - 7 && col < 7;
  return topLeft || topRight || bottomLeft;
}

interface LogoKnockoutMetrics {
  active: boolean;
  scale: number;
  logoModSize: number;
  koStart: number;
  koEnd: number;
  koSize: number;
  areaPercent: number;
}

function computeKnockoutMetrics(
  moduleCount: number,
  logoScale: number,
  hasLogo: boolean,
): LogoKnockoutMetrics {
  if (!hasLogo || moduleCount <= 0) {
    return {
      active: false,
      scale: 0,
      logoModSize: 0,
      koStart: 0,
      koEnd: 0,
      koSize: 0,
      areaPercent: 0,
    };
  }

  const clampedScale = Math.min(0.55, Math.max(0.12, logoScale));
  const logoModSize = moduleCount * clampedScale;
  const pad = Math.max(0.65, moduleCount * 0.024);
  const koSize = Math.min(moduleCount * 0.64, logoModSize + pad * 2);
  const center = moduleCount / 2;
  const koStart = center - koSize / 2;
  const koEnd = center + koSize / 2;

  let knockedModules = 0;
  for (let r = 0; r < moduleCount; r += 1) {
    for (let c = 0; c < moduleCount; c += 1) {
      if (isInsideFinder(r, c, moduleCount)) continue;
      const cx = c + 0.5;
      const cy = r + 0.5;
      if (cx >= koStart && cx <= koEnd && cy >= koStart && cy <= koEnd) {
        knockedModules += 1;
      }
    }
  }

  const areaPercent = Number(
    ((knockedModules / (moduleCount * moduleCount)) * 100).toFixed(1),
  );

  return {
    active: true,
    scale: clampedScale,
    logoModSize,
    koStart,
    koEnd,
    koSize,
    areaPercent,
  };
}

export function computeLogoAreaPercent(
  moduleCount: number,
  logoScale: number,
  hasLogo: boolean,
): number {
  return computeKnockoutMetrics(moduleCount, logoScale, hasLogo).areaPercent;
}

function roundedRectPath(
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): string {
  const rad = Math.min(r, w / 2, h / 2);
  const x2 = x + w;
  const y2 = y + h;
  return [
    `M${(x + rad).toFixed(3)},${y.toFixed(3)}`,
    `H${(x2 - rad).toFixed(3)}`,
    `A${rad.toFixed(3)},${rad.toFixed(3)} 0 0 1 ${x2.toFixed(3)},${(y + rad).toFixed(3)}`,
    `V${(y2 - rad).toFixed(3)}`,
    `A${rad.toFixed(3)},${rad.toFixed(3)} 0 0 1 ${(x2 - rad).toFixed(3)},${y2.toFixed(3)}`,
    `H${(x + rad).toFixed(3)}`,
    `A${rad.toFixed(3)},${rad.toFixed(3)} 0 0 1 ${x.toFixed(3)},${(y2 - rad).toFixed(3)}`,
    `V${(y + rad).toFixed(3)}`,
    `A${rad.toFixed(3)},${rad.toFixed(3)} 0 0 1 ${(x + rad).toFixed(3)},${y.toFixed(3)}`,
    'Z',
  ].join('');
}

function circlePath(cx: number, cy: number, r: number): string {
  return [
    `M${(cx - r).toFixed(3)},${cy.toFixed(3)}`,
    `A${r.toFixed(3)},${r.toFixed(3)} 0 1 0 ${(cx + r).toFixed(3)},${cy.toFixed(3)}`,
    `A${r.toFixed(3)},${r.toFixed(3)} 0 1 0 ${(cx - r).toFixed(3)},${cy.toFixed(3)}`,
    'Z',
  ].join('');
}

function buildFinderFramePath(
  ox: number,
  oy: number,
  unit: number,
  style: QrEyeFrameStyle,
): string {
  const x = ox;
  const y = oy;
  const outer = 7 * unit;
  const inner = 5 * unit;
  const inX = x + unit;
  const inY = y + unit;

  if (style === 'dot') {
    const cx = x + 3.5 * unit;
    const cy = y + 3.5 * unit;
    return `${circlePath(cx, cy, 3.5 * unit)} ${circlePath(cx, cy, 2.5 * unit)}`;
  }

  if (style === 'rounded') {
    return `${roundedRectPath(x, y, outer, outer, 1.65 * unit)} ${roundedRectPath(inX, inY, inner, inner, 0.95 * unit)}`;
  }

  return [
    `M${x.toFixed(3)},${y.toFixed(3)}h${outer.toFixed(3)}v${outer.toFixed(3)}h${(-outer).toFixed(3)}Z`,
    `M${inX.toFixed(3)},${inY.toFixed(3)}h${inner.toFixed(3)}v${inner.toFixed(3)}h${(-inner).toFixed(3)}Z`,
  ].join(' ');
}

function buildFinderBallPath(
  ox: number,
  oy: number,
  unit: number,
  style: QrEyeBallStyle,
): string {
  const bx = ox + 2 * unit;
  const by = oy + 2 * unit;
  const size = 3 * unit;

  if (style === 'dot') {
    return circlePath(ox + 3.5 * unit, oy + 3.5 * unit, 1.5 * unit);
  }
  if (style === 'rounded') {
    return roundedRectPath(bx, by, size, size, 0.85 * unit);
  }
  return `M${bx.toFixed(3)},${by.toFixed(3)}h${size.toFixed(3)}v${size.toFixed(3)}h${(-size).toFixed(3)}Z`;
}

function buildDotPath(
  x: number,
  y: number,
  unit: number,
  style: QrDotStyle,
): string {
  switch (style) {
    case 'square': {
      // Slight 0.02 overlap avoids subpixel hairline seams across SVG viewers
      const s = unit * 1.015;
      return `M${x.toFixed(3)},${y.toFixed(3)}h${s.toFixed(3)}v${s.toFixed(3)}h${(-s).toFixed(3)}Z`;
    }
    case 'rounded': {
      const pad = unit * 0.06;
      const s = unit - pad * 2;
      return roundedRectPath(x + pad, y + pad, s, s, unit * 0.28);
    }
    case 'dots': {
      return circlePath(x + unit * 0.5, y + unit * 0.5, unit * 0.44);
    }
    case 'diamond': {
      const cx = x + unit * 0.5;
      const cy = y + unit * 0.5;
      const r = unit * 0.49;
      return `M${cx.toFixed(3)},${(cy - r).toFixed(3)}L${(cx + r).toFixed(3)},${cy.toFixed(3)}L${cx.toFixed(3)},${(cy + r).toFixed(3)}L${(cx - r).toFixed(3)},${cy.toFixed(3)}Z`;
    }
    case 'classy': {
      // Asymmetric Swiss leaf: rounded top-left & bottom-right, crisp top-right & bottom-left
      const pad = unit * 0.04;
      const x1 = x + pad;
      const y1 = y + pad;
      const w = unit - pad * 2;
      const x2 = x1 + w;
      const y2 = y1 + w;
      const r = w * 0.44;
      return [
        `M${(x1 + r).toFixed(3)},${y1.toFixed(3)}`,
        `H${x2.toFixed(3)}`,
        `V${(y2 - r).toFixed(3)}`,
        `A${r.toFixed(3)},${r.toFixed(3)} 0 0 1 ${(x2 - r).toFixed(3)},${y2.toFixed(3)}`,
        `H${x1.toFixed(3)}`,
        `V${(y1 + r).toFixed(3)}`,
        `A${r.toFixed(3)},${r.toFixed(3)} 0 0 1 ${(x1 + r).toFixed(3)},${y1.toFixed(3)}`,
        'Z',
      ].join('');
    }
  }
}

function buildCropMarksSvg(
  viewBoxSize: number,
  cropPad: number,
  fgColor: string,
): string {
  const m = cropPad * 0.68;
  const gap = cropPad * 0.24;
  const s = viewBoxSize;
  const stroke = Math.max(0.75, viewBoxSize * 0.0022).toFixed(2);
  const lines = [
    // Top-left
    `<line x1="${cropPad}" y1="${cropPad - gap - m}" x2="${cropPad}" y2="${cropPad - gap}" />`,
    `<line x1="${cropPad - gap - m}" y1="${cropPad}" x2="${cropPad - gap}" y2="${cropPad}" />`,
    // Top-right
    `<line x1="${s - cropPad}" y1="${cropPad - gap - m}" x2="${s - cropPad}" y2="${cropPad - gap}" />`,
    `<line x1="${s - cropPad + gap}" y1="${cropPad}" x2="${s - cropPad + gap + m}" y2="${cropPad}" />`,
    // Bottom-left
    `<line x1="${cropPad}" y1="${s - cropPad + gap}" x2="${cropPad}" y2="${s - cropPad + gap + m}" />`,
    `<line x1="${cropPad - gap - m}" y1="${s - cropPad}" x2="${cropPad - gap}" y2="${s - cropPad}" />`,
    // Bottom-right
    `<line x1="${s - cropPad}" y1="${s - cropPad + gap}" x2="${s - cropPad}" y2="${s - cropPad + gap + m}" />`,
    `<line x1="${s - cropPad + gap}" y1="${s - cropPad}" x2="${s - cropPad + gap + m}" y2="${s - cropPad}" />`,
  ];
  return `<g stroke="${escapeXmlAttr(fgColor)}" stroke-width="${stroke}" stroke-opacity="0.55" fill="none">${lines.join('')}</g>`;
}

export function renderStyledQrSvg(
  payload: string,
  style: QrStyleConfig,
): QrRenderResult {
  const safePayload = payload.length > 0 ? payload : 'https://tactilqr.pages.dev';
  const qr = QRCode.create(safePayload, {
    errorCorrectionLevel: style.ecLevel,
  });

  const moduleCount = qr.modules.size;
  const quietZone = Math.min(8, Math.max(2, Math.round(style.quietZone)));
  const totalModules = moduleCount + quietZone * 2;
  const baseSize = Math.max(128, Math.round(style.sizePx || 512));
  const cropPad = style.includeCropMarks ? Math.round(baseSize * 0.065) : 0;
  const viewBoxSize = baseSize + cropPad * 2;
  const unit = baseSize / totalModules;
  const origin = cropPad + quietZone * unit;

  const fgColor = sanitizeHexColor(style.fgColor, '#000000');
  const fgColorEnd = sanitizeHexColor(style.fgColorEnd, fgColor);
  const bgColor = sanitizeHexColor(style.bgColor, '#FFFFFF');

  const hasSafeLogo = isSafeImageDataUrl(style.logoDataUrl);
  const ko = computeKnockoutMetrics(moduleCount, style.logoScale, hasSafeLogo);

  const dataPaths: string[] = [];
  for (let r = 0; r < moduleCount; r += 1) {
    for (let c = 0; c < moduleCount; c += 1) {
      if (!qr.modules.get(r, c)) continue;
      if (isInsideFinder(r, c, moduleCount)) continue;
      if (ko.active) {
        const cx = c + 0.5;
        const cy = r + 0.5;
        if (cx >= ko.koStart && cx <= ko.koEnd && cy >= ko.koStart && cy <= ko.koEnd) {
          continue;
        }
      }
      dataPaths.push(buildDotPath(origin + c * unit, origin + r * unit, unit, style.dotStyle));
    }
  }

  const finderCoords: Array<[number, number]> = [
    [0, 0],
    [moduleCount - 7, 0],
    [0, moduleCount - 7],
  ];

  const framePaths = finderCoords.map(([cx, cy]) =>
    buildFinderFramePath(
      origin + cx * unit,
      origin + cy * unit,
      unit,
      style.eyeFrameStyle,
    ),
  );
  const ballPaths = finderCoords.map(([cx, cy]) =>
    buildFinderBallPath(
      origin + cx * unit,
      origin + cy * unit,
      unit,
      style.eyeBallStyle,
    ),
  );

  const usesGradient = style.fillMode !== 'solid' && fgColor.toLowerCase() !== fgColorEnd.toLowerCase();
  const codeSpan = moduleCount * unit;
  let defs = '';
  let fillRef = escapeXmlAttr(fgColor);

  if (usesGradient) {
    const x1 = origin;
    const y1 = origin;
    let x2 = origin + codeSpan;
    let y2 = origin + codeSpan;
    if (style.fillMode === 'linear-horizontal') {
      y2 = origin;
    } else if (style.fillMode === 'linear-vertical') {
      x2 = origin;
    }
    defs = `<defs><linearGradient id="tactilqr-fg" gradientUnits="userSpaceOnUse" x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}"><stop offset="0%" stop-color="${escapeXmlAttr(fgColor)}" /><stop offset="100%" stop-color="${escapeXmlAttr(fgColorEnd)}" /></linearGradient></defs>`;
    fillRef = 'url(#tactilqr-fg)';
  }

  const bgRect = style.transparentBg
    ? ''
    : `<rect x="0" y="0" width="${viewBoxSize}" height="${viewBoxSize}" fill="${escapeXmlAttr(bgColor)}" />`;

  let logoLayer = '';
  if (ko.active && hasSafeLogo && style.logoDataUrl) {
    const koX = origin + ko.koStart * unit;
    const koY = origin + ko.koStart * unit;
    const koPx = ko.koSize * unit;
    const logoPx = ko.logoModSize * unit;
    const logoX = origin + (moduleCount / 2) * unit - logoPx / 2;
    const logoY = origin + (moduleCount / 2) * unit - logoPx / 2;
    const rx = (unit * 0.65).toFixed(2);
    const backing = style.transparentBg
      ? ''
      : `<rect x="${koX.toFixed(2)}" y="${koY.toFixed(2)}" width="${koPx.toFixed(2)}" height="${koPx.toFixed(2)}" rx="${rx}" fill="${escapeXmlAttr(bgColor)}" />`;
    logoLayer = `${backing}<image href="${escapeXmlAttr(style.logoDataUrl)}" x="${logoX.toFixed(2)}" y="${logoY.toFixed(2)}" width="${logoPx.toFixed(2)}" height="${logoPx.toFixed(2)}" preserveAspectRatio="xMidYMid meet" />`;
  }

  const cropLayer = style.includeCropMarks
    ? buildCropMarksSvg(viewBoxSize, cropPad, fgColor)
    : '';

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewBoxSize} ${viewBoxSize}" width="${viewBoxSize}" height="${viewBoxSize}" role="img" aria-label="TactilQR Static QR Code">`,
    defs,
    bgRect,
    `<path fill="${fillRef}" d="${dataPaths.join('')}" />`,
    `<path fill="${fillRef}" fill-rule="evenodd" d="${framePaths.join(' ')}" />`,
    `<path fill="${fillRef}" d="${ballPaths.join(' ')}" />`,
    logoLayer,
    cropLayer,
    '</svg>',
  ]
    .filter(Boolean)
    .join('');

  return {
    svg,
    moduleCount,
    totalModules,
    version: qr.version,
    ecLevel: style.ecLevel,
    logoAreaPercent: ko.areaPercent,
    quietZone,
    viewBoxSize,
  };
}

function drawRoundedRectCtx(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.arcTo(x + w, y, x + w, y + rad, rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
  ctx.lineTo(x + rad, y + h);
  ctx.arcTo(x, y + h, x, y + h - rad, rad);
  ctx.lineTo(x, y + rad);
  ctx.arcTo(x, y, x + rad, y, rad);
  ctx.closePath();
}

function drawFinderFrameCtx(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  unit: number,
  style: QrEyeFrameStyle,
): void {
  ctx.beginPath();
  if (style === 'dot') {
    const cx = ox + 3.5 * unit;
    const cy = oy + 3.5 * unit;
    ctx.arc(cx, cy, 3.5 * unit, 0, Math.PI * 2, false);
    ctx.moveTo(cx + 2.5 * unit, cy);
    ctx.arc(cx, cy, 2.5 * unit, 0, Math.PI * 2, true);
    ctx.fill('evenodd');
    return;
  }

  const traceSubRounded = (x: number, y: number, s: number, rad: number) => {
    const r = Math.min(rad, s / 2);
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + s - r, y);
    ctx.arcTo(x + s, y, x + s, y + r, r);
    ctx.lineTo(x + s, y + s - r);
    ctx.arcTo(x + s, y + s, x + s - r, y + s, r);
    ctx.lineTo(x + r, y + s);
    ctx.arcTo(x, y + s, x, y + s - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  };

  if (style === 'rounded') {
    traceSubRounded(ox, oy, 7 * unit, 1.65 * unit);
    traceSubRounded(ox + unit, oy + unit, 5 * unit, 0.95 * unit);
    ctx.fill('evenodd');
    return;
  }

  ctx.rect(ox, oy, 7 * unit, 7 * unit);
  ctx.rect(ox + unit, oy + unit, 5 * unit, 5 * unit);
  ctx.fill('evenodd');
}

function drawFinderBallCtx(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  unit: number,
  style: QrEyeBallStyle,
): void {
  const bx = ox + 2 * unit;
  const by = oy + 2 * unit;
  const size = 3 * unit;
  if (style === 'dot') {
    ctx.beginPath();
    ctx.arc(ox + 3.5 * unit, oy + 3.5 * unit, 1.5 * unit, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (style === 'rounded') {
    drawRoundedRectCtx(ctx, bx, by, size, size, 0.85 * unit);
    ctx.fill();
    return;
  }
  ctx.fillRect(bx, by, size, size);
}

function drawDotCtx(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  unit: number,
  style: QrDotStyle,
): void {
  switch (style) {
    case 'square':
      ctx.fillRect(x, y, Math.ceil(unit + 0.35), Math.ceil(unit + 0.35));
      break;
    case 'rounded': {
      const pad = unit * 0.06;
      const s = unit - pad * 2;
      drawRoundedRectCtx(ctx, x + pad, y + pad, s, s, unit * 0.28);
      ctx.fill();
      break;
    }
    case 'dots':
      ctx.beginPath();
      ctx.arc(x + unit * 0.5, y + unit * 0.5, unit * 0.44, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'diamond': {
      const cx = x + unit * 0.5;
      const cy = y + unit * 0.5;
      const r = unit * 0.49;
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r, cy);
      ctx.lineTo(cx, cy + r);
      ctx.lineTo(cx - r, cy);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'classy': {
      const pad = unit * 0.04;
      const x1 = x + pad;
      const y1 = y + pad;
      const w = unit - pad * 2;
      const x2 = x1 + w;
      const y2 = y1 + w;
      const r = w * 0.44;
      ctx.beginPath();
      ctx.moveTo(x1 + r, y1);
      ctx.lineTo(x2, y1);
      ctx.lineTo(x2, y2 - r);
      ctx.arcTo(x2, y2, x2 - r, y2, r);
      ctx.lineTo(x1, y2);
      ctx.lineTo(x1, y1 + r);
      ctx.arcTo(x1, y1, x1 + r, y1, r);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load local center logo image.'));
    img.src = src;
  });
}

export async function renderStyledQrToCanvas(
  payload: string,
  style: QrStyleConfig,
  targetSizePx?: number,
): Promise<HTMLCanvasElement> {
  if (typeof document === 'undefined') {
    throw new Error('Canvas rendering requires a browser DOM environment.');
  }

  const safePayload = payload.length > 0 ? payload : 'https://tactilqr.pages.dev';
  const qr = QRCode.create(safePayload, {
    errorCorrectionLevel: style.ecLevel,
  });

  const moduleCount = qr.modules.size;
  const quietZone = Math.min(8, Math.max(2, Math.round(style.quietZone)));
  const totalModules = moduleCount + quietZone * 2;
  const size = Math.max(256, Math.round(targetSizePx ?? style.sizePx ?? 1024));
  const cropPad = style.includeCropMarks ? Math.round(size * 0.065) : 0;
  const canvasSize = size + cropPad * 2;

  const canvas = document.createElement('canvas');
  canvas.width = canvasSize;
  canvas.height = canvasSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D canvas context unavailable.');
  }

  const fgColor = sanitizeHexColor(style.fgColor, '#000000');
  const fgColorEnd = sanitizeHexColor(style.fgColorEnd, fgColor);
  const bgColor = sanitizeHexColor(style.bgColor, '#FFFFFF');

  if (!style.transparentBg) {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, canvasSize, canvasSize);
  } else {
    ctx.clearRect(0, 0, canvasSize, canvasSize);
  }

  const unit = size / totalModules;
  const origin = cropPad + quietZone * unit;
  const codeSpan = moduleCount * unit;

  const usesGradient = style.fillMode !== 'solid' && fgColor.toLowerCase() !== fgColorEnd.toLowerCase();
  if (usesGradient) {
    let x2 = origin + codeSpan;
    let y2 = origin + codeSpan;
    if (style.fillMode === 'linear-horizontal') y2 = origin;
    if (style.fillMode === 'linear-vertical') x2 = origin;
    const grad = ctx.createLinearGradient(origin, origin, x2, y2);
    grad.addColorStop(0, fgColor);
    grad.addColorStop(1, fgColorEnd);
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = fgColor;
  }

  const hasSafeLogo = isSafeImageDataUrl(style.logoDataUrl);
  const ko = computeKnockoutMetrics(moduleCount, style.logoScale, hasSafeLogo);

  for (let r = 0; r < moduleCount; r += 1) {
    for (let c = 0; c < moduleCount; c += 1) {
      if (!qr.modules.get(r, c)) continue;
      if (isInsideFinder(r, c, moduleCount)) continue;
      if (ko.active) {
        const cx = c + 0.5;
        const cy = r + 0.5;
        if (cx >= ko.koStart && cx <= ko.koEnd && cy >= ko.koStart && cy <= ko.koEnd) {
          continue;
        }
      }
      drawDotCtx(ctx, origin + c * unit, origin + r * unit, unit, style.dotStyle);
    }
  }

  const finderCoords: Array<[number, number]> = [
    [0, 0],
    [moduleCount - 7, 0],
    [0, moduleCount - 7],
  ];
  for (const [cx, cy] of finderCoords) {
    drawFinderFrameCtx(ctx, origin + cx * unit, origin + cy * unit, unit, style.eyeFrameStyle);
    drawFinderBallCtx(ctx, origin + cx * unit, origin + cy * unit, unit, style.eyeBallStyle);
  }

  if (ko.active && hasSafeLogo && style.logoDataUrl) {
    const koX = origin + ko.koStart * unit;
    const koY = origin + ko.koStart * unit;
    const koPx = ko.koSize * unit;
    if (!style.transparentBg) {
      ctx.fillStyle = bgColor;
      drawRoundedRectCtx(ctx, koX, koY, koPx, koPx, unit * 0.65);
      ctx.fill();
    }
    try {
      const img = await loadImage(style.logoDataUrl);
      const logoPx = ko.logoModSize * unit;
      const ratio = Math.min(logoPx / img.naturalWidth, logoPx / img.naturalHeight);
      const drawW = img.naturalWidth * ratio;
      const drawH = img.naturalHeight * ratio;
      const center = origin + (moduleCount / 2) * unit;
      ctx.drawImage(img, center - drawW / 2, center - drawH / 2, drawW, drawH);
    } catch {
      // Keep clean knockout area if image decoding fails
    }
  }

  if (style.includeCropMarks && cropPad > 0) {
    const m = cropPad * 0.68;
    const gap = cropPad * 0.24;
    ctx.strokeStyle = fgColor;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = Math.max(1, canvasSize * 0.0022);
    ctx.beginPath();
    ctx.moveTo(cropPad, cropPad - gap - m);
    ctx.lineTo(cropPad, cropPad - gap);
    ctx.moveTo(cropPad - gap - m, cropPad);
    ctx.lineTo(cropPad - gap, cropPad);
    ctx.moveTo(canvasSize - cropPad, cropPad - gap - m);
    ctx.lineTo(canvasSize - cropPad, cropPad - gap);
    ctx.moveTo(canvasSize - cropPad + gap, cropPad);
    ctx.lineTo(canvasSize - cropPad + gap + m, cropPad);
    ctx.moveTo(cropPad, canvasSize - cropPad + gap);
    ctx.lineTo(cropPad, canvasSize - cropPad + gap + m);
    ctx.moveTo(cropPad - gap - m, canvasSize - cropPad);
    ctx.lineTo(cropPad - gap, canvasSize - cropPad);
    ctx.moveTo(canvasSize - cropPad, canvasSize - cropPad + gap);
    ctx.lineTo(canvasSize - cropPad, canvasSize - cropPad + gap + m);
    ctx.moveTo(canvasSize - cropPad + gap, canvasSize - cropPad);
    ctx.lineTo(canvasSize - cropPad + gap + m, canvasSize - cropPad);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  return canvas;
}

export async function renderStyledQrPngBlob(
  payload: string,
  style: QrStyleConfig,
  targetSizePx = 1024,
): Promise<Blob> {
  const canvas = await renderStyledQrToCanvas(payload, style, targetSizePx);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to encode PNG blob from QR canvas.'));
    }, 'image/png');
  });
}

export async function renderStyledQrImageData(
  payload: string,
  style: QrStyleConfig,
  targetSizePx = 768,
): Promise<ImageData> {
  // For round-trip verification of transparent backgrounds, composite onto white paper
  const verifyStyle: QrStyleConfig = style.transparentBg
    ? { ...style, transparentBg: false, bgColor: '#FFFFFF' }
    : style;
  const canvas = await renderStyledQrToCanvas(payload, verifyStyle, targetSizePx);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D canvas context unavailable.');
  }
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}
