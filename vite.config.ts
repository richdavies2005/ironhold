import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/** Fills in the service worker's file list, so the whole game is stored on first visit. */
function offline(): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    closeBundle() {
      const dir = 'dist';
      const files = (readdirSync(dir, { recursive: true, withFileTypes: true }))
        .filter(f => f.isFile() && f.name !== 'sw.js' && !f.name.endsWith('.woff'))
        .map(f => join(f.parentPath, f.name).slice(dir.length + 1)).sort();
      const hash = createHash('sha256');
      for (const f of files) hash.update(f).update(readFileSync(join(dir, f)));
      const sw = readFileSync(join(dir, 'sw.js'), 'utf8')
        .replace('__VERSION__', hash.digest('hex').slice(0, 12))
        .replace('[/* FILES */]', JSON.stringify(files));
      writeFileSync(join(dir, 'sw.js'), sw);
    },
  };
}

// Relative paths, because GitHub Pages serves the game from a subfolder.
export default defineConfig({ base: './', plugins: [offline()], build: { chunkSizeWarningLimit: 800 } });
