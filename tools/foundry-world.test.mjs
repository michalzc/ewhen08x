import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const flake = await readFile(new URL('../flake.nix', import.meta.url), 'utf8');

function nixAssignment(source, name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = source.match(new RegExp(`^[ \\t]*${escaped}\\s*=\\s*(.+?)\\s*;`, 'm'));
  assert.ok(match, `flake.nix assigns ${name}`);
  return match[1];
}

function nixString(source, name) {
  const value = nixAssignment(source, name);
  const match = value.match(/^"([^"]*)"$/);
  assert.ok(match, `flake.nix assigns a string to ${name}`);
  return match[1];
}

function nixStringList(source, name) {
  const value = nixAssignment(source, name);
  assert.match(value, /^\[[^\]]*\]$/, `flake.nix assigns a list to ${name}`);
  return [...value.matchAll(/"([^"]+)"/g)].map(item => item[1]);
}

test('shared browser suites only run in the ewhen-dev world', () => {
  assert.equal(nixString(flake, 'worldId'), 'ewhen-dev');
  assert.deepEqual(nixStringList(flake, 'allowedWorlds'), ['ewhen-dev']);
});

test('start-dev test registers the read-only and interactive suites', () => {
  assert.equal(nixString(flake, 'suites.smoke'), 'tests/foundry/smoke.mjs');
  assert.equal(nixString(flake, 'suites.interactive'), 'tests/foundry/interactive.mjs');
  assert.deepEqual(nixStringList(flake, 'default'), ['smoke', 'interactive']);
});
