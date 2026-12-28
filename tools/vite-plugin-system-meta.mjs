import { readFile, readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const MANIFESTS = ['system.json', 'template.json'];

// Re-serializing fails the build on malformed JSON instead of shipping it to Foundry.
const normalized = async path => JSON.stringify(JSON.parse(await readFile(path, 'utf8')), null, 2);

// Emits the system manifest, the legacy data model and the language files into the build,
// and watches them (and publicDir) so `vite build --watch` rebuilds on their changes too.
export function systemMeta() {
  let publicDir;
  let srcDir;
  let langDir;
  let emitted = [];

  const langFiles = async () => {
    try { return (await readdir(langDir)).filter(name => name.endsWith('.json')); }
    catch (error) { if (error.code === 'ENOENT') return []; throw error; }
  };

  return {
    name: 'system-meta',
    configResolved(config) {
      publicDir = config.publicDir;
      srcDir = resolve(config.root, 'src');
      langDir = join(srcDir, 'lang');
    },
    async buildStart() {
      // Watch the directories so new and deleted assets also rebuild.
      if (publicDir) this.addWatchFile(publicDir);
      this.addWatchFile(langDir);
      for (const name of MANIFESTS) this.addWatchFile(join(srcDir, name));
      // Register every input before validating, so a failed build can recover.
      const catalogs = await langFiles();
      for (const name of catalogs) this.addWatchFile(join(langDir, name));
      // Read and validate before Vite empties outDir, so a failed build leaves live output alone.
      const nextEmitted = [];
      for (const name of MANIFESTS) {
        nextEmitted.push({
          type: 'asset',
          fileName: name,
          source: await normalized(join(srcDir, name)),
        });
      }
      for (const name of catalogs) {
        nextEmitted.push({
          type: 'asset',
          fileName: `lang/${name}`,
          source: await normalized(join(langDir, name)),
        });
      }
      emitted = nextEmitted;
    },
    generateBundle() {
      for (const asset of emitted) this.emitFile(asset);
    },
  };
}
