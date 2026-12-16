import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

const SRC = 'src';
const LANG = join(SRC, 'lang');
const MANIFESTS = ['system.json', 'template.json'];

const langFiles = async () => (await readdir(LANG)).filter((n) => n.endsWith('.json'));

// Re-serializing fails the build on malformed JSON instead of shipping it to Foundry.
const normalized = async (path) => JSON.stringify(JSON.parse(await readFile(path, 'utf8')), null, 2);

// Emits the system manifest, the legacy data model and the language files into the build,
// and watches them (and publicDir) so `vite build --watch` rebuilds on their changes too.
export function systemMeta() {
  let publicDir;
  return {
    name: 'system-meta',
    configResolved(config) {
      publicDir = config.publicDir;
    },
    async buildStart() {
      // Watch the directory recursively so new and deleted assets also rebuild.
      if (publicDir) this.addWatchFile(publicDir);
      for (const n of MANIFESTS) this.addWatchFile(join(SRC, n));
      for (const n of await langFiles()) this.addWatchFile(join(LANG, n));
    },
    async generateBundle() {
      for (const n of MANIFESTS) {
        this.emitFile({ type: 'asset', fileName: n, source: await normalized(join(SRC, n)) });
      }
      for (const n of await langFiles()) {
        this.emitFile({ type: 'asset', fileName: `lang/${n}`, source: await normalized(join(LANG, n)) });
      }
    },
  };
}
