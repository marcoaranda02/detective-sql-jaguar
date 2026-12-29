import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const src = resolve('node_modules/sql.js/dist/sql-wasm.wasm');
const destDir = resolve('public');
const dest = resolve(destDir, 'sql-wasm.wasm');

if (existsSync(src)) {
  mkdirSync(destDir, { recursive: true });
  copyFileSync(src, dest);
  console.log('[copy-wasm] Copiado sql-wasm.wasm a public/sql-wasm.wasm');
} else {
  console.warn('[copy-wasm] No se encontró sql-wasm.wasm en node_modules/sql.js/dist/');
}
