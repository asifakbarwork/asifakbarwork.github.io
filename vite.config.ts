import { defineConfig, type Plugin } from 'vite';
import { renderClassic } from './src/ui/classicHtml';

// Bakes the classic résumé into index.html, so it is in the page for search engines,
// link previews and visitors without JavaScript or WebGL.
function classicMarkup(): Plugin {
  return {
    name: 'classic-markup',
    transformIndexHtml: (html) => html.replace('<!--CLASSIC-->', renderClassic()),
  };
}

export default defineConfig({
  base: '/',
  plugins: [classicMarkup()],
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
});
