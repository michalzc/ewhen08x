import assert from 'node:assert/strict';
import { test } from 'node:test';
import { copySettingsFromOldNamespace } from '../src/module/migrations/settingsNamespace.js';

// An in-memory stand-in for the world's settings storage: `old` is the record of the original system,
// `new` the one of this system.
function fakeStore({ old, current } = {}) {
  const records = new Map();
  if (old !== undefined) records.set('old', old);
  if (current !== undefined) records.set('new', current);
  return {
    records,
    readOld: () => records.get('old'),
    hasNew: () => records.has('new'),
    writeNew: async value => { records.set('new', value); },
  };
}

function migration({ isGM = true, ...stored } = {}) {
  const store = fakeStore(stored);
  const notices = [];
  const run = () => copySettingsFromOldNamespace({ isGM, store, notify: () => notices.push('copied') });
  return { records: store.records, notices, run };
}

const OLD = { diceType: '2d10', strName: 'brawn', priority: false };

test('copies the old settings into the new namespace and leaves the old record unchanged', async () => {
  const { records, notices, run } = migration({ old: structuredClone(OLD) });
  await run();
  assert.deepEqual(records.get('new'), OLD);
  assert.deepEqual(records.get('old'), OLD);
  assert.deepEqual(notices, ['copied']);
});

test('does not overwrite settings already stored in the new namespace', async () => {
  const current = { diceType: '3d6' };
  const { records, notices, run } = migration({ old: OLD, current });
  await run();
  assert.equal(records.get('new'), current);
  assert.deepEqual(current, { diceType: '3d6' });
  assert.deepEqual(notices, []);
});

test('a second run after a copy keeps the changes made since', async () => {
  const { records, notices, run } = migration({ old: OLD });
  await run();
  const changed = { ...records.get('new'), diceType: '2d12' };
  records.set('new', changed);
  await run();
  assert.equal(records.get('new'), changed);
  assert.deepEqual(notices, ['copied']);
});

test('a player client copies nothing', async () => {
  const { records, notices, run } = migration({ isGM: false, old: OLD });
  await run();
  assert.equal(records.has('new'), false);
  assert.deepEqual(notices, []);
});

// The ready hook runs the other settings migrations after this one, so a failure must not reach it.
test('a storage failure copies nothing and does not throw', async () => {
  const failures = {
    'reading the old record': { readOld: () => { throw new Error('read'); } },
    'writing the new record': { writeNew: async () => { throw new Error('write'); } },
  };
  for (const [failure, broken] of Object.entries(failures)) {
    const store = { ...fakeStore({ old: OLD }), ...broken };
    const notices = [];
    const copied = await copySettingsFromOldNamespace({ isGM: true, store, notify: () => notices.push('copied'), log: () => {} });
    assert.equal(copied, false, failure);
    assert.deepEqual(notices, [], failure);
  }
});

test('a world without old settings gets no copy and no notice', async () => {
  const { records, notices, run } = migration();
  await run();
  assert.equal(records.has('new'), false);
  assert.deepEqual(notices, []);
});
