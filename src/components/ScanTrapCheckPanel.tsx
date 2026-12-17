import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  Check,
  Copy,
  FileUp,
  RefreshCw,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { DecodedBarcodeResult } from '../types/barcode';
import {
  decodeBarcodeInput,
  decodeCanvasElement,
  decodeSvgString,
} from '../lib/zxingEngine';

interface ScanTrapCheckPanelProps {
  activeStudioSvg: string | null;
  activeStudioLabel: string;
}

export function ScanTrapCheckPanel({
  activeStudioSvg,
  activeStudioLabel,
}: ScanTrapCheckPanelProps) {
  const [dragging, setDragging] = useState(false);
  const [decoding, setDecoding] = useState(false);
  const [sourceName, setSourceName] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [result, setResult] = useState<DecodedBarcodeResult | null>(null);
  const [copiedPayload, setCopiedPayload] = useState(false);

  // User-gated optional webcam scanner
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Cleanup Blob preview URLs
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  // Cleanup webcam on unmount
  const stopCamera = () => {
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const updatePreviewBlob = (blob: Blob | null) => {
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return blob ? URL.createObjectURL(blob) : null;
    });
  };

  const handleDecodeFile = async (file: File) => {
    stopCamera();
    setDecoding(true);
    setSourceName(file.name);
    updatePreviewBlob(file);
    try {
      const decoded = await decodeBarcodeInput(file);
      setResult(decoded);
    } finally {
      setDecoding(false);
    }
  };

  const handleFileInput = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) void handleDecodeFile(file);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void handleDecodeFile(file);
  };

  const handleDecodeActiveStudio = async () => {
    if (!activeStudioSvg) return;
    stopCamera();
    setDecoding(true);
    setSourceName(`Active Proof (${activeStudioLabel})`);
    const svgBlob = new Blob([activeStudioSvg], { type: 'image/svg+xml;charset=utf-8' });
    updatePreviewBlob(svgBlob);
    try {
      const decoded = await decodeSvgString(activeStudioSvg, 1024);
      setResult(decoded);
    } finally {
      setDecoding(false);
    }
  };

  const handleStartCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Webcam API is unavailable in this browser context.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      }, 40);

      const offscreen = document.createElement('canvas');
      scanTimerRef.current = window.setInterval(async () => {
        const video = videoRef.current;
        if (!video || video.readyState < 2 || video.videoWidth === 0) return;
        offscreen.width = video.videoWidth;
        offscreen.height = video.videoHeight;
        const ctx = offscreen.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(video, 0, 0, offscreen.width, offscreen.height);
        const decoded = await decodeCanvasElement(offscreen);
        if (decoded.isValid) {
          setSourceName('Local Webcam Capture');
          setResult(decoded);
          stopCamera();
        }
      }, 360);
    } catch (err) {
      setCameraError(
        err instanceof Error
          ? `Camera permission denied or unavailable: ${err.message}`
          : 'Unable to access camera.',
      );
      stopCamera();
    }
  };

  const handleCopyDecoded = async () => {
    if (!result?.text) return;
    try {
      await navigator.clipboard.writeText(result.text);
      setCopiedPayload(true);
      window.setTimeout(() => setCopiedPayload(false), 1800);
    } catch {
      // Ignore restricted clipboard environments
    }
  };

  return (
    <div className="grid grid-cols-1 border-b-2 border-[var(--border-rule)] lg:grid-cols-12">
      {/* Left Intake Rail */}
      <div className="min-w-0 space-y-4 border-b-2 border-[var(--border-rule)] bg-[var(--bg-canvas)] p-3.5 sm:p-4 lg:col-span-5 lg:border-r-2 lg:border-b-0">
        <div className="flex items-center justify-between">
          <h2 className="font-mono text-[11px] font-bold tracking-[0.09em] text-[var(--ink-primary)] uppercase">
            01 / Local Image &amp; Camera Intake
          </h2>
          <span className="font-mono text-[10px] text-[var(--ink-secondary)] uppercase">
            Zero Upload
          </span>
        </div>

        <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
          Drop any QR code or 1D/2D barcode image to inspect its raw payload offline and detect
          expiring third-party dynamic redirect traps before you print.
        </p>

        {/* Dropzone */}
        <div
          data-testid="scan-dropzone"
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          className={`flex cursor-pointer flex-col items-center justify-center border-2 border-dashed px-4 py-8 text-center transition-colors ${
            dragging
              ? 'border-[var(--accent-primary)] bg-[var(--accent-bg)]'
              : 'border-[var(--border-rule)] bg-[var(--bg-surface-1)] hover:bg-[var(--bg-surface-2)]'
          }`}
        >
          <FileUp className="h-7 w-7 text-[var(--accent-primary)]" aria-hidden="true" />
          <p className="mt-2.5 text-sm font-bold text-[var(--ink-primary)]">
            Drop QR / Barcode Image or Click to Browse
          </p>
          <p className="mt-1 font-mono text-[11px] text-[var(--ink-secondary)]">
            Supports PNG, SVG, JPG, WebP · Decoded via self-hosted zxing-wasm
          </p>
          <input
            ref={fileInputRef}
            data-testid="scan-file-input"
            type="file"
            accept="image/png,image/svg+xml,image/jpeg,image/webp,.svg,.png,.jpg,.jpeg,.webp"
            onChange={handleFileInput}
            className="sr-only"
          />
        </div>

        {/* 1-Click Decode Active Studio Code + Optional Webcam */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            data-testid="decode-active-studio-btn"
            disabled={!activeStudioSvg || decoding}
            onClick={handleDecodeActiveStudio}
            className="swiss-btn swiss-primary-btn inline-flex cursor-pointer items-center justify-center gap-2 px-3 py-2.5 font-mono text-[11px] font-bold uppercase disabled:opacity-40"
          >
            <ScanLine className="h-4 w-4" aria-hidden="true" />
            <span>Decode Active Code</span>
          </button>

          {!cameraActive ? (
            <button
              type="button"
              data-testid="webcam-start-btn"
              onClick={handleStartCamera}
              className="swiss-btn inline-flex cursor-pointer items-center justify-center gap-2 border border-[var(--border-rule)] bg-[var(--bg-surface-1)] px-3 py-2.5 font-mono text-[11px] font-bold text-[var(--ink-primary)] uppercase hover:bg-[var(--bg-surface-2)]"
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              <span>Webcam Scanner</span>
            </button>
          ) : (
            <button
              type="button"
              data-testid="webcam-stop-btn"
              onClick={stopCamera}
              className="swiss-btn inline-flex cursor-pointer items-center justify-center gap-2 border border-[var(--status-danger)] bg-[var(--status-danger-bg)] px-3 py-2.5 font-mono text-[11px] font-bold text-[var(--status-danger)] uppercase"
            >
              <CameraOff className="h-4 w-4" aria-hidden="true" />
              <span>Stop Camera</span>
            </button>
          )}
        </div>

        {cameraError && (
          <div
            role="alert"
            className="border-l-4 border-[var(--status-warn)] bg-[var(--status-warn-bg)] px-3 py-2 font-mono text-[11px] text-[var(--status-warn)]"
          >
            {cameraError}
          </div>
        )}

        {cameraActive && (
          <div className="relative overflow-hidden border-2 border-[var(--border-rule)] bg-black">
            <video
              ref={videoRef}
              playsInline
              muted
              className="aspect-video w-full object-cover"
            />
            <div className="pointer-events-none absolute inset-4 border-2 border-[var(--accent-primary)]/80" />
            <span className="absolute bottom-2 left-2 bg-black/80 px-2 py-0.5 font-mono text-[10px] font-bold text-white uppercase">
              Scanning frames locally...
            </span>
          </div>
        )}

        {/* Trap Database Note */}
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface-1)] p-3">
          <p className="font-mono text-[10px] font-bold tracking-[0.06em] text-[var(--ink-primary)] uppercase">
            Why Trap-Checking Matters
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
            Many &ldquo;free&rdquo; online QR generators secretly wrap your link inside a dynamic
            shortener (like <code className="font-mono text-[11px]">me-qr.com</code>,{' '}
            <code className="font-mono text-[11px]">qrco.de</code>, or{' '}
            <code className="font-mono text-[11px]">qr.io</code>) and deactivate your printed codes
            after a 14-day trial. TactilQR flags those redirect domains immediately.
          </p>
        </div>
      </div>

      {/* Right Stage: Forensic Decode Verdict */}
      <div className="flex min-w-0 flex-col bg-[var(--bg-canvas)] lg:col-span-7">
        <div className="flex items-center justify-between border-b border-[var(--border-rule)] bg-[var(--bg-surface-1)] px-3.5 py-2.5 sm:px-4">
          <h2 className="font-mono text-[11px] font-bold tracking-[0.09em] text-[var(--ink-primary)] uppercase">
            02 / Offline Decode &amp; Trap Verdict
          </h2>
          {sourceName && (
            <span className="max-w-[220px] truncate font-mono text-[10px] text-[var(--ink-secondary)]">
              {sourceName}
            </span>
          )}
        </div>

        <div className="swiss-drafting-stage flex flex-1 flex-col justify-center p-4 sm:p-6">
          {decoding ? (
            <div className="mx-auto w-full max-w-md border-2 border-[var(--border-rule)] bg-[var(--bg-canvas)] p-6 text-center">
              <RefreshCw className="mx-auto h-6 w-6 animate-spin text-[var(--accent-primary)]" />
              <p className="mt-3 font-mono text-xs font-bold uppercase">
                Decoding Symbol via Local zxing-wasm...
              </p>
            </div>
          ) : !result ? (
            <div className="mx-auto max-w-md border border-[var(--border-rule)] bg-[var(--bg-canvas)] p-6 text-center">
              <ScanLine className="mx-auto h-8 w-8 text-[var(--ink-secondary)]" />
              <p className="mt-3 text-base font-bold tracking-[-0.02em] text-[var(--ink-primary)]">
                Ready for Local Inspection
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                Click <strong className="text-[var(--ink-primary)]">Decode Active Code</strong> to
                verify your current studio proof, or drop any PNG/SVG barcode file on the left.
              </p>
            </div>
          ) : !result.isValid ? (
            <div
              role="alert"
              data-testid="scan-error-result"
              className="mx-auto w-full max-w-lg border-2 border-[var(--status-danger)] bg-[var(--bg-canvas)] p-5"
            >
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-[var(--status-danger)]" />
                <div>
                  <p className="font-mono text-xs font-bold text-[var(--status-danger)] uppercase">
                    No Readable Symbol Detected
                  </p>
                  <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                    {result.error ??
                      'Ensure the image has clear contrast, intact quiet zones, and is not truncated.'}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div
              data-testid="scan-decoded-result"
              className="mx-auto w-full max-w-2xl space-y-4 border-2 border-[var(--border-rule)] bg-[var(--bg-canvas)] p-4 sm:p-5"
            >
              {/* Verdict Stamp */}
              <div
                data-testid="scan-trap-verdict"
                className={`flex items-start gap-3 border-2 p-3.5 ${
                  result.dynamicTrapWarning.isDynamicTrap
                    ? 'border-[var(--status-danger)] bg-[var(--status-danger-bg)]'
                    : 'border-[var(--status-ok)] bg-[var(--status-ok-bg)]'
                }`}
              >
                {result.dynamicTrapWarning.isDynamicTrap ? (
                  <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-[var(--status-danger)]" />
                ) : (
                  <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-[var(--status-ok)]" />
                )}
                <div className="min-w-0 flex-1">
                  <p
                    className={`font-mono text-xs font-bold tracking-[0.06em] uppercase ${
                      result.dynamicTrapWarning.isDynamicTrap
                        ? 'text-[var(--status-danger)]'
                        : 'text-[var(--status-ok)]'
                    }`}
                  >
                    {result.dynamicTrapWarning.isDynamicTrap
                      ? 'DYNAMIC REDIRECT TRAP WARNING'
                      : 'STATIC FOREVER-ACTIVE'}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--ink-primary)]">
                    {result.dynamicTrapWarning.reason}
                  </p>
                  {result.dynamicTrapWarning.matchedDomain && (
                    <p className="mt-1 font-mono text-[11px] font-bold text-[var(--status-danger)]">
                      Flagged Redirect Host: {result.dynamicTrapWarning.matchedDomain}
                    </p>
                  )}
                </div>
              </div>

              {/* Preview + Technical Telemetry */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                {previewUrl && (
                  <div className="flex items-center justify-center border border-[var(--border-hairline)] bg-white p-3 sm:col-span-4">
                    <img
                      src={previewUrl}
                      alt="Inspected barcode preview"
                      className="max-h-36 max-w-full object-contain"
                    />
                  </div>
                )}

                <dl
                  className={`tnum grid grid-cols-2 gap-2 font-mono text-[11px] ${
                    previewUrl ? 'sm:col-span-8' : 'sm:col-span-12'
                  }`}
                >
                  <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface-1)] p-2.5">
                    <dt className="text-[9px] text-[var(--ink-secondary)] uppercase">Symbology</dt>
                    <dd
                      data-testid="scan-decoded-format"
                      className="mt-0.5 font-bold text-[var(--ink-primary)]"
                    >
                      {result.format}
                    </dd>
                  </div>
                  <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface-1)] p-2.5">
                    <dt className="text-[9px] text-[var(--ink-secondary)] uppercase">
                      Decode Time
                    </dt>
                    <dd className="mt-0.5 font-bold text-[var(--ink-primary)]">
                      {result.elapsedMs} ms (Local)
                    </dd>
                  </div>
                  <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface-1)] p-2.5">
                    <dt className="text-[9px] text-[var(--ink-secondary)] uppercase">
                      ECC / Version
                    </dt>
                    <dd className="mt-0.5 font-bold text-[var(--ink-primary)]">
                      {result.ecLevel || 'N/A'} {result.version ? `· V${result.version}` : ''}
                    </dd>
                  </div>
                  <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface-1)] p-2.5">
                    <dt className="text-[9px] text-[var(--ink-secondary)] uppercase">
                      Content Type
                    </dt>
                    <dd className="mt-0.5 font-bold text-[var(--ink-primary)]">
                      {result.contentType || 'Text'}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Raw Decoded Payload */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="font-mono text-[10px] font-bold tracking-[0.06em] text-[var(--ink-secondary)] uppercase">
                    Exact Decoded Payload
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyDecoded}
                    className="swiss-btn inline-flex cursor-pointer items-center gap-1 border border-[var(--border-hairline)] bg-[var(--bg-surface-1)] px-2 py-1 font-mono text-[10px] font-bold text-[var(--ink-primary)] hover:border-[var(--border-rule)]"
                  >
                    {copiedPayload ? (
                      <>
                        <Check className="h-3 w-3 text-[var(--status-ok)]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Copy Text
                      </>
                    )}
                  </button>
                </div>
                <pre
                  data-testid="scan-decoded-payload"
                  className="max-h-40 overflow-auto border border-[var(--border-rule)] bg-[var(--bg-surface-1)] p-3 font-mono text-xs break-all whitespace-pre-wrap text-[var(--ink-primary)]"
                >
                  {result.text}
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
