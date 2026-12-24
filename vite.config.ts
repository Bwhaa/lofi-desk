import { defineConfig } from 'vite';

// Fixed ports: browser storage belongs to one exact address, so a port that
// moves would make saved tasks look lost.
export default defineConfig({
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
});
