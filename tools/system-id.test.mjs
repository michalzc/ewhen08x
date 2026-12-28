import assert from 'node:assert/strict';
import { access, readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { SYSTEM_ID } from '../src/module/systemId.js';
import { PARTIALS } from '../src/module/templates.js';
import { nixAssignments, nixBindings, nixListItems, stripNixComments } from './nix-source.mjs';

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

const VALID_FLAKE = [
  '{',
  '  outputs = { ... }: let',
  '    systemId = (builtins.fromJSON (builtins.readFile ./src/system.json)).id;',
  '  in {',
  '    development = {',
  '      packageId = systemId;',
  '      test = {',
  '        settings = [ "${systemId}.allSettings" ];',
  '      };',
  '    };',
  '  };',
  '}',
].join('\n');

const mutate = (source, from, to) => {
  assert.ok(source.includes(from), `fixture contains '${from}'`);
  const changed = source.replace(from, to);
  assert.notEqual(changed, source, 'mutation changes the fixture');
  return changed;
};

const escapeRegExp = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const unwrapParens = expression => {
  let text = expression.trim();
  while (text.startsWith('(') && text.endsWith(')')) {
    let depth = 0;
    let wrapsWhole = true;
    for (let i = 0; i < text.length; i++) {
      if (text[i] === '(') depth++;
      if (text[i] === ')') {
        depth--;
        if (depth === 0 && i < text.length - 1) {
          wrapsWhole = false;
          break;
        }
      }
    }
    if (!wrapsWhole || depth !== 0) break;
    text = text.slice(1, -1).trim();
  }
  return text;
};

// Checks the flake text without evaluating Nix (CI has no Nix): packageId and the test settings
// namespace have to use the binding that reads the id from src/system.json, not a hard-coded id.
function flakeSystemId(source) {
  const code = stripNixComments(source);
  assert.ok(
    !code.includes(MANIFEST_ID),
    `flake.nix has a hard-coded manifest id "${MANIFEST_ID}"`,
  );

  const manifestDerivation = /^\(*builtins\.fromJSON\(*builtins\.readFile\.\/src\/system\.json\)*\.id$/;
  const bindings = nixBindings(code);
  const manifestBindings = bindings.filter(binding => (
    manifestDerivation.test(binding.value.replace(/\s+/g, ''))
  ));
  assert.equal(
    manifestBindings.length,
    1,
    'flake.nix binds the system id to (builtins.fromJSON (builtins.readFile ./src/system.json)).id exactly once',
  );
  const name = manifestBindings[0].name;
  assert.equal(
    bindings.filter(binding => binding.name === name).length,
    1,
    `flake.nix declares ${name} exactly once (it is not reassigned or shadowed)`,
  );

  const packageIdValues = nixAssignments(code, 'packageId');
  assert.equal(packageIdValues.length, 1, 'flake.nix assigns packageId exactly once');
  const packageId = packageIdValues[0].replace(/\s+/g, '');
  assert.ok(
    new RegExp(`^\\(*${escapeRegExp(name)}\\)*$`).test(packageId),
    `flake.nix derives packageId from ${name}, not ${packageIdValues[0]}`,
  );

  const settingsValues = nixAssignments(code, 'settings');
  assert.equal(settingsValues.length, 1, 'flake.nix assigns the test settings list exactly once');
  const settingsValue = settingsValues[0];
  assert.match(settingsValue, /^\[[\s\S]*\]$/, 'flake.nix assigns a list to the test settings');
  const entries = nixListItems(settingsValue);
  const derivedEntry = new RegExp(`^"\\$\\{${escapeRegExp(name)}\\}\\.[\\w.-]+"$`);
  const normalizedEntries = entries.map(unwrapParens);
  const expected = `\${${name}}.allSettings`;
  const derivesNamespace = normalizedEntries.every(entry => derivedEntry.test(entry));
  const hasExpected = normalizedEntries.some(entry => entry === `"${expected}"`);
  assert.ok(
    derivesNamespace && hasExpected,
    `flake.nix derives the settings namespace from ${name}, not [ ${entries.join(' ')} ]`,
  );
  return name;
}

test('the system id module declares the manifest id', () => {
  assert.equal(SYSTEM_ID, MANIFEST_ID);
});

test('flake.nix derives packageId and the settings namespace from the manifest id', () => {
  assert.ok(flakeSystemId(FLAKE));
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
    '        settings = [',
    '          "${manifestId}.allSettings"',
    '        ];',
    '      };',
    '    };',
    '  };',
    '}',
  ].join('\n');
  assert.equal(flakeSystemId(fixture), 'manifestId');
});

test('flake.nix check rejects hard-coded ids, shadowed bindings and invalid bindings', () => {
  const binding = '    systemId = (builtins.fromJSON (builtins.readFile ./src/system.json)).id;';
  const cases = [
    ['no binding', mutate(VALID_FLAKE, binding, ''), /binds the system id to/],
    ['hard-coded binding', mutate(VALID_FLAKE, binding, `    systemId = "${MANIFEST_ID}";`), /hard-coded manifest id/],
    [
      'shadowed binding with hard-coded id',
      mutate(VALID_FLAKE, '      test = {', `      test = let systemId = "${MANIFEST_ID}"; in {`),
      /hard-coded manifest id/,
    ],
    [
      'shadowed binding without literal id',
      mutate(VALID_FLAKE, '      test = {', '      test = let systemId = otherId; in {'),
      /declares systemId exactly once/,
    ],
    [
      'duplicate manifest binding',
      mutate(
        VALID_FLAKE,
        binding,
        `${binding}\n    otherId = (builtins.fromJSON (builtins.readFile ./src/system.json)).id;`,
      ),
      /binds the system id to .* exactly once/,
    ],
    [
      'wrong manifest path',
      mutate(VALID_FLAKE, './src/system.json', './src/manifest.json'),
      /binds the system id to/,
    ],
    [
      'wrong manifest field',
      mutate(VALID_FLAKE, ')).id;', ')).title;'),
      /binds the system id to/,
    ],
  ];
  for (const [name, source, message] of cases) {
    assert.throws(() => flakeSystemId(source), message, name);
  }
});

test('flake.nix check rejects hard-coded or misplaced packageId and settings values', () => {
  const packageId = '      packageId = systemId;';
  const settings = '        settings = [ "${systemId}.allSettings" ];';
  const cases = [
    [
      'hard-coded packageId',
      mutate(VALID_FLAKE, packageId, `      packageId = "${MANIFEST_ID}";`),
      /hard-coded manifest id/,
    ],
    [
      'packageId from another binding',
      mutate(VALID_FLAKE, packageId, '      packageId = otherSystemId;'),
      /derives packageId/,
    ],
    ['missing packageId', mutate(VALID_FLAKE, `${packageId}\n`, ''), /assigns packageId/],
    [
      'duplicate packageId',
      mutate(VALID_FLAKE, packageId, `${packageId}\n${packageId}`),
      /assigns packageId exactly once/,
    ],
    [
      'commented-out packageId with no active binding',
      mutate(VALID_FLAKE, packageId, '      /* packageId = systemId; */'),
      /assigns packageId/,
    ],
    [
      'hard-coded settings',
      mutate(VALID_FLAKE, settings, `        settings = [ "${MANIFEST_ID}.allSettings" ];`),
      /hard-coded manifest id/,
    ],
    [
      'hard-coded settings namespace',
      mutate(VALID_FLAKE, settings, '        settings = [ "other-system.allSettings" ];'),
      /derives the settings namespace/,
    ],
    [
      'settings from another binding',
      mutate(VALID_FLAKE, settings, '        settings = [ "${otherSystemId}.allSettings" ];'),
      /derives the settings namespace/,
    ],
    [
      'both derived and hard-coded settings',
      mutate(VALID_FLAKE, settings, '        settings = [ "${systemId}.allSettings" "other-system.extra" ];'),
      /derives the settings namespace/,
    ],
    [
      'settings list missing allSettings',
      mutate(VALID_FLAKE, settings, '        settings = [ "${systemId}.other" ];'),
      /derives the settings namespace/,
    ],
    [
      'duplicate settings',
      mutate(VALID_FLAKE, settings, `${settings}\n${settings}`),
      /assigns the test settings list exactly once/,
    ],
    [
      'commented-out derived settings with active hard-coded setting',
      mutate(
        VALID_FLAKE,
        settings,
        [
          '        /*',
          '          settings = [ "${systemId}.allSettings" ];',
          '        */',
          '        settings = [ "other-system.allSettings" ];',
        ].join('\n'),
      ),
      /derives the settings namespace/,
    ],
  ];
  for (const [name, source, message] of cases) {
    assert.throws(() => flakeSystemId(source), message, name);
  }
});

test('flake.nix check ignores comments in both directions', () => {
  const commented = mutate(
    VALID_FLAKE,
    '    systemId =',
    [
      `    # settings = [ "${MANIFEST_ID}.allSettings" ];`,
      `    /* packageId = "${MANIFEST_ID}"; */`,
      '    systemId =',
    ].join('\n'),
  );
  assert.equal(flakeSystemId(commented), 'systemId');

  const misleading = mutate(
    VALID_FLAKE,
    '      packageId = systemId;',
    [
      '      # packageId = systemId;',
      '      packageId = otherSystemId;',
    ].join('\n'),
  );
  assert.throws(() => flakeSystemId(misleading), /derives packageId/);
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
