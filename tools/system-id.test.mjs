import assert from 'node:assert/strict';
import { access, readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { SYSTEM_ID } from '../src/module/systemId.js';
import { PARTIALS } from '../src/module/templates.js';

// Foundry derives the system folder, the settings namespace and the sheet scope from the manifest id.
// These tests check that the code and the templates agree with it.

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const MANIFEST_ID = JSON.parse(await readFile(join(ROOT, 'src/system.json'), 'utf8')).id;

const files = async (dir, extensions) => (await readdir(join(ROOT, dir), { recursive: true }))
  .filter(name => extensions.some(extension => name.endsWith(extension)))
  .map(name => join(dir, name));

// Comments are not code: commented-out legacy calls do not count.
const withoutComments = text => text
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/^\s*\/\/.*$/gm, '')
  .replace(/\{\{!--[\s\S]*?--\}\}/g, '');

const sources = async () => {
  const paths = [...await files('src/module', ['.js', '.mjs']), ...await files('public/templates', ['.hbs'])];
  return Promise.all(paths.map(async path => ({ path, text: withoutComments(await readFile(join(ROOT, path), 'utf8')) })));
};

test('the system id module declares the manifest id', () => {
  assert.equal(SYSTEM_ID, MANIFEST_ID);
});

test('no code or template refers to the folder of another system', async () => {
  for (const { path, text } of await sources()) {
    for (const [, id] of text.matchAll(/systems\/([\w-]+)\//g)) {
      assert.equal(id, MANIFEST_ID, `${path} refers to systems/${id}/`);
    }
  }
});

test('no settings call or sheet registration names the namespace of another system', async () => {
  const call = /(?:game\.settings\.(?:get|set|register|registerMenu)|\.(?:registerSheet|unregisterSheet))\(\s*(['"`])([^'"`]*)\1/g;
  // A full setting key, `<namespace>.<key>`, as `game.settings.settings` is keyed.
  const key = /game\.settings\.settings\.\w+\(\s*(['"`])([\w-]+)\./g;
  for (const { path, text } of await sources()) {
    for (const [, , namespace] of [...text.matchAll(call), ...text.matchAll(key)]) {
      if (namespace === 'core') continue;
      assert.equal(namespace, MANIFEST_ID, `${path} uses the namespace '${namespace}'`);
    }
  }
});

const STATIC = join(ROOT, 'public');
const TEMPLATE_FILES = (await files('public/templates', ['.hbs'])).map(path => path.slice('public/templates/'.length));

// A path with interpolations, such as `actor/${this.actor.type}sheet.hbs`, has to match at least one file.
const resolves = path => {
  const pattern = new RegExp(`^${path.split(/\$\{[^}]*\}/).map(part => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^/]+')}$`);
  return TEMPLATE_FILES.some(file => pattern.test(file));
};

test('every template path the code builds names an existing template', async () => {
  for (const { path, text } of await sources()) {
    for (const [, , template] of text.matchAll(/templatePath\(\s*(['"`])([^'"`]*)\1\s*\)/g)) {
      assert.ok(resolves(template), `${path} builds the path of the missing template ${template}`);
    }
  }
});

test('every partial is preloaded from an existing template and every included partial is preloaded', async () => {
  const folder = `systems/${MANIFEST_ID}/`;
  for (const [name, path] of Object.entries(PARTIALS)) {
    assert.ok(path.startsWith(folder), `the partial ${name} is preloaded from ${path}, outside ${folder}`);
    await assert.doesNotReject(access(join(STATIC, path.slice(folder.length))), `the partial ${name} is preloaded from the missing ${path}`);
  }
  for (const { path, text } of await sources()) {
    for (const [, name] of text.matchAll(/\{\{~?>\s*['"]?([^'"\s}]+)/g)) {
      assert.ok(Object.hasOwn(PARTIALS, name), `${path} includes the partial ${name}, which is not preloaded`);
    }
  }
});
