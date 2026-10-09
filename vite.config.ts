/// <reference types="vitest" />
import { defineConfig } from 'vite';
import { createViteConfig } from './build/configs/vite.common.ts';

export default defineConfig({
  ...createViteConfig('es'),
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['tests/unit/setup.ts'],
    include: ['tests/unit/**/*.spec.ts'],
  },
});
