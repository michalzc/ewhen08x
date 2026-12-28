import assert from 'node:assert/strict';
import { access, readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { SYSTEM_ID } from '../src/module/systemId.js';
import { PARTIALS } from '../src/module/templates.js';

// Foundry derives the system folder, the settings namespace and the sheet scope from the manifest id.
// These tests check that the code, the templates and flake.nix agree with it.

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const MANIFEST_ID = JSON.parse(await readFile(join(ROOT, 'src/system.json'), 'utf8')).id;
const FLAKE = await readFile(join(ROOT, 'flake.nix'), 'utf8');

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

// Checks the flake text without evaluating Nix (CI has no Nix): packageId and the test settings
// namespace have to use the binding that reads the id from src/system.json, not a hard-coded id.
function flakeSystemId(source) {
  const binding = source.match(/^[ \t]*([A-Za-z_][\w'-]*)\s*=\s*\(*\s*builtins\.fromJSON\s*\(*\s*builtins\.readFile\s+\.\/src\/system\.json\s*\)*\s*\)*\s*\.id\s*;/m);
  assert.ok(binding, 'flake.nix binds the system id to (builtins.fromJSON (builtins.readFile ./src/system.json)).id');
  const name = binding[1];

  const packageId = source.match(/^[ \t]*packageId\s*=\s*([^;]+?)\s*;/m);
  assert.ok(packageId, 'flake.nix assigns packageId');
  assert.equal(packageId[1].trim(), name, `flake.nix derives packageId from ${name}, not ${packageId[1].trim()}`);

  const settings = source.match(/^[ \t]*settings\s*=\s*\[([^\]]*)\];/m);
  assert.ok(settings, 'flake.nix assigns the test settings list');
  const entries = [...settings[1].matchAll(/"([^"]*)"/g)].map(match => match[1]);
  assert.ok(
    entries.includes(`\${${name}}.allSettings`),
    `flake.nix derives the settings namespace from ${name}, not [ ${entries.map(entry => `"${entry}"`).join(' ')} ]`
  );
  return name;
}

const reassign = (source, from, to) => {
  assert.ok(source.includes(from), `flake.nix contains '${from}'`);
  const changed = source.replace(from, to);
  assert.notEqual(changed, source, 'mutation changes flake.nix');
  return changed;
};

test('the system id module declares the manifest id', () => {
  assert.equal(SYSTEM_ID, MANIFEST_ID);
});

test('flake.nix derives packageId and the settings namespace from the manifest id', () => {
  assert.ok(flakeSystemId(FLAKE));
});

test('flake.nix check rejects a hard-coded manifest id or another binding', () => {
  const binding = 'systemId = (builtins.fromJSON (builtins.readFile ./src/system.json)).id;';
  const settings = 'settings = [ "${systemId}.allSettings" ];';
  const cases = [
    [reassign(FLAKE, binding, `systemId = "${MANIFEST_ID}";`), /binds the system id to/],
    [reassign(FLAKE, 'packageId = systemId;', `packageId = "${MANIFEST_ID}";`), /derives packageId/],
    [reassign(FLAKE, 'packageId = systemId;', 'packageId = otherSystemId;'), /derives packageId/],
    [reassign(FLAKE, settings, `settings = [ "${MANIFEST_ID}.allSettings" ];`), /derives the settings namespace/],
    [reassign(FLAKE, settings, 'settings = [ "${otherSystemId}.allSettings" ];'), /derives the settings namespace/],
    [reassign(FLAKE, binding, 'systemId = (builtins.fromJSON (builtins.readFile ./src/manifest.json)).id;'), /binds the system id to/],
    [reassign(FLAKE, binding, 'systemId = (builtins.fromJSON (builtins.readFile ./src/system.json)).title;'), /binds the system id to/],
  ];
  for (const [source, message] of cases) {
    assert.throws(() => flakeSystemId(source), message);
  }
});

test('flake.nix check accepts another binding name and multiline formatting', () => {
  const fixture = [
    '{',
    '  outputs = { ... }: let',
    '    manifestId = (',
    '      builtins.fromJSON (',
    '        builtins.readFile ./src/system.json',
    '      )',
    '    ).id;',
    '  in {',
    '    development = {',
    '      packageId = manifestId;',
    '      test = {',
    '        settings = [ "${manifestId}.allSettings" ];',
    '      };',
    '    };',
    '  };',
    '}',
  ].join('\n');
  assert.equal(flakeSystemId(fixture), 'manifestId');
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
