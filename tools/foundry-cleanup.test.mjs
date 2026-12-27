import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCleanup } from '../tests/foundry/cleanup.mjs';

class FakeCollection extends Map {
  [Symbol.iterator]() {
    return this.values();
  }

  map(transform) {
    return [...this.values()].map(transform);
  }

  filter(condition) {
    return [...this.values()].filter(condition);
  }
}

function makeDocument(collection, id, name, { onDelete, keep } = {}) {
  const doc = {
    id,
    name,
    async delete() {
      if (onDelete) await onDelete();
      if (!keep) collection.delete(id);
    },
  };
  collection.set(id, doc);
  return doc;
}

function makeWindow(id, windows) {
  const app = {
    id,
    closed: false,
    async close() {
      app.closed = true;
      windows.delete(id);
    },
  };
  windows.set(id, app);
  return app;
}

function makePage() {
  const stored = { diceType: '2d6', rabbleStrength: 2 };
  let settings = structuredClone(stored);
  const v1Windows = new Map();
  const v2Instances = new Map();
  const actors = new FakeCollection([['existing-actor', { id: 'existing-actor', name: 'Existing' }]]);
  const scenes = new FakeCollection([['existing-scene', { id: 'existing-scene', name: 'Existing' }]]);
  const combats = new FakeCollection();
  const messages = new FakeCollection([['existing-message', { id: 'existing-message' }]]);
  const initialWindow = makeWindow('sidebar', v1Windows);
  const initialInstance = { id: 'sidebar-app', closed: false, async close() { initialInstance.closed = true; } };
  v2Instances.set('sidebar-app', initialInstance);

  const page = {
    ChatMessage: {
      async deleteDocuments(ids) {
        if (page.failures.deleteMessages) throw new Error('deleteDocuments failed');
        if (page.failures.keepMessages) return;
        for (const id of ids) messages.delete(id);
      },
    },
    foundry: {
      applications: { instances: v2Instances },
      utils: { deepClone: value => structuredClone(value) },
    },
    game: {
      system: { id: 'ewhen-ng' },
      world: { id: 'ewhen-dev' },
      collections: { actors, scenes, combats },
      actors,
      scenes,
      combats,
      messages,
      settings: {
        get(namespace, key) {
          assert.equal(namespace, 'ewhen-ng');
          assert.equal(key, 'allSettings');
          return settings;
        },
        async set(namespace, key, value) {
          assert.equal(namespace, 'ewhen-ng');
          assert.equal(key, 'allSettings');
          page.setCalls.push(structuredClone(value));
          settings = structuredClone(value);
        },
      },
    },
    ui: { windows: Object.fromEntries(v1Windows) },
    failures: {},
    setCalls: [],
    stored,
  };
  // ApplicationV1's ui.windows is a plain object keyed by app id.
  Object.defineProperty(page.ui, 'windows', {
    value: new Proxy({}, {
      get: (_target, id) => v1Windows.get(String(id)),
      has: (_target, id) => v1Windows.has(String(id)),
      ownKeys: () => [...v1Windows.keys()],
      getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }),
      set: (_target, id, value) => {
        v1Windows.set(String(id), value);
        return true;
      },
      deleteProperty: (_target, id) => {
        return v1Windows.delete(String(id));
      },
    }),
  });
  return { page, stored, getSettings: () => settings, v1Windows, v2Instances, actors, scenes, combats, messages, initialWindow, initialInstance };
}

test('cleanup restores settings, removes fixtures and messages and closes new V1 and V2 windows', async () => {
  const world = makePage();
  const { page, v1Windows, v2Instances } = world;
  const cleanup = createCleanup(page);
  const tasks = [cleanup.restoreSettings, cleanup.removeMessages];

  // Simulate a suite that changes settings, opens windows, creates fixtures and fails partway through.
  page.game.settings.set('ewhen-ng', 'allSettings', { ...cleanup.settings, rabbleStrength: 3 });
  const sheetWindow = makeWindow('actor-sheet-1', v1Windows);
  const dialogWindow = makeWindow('dialog-1', v1Windows);
  const settingsInstance = { id: 'settings-menu', closed: false, async close() { this.closed = true; v2Instances.delete('settings-menu'); } };
  v2Instances.set('settings-menu', settingsInstance);
  const actor = makeDocument(world.actors, 'actor-1', 'Smoke hero');
  const scene = makeDocument(world.scenes, 'scene-1', 'Smoke scene');
  const combat = makeDocument(world.combats, 'combat-1', 'Smoke combat');
  world.messages.set('message-1', { id: 'message-1' });
  tasks.push(cleanup.removeDocument('Actor', actor, 'hero actor'));
  tasks.push(cleanup.removeDocument('Scene', scene, 'combat scene'));
  tasks.push(cleanup.removeDocument('Combat', combat, 'combat'));
  // The suite registers this in its finally, so windows close before their documents are removed.
  tasks.push(cleanup.closeWindows);
  const failure = new Error('forced failure');

  try {
    throw failure;
  } catch {
    for (const task of tasks.reverse()) await task();
  }

  assert.deepEqual(world.getSettings(), world.stored);
  assert.deepEqual([...v1Windows.keys()], ['sidebar']);
  assert.equal(sheetWindow.closed, true);
  assert.equal(dialogWindow.closed, true);
  assert.equal(world.initialWindow.closed, false);
  assert.deepEqual([...v2Instances.keys()], ['sidebar-app']);
  assert.equal(settingsInstance.closed, true);
  assert.equal(world.initialInstance.closed, false);
  assert.deepEqual([...world.actors.keys()], ['existing-actor']);
  assert.deepEqual([...world.scenes.keys()], ['existing-scene']);
  assert.equal(world.combats.size, 0);
  assert.deepEqual([...world.messages.keys()], ['existing-message']);
});

test('cleanup keeps reporting a recoverable fixture id when deletion fails or leaves the document', async () => {
  for (const [label, failure] of [
    ['delete throws', { onDelete: () => { throw new Error('delete failed'); } }],
    ['document remains', { keep: true }],
  ]) {
    const world = makePage();
    const actor = makeDocument(world.actors, 'actor-1', 'Smoke hero', failure);
    const cleanup = createCleanup(world.page);
    const remove = cleanup.removeDocument('Actor', actor, 'hero actor');

    await assert.rejects(remove, error => {
      assert.match(error.message, /Could not remove interactive smoke fixture hero actor Actor actor-1 \(Smoke hero\) in ewhen-dev/, label);
      assert.match(error.message, /Delete actor-1 in ewhen-dev or retry cleanup/, label);
      assert.match(error.message, /delete failed|still present after delete/, label);
      return true;
    });
    assert.equal(world.actors.has('actor-1'), true, label);
  }
});

test('cleanup failure still restores settings and removes other fixtures when tasks are run like the runner', async () => {
  const world = makePage();
  const actor = makeDocument(world.actors, 'actor-1', 'Smoke hero', { onDelete: () => { throw new Error('delete failed'); } });
  const other = makeDocument(world.actors, 'actor-2', 'Smoke other');
  const cleanup = createCleanup(world.page);
  const temporary = makeWindow('actor-sheet-1', world.v1Windows);
  world.page.game.settings.set('ewhen-ng', 'allSettings', { ...cleanup.settings, rabbleStrength: 3 });
  const tasks = [
    cleanup.restoreSettings,
    cleanup.removeMessages,
    cleanup.removeDocument('Actor', actor, 'hero actor'),
    cleanup.removeDocument('Actor', other, 'other actor'),
    cleanup.closeWindows,
  ];
  const errors = [];
  for (const task of tasks.reverse()) {
    try {
      await task();
    } catch (error) {
      errors.push(error);
    }
  }

  assert.equal(errors.length, 1);
  assert.match(errors[0].message, /actor-1/);
  assert.deepEqual(world.getSettings(), world.stored);
  assert.equal(world.actors.has('actor-1'), true);
  assert.equal(world.actors.has('actor-2'), false);
  assert.equal(temporary.closed, true);
});

test('cleanup reports message and window cleanup failures clearly', async () => {
  const world = makePage();
  const cleanup = createCleanup(world.page);
  world.messages.set('message-1', { id: 'message-1' });
  world.page.failures.deleteMessages = true;
  await assert.rejects(cleanup.removeMessages, /Could not remove interactive smoke chat messages message-1 in ewhen-dev: deleteDocuments failed/);
  world.page.failures.deleteMessages = false;
  world.page.failures.keepMessages = true;
  await assert.rejects(cleanup.removeMessages, /chat messages message-1 .*still present after delete/);

  const stuck = {
    async close() {
      throw new Error('close failed');
    },
  };
  world.v1Windows.set('stuck-window', stuck);
  await assert.rejects(cleanup.closeWindows, /Could not close interactive smoke windows in ewhen-dev: window stuck-window: close failed; window\(s\) still open: stuck-window/);
});
