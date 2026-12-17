import type {
  PrintSheetConfig,
  PrintSheetPresetId,
  PrintSheetPresetMeta,
  PrintSheetResult,
} from '../types/barcode';

export const PRINT_SHEET_PRESETS: readonly PrintSheetPresetMeta[] = [
  {
    id: 'a4-3x7',
    label: 'A4 Label Sheet (3 × 7)',
    description: '21 precision adhesive labels per ISO A4 sheet (210 × 297 mm).',
    config: {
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
      caption: 'TACTILQR STATIC PROOF',
      subCaption: '100% STATIC · ZERO EXPIRY',
    },
  },
  {
    id: 'a4-2x4',
    label: 'A4 Signage Cards (2 × 4)',
    description: '8 large tabletop or equipment placards per A4 sheet.',
    config: {
      presetId: 'a4-2x4',
      pageWidthMm: 210,
      pageHeightMm: 297,
      columns: 2,
      rows: 4,
      marginTopMm: 14,
      marginLeftMm: 12,
      gapXMm: 6,
      gapYMm: 6,
      showCropMarks: true,
      cropMarkLengthMm: 3.5,
      caption: 'STUDIO ACCESS CODE',
      subCaption: 'SCAN DIRECTLY · NO REDIRECT',
    },
  },
  {
    id: 'letter-2x5',
    label: 'US Letter Grid (2 × 5)',
    description: '10 crisp labels per US Letter sheet (215.9 × 279.4 mm).',
    config: {
      presetId: 'letter-2x5',
      pageWidthMm: 215.9,
      pageHeightMm: 279.4,
      columns: 2,
      rows: 5,
      marginTopMm: 13,
      marginLeftMm: 13,
      gapXMm: 6,
      gapYMm: 5,
      showCropMarks: true,
      cropMarkLengthMm: 3,
      caption: 'STATIC PRINT LABEL',
      subCaption: 'VERIFIED OFFLINE',
    },
  },
  {
    id: 'thermal-4x6-strip',
    label: '4×6 Thermal Strip (2 × 3)',
    description: '6 warehouse / retail labels on a 4 × 6 in (101.6 × 152.4 mm) thermal sheet.',
    config: {
      presetId: 'thermal-4x6-strip',
      pageWidthMm: 101.6,
      pageHeightMm: 152.4,
      columns: 2,
      rows: 3,
      marginTopMm: 6,
      marginLeftMm: 5,
      gapXMm: 3,
      gapYMm: 3,
      showCropMarks: false,
      cropMarkLengthMm: 2,
      caption: 'THERMAL SKU LABEL',
      subCaption: 'BATCH 2026',
    },
  },
  {
    id: 'business-card-2x5',
    label: 'Business Cards (2 × 5)',
    description: '10 ISO 85 × 55 mm Swiss business cards on A4 card stock.',
    config: {
      presetId: 'business-card-2x5',
      pageWidthMm: 210,
      pageHeightMm: 297,
      columns: 2,
      rows: 5,
      marginTopMm: 11,
      marginLeftMm: 18,
      gapXMm: 4,
      gapYMm: 0,
      showCropMarks: true,
      cropMarkLengthMm: 3.5,
      caption: 'STATIC VCARD PROOF',
      subCaption: '85 × 55 MM ISO CARD',
    },
  },
];

export function getPrintSheetPreset(
  id: PrintSheetPresetId,
): PrintSheetPresetMeta {
  return (
    PRINT_SHEET_PRESETS.find((preset) => preset.id === id) ??
    PRINT_SHEET_PRESETS[0]
  );
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

interface ParsedSourceSvg {
  viewBox: string;
  aspect: number;
  defsContent: string;
  bodyContent: string;
}

function parseSourceSvg(sourceSvg: string): ParsedSourceSvg {
  const cleaned = sourceSvg
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .trim();

  const openTagMatch = cleaned.match(/<svg\b[^>]*>/i);
  const closeIdx = cleaned.lastIndexOf('</svg>');

  if (!openTagMatch || closeIdx === -1) {
    return {
      viewBox: '0 0 100 100',
      aspect: 1,
      defsContent: '',
      bodyContent: '<rect x="10" y="10" width="80" height="80" fill="#000000" />',
    };
  }

  const openTag = openTagMatch[0];
  const innerRaw = cleaned.slice(
    (openTagMatch.index ?? 0) + openTag.length,
    closeIdx,
  );

  let vbX = 0;
  let vbY = 0;
  let vbW = 100;
  let vbH = 100;

  const vbMatch = openTag.match(
    /viewBox\s*=\s*"([\d.-]+)[\s,]+([\d.-]+)[\s,]+([\d.]+)[\s,]+([\d.]+)"/i,
  );
  if (vbMatch) {
    vbX = Number(vbMatch[1]) || 0;
    vbY = Number(vbMatch[2]) || 0;
    vbW = Math.max(1, Number(vbMatch[3]) || 100);
    vbH = Math.max(1, Number(vbMatch[4]) || 100);
  } else {
    const wMatch = openTag.match(/\bwidth\s*=\s*"([\d.]+)/i);
    const hMatch = openTag.match(/\bheight\s*=\s*"([\d.]+)/i);
    vbW = Math.max(1, Number(wMatch?.[1]) || 100);
    vbH = Math.max(1, Number(hMatch?.[1]) || 100);
  }

  // Hoist <defs> out of <symbol> so gradient url(#...) resolves cleanly across all <use> instances
  const defsBlocks: string[] = [];
  const bodyContent = innerRaw.replace(/<defs\b[^>]*>([\s\S]*?)<\/defs>/gi, (_m, inner: string) => {
    defsBlocks.push(inner);
    return '';
  });

  return {
    viewBox: `${vbX} ${vbY} ${vbW} ${vbH}`,
    aspect: vbW / vbH,
    defsContent: defsBlocks.join(''),
    bodyContent: bodyContent.trim(),
  };
}

function buildCellCropMarks(
  x: number,
  y: number,
  w: number,
  h: number,
  len: number,
): string {
  const offset = 0.6;
  const x2 = x + w;
  const y2 = y + h;
  const segments = [
    // Top-left
    `<line x1="${x.toFixed(2)}" y1="${(y - offset - len).toFixed(2)}" x2="${x.toFixed(2)}" y2="${(y - offset).toFixed(2)}" />`,
    `<line x1="${(x - offset - len).toFixed(2)}" y1="${y.toFixed(2)}" x2="${(x - offset).toFixed(2)}" y2="${y.toFixed(2)}" />`,
    // Top-right
    `<line x1="${x2.toFixed(2)}" y1="${(y - offset - len).toFixed(2)}" x2="${x2.toFixed(2)}" y2="${(y - offset).toFixed(2)}" />`,
    `<line x1="${(x2 + offset).toFixed(2)}" y1="${y.toFixed(2)}" x2="${(x2 + offset + len).toFixed(2)}" y2="${y.toFixed(2)}" />`,
    // Bottom-left
    `<line x1="${x.toFixed(2)}" y1="${(y2 + offset).toFixed(2)}" x2="${x.toFixed(2)}" y2="${(y2 + offset + len).toFixed(2)}" />`,
    `<line x1="${(x - offset - len).toFixed(2)}" y1="${y2.toFixed(2)}" x2="${(x - offset).toFixed(2)}" y2="${y2.toFixed(2)}" />`,
    // Bottom-right
    `<line x1="${x2.toFixed(2)}" y1="${(y2 + offset).toFixed(2)}" x2="${x2.toFixed(2)}" y2="${(y2 + offset + len).toFixed(2)}" />`,
    `<line x1="${(x2 + offset).toFixed(2)}" y1="${y2.toFixed(2)}" x2="${(x2 + offset + len).toFixed(2)}" y2="${y2.toFixed(2)}" />`,
  ];
  return segments.join('');
}

export function generatePrintSheetSvg(
  sourceSvg: string,
  config: PrintSheetConfig,
): PrintSheetResult {
  const pageW = Math.max(50, Number(config.pageWidthMm) || 210);
  const pageH = Math.max(50, Number(config.pageHeightMm) || 297);
  const cols = Math.min(8, Math.max(1, Math.round(config.columns || 1)));
  const rows = Math.min(12, Math.max(1, Math.round(config.rows || 1)));
  const marginX = Math.max(2, Math.min(pageW * 0.25, Number(config.marginLeftMm) || 8));
  const marginY = Math.max(2, Math.min(pageH * 0.25, Number(config.marginTopMm) || 8));
  const gapX = Math.max(0, Math.min(20, Number(config.gapXMm) || 0));
  const gapY = Math.max(0, Math.min(20, Number(config.gapYMm) || 0));

  const usableW = Math.max(20, pageW - marginX * 2 - gapX * (cols - 1));
  const usableH = Math.max(20, pageH - marginY * 2 - gapY * (rows - 1));
  const cellW = Number((usableW / cols).toFixed(3));
  const cellH = Number((usableH / rows).toFixed(3));

  const maxSlots = cols * rows;
  const totalLabels = Math.min(
    maxSlots,
    Math.max(1, Math.round(config.repeatCount ?? maxSlots)),
  );

  const parsed = parseSourceSvg(sourceSvg);
  const caption = config.caption.trim().slice(0, 48);
  const subCaption = config.subCaption.trim().slice(0, 48);
  const hasCaption = caption.length > 0;
  const hasSub = subCaption.length > 0;

  const innerPad = Math.min(cellW, cellH) * 0.08;
  const textZoneH = hasCaption ? (hasSub ? Math.min(cellH * 0.22, 8.5) : Math.min(cellH * 0.16, 5.5)) : 0;
  const availCodeW = Math.max(4, cellW - innerPad * 2);
  const availCodeH = Math.max(4, cellH - innerPad * 2 - textZoneH);

  let codeW = availCodeW;
  let codeH = codeW / parsed.aspect;
  if (codeH > availCodeH) {
    codeH = availCodeH;
    codeW = codeH * parsed.aspect;
  }

  const captionFontSize = Math.max(1.8, Math.min(3.4, cellW * 0.048));
  const subFontSize = Math.max(1.5, captionFontSize * 0.78);
  const cropLen = Math.max(1.5, Math.min(5, config.cropMarkLengthMm || 3));

  const cellElements: string[] = [];
  const cropMarkElements: string[] = [];

  for (let i = 0; i < totalLabels; i += 1) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const cellX = marginX + col * (cellW + gapX);
    const cellY = marginY + row * (cellH + gapY);

    const codeX = cellX + (cellW - codeW) / 2;
    const codeY = cellY + innerPad + (availCodeH - codeH) / 2;

    const captionY = cellY + cellH - innerPad - (hasSub ? subFontSize * 1.35 : 0);
    const subY = cellY + cellH - innerPad * 0.75;

    const parts: string[] = [
      `<g data-cell="${i + 1}">`,
      `<rect x="${cellX.toFixed(2)}" y="${cellY.toFixed(2)}" width="${cellW.toFixed(2)}" height="${cellH.toFixed(2)}" fill="#FFFFFF" stroke="#D4D4CE" stroke-width="0.18" />`,
      `<use href="#tactilqr-sheet-symbol" x="${codeX.toFixed(2)}" y="${codeY.toFixed(2)}" width="${codeW.toFixed(2)}" height="${codeH.toFixed(2)}" />`,
    ];

    if (hasCaption) {
      parts.push(
        `<text x="${(cellX + cellW / 2).toFixed(2)}" y="${captionY.toFixed(2)}" text-anchor="middle" font-family="Space Mono, monospace" font-size="${captionFontSize.toFixed(2)}" font-weight="700" fill="#111111">${escapeXml(caption)}</text>`,
      );
    }
    if (hasSub) {
      parts.push(
        `<text x="${(cellX + cellW / 2).toFixed(2)}" y="${subY.toFixed(2)}" text-anchor="middle" font-family="Space Mono, monospace" font-size="${subFontSize.toFixed(2)}" fill="#40403E">${escapeXml(subCaption)}</text>`,
      );
    }

    parts.push('</g>');
    cellElements.push(parts.join(''));

    if (config.showCropMarks) {
      cropMarkElements.push(
        buildCellCropMarks(cellX, cellY, cellW, cellH, cropLen),
      );
    }
  }

  const headerFooter = [
    `<text x="${marginX.toFixed(2)}" y="${Math.max(3.5, marginY * 0.55).toFixed(2)}" font-family="Space Mono, monospace" font-size="2.4" fill="#40403E">TACTILQR PRINT SHEET · ${pageW}×${pageH}MM · ${cols}×${rows} GRID (${totalLabels} LABELS)</text>`,
  ].join('');

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${pageW}mm" height="${pageH}mm" viewBox="0 0 ${pageW} ${pageH}" role="img" aria-label="TactilQR Printable Multi-Label Sheet">`,
    `<defs>${parsed.defsContent}<symbol id="tactilqr-sheet-symbol" viewBox="${escapeXml(parsed.viewBox)}" preserveAspectRatio="xMidYMid meet">${parsed.bodyContent}</symbol></defs>`,
    `<rect x="0" y="0" width="${pageW}" height="${pageH}" fill="#FFFFFF" />`,
    headerFooter,
    cellElements.join(''),
    config.showCropMarks
      ? `<g data-layer="crop-marks" stroke="#111111" stroke-width="0.2" fill="none">${cropMarkElements.join('')}</g>`
      : '',
    '</svg>',
  ]
    .filter(Boolean)
    .join('');

  return {
    svg,
    pageWidthMm: pageW,
    pageHeightMm: pageH,
    cellWidthMm: cellW,
    cellHeightMm: cellH,
    totalLabels,
    columns: cols,
    rows,
  };
}
