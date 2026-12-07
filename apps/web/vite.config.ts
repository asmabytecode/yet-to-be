/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Лише VITE_PUBLIC_* потрапляє у бандл. Секретів на фронті не буває.
  // .env лежить у корені монорепо; Vite однаково експонує лише VITE_PUBLIC_*
  envDir: '../../',
  envPrefix: 'VITE_PUBLIC_',
  server: {
    port: 5173,
    // Інший порт мовчки зламав би вхід: API приймає запити лише з цієї адреси.
    strictPort: true,
    // Один origin у dev, як у production за Nginx: /api -> NestJS, /admin -> dev-сервер адмінки.
    // Інакше адмінка на :5174 мала б інший Origin, і CSRF-перевірка API відхиляла б її запити.
    proxy: {
      '/api': 'http://localhost:3000',
      // Фото зі сховища в пам'яті API; у production /media віддає Nginx.
      '/media': 'http://localhost:3000',
      '/admin': { target: 'http://localhost:5174', ws: true },
    },
  },
  // Шрифти не вбудовуємо як data: — сувора CSP (font-src 'self') їх блокує.
  build: {
    sourcemap: false,
    assetsInlineLimit: (file) => (file.endsWith('.woff2') ? false : undefined),
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: false,
    // Сценарії з багатьма кроками під збором покриття не вкладаються в типові 5 с.
    testTimeout: 15_000,
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'lcov'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.test.{ts,tsx}',
        'src/test/**',
        'src/main.tsx',
        'src/test-setup.ts',
        'src/i18n/uk.ts',
      ],
      thresholds: { lines: 80, statements: 80, functions: 80, branches: 75 },
    },
  },
});
