import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { EW } from '../src/module/config.js';

// The code reads its input from the rendered templates through selectors and `data-*` attributes.
// These tests check that every selector the code looks up still exists in the templates it reads.

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const TEMPLATES = join(ROOT, 'public/templates');
const SYSTEM_FOLDER = `systems/${JSON.parse(await readFile(join(ROOT, 'src/system.json'), 'utf8')).id}/`;

// EWRoll parses the submitted dialog HTML: each compile method reads one dialog type.
const ROLL_DIALOGS = { compileRollInfo: 'TASK', compileDamageRollInfo: 'DAMAGE' };

const source = async path => (await readFile(join(ROOT, path), 'utf8'))
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/^\s*\/\/.*$/gm, '');

// Comments are not rendered, and mustaches are replaced so `class="a {{#if x}}b{{/if}}"` reads as plain classes.
const markup = text => text
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/\{\{!--[\s\S]*?--\}\}/g, '')
  .replace(/\{\{[\s\S]*?\}\}/g, ' ');

// Foundry serves the system's folder at `systems/<id>/`; its files come from `public/`.
const template = async path => markup(await readFile(join(ROOT, 'public', path.startsWith(SYSTEM_FOLDER) ? path.slice(SYSTEM_FOLDER.length) : path), 'utf8'));

// Simple `#id` and `.class` selectors passed to jQuery lookups, and `dataset.x` reads.
function lookups(code) {
  const selectors = [...code.matchAll(/(?:\.(?:find|siblings|closest)|\$)\('([#.][\w-]+)'\)/g)].map(m => m[1]);
  const data = [...code.matchAll(/dataset\.(\w+)/g)].map(m => `data-${m[1].replace(/[A-Z]/g, c => `-${c.toLowerCase()}`)}`);
  return [...new Set([...selectors, ...data])];
}

function defines(html, lookup) {
  const name = lookup.slice(1).replace(/[-]/g, '\\-');
  if (lookup.startsWith('#')) return new RegExp(`\\sid="${name}"`).test(html);
  if (lookup.startsWith('.')) return new RegExp(`\\sclass="[^"]*(?<![\\w-])${name}(?![\\w-])[^"]*"`).test(html);
  return new RegExp(`\\s${lookup}=`).test(html);
}

// Splits a class body into its methods, keyed by name.
function methods(code) {
  const parts = code.split(/^ {2}(?:async )?(\w+) ?\([^)]*\) ?\{$/m);
  const result = {};
  for (let i = 1; i < parts.length; i += 2) result[parts[i]] = parts[i + 1];
  return result;
}

test('every field EWRoll reads exists in the dialog it reads it from', async () => {
  const body = methods(await source('src/module/roll/EWRoll.js'));
  const reading = Object.keys(body).filter(name => lookups(body[name]).length);
  assert.deepEqual(reading.sort(), Object.keys(ROLL_DIALOGS).sort(), 'map each EWRoll method that reads the dialog to its dialog type');
  for (const [method, type] of Object.entries(ROLL_DIALOGS)) {
    const html = await template(EW.DIALOG_TYPE[type]);
    for (const lookup of lookups(body[method])) {
      assert.ok(defines(html, lookup), `${method} reads ${lookup}, missing from ${EW.DIALOG_TYPE[type]}`);
    }
  }
});

// Sheets and chat cards are assembled from several partials, so a lookup only has to exist in some template.
test('every selector the sheets and chat hooks look up exists in a template', async () => {
  const files = (await readdir(TEMPLATES, { recursive: true })).filter(name => name.endsWith('.hbs'));
  const html = (await Promise.all(files.map(name => template(`templates/${name}`)))).join('\n');
  for (const path of ['src/module/sheets/actor/EWActorSheet.js', 'src/module/sheets/item/EWItemSheet.js', 'src/module/ewhen.js']) {
    for (const lookup of lookups(await source(path))) {
      assert.ok(defines(html, lookup), `${path} looks up ${lookup}, missing from every template`);
    }
  }
});
