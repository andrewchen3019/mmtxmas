import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { defineConfig } from 'vite';

// `virtual:playlist` is the list of files in public/music, so a song only has to be put in that folder
function playlist() {
  const ID = 'virtual:playlist', KEY = `\0${ID}`;
  let dir;
  const files = () => {
    try { return readdirSync(dir).filter((f) => /^[^.].*\.(mp3|m4a|aac|ogg|opus|wav|flac)$/i.test(f)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })); }
    catch { return []; } // no such folder: no music
  };
  return {
    name: 'playlist',
    configResolved(c) { dir = join(c.publicDir, 'music'); },
    resolveId: (id) => (id === ID ? KEY : null),
    load: (id) => (id === KEY ? `export default ${JSON.stringify(files())}` : null),
    configureServer(server) {
      const changed = (f) => {
        if (dirname(f) !== dir) return;
        const m = server.moduleGraph.getModuleById(KEY);
        if (m) server.moduleGraph.invalidateModule(m);
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.on('add', changed).on('unlink', changed);
    },
  };
}

export default defineConfig({ base: './', plugins: [playlist()] });
