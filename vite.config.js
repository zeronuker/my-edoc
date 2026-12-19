import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteStaticCopy } from 'vite-plugin-static-copy'
import { VitePWA } from 'vite-plugin-pwa'
import { resolve } from 'path'
import { commitSha } from './brand-kit/scripts/commit-sha.mjs'

// https://vite.dev/config/
export default defineConfig({
  define: {
    __COMMIT_SHA__: JSON.stringify(commitSha()),
  },
  resolve: {
    alias: {
      '@brand/BrandBanner': resolve(__dirname, 'brand-kit/component/BrandBanner.jsx'),
      '@brand/SplashScreen': resolve(__dirname, 'brand-kit/component/SplashScreen.jsx'),
      '@brand/ChamferFrame': resolve(__dirname, 'brand-kit/component/ChamferFrame.jsx'),
      '@brand/UpdatePrompt': resolve(__dirname, 'brand-kit/component/UpdatePrompt.jsx'),
      '@brand/useUpdate': resolve(__dirname, 'brand-kit/component/useUpdate.js'),
      '@brand/TitleBarPill': resolve(__dirname, 'brand-kit/component/TitleBarPill.jsx'),
      '@brand/useTitleBarHidden': resolve(__dirname, 'brand-kit/component/useTitleBarHidden.js'),
      '@brand/Changelog': resolve(__dirname, 'brand-kit/component/Changelog.jsx'),
      '@brand/SettingsIcon': resolve(__dirname, 'brand-kit/component/SettingsIcon.jsx'),
      '@brand/SettingsWindow': resolve(__dirname, 'brand-kit/component/SettingsWindow.jsx'),
      '@brand/AccentSwatches': resolve(__dirname, 'brand-kit/component/AccentSwatches.jsx'),
      '@brand/FontPicker': resolve(__dirname, 'brand-kit/component/FontPicker.jsx'),
      '@brand/DrawnLoader': resolve(__dirname, 'brand-kit/component/DrawnLoader.jsx'),
      '@brand/SizeSlider': resolve(__dirname, 'brand-kit/component/SizeSlider.jsx'),
      '@brand/motion': resolve(__dirname, 'brand-kit/component/motion.js'),
    },
  },
  plugins: [
    react(),
    viteStaticCopy({
      targets: [
        { src: 'brand-kit/static/css/brand.css', dest: 'brand' },
        { src: 'brand-kit/static/css/motion.css', dest: 'brand' },
        { src: 'brand-kit/static/logo/logo-mark.svg', dest: 'brand' },
        { src: 'brand-kit/static/logo/logo-mark-light.svg', dest: 'brand' },
      ],
    }),
    VitePWA({
      registerType: 'prompt',
      // We already supply our own at public/manifest.json.
      manifest: false,
      workbox: {
        clientsClaim: true,
        globPatterns: ['**/*.{js,mjs,css,html,ico,png,svg,woff2,json}'],
        // Always fetched fresh (no-store) to learn the latest build's commit —
        // must never be served stale from the precache.
        globIgnores: ['build-info.json'],
        // pdf.worker.mjs is ~2.2MB, just over the 2MB default.
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
    }),
  ],
})
