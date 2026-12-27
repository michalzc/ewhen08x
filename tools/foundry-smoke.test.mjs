import assert from 'node:assert/strict';
import { test } from 'node:test';
import runSmoke from '../tests/foundry/smoke.mjs';

const ACTOR_TYPES = ['character', 'vehicle'];
const ITEM_TYPES = ['career', 'trait', 'power', 'armor', 'weapon', 'equipment'];

class EWActorSheet {}
class EWItemSheet {}

function registration(kind) {
  return kind === 'actor'
    ? { id: 'ewhen-ng.EWActorSheet', cls: EWActorSheet, default: true }
    : { id: 'ewhen-ng.EWItemSheet', cls: EWItemSheet, default: true };
}

function makeConfig() {
  const actor = {};
  for (const type of ACTOR_TYPES) actor[type] = { 'ewhen-ng.EWActorSheet': registration('actor') };
  const item = {};
  for (const type of ITEM_TYPES) item[type] = { 'ewhen-ng.EWItemSheet': registration('item') };
  return { Actor: { sheetClasses: actor }, Item: { sheetClasses: item } };
}

function makeGame(overrides = {}) {
  const settings = { 'ewhen-ng.allSettings': { diceType: '2d6', priority: true } };
  Object.defineProperty(settings, 'storage', {
    value: {
      get(scope) {
        if (scope !== 'world') return undefined;
        return { getSetting: key => settings[key] === undefined ? undefined : { key, value: settings[key] } };
      },
    },
  });
  const state = {
    documents: { Actor: ['actor-1'], Item: ['item-1'], Scene: ['scene-1'] },
    settings,
    windows: ['sidebar', 'chat'],
  };
  const game = {
    ready: true,
    version: '14.371',
    release: { generation: 14 },
    world: { id: 'ewhen-dev', title: 'Everywhen Development' },
    system: { id: 'ewhen-ng', version: '2.0.0' },
    user: { name: 'Gamemaster', isGM: true },
    ...state,
    ...overrides,
  };
  return { game, state };
}

function recorder() {
  const checks = [];
  const notes = {};
  return {
    checks,
    notes,
    context: {
      check(name, ok, detail) {
        checks.push({ name, ok: Boolean(ok), ...(ok || detail === undefined ? {} : { detail }) });
        return Boolean(ok);
      },
      note(key, value) {
        notes[key] = value;
      },
    },
  };
}

function deepFreeze(value) {
  if (value && (typeof value === 'object' || typeof value === 'function') && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

async function run({ game, config }) {
  const previous = { game: globalThis.game, config: globalThis.CONFIG };
  globalThis.game = deepFreeze(game);
  globalThis.CONFIG = deepFreeze(config);
  const { checks, notes, context } = recorder();
  try {
    await runSmoke(context);
  } finally {
    if (previous.game === undefined) delete globalThis.game;
    else globalThis.game = previous.game;
    if (previous.config === undefined) delete globalThis.CONFIG;
    else globalThis.CONFIG = previous.config;
  }
  return { checks, notes };
}

function assertSingleFailure({ checks, game, before, label, name, detail }) {
  const failed = checks.filter(check => !check.ok);
  assert.equal(failed.length, 1, label);
  assert.equal(failed[0].name, name, label);
  assert.match(failed[0].detail, detail, label);
  assert.equal(checks.length, 13, `${label}: other checks still recorded`);
  assert.deepEqual(game, before, `${label}: state unchanged`);
}

test('a healthy dev session passes all checks and records identity and registrations', async () => {
  const { game } = makeGame();
  const before = structuredClone(game);
  const { checks, notes } = await run({ game, config: makeConfig() });

  assert.deepEqual(checks.filter(check => !check.ok), []);
  const names = checks.map(check => check.name);
  assert.ok(names.includes('ready'));
  assert.ok(names.includes('Foundry generation 14'));
  assert.ok(names.includes('world ewhen-dev'));
  assert.ok(names.includes('system ewhen-ng'));
  assert.ok(names.includes('GM user'));
  for (const type of ACTOR_TYPES) {
    assert.ok(names.includes(`actor sheet ${type} registers ewhen-ng.EWActorSheet as default`), `actor sheet ${type}`);
  }
  for (const type of ITEM_TYPES) {
    assert.ok(names.includes(`item sheet ${type} registers ewhen-ng.EWItemSheet as default`), `item sheet ${type}`);
  }

  assert.deepEqual(notes.session, {
    ready: true,
    version: '14.371',
    generation: 14,
    world: 'ewhen-dev',
    system: 'ewhen-ng',
    systemVersion: '2.0.0',
    user: 'Gamemaster',
    gm: true,
  });
  assert.deepEqual(notes.registrations.actor.character, {
    id: 'ewhen-ng.EWActorSheet',
    class: 'EWActorSheet',
    default: true,
  });
  assert.deepEqual(notes.registrations.item.weapon, {
    id: 'ewhen-ng.EWItemSheet',
    class: 'EWItemSheet',
    default: true,
  });
  assert.deepEqual(notes.settings, {
    stored: {
      'ewhen.allSettings': false,
      'ewhen-ng.allSettings': true,
    },
  });

  assert.deepEqual(game, before);
});

test('reports stored old and new settings records without changing them', async () => {
  const cases = [
    { oldStored: false, newStored: false },
    { oldStored: true, newStored: false },
    { oldStored: false, newStored: true },
    { oldStored: true, newStored: true },
  ];
  for (const { oldStored, newStored } of cases) {
    const { game } = makeGame();
    delete game.settings['ewhen-ng.allSettings'];
    if (oldStored) game.settings['ewhen.allSettings'] = { diceType: '2d12' };
    if (newStored) game.settings['ewhen-ng.allSettings'] = { diceType: '2d6' };
    const before = structuredClone(game);
    const { checks, notes } = await run({ game, config: makeConfig() });
    assert.deepEqual(checks.filter(check => !check.ok), []);
    assert.deepEqual(notes.settings, {
      stored: {
        'ewhen.allSettings': oldStored,
        'ewhen-ng.allSettings': newStored,
      },
    });
    assert.deepEqual(game, before);
  }
});

test('session identity mismatches fail clear checks while the rest still run', async () => {
  const cases = [
    { label: 'not ready', override: { ready: false }, name: 'ready', detail: /game\.ready is false/ },
    { label: 'wrong generation', override: { release: { generation: 13 } }, name: 'Foundry generation 14', detail: /generation is 13, expected 14/ },
    { label: 'wrong world', override: { world: { id: 'other-world' } }, name: 'world ewhen-dev', detail: /world is other-world, expected ewhen-dev/ },
    { label: 'wrong system', override: { system: { id: 'other', version: '1.0.0' } }, name: 'system ewhen-ng', detail: /system is other, expected ewhen-ng/ },
    { label: 'player user', override: { user: { name: 'Player', isGM: false } }, name: 'GM user', detail: /user Player is not a GM/ },
    { label: 'no user', override: { user: null }, name: 'GM user', detail: /no user is joined/ },
  ];
  for (const { label, override, name, detail } of cases) {
    const { game } = makeGame(override);
    const before = structuredClone(game);
    const { checks } = await run({ game, config: makeConfig() });
    assertSingleFailure({ checks, game, before, label, name, detail });
  }
});

test('a missing registration fails clearly for every expected document type', async () => {
  const expected = [
    ...ACTOR_TYPES.map(type => ({ kind: 'actor', registry: 'Actor', type, id: 'ewhen-ng.EWActorSheet' })),
    ...ITEM_TYPES.map(type => ({ kind: 'item', registry: 'Item', type, id: 'ewhen-ng.EWItemSheet' })),
  ];
  for (const { kind, registry, type, id } of expected) {
    const config = makeConfig();
    delete config[registry].sheetClasses[type][id];
    const { game } = makeGame();
    const before = structuredClone(game);
    const { checks } = await run({ game, config });
    assertSingleFailure({
      checks,
      game,
      before,
      label: `${kind} ${type}`,
      name: `${kind} sheet ${type} registers ${id} as default`,
      detail: new RegExp(`missing registration ${id.replaceAll('.', '\\.')} for ${kind} type ${type}`),
    });
  }
});

test('missing sheet registries fail registration checks without throwing', async () => {
  const { game } = makeGame();
  const before = structuredClone(game);
  const { checks, notes } = await run({ game, config: undefined });
  assert.equal(checks.length, 13);
  const failed = checks.filter(check => !check.ok);
  assert.equal(failed.length, 8);
  for (const check of failed) {
    assert.match(check.detail, /missing registration ewhen-ng\.EW(?:Actor|Item)Sheet for (?:actor|item) type /);
  }
  assert.deepEqual(notes.registrations.actor.character, null);
  assert.deepEqual(game, before);
});

test('a non-default or wrong sheet registration fails clearly while the rest run', async () => {
  const cases = [
    {
      label: 'non-default actor registration',
      mutate: config => { config.Actor.sheetClasses.character['ewhen-ng.EWActorSheet'].default = false; },
      name: 'actor sheet character registers ewhen-ng.EWActorSheet as default',
      detail: /registration ewhen-ng\.EWActorSheet for actor type character: registration is not the default sheet/,
    },
    {
      label: 'wrong actor sheet class',
      mutate: config => { config.Actor.sheetClasses.vehicle['ewhen-ng.EWActorSheet'].cls = class OtherSheet {}; },
      name: 'actor sheet vehicle registers ewhen-ng.EWActorSheet as default',
      detail: /registration ewhen-ng\.EWActorSheet for actor type vehicle: class is OtherSheet, expected EWActorSheet/,
    },
    {
      label: 'wrong item sheet class',
      mutate: config => { config.Item.sheetClasses.armor['ewhen-ng.EWItemSheet'].cls = class OtherSheet {}; },
      name: 'item sheet armor registers ewhen-ng.EWItemSheet as default',
      detail: /registration ewhen-ng\.EWItemSheet for item type armor: class is OtherSheet, expected EWItemSheet/,
    },
    {
      label: 'wrong registration id',
      mutate: config => { config.Item.sheetClasses.career['ewhen-ng.EWItemSheet'].id = 'other.Scope'; },
      name: 'item sheet career registers ewhen-ng.EWItemSheet as default',
      detail: /registration ewhen-ng\.EWItemSheet for item type career: registration id is other\.Scope, expected ewhen-ng\.EWItemSheet/,
    },
  ];
  for (const { label, mutate, name, detail } of cases) {
    const config = makeConfig();
    mutate(config);
    const { game } = makeGame();
    const before = structuredClone(game);
    const { checks } = await run({ game, config });
    assertSingleFailure({ checks, game, before, label, name, detail });
  }
});
