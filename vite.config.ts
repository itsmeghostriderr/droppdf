import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(({ command, mode }) => {
  if (command === 'build' && mode === 'production') {
    process.env.NODE_ENV = 'production';
  }
  const packageJson = JSON.parse(
    fs.readFileSync(path.resolve(import.meta.dirname, 'package.json'), 'utf8'),
  ) as { version: string };

  return {
    define: {
      __APP_VERSION__: JSON.stringify(packageJson.version),
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'prompt',
        includeAssets: ['icon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png', 'offline.html'],
        manifest: {
          id: '/',
          name: 'DropPDF — Local PDF & Image Toolkit',
          short_name: 'DropPDF',
          description: '100% offline PDF and image toolkit with a radial drop ring.',
          theme_color: '#0F9D8A',
          background_color: '#F3F7F6',
          display: 'standalone',
          start_url: '/app',
          scope: '/app',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          maximumFileSizeToCacheInBytes: 32 * 1024 * 1024,
          globPatterns: ['**/*.{js,mjs,css,html,ico,png,svg,wasm,gz,json,pfb,ttf}'],
          globIgnores: ['**/encode*.js', '**/encode*.css', '**/Encode*.js', '**/Encode*.css', '**/404.html', '**/og-default.png', '**/ads.txt'],
          navigateFallbackAllowlist: [/^\/app(\/|$)/, /^\/selftest(\/|$)/, /^\/simulate-ring(\/|$)/],
          navigateFallbackDenylist: [
            /^\/encode(\/|$)/,
            /^\/api(\/|$)/,
            /^\/ads\.txt$/,
            /^\/assets\//,
            /^\/wasm\//,
            /^\/tesseract\//,
            /^\/bg-removal\//,
            /^\/pdfjs\//,
            /\/[^/?]+\.[^/]+$/,
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react', 'zustand'],
      exclude: ['@imgly/background-removal'],
    },
    worker: {
      format: 'es' as const,
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
