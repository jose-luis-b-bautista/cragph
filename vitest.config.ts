import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // CSS imports are stubbed; index.css is asserted by reading it from disk
    // in mobile.test.ts / theme.test.ts (SPEC §7.3).
    css: false,
    restoreMocks: true,
  },
})
