import {
  prepareZXingModule,
  readBarcodes,
  writeBarcode,
  type ReaderOptions,
  type WriteInputBarcodeFormat,
} from 'zxing-wasm/full';
import type {
  BarcodeWriteOptions,
  BarcodeWriteResult,
  DecodedBarcodeResult,
} from '../types/barcode';
import { detectDynamicRedirectTrap } from './payloadBuilder';

let initPromise: Promise<void> | null = null;
let ready = false;

export interface ZxingInitOverrides {
  wasmBinary?: ArrayBuffer | Uint8Array;
}

/**
 * Initializes zxing-wasm strictly from local same-origin `/wasm/` binaries
 * (or an injected Uint8Array/ArrayBuffer in Node unit tests) — zero external CDN requests.
 */
export function initZxingEngine(overrides?: ZxingInitOverrides): Promise<void> {
  if (overrides?.wasmBinary) {
    const raw =
      overrides.wasmBinary instanceof Uint8Array
        ? overrides.wasmBinary.buffer.slice(
            overrides.wasmBinary.byteOffset,
            overrides.wasmBinary.byteOffset + overrides.wasmBinary.byteLength,
          )
        : overrides.wasmBinary;

    initPromise = prepareZXingModule({
      overrides: {
        wasmBinary: raw as ArrayBuffer,
        locateFile: (filePath: string) => {
          const fileName = filePath.split('/').pop() ?? filePath;
          return `/wasm/${fileName}`;
        },
      },
      fireImmediately: true,
    }).then(() => {
      ready = true;
    });
    return initPromise;
  }

  if (!initPromise) {
    initPromise = prepareZXingModule({
      overrides: {
        locateFile: (filePath: string) => {
          const fileName = filePath.split('/').pop() ?? filePath;
          return `/wasm/${fileName}`;
        },
      },
      fireImmediately: true,
    }).then(() => {
      ready = true;
    });
  }

  return initPromise;
}

export function isZxingReady(): boolean {
  return ready;
}

function sanitizeHexColor(value: string | undefined, fallback: string): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed) ? trimmed : fallback;
}

function tintZxingSvg(
  rawSvg: string,
  fgColor?: string,
  bgColor?: string,
): string {
  if (!rawSvg) return '';
  let svg = rawSvg.trim();

  // Ensure crisp explicit viewBox & dimensions if absent
  const wMatch = svg.match(/\bwidth="([\d.]+)"/);
  const hMatch = svg.match(/\bheight="([\d.]+)"/);
  if (!/\bviewBox=/.test(svg) && wMatch && hMatch) {
    svg = svg.replace(
      /<svg\b/,
      `<svg viewBox="0 0 ${wMatch[1]} ${hMatch[1]}"`,
    );
  }

  const safeFg = fgColor ? sanitizeHexColor(fgColor, '#000000') : null;
  const safeBg = bgColor ? sanitizeHexColor(bgColor, '#FFFFFF') : null;

  if (safeBg && safeBg.toUpperCase() !== '#FFFFFF') {
    svg = svg.replace(
      /(fill\s*=\s*")(?:#fff(?:fff)?|white)(")/gi,
      `$1${safeBg}$2`,
    );
  }
  if (safeFg && safeFg.toUpperCase() !== '#000000') {
    svg = svg
      .replace(/(fill\s*=\s*")(?:#000(?:000)?|black)(")/gi, `$1${safeFg}$2`)
      .replace(/(stroke\s*=\s*")(?:#000(?:000)?|black)(")/gi, `$1${safeFg}$2`);
  }

  return svg;
}

function extractSvgDimensions(svg: string): { width: number; height: number } {
  const vbMatch = svg.match(/viewBox="[\d.-]+\s+[\d.-]+\s+([\d.]+)\s+([\d.]+)"/);
  if (vbMatch) {
    return {
      width: Math.round(Number(vbMatch[1]) || 0),
      height: Math.round(Number(vbMatch[2]) || 0),
    };
  }
  const wMatch = svg.match(/\bwidth="([\d.]+)"/);
  const hMatch = svg.match(/\bheight="([\d.]+)"/);
  return {
    width: Math.round(Number(wMatch?.[1]) || 0),
    height: Math.round(Number(hMatch?.[1]) || 0),
  };
}

export async function generateBarcode(
  options: BarcodeWriteOptions,
): Promise<BarcodeWriteResult> {
  await initZxingEngine();

  const isLinear =
    options.format === 'EAN-13' ||
    options.format === 'EAN-8' ||
    options.format === 'UPC-A' ||
    options.format === 'Code128' ||
    options.format === 'Code39' ||
    options.format === 'ITF';

  try {
    const res = await writeBarcode(options.text, {
      format: options.format as WriteInputBarcodeFormat,
      scale: options.scale ?? (isLinear ? 4 : 6),
      sizeHint: options.sizeHint ?? 0,
      withHRT: options.withHRT ?? isLinear,
      withQuietZones: options.withQuietZones ?? true,
      ecLevel: (options.ecLevel ?? '') as '' | 'L' | 'M' | 'Q' | 'H',
    });

    if (res.error) {
      return {
        format: options.format,
        text: options.text,
        svg: '',
        pngBytes: null,
        width: 0,
        height: 0,
        error: res.error,
      };
    }

    const svg = tintZxingSvg(res.svg, options.fgColor, options.bgColor);
    const pngBytes = res.image
      ? new Uint8Array(await res.image.arrayBuffer())
      : null;
    const dims = extractSvgDimensions(svg);

    return {
      format: options.format,
      text: options.text,
      svg,
      pngBytes,
      width: dims.width || res.symbol?.width || 0,
      height: dims.height || res.symbol?.height || 0,
      error: null,
    };
  } catch (err) {
    return {
      format: options.format,
      text: options.text,
      svg: '',
      pngBytes: null,
      width: 0,
      height: 0,
      error: err instanceof Error ? err.message : 'Barcode encoding failed.',
    };
  }
}

export function barcodeWriteResultToPngBlob(
  result: BarcodeWriteResult,
): Blob | null {
  if (!result.pngBytes || result.pngBytes.byteLength === 0) return null;
  const copy = new Uint8Array(result.pngBytes.byteLength);
  copy.set(result.pngBytes);
  return new Blob([copy.buffer], { type: 'image/png' });
}

export async function barcodeSvgToPngBlob(
  svgString: string,
  targetWidth = 1024,
  targetHeight?: number,
): Promise<Blob> {
  if (typeof document === 'undefined') {
    throw new Error('SVG-to-PNG rasterization requires a browser DOM.');
  }

  const dims = extractSvgDimensions(svgString);
  const aspect = dims.width > 0 && dims.height > 0 ? dims.height / dims.width : 0.45;
  const outW = Math.max(512, Math.round(targetWidth));
  const outH = Math.max(
    256,
    Math.round(targetHeight ?? Math.max(outW * aspect, 280)),
  );

  const svgBlob = new Blob([svgString], {
    type: 'image/svg+xml;charset=utf-8',
  });
  const blobUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to rasterize barcode SVG.'));
      el.src = blobUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas context unavailable.');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, outW, outH);

    const pad = Math.round(Math.min(outW, outH) * 0.06);
    const maxW = outW - pad * 2;
    const maxH = outH - pad * 2;
    const srcW = img.naturalWidth || dims.width || outW;
    const srcH = img.naturalHeight || dims.height || outH;
    const scale = Math.min(maxW / srcW, maxH / srcH);
    const drawW = srcW * scale;
    const drawH = srcH * scale;
    ctx.drawImage(
      img,
      (outW - drawW) / 2,
      (outH - drawH) / 2,
      drawW,
      drawH,
    );

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to encode barcode PNG.'));
      }, 'image/png');
    });
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

const DEFAULT_READER_OPTIONS: ReaderOptions = {
  tryHarder: true,
  tryRotate: true,
  tryInvert: true,
  tryDownscale: true,
  maxNumberOfSymbols: 4,
};

function isSvgTextBuffer(bytes: Uint8Array): boolean {
  const sample = new TextDecoder('utf-8', { fatal: false })
    .decode(bytes.subarray(0, Math.min(256, bytes.byteLength)))
    .trimStart();
  return sample.startsWith('<svg') || (sample.startsWith('<?xml') && sample.includes('<svg'));
}

export async function decodeSvgString(
  svgString: string,
  rasterSizePx = 1024,
): Promise<DecodedBarcodeResult> {
  const start = performance.now();
  if (typeof document === 'undefined') {
    return {
      isValid: false,
      text: '',
      format: 'None',
      ecLevel: '',
      version: '',
      contentType: 'Unknown',
      dynamicTrapWarning: detectDynamicRedirectTrap(''),
      elapsedMs: Math.round(performance.now() - start),
      error: 'SVG raster decode requires a browser DOM environment.',
    };
  }

  const dims = extractSvgDimensions(svgString);
  const aspect = dims.width > 0 && dims.height > 0 ? dims.height / dims.width : 1;
  const outW = Math.max(512, rasterSizePx);
  const outH = Math.max(320, Math.round(outW * Math.min(2, Math.max(0.35, aspect))));

  const svgBlob = new Blob([svgString], {
    type: 'image/svg+xml;charset=utf-8',
  });
  const blobUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Invalid or unreadable SVG image.'));
      el.src = blobUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas context unavailable.');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, outW, outH);

    const pad = Math.round(Math.min(outW, outH) * 0.08);
    const maxW = outW - pad * 2;
    const maxH = outH - pad * 2;
    const srcW = img.naturalWidth || dims.width || outW;
    const srcH = img.naturalHeight || dims.height || outH;
    const scale = Math.min(maxW / srcW, maxH / srcH);
    const drawW = srcW * scale;
    const drawH = srcH * scale;
    ctx.drawImage(
      img,
      (outW - drawW) / 2,
      (outH - drawH) / 2,
      drawW,
      drawH,
    );

    const imageData = ctx.getImageData(0, 0, outW, outH);
    return await decodeBarcodeInput(imageData);
  } catch (err) {
    return {
      isValid: false,
      text: '',
      format: 'None',
      ecLevel: '',
      version: '',
      contentType: 'Unknown',
      dynamicTrapWarning: detectDynamicRedirectTrap(''),
      elapsedMs: Math.round(performance.now() - start),
      error: err instanceof Error ? err.message : 'Failed to decode SVG.',
    };
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

export async function decodeCanvasElement(
  canvas: HTMLCanvasElement,
): Promise<DecodedBarcodeResult> {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      isValid: false,
      text: '',
      format: 'None',
      ecLevel: '',
      version: '',
      contentType: 'Unknown',
      dynamicTrapWarning: detectDynamicRedirectTrap(''),
      elapsedMs: 0,
      error: '2D canvas context unavailable.',
    };
  }
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return decodeBarcodeInput(imageData);
}

export async function decodeBarcodeInput(
  input: ImageData | Blob | File | Uint8Array | ArrayBuffer,
): Promise<DecodedBarcodeResult> {
  const start = performance.now();
  await initZxingEngine();

  try {
    // Handle SVG files / blobs gracefully by rasterizing onto an offscreen canvas
    if (typeof Blob !== 'undefined' && input instanceof Blob) {
      const fileName = 'name' in input && typeof input.name === 'string' ? input.name : '';
      if (
        input.type === 'image/svg+xml' ||
        fileName.toLowerCase().endsWith('.svg')
      ) {
        const text = await input.text();
        return await decodeSvgString(text);
      }
      const probeBytes = new Uint8Array(await input.slice(0, 256).arrayBuffer());
      if (isSvgTextBuffer(probeBytes)) {
        const text = await input.text();
        return await decodeSvgString(text);
      }
    } else if (input instanceof Uint8Array && isSvgTextBuffer(input)) {
      const text = new TextDecoder().decode(input);
      return await decodeSvgString(text);
    }

    const results = await readBarcodes(input, DEFAULT_READER_OPTIONS);
    const elapsedMs = Math.max(1, Math.round(performance.now() - start));
    const validResult = results.find((item) => item.isValid) ?? results[0];

    if (!validResult || !validResult.isValid) {
      return {
        isValid: false,
        text: '',
        format: 'None',
        ecLevel: '',
        version: '',
        contentType: 'Unknown',
        dynamicTrapWarning: detectDynamicRedirectTrap(''),
        elapsedMs,
        error:
          'No readable QR or barcode symbol detected. Increase contrast, quiet zone, or image resolution.',
      };
    }

    return {
      isValid: true,
      text: validResult.text,
      format: validResult.format,
      ecLevel: validResult.ecLevel || '',
      version: validResult.version || '',
      contentType: validResult.contentType || 'Text',
      dynamicTrapWarning: detectDynamicRedirectTrap(validResult.text),
      elapsedMs,
    };
  } catch (err) {
    return {
      isValid: false,
      text: '',
      format: 'None',
      ecLevel: '',
      version: '',
      contentType: 'Unknown',
      dynamicTrapWarning: detectDynamicRedirectTrap(''),
      elapsedMs: Math.max(1, Math.round(performance.now() - start)),
      error:
        err instanceof Error
          ? err.message
          : 'Unable to decode image file locally.',
    };
  }
}
