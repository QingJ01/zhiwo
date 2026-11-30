import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const dir = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

export default defineConfig({
  root: resolve(dir, 'src/renderer'),
  base: './',
  plugins: [react(), {
    name: 'bundled-font-licenses',
    generateBundle() {
      for (const font of ['inter', 'lora', 'jetbrains-mono', 'noto-sans-sc', 'noto-serif-sc']) {
        const root = dirname(require.resolve(`@fontsource-variable/${font}/package.json`));
        this.emitFile({ type: 'asset', fileName: `licenses/${font}-OFL.txt`, source: readFileSync(resolve(root, 'LICENSE')) });
      }
    },
  }],
  build: {
    outDir: resolve(dir, 'dist/renderer'),
    emptyOutDir: true,
    sourcemap: false,
  },
});
