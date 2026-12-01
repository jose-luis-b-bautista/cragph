import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Tailwind CSS v4 is a Vite plugin — there is deliberately no tailwind.config.js
// and no postcss.config.js (SPEC §3.1).
export default defineConfig({
  plugins: [react(), tailwindcss()],
})
