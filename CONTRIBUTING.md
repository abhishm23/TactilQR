# Contributing to TactilQR

Thank you for helping keep TactilQR fast, deterministic, print-accurate, and strictly browser-local.

## Core Engineering Principles

Before opening a pull request, please ensure your change preserves TactilQR's architectural invariants:

1. **100% Client-Side & `OFFLINE-STRICT`:** No backend services, no remote API calls, no analytics/trackers, no external font/script/WASM CDNs (`cdn.jsdelivr.net`, `unpkg`, Google Fonts), and no weakening of `public/_headers` (`connect-src 'self'`, `frame-ancestors 'none'`).
2. **Self-Hosted WASM Integrity:** Keep `scripts/copy-wasm.mjs` and Vite's local WASM rewrite intact so `npm ci` + `npm run build` always emit self-hosted `/wasm/*.wasm` assets with zero remote fetches.
3. **Deterministic Local Code Only:** No `eval()`, no `new Function()`, and no cloud AI/LLM APIs.
4. **Permissive Open-Source Licenses Only:** Only `MIT`, `Apache-2.0`, `BSD-2/3-Clause`, `ISC`, or `MPL-2.0` dependencies are permitted (no GPL/AGPL or non-commercial packages).
5. **Static Asset Budget:** No single built file in `dist/` may exceed `24 MiB` (`25,165,824` bytes).

## Development Workflow

```bash
git clone https://github.com/abhishm23/TactilQR.git
cd TactilQR
npm ci
npm run dev
```

Run all local checks before opening a PR:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Reporting Bugs or Suggesting Features

Please open an issue at [https://github.com/abhishm23/TactilQR/issues](https://github.com/abhishm23/TactilQR/issues) with a minimal reproduction payload or symbology test case (use synthetic sample data only).

For security vulnerabilities, follow [SECURITY.md](SECURITY.md) instead of opening a public issue.
