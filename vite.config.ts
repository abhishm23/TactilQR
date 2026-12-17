import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Replaces zxing-wasm's default remote CDN locateFile fallback with a local
 * same-origin `/wasm/${file}` path so zero external CDN URLs ever appear in
 * production bundles or execute at runtime.
 */
function localZxingWasmPlugin(): Plugin {
  return {
    name: 'tactilqr-local-zxing-wasm',
    enforce: 'pre',
    transform(code, id) {
      if (!id.includes('zxing-wasm')) return null;
      if (!code.includes('jsdelivr.net')) return null;
      const rewritten = code.replace(
        /`https:\/\/fastly\.jsdelivr\.net\/npm\/zxing-wasm@[^`]+`/g,
        '`/wasm/${e}`',
      );
      return { code: rewritten, map: null };
    },
  };
}

export default defineConfig({
  plugins: [localZxingWasmPlugin(), react(), tailwindcss()],
  optimizeDeps: {
    exclude: ['zxing-wasm'],
  },
  worker: {
    format: 'es',
  },
  build: {
    target: 'es2022',
    sourcemap: false,
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
