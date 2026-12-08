import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  worker: {
    format: 'es',
  },
  server: {
    proxy: {
      '/api/ledger': {
        target: process.env['LEDGER_API_TARGET'] ?? 'http://127.0.0.1:4000',
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'server/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: [
        'src/app/**/*.{ts,tsx}',
        'src/data/**/*.ts',
        'src/engine/**/*.ts',
        'src/services/**/*.ts',
        'src/stores/**/*.ts',
        'src/components/**/*.{ts,tsx}',
        'server/**/*.ts',
      ],
      exclude: [
        'src/**/*.test.{ts,tsx}',
        'src/**/*.d.ts',
        'src/test/**',
        'server/**/*.test.ts',
      ],
      reporter: ['text', 'html'],
      // M2 gate: engine branch coverage must stay at or above 99%.
      thresholds: { 'src/engine/**': { branches: 99 } },
    },
  },
});
