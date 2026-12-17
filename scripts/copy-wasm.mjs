import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const zxingDistDir = path.join(projectRoot, 'node_modules', 'zxing-wasm', 'dist');
const targetDir = path.join(projectRoot, 'public', 'wasm');

function findWasmFiles(dir, results = []) {
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      findWasmFiles(fullPath, results);
    } else if (entry.isFile() && entry.name.endsWith('.wasm')) {
      results.push(fullPath);
    }
  }
  return results;
}

if (!fs.existsSync(zxingDistDir)) {
  console.warn('[copy-wasm] node_modules/zxing-wasm/dist not found yet; skipping.');
  process.exit(0);
}

fs.mkdirSync(targetDir, { recursive: true });
const wasmFiles = findWasmFiles(zxingDistDir);

if (wasmFiles.length === 0) {
  console.error('[copy-wasm] No .wasm binaries found inside node_modules/zxing-wasm/dist!');
  process.exit(1);
}

const copied = new Map();
for (const srcPath of wasmFiles) {
  const fileName = path.basename(srcPath);
  const destPath = path.join(targetDir, fileName);
  fs.copyFileSync(srcPath, destPath);
  const stats = fs.statSync(destPath);
  copied.set(fileName, stats.size);
}

const summary = [...copied.entries()]
  .map(([name, bytes]) => `${name} (${(bytes / 1024).toFixed(1)} KiB)`)
  .join(', ');
console.log(`[copy-wasm] Synced ${copied.size} local WASM binaries to public/wasm/: ${summary}`);
