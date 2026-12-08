import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const liveLedgerEnabled =
    process.env['VITE_ENABLE_LIVE_LEDGER'] === 'true' ||
    env['VITE_ENABLE_LIVE_LEDGER'] === 'true';

  return {
    plugins: [react(), tailwindcss()],
    worker: {
      format: 'es',
    },
    server: liveLedgerEnabled
      ? {
          proxy: {
            '/api/ledger': {
              target:
                process.env['LEDGER_API_TARGET'] ?? 'http://127.0.0.1:4000',
              changeOrigin: true,
            },
          },
        }
      : undefined,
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
  };
});
