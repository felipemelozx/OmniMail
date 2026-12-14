import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

const target = process.env.BUILD_TARGET || 'chrome';

const input: Record<string, string> = {
  popup: resolve(__dirname, 'src/popup/index.html'),
  options: resolve(__dirname, 'src/options/index.html'),
  background: resolve(__dirname, 'src/background/index.ts'),
};

// Offscreen document is only used on Chromium MV3 service workers
if (target !== 'firefox') {
  input.offscreen = resolve(__dirname, 'src/offscreen/index.html');
}

export default defineConfig({
  plugins: [react()],
  define: {
    __IS_FIREFOX__: JSON.stringify(target === 'firefox'),
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input,
      output: {
        entryFileNames: (chunkInfo) => {
          if (chunkInfo.name === 'background') {
            return 'background.js';
          }
          return 'assets/[name]-[hash].js';
        },
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash].[ext]',
      },
    },
  },
});
