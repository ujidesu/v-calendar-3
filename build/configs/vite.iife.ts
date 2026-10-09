import { defineConfig } from 'vite';
import { createViteConfig } from './vite.common.ts';

export default defineConfig({
  ...createViteConfig('iife'),
});
