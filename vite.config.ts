import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

/** One or more path segments of characters that need no escaping in a URL. */
const SEGMENTS = /^[\w.~-]+(\/[\w.~-]+)*$/;

/**
 * Turns VITE_BASE_PATH into a base with a leading and trailing slash; empty means "/".
 * Throws rather than building an app whose every asset URL is broken.
 */
export function normalizeBasePath(value: string | undefined): string {
  const path = (value ?? '').trim().replace(/^\/+|\/+$/g, '');
  if (path === '') return '/';
  if (!SEGMENTS.test(path) || path.split('/').some((segment) => /^\.+$/.test(segment))) {
    throw new Error(
      `Invalid VITE_BASE_PATH "${value}": expected a folder such as /cnc-toolbox/. ` +
        'Git Bash on Windows rewrites values with a leading slash; pass cnc-toolbox instead.',
    );
  }
  return `/${path}/`;
}

export default defineConfig(({ mode }) => ({
  // Folder the app is served from; see "Base path and deployment" in docs/architecture.md.
  base: normalizeBasePath(loadEnv(mode, '.').VITE_BASE_PATH),
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // Plain registration script on purpose: the plugin's virtual module calls
      // location.reload() on update, which could wipe a measurement in progress.
      injectRegister: 'script-defer',
      // globPatterns already covers the icons; without this they are listed twice.
      includeManifestIcons: false,
      workbox: {
        // The plugin only implies these two for its default injectRegister mode.
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
      },
      manifest: {
        name: 'CNC Toolbox – dielenský pomocník',
        short_name: 'CNC Toolbox',
        description: 'Offline pomocník pre CNC dielňu: vycentrovanie dielu a ďalšie nástroje.',
        lang: 'sk',
        dir: 'ltr',
        display: 'standalone',
        // Relative to the manifest URL, so these and the icons follow the base path.
        start_url: './',
        scope: './',
        theme_color: '#131314',
        background_color: '#131314',
        categories: ['utilities', 'productivity'],
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          // Same file: the art already stays inside the maskable safe zone.
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
}));
