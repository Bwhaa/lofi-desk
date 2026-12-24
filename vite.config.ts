import { defineConfig } from 'vite';

// Fixed ports: browser storage belongs to one exact address, so a port that
// moves would make saved tasks look lost.
export default defineConfig({
  // Relative links, because GitHub Pages serves the site from /lofi-desk/.
  base: './',
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
});
