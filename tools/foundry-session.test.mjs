import assert from 'node:assert/strict';
import { test } from 'node:test';
import interactive from '../tests/foundry/interactive.mjs';

// A fake joined Foundry page: records every document, settings, listener and DOM touch.
function sessionPage({ game = {} } = {}) {
  const calls = { settings: [], documents: [], listeners: [], dom: [], context: [] };
  const page = {
    game: {
      ready: true,
      release: { generation: 14 },
      world: { id: 'ewhen-dev' },
      system: { id: 'ewhen-ng', version: '2.0.0' },
      user: { isGM: true },
      settings: {
        get(...args) {
          calls.settings.push(['get', ...args]);
          return {};
        },
        set(...args) {
          calls.settings.push(['set', ...args]);
        },
      },
      ...game,
    },
    foundry: {
      applications: { instances: new Map() },
      utils: { deepClone: value => structuredClone(value) },
    },
    ui: { windows: {} },
    console: { error: () => {} },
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
    Actor: { create: (...args) => calls.documents.push(['Actor.create', ...args]) },
    Item: { create: (...args) => calls.documents.push(['Item.create', ...args]) },
    Scene: { create: (...args) => calls.documents.push(['Scene.create', ...args]) },
    Combat: { create: (...args) => calls.documents.push(['Combat.create', ...args]) },
    ChatMessage: { deleteDocuments: (...args) => calls.documents.push(['ChatMessage.deleteDocuments', ...args]) },
  };
  return { page, calls };
}

const GLOBALS = ['game', 'foundry', 'ui', 'console', 'window', 'document', 'Actor', 'Item', 'Scene', 'Combat', 'ChatMessage'];

async function withPage(page, run) {
  const saved = Object.fromEntries(GLOBALS.map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const key of GLOBALS) {
    Object.defineProperty(globalThis, key, { value: page[key], configurable: true, writable: true });
  }
  try {
    return await run();
  } finally {
    for (const [key, descriptor] of Object.entries(saved)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
}

function makeContext(calls) {
  const record = name => (...args) => {
    calls.context.push([name, ...args]);
  };
  return {
    check: record('check'),
    defer: record('defer'),
    skip: record('skip'),
    note: record('note'),
    section: (_name, run) => run(),
    until: () => Promise.resolve(),
  };
}

function assertNoSideEffects({ page, calls }) {
  assert.deepEqual(calls.settings, [], 'settings were read or written');
  assert.deepEqual(calls.documents, [], 'Foundry documents were written');
  assert.deepEqual(calls.listeners, [], 'window listeners were touched');
  assert.deepEqual(calls.dom, [], 'the DOM was accessed');
  assert.deepEqual(calls.context, [], 'the runner context was used');
  assert.equal(typeof page.console.error, 'function');
}

const refusalCases = [
  {
    name: 'refuses a world that is not ready without touching settings or fixtures',
    game: { ready: false },
    assertError(error) {
      assert.match(error.message, /not ready/i);
      assert.match(error.message, /false/);
      assert.match(error.message, /true/);
      return true;
    },
  },
  {
    name: 'refuses another Foundry generation with actual and expected values',
    game: { release: { generation: 13 } },
    assertError(error) {
      assert.match(error.message, /generation/i);
      assert.match(error.message, /13/);
      assert.match(error.message, /14/);
      return true;
    },
  },
  {
    name: 'refuses another world with actual and expected values',
    game: { world: { id: 'other-world' } },
    assertError(error) {
      assert.match(error.message, /world/i);
      assert.match(error.message, /other-world/);
      assert.match(error.message, /ewhen-dev/);
      return true;
    },
  },
  {
    name: 'refuses another system with actual and expected values',
    game: { system: { id: 'other-system' } },
    assertError(error) {
      assert.match(error.message, /system/i);
      assert.match(error.message, /other-system/);
      assert.match(error.message, /ewhen-ng/);
      return true;
    },
  },
  {
    name: 'refuses a non-GM client without touching settings or fixtures',
    game: { user: { isGM: false } },
    assertError(error) {
      assert.match(error.message, /gm/i);
      assert.match(error.message, /false/);
      assert.match(error.message, /true/);
      return true;
    },
  },
];

for (const { name, game, assertError } of refusalCases) {
  test(name, async () => {
    const fixture = sessionPage({ game });
    await withPage(fixture.page, async () => {
      await assert.rejects(interactive(makeContext(fixture.calls)), assertError);
    });
    assertNoSideEffects(fixture);
  });
}

test('the intended session passes the guard and reaches the first settings read', async () => {
  const sentinel = new Error('SMOKE_REACHED_SETTINGS');
  const fixture = sessionPage();
  fixture.page.game.settings.get = (...args) => {
    fixture.calls.settings.push(['get', ...args]);
    throw sentinel;
  };
  await withPage(fixture.page, async () => {
    await assert.rejects(interactive(makeContext(fixture.calls)), error => {
      assert.equal(error, sentinel);
      return true;
    });
  });
  assert.deepEqual(fixture.calls.settings, [['get', 'ewhen-ng', 'allSettings']]);
});
