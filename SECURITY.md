# Security Policy

## Architecture & Threat Model

TactilQR is designed as a **100% browser-local static application**:

- **Zero Server Uploads:** All QR matrix generation, 1D/2D barcode encoding, local `zxing-wasm` decoding, print-sheet SVG assembly, and center-logo compositing execute strictly inside your local browser tab.
- **Strict Content Security Policy:** Production static builds enforce `default-src 'self'`, `script-src 'self' 'wasm-unsafe-eval'`, `connect-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and `Permissions-Policy: camera=(self), microphone=(), geolocation=()` in `public/_headers`.
- **Zero Remote WASM / Font CDNs:** WebAssembly binaries (`/wasm/*.wasm`) and fonts (`@fontsource/*`) are self-hosted from the same origin.
- **Safe SVG & Input Handling:** TactilQR never uses `eval()` or `new Function()`, XML-escapes print-sheet captions, and rejects unsafe or script-bearing logo inputs before SVG embedding.

## Reporting a Vulnerability

Please **do not** disclose security vulnerabilities (such as SVG XSS injection, CSP bypass, or parser memory corruption) in public issues.

Report vulnerabilities privately through GitHub Security Advisories:
- [https://github.com/abhishm23/TactilQR/security/advisories/new](https://github.com/abhishm23/TactilQR/security/advisories/new)

Include:
1. A minimal synthetic reproduction payload or input file.
2. Expected vs. observed behavior.
3. Browser version and operating system (if UI/WASM-specific).

For non-security bugs and feature suggestions, use [GitHub Issues](https://github.com/abhishm23/TactilQR/issues).
