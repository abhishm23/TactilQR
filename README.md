# TactilQR

**Forever-Active Static QR & 1D/2D Barcode Print Studio** — 100% browser-local, MIT-licensed, powered by locally self-hosted `zxing-wasm`.

- **Live App:** [https://tactilqr.pages.dev](https://tactilqr.pages.dev)
- **Source & Issues:** [https://github.com/abhishm23/TactilQR](https://github.com/abhishm23/TactilQR)
- **License:** MIT (`Copyright (c) 2026 TactilQR Contributors`)

---

## Why TactilQR Exists (Ending 14-Day Dynamic QR Traps)

Many search-ranked "free QR code generators" silently encode a short tracking URL (`qrco.de`, `me-qr.com`, `qr.io`, `flowcode.com`) instead of your real destination. Fourteen days later—often after you have already printed flyers, menus, badges, or packaging—the redirect expires behind a recurring subscription paywall.

**TactilQR encodes 100% static, direct payloads directly into the matrix.** There is no backend, no redirect server, no account, and no expiration switch. Once exported, your SVG or PNG code works forever.

---

## Core Capabilities

1. **QR Studio (7 Forever-Active Static Payload Types):**
   - Encodes **URL**, **Wi-Fi** (`WIFI:T:WPA|WEP|nopass;...` with RFC/spec escaping), **vCard 3.0**, **UPI Payment**, **Email (`mailto:`)**, **SMS (`SMSTO:`)**, and **Plain Text / Geo** directly into static QR matrices.
   - **Dynamic Redirect Trap Detector:** Automatically warns whenever an entered or scanned URL routes through known expiring redirector or link-shortener domains (`qrco.de`, `me-qr.com`, `qr.io`, `qr-code-generator.com`, `flowcode.com`, `bit.ly`, `tinyurl.com`).
   - **Print-Ready Geometry & Styling:** 5 dot geometries (`square`, `rounded`, `dots`, `diamond`, `classy`), 3 finder-eye styles, solid or linear/diagonal gradient foregrounds, error correction (`L`/`M`/`Q`/`H`), quiet-zone margin control (`2–8` modules), and optional local center logo upload with safe knock-out box & `<= 24%` coverage warning.
   - **Interactive 3D Printmaker Stage:** Preview on **Vector Proof**, **3D Matte Card** (with 180-degree flip to a Pre-Press Spec Certificate), **3D Foil Badge**, **3D Thermal Sticker**, and **3D Poster** with millimeter rulers.
2. **Real-Time Offline Scannability Verifier (`zxing-wasm`):**
   - Computes exact WCAG relative-luminance contrast ratios (checking the worst gradient stop), verifies quiet-zone compliance (`>= 4` modules) and logo area caps, and performs a **real local WASM pixel-decode round-trip** directly inside the browser tab.
3. **1D & 2D Retail / Industrial Barcode Studio:**
   - Generates crisp vector SVG and high-DPI PNG barcodes for **EAN-13** (with Mod-10 check-digit computation & validation), **EAN-8**, **UPC-A**, **Code 128**, **Code 39**, **ITF**, **PDF417**, **DataMatrix**, **Aztec**, and **MicroQR**.
4. **Scan & Trap-Check Verifier:**
   - Upload/drop any existing QR or barcode image (or verify the active artwork, or opt-in to local webcam scanning) to decode payloads offline via `zxing-wasm` and inspect whether the code is **Static Forever-Active** or a **Dynamic Redirect Trap**.
5. **Multi-Label Print Sheet Exporter:**
   - Generates millimeter-calibrated vector SVG label sheets (**A4**, **US Letter**, **4×6 Thermal**, **Business Card**) with optional crop marks, captions, and clean `@media print` isolation.
6. **Zero-Login Local Persistence:**
   - Stores working state strictly in your browser (`localStorage` key `tactilqr_workspace_v1`) with 1-click JSON backup export, restore, and clear-cache controls.

---

## Airplane-Mode & Privacy Architecture (`OFFLINE-STRICT`)

TactilQR is engineered so zero user data ever leaves your device:

- **Zero External Requests:** Production builds self-host `zxing_full.wasm`, `zxing_reader.wasm`, and `zxing_writer.wasm` under `/wasm/` and bundle `@fontsource/space-grotesk` + `@fontsource/space-mono` locally. A Vite transform strips upstream CDN fallback URLs at build time.
- **Strict Content Security Policy (`public/_headers`):**
  - `Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; frame-ancestors 'none'; object-src 'none'; base-uri 'self'`
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: no-referrer`
  - `Permissions-Policy: camera=(self), microphone=(), geolocation=()`
- **Self-Verify Offline:** Load [https://tactilqr.pages.dev](https://tactilqr.pages.dev), open DevTools (`F12 -> Network`), switch to **Offline / Airplane Mode**, and generate, decode, and export QR codes and EAN-13 barcodes with `0` outbound requests.

---

## Local Development

Requires **Node.js 20+**.

```bash
git clone https://github.com/abhishm23/TactilQR.git
cd TactilQR
npm ci
npm run dev
```

`npm ci` automatically runs `scripts/copy-wasm.mjs` via `postinstall` to sync the local `zxing-wasm` WebAssembly binaries from `node_modules/zxing-wasm/dist` into `public/wasm/`.

### Verification Commands

```bash
npm run typecheck   # Strict TypeScript check (tsc --noEmit)
npm run lint        # ESLint check
npm test            # Vitest suite (includes real offline zxing-wasm round-trip tests)
npm run build       # Production static bundle in dist/ (all assets << 24 MiB)
npm run preview     # Preview production static bundle locally
```

---

## License & Third-Party Notices

TactilQR itself is released under the **MIT License** — see [LICENSE](LICENSE).

TactilQR bundles or depends on the following permissively licensed open-source projects:

- **[zxing-wasm](https://github.com/Sec-ant/zxing-wasm)** — MIT License (`Copyright (c) 2023 Ze-Zheng Wu`)
  - Built atop **[zxing-cpp](https://github.com/zxing-cpp/zxing-cpp)** — Apache License 2.0
  - Barcode writer powered by **[zint](https://sourceforge.net/projects/zint/)** — BSD 3-Clause License
- **[qrcode](https://github.com/soldair/node-qrcode)** — MIT License
- **[@fontsource/space-grotesk](https://fontsource.org/fonts/space-grotesk)** & **[@fontsource/space-mono](https://fontsource.org/fonts/space-mono)** — SIL Open Font License 1.1 / MIT
- **[lucide-react](https://lucide.dev/)** — ISC License
- **[React](https://react.dev/)** — MIT License

---

## Disclaimer & Support

TactilQR is a free, open-source, browser-local utility provided **"AS IS"** without warranty of any kind (`$0` liability). Always test printed QR codes and retail barcodes with physical scanners before committing to large print runs.

- **Bug Reports & Feature Ideas:** [GitHub Issues](https://github.com/abhishm23/TactilQR/issues)
- **Security Reports:** [GitHub Security Advisories](https://github.com/abhishm23/TactilQR/security/advisories/new)
