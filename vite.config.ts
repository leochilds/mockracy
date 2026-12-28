import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  plugins: [react()],
  // Long runs simulate hundreds of people for hundreds of seasons; the build machine is slower than a laptop.
  test: { include: ['tests/unit/**/*.test.ts'], testTimeout: 60000 },
} as never);
