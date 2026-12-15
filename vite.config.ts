import { defineConfig } from 'vite';

export default defineConfig({
  base: '/',
  build: {
    target: 'es2022',
    // style.css is written with native nesting; this flattens it for browsers from before late 2023.
    cssTarget: ['chrome105', 'safari16', 'firefox110'],
    cssMinify: true,
    assetsInlineLimit: 0,
  },
});
