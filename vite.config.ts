import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';

function copyLegacyPlugin(): Plugin {
  return {
    name: 'copy-legacy-v140',
    closeBundle() {
      const src = path.resolve(process.cwd(), 'legacy', 'index.html');
      const destDir = path.resolve(process.cwd(), 'dist', 'legacy');
      if (fs.existsSync(src)) {
        fs.mkdirSync(destDir, { recursive: true });
        fs.copyFileSync(src, path.join(destDir, 'index.html'));
      }
    },
  };
}

export default defineConfig({
  base: process.env.GITHUB_ACTIONS ? '/carlestrade/' : '/',
  plugins: [copyLegacyPlugin()],
  build: {
    target: 'es2022',
    sourcemap: false,
  },
});
