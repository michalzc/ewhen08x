import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const SMOKE = fileURLToPath(new URL('../.claude/skills/run-foundry/smoke.js', import.meta.url));
const SOURCE = await readFile(SMOKE, 'utf8');

// A fake joined Foundry page: records every document, settings, listener and DOM touch.
// Timers run at once and advance the fake clock, so the readiness wait needs no real 60 seconds.
function sessionPage({ game = {} } = {}) {
  let now = 0;
  const calls = { settings: [], documents: [], listeners: [], dom: [] };
  const originalError = () => {};
  const recordDocumentWrite = (name) => (...args) => {
    calls.documents.push([name, ...args]);
  };
  const page = {
    game: {
      ready: true,
      release: { generation: 14 },
      world: { id: 'ewhen-dev' },
      system: { id: 'ewhen-ng', version: '2.0.0' },
      user: { isGM: true },
      settings: {
        get: (...args) => {
          calls.settings.push(['get', ...args]);
          return {};
        },
        set: (...args) => {
          calls.settings.push(['set', ...args]);
        },
      },
      ...game,
    },
    console: { error: originalError },
    window: {
      addEventListener: (type, listener) => calls.listeners.push(['add', type, listener]),
      removeEventListener: (type, listener) => calls.listeners.push(['remove', type, listener]),
    },
    document: new Proxy({}, {
      get: (_target, property) => {
        calls.dom.push(['get', String(property)]);
        return () => {};
      },
      set: (_target, property) => {
        calls.dom.push(['set', String(property)]);
        return true;
      },
    }),
    foundry: { utils: { deepClone: (value) => structuredClone(value) } },
    Actor: { create: recordDocumentWrite('Actor.create') },
    Item: { create: recordDocumentWrite('Item.create') },
    Scene: { create: recordDocumentWrite('Scene.create') },
    Combat: { create: recordDocumentWrite('Combat.create') },
    ChatMessage: { deleteDocuments: recordDocumentWrite('ChatMessage.deleteDocuments') },
    setTimeout: (fn, ms = 0) => {
      now += ms;
      fn();
      return 0;
    },
    clearTimeout: () => {},
    Date: { now: () => now },
  };
  return { page, calls, originalError };
}

function loadSmoke(page) {
  const smoke = vm.runInNewContext(SOURCE, page, { filename: 'smoke.js' });
  assert.equal(typeof smoke, 'function');
  return smoke;
}

function assertNoSideEffects(page, calls, originalError) {
  assert.equal(page.console.error, originalError, 'console.error was replaced');
  assert.deepEqual(calls.listeners, [], 'window listeners were touched');
  assert.deepEqual(calls.settings, [], 'settings were read or written');
  assert.deepEqual(calls.documents, [], 'Foundry documents were written');
  assert.deepEqual(calls.dom, [], 'the DOM was accessed');
}

test('refuses a world that is not ready without waiting 60 seconds or causing side effects', async () => {
  const { page, calls, originalError } = sessionPage({ game: { ready: false } });
  const result = await loadSmoke(page)();
  assert.equal(result.ready, false);
  assert.match(result.refused, /not ready/i);
  assert.match(result.refused, /false/);
  assert.match(result.refused, /true/);
  assertNoSideEffects(page, calls, originalError);
});

test('refuses another Foundry generation with actual and expected values', async () => {
  const { page, calls, originalError } = sessionPage({ game: { release: { generation: 13 } } });
  const result = await loadSmoke(page)();
  assert.match(result.refused, /generation/i);
  assert.match(result.refused, /13/);
  assert.match(result.refused, /14/);
  assert.equal(result.actual, 13);
  assert.equal(result.expected, 14);
  assertNoSideEffects(page, calls, originalError);
});

test('refuses another world with actual and expected values', async () => {
  const { page, calls, originalError } = sessionPage({ game: { world: { id: 'other-world' } } });
  const result = await loadSmoke(page)();
  assert.match(result.refused, /world/i);
  assert.match(result.refused, /other-world/);
  assert.match(result.refused, /ewhen-dev/);
  assert.equal(result.actual, 'other-world');
  assert.equal(result.expected, 'ewhen-dev');
  assertNoSideEffects(page, calls, originalError);
});

test('refuses another system with actual and expected values', async () => {
  const { page, calls, originalError } = sessionPage({ game: { system: { id: 'other-system' } } });
  const result = await loadSmoke(page)();
  assert.match(result.refused, /system/i);
  assert.match(result.refused, /other-system/);
  assert.match(result.refused, /ewhen-ng/);
  assert.equal(result.actual, 'other-system');
  assert.equal(result.expected, 'ewhen-ng');
  assertNoSideEffects(page, calls, originalError);
});

test('refuses a non-GM client with actual and expected values', async () => {
  const { page, calls, originalError } = sessionPage({ game: { user: { isGM: false } } });
  const result = await loadSmoke(page)();
  assert.match(result.refused, /gm/i);
  assert.match(result.refused, /false/);
  assert.match(result.refused, /true/);
  assert.equal(result.actual, false);
  assert.equal(result.expected, true);
  assertNoSideEffects(page, calls, originalError);
});

test('the intended session passes the guard and reaches the first settings read', async () => {
  const sentinel = new Error('SMOKE_REACHED_SETTINGS');
  const { page, calls } = sessionPage();
  page.game.settings.get = (...args) => {
    calls.settings.push(['get', ...args]);
    throw sentinel;
  };
  await assert.rejects(loadSmoke(page)(), (error) => {
    assert.equal(error, sentinel);
    return true;
  });
  assert.deepEqual(calls.settings, [['get', 'ewhen-ng', 'allSettings']]);
});
