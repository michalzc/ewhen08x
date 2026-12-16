import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { access, cp, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const EMITTED = ['system.json', 'template.json', 'lang/en.json', 'lang/fr.json'];

// Copies the build inputs into a temporary directory, so a test can change them freely.
async function project(t) {
  const root = await mkdtemp(join(tmpdir(), 'ewhen-build-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const name of ['src', 'public', 'vite.config.js', 'package.json', 'tools/vite-plugin-system-meta.mjs']) {
    await cp(join(ROOT, name), join(root, name), { recursive: true });
  }
  await symlink(join(ROOT, 'node_modules'), join(root, 'node_modules'), 'dir');
  return root;
}

async function build(root) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const child = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'build'], { cwd: root, env });
  let output = '';
  child.stdout.on('data', chunk => output += chunk);
  child.stderr.on('data', chunk => output += chunk);
  const [code] = await once(child, 'exit');
  return { code, output };
}

const exists = path => access(path).then(() => true, () => false);
const readJson = async path => JSON.parse(await readFile(path, 'utf8'));

test('build emits the manifest, the data model and every language file', { timeout: 30000 }, async t => {
  const root = await project(t);
  const { code, output } = await build(root);
  assert.equal(code, 0, output);
  for (const name of EMITTED) {
    assert.deepEqual(await readJson(join(root, 'build', name)), await readJson(join(root, 'src', name)), name);
  }
});

test('build fails on malformed source JSON and does not emit it', { timeout: 30000 }, async t => {
  const root = await project(t);
  const source = join(root, 'src/template.json');
  await writeFile(source, (await readFile(source, 'utf8')).replace(/}\s*$/, ''));
  const { code, output } = await build(root);
  assert.notEqual(code, 0, output);
  assert.equal(await exists(join(root, 'build/template.json')), false);
});
