import { defineConfig } from 'vite';
// base './': the built game works from any sub-path (e.g. GitHub Pages at /Sandfall/)
export default defineConfig({ base: './', test: { environment: 'node' } });
