import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { nixString, nixStringList, stripNixComments } from './nix-source.mjs';

const flake = stripNixComments(await readFile(new URL('../flake.nix', import.meta.url), 'utf8'));

test('shared browser suites only run in the ewhen-dev world', () => {
  assert.equal(nixString(flake, 'worldId'), 'ewhen-dev');
  assert.deepEqual(nixStringList(flake, 'allowedWorlds'), ['ewhen-dev']);
});

test('start-dev test registers the read-only and interactive suites', () => {
  assert.equal(nixString(flake, 'suites.smoke'), 'tests/foundry/smoke.mjs');
  assert.equal(nixString(flake, 'suites.interactive'), 'tests/foundry/interactive.mjs');
  assert.deepEqual(nixStringList(flake, 'default'), ['smoke', 'interactive']);
});

test('Nix source helpers strip comments, preserve strings and read multiline values', () => {
  const source = [
    'worldId = "a # not a comment /* also not */"; # trailing comment',
    '/* block comment',
    '   settings = [ "commented-out.allSettings" ];',
    '*/',
    'allowedWorlds = [',
    '  "one"',
    '  "two"',
    '];',
  ].join('\n');

  const code = stripNixComments(source);

  assert.equal(code.split('\n').length, source.split('\n').length);
  assert.equal(nixString(code, 'worldId'), 'a # not a comment /* also not */');
  assert.deepEqual(nixStringList(code, 'allowedWorlds'), ['one', 'two']);
  assert.ok(!code.includes('settings'));
  assert.ok(!code.includes('trailing comment'));
});
