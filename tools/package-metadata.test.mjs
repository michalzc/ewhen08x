import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

// A release bumps `version` in the manifest; the npm package carries the same name and version.

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const readJson = async path => JSON.parse(await readFile(join(ROOT, path), 'utf8'));

test('the npm package and its lockfile carry the manifest id and version', async () => {
  const { id, version } = await readJson('src/system.json');
  const pkg = await readJson('package.json');
  const lock = await readJson('package-lock.json');
  const expected = { name: id, version };
  assert.deepEqual({ name: pkg.name, version: pkg.version }, expected, 'package.json');
  assert.deepEqual({ name: lock.name, version: lock.version }, expected, 'package-lock.json');
  assert.deepEqual({ name: lock.packages[''].name, version: lock.packages[''].version }, expected, 'package-lock.json root package');
});
