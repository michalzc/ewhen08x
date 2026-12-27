// Read-only browser smoke suite for `start-dev test` in the ewhen-dev world.
// It only reads globalThis.game and globalThis.CONFIG: no documents, settings or windows are written.
import { SYSTEM_ID } from '../../src/module/systemId.js';

const DEV_WORLD_ID = 'ewhen-dev';
const FOUNDRY_GENERATION = 14;
const OLD_SETTINGS_KEY = 'ewhen.allSettings';
const SETTINGS_KEY = `${SYSTEM_ID}.allSettings`;

const SHEETS = [
  {
    kind: 'actor',
    registry: 'Actor',
    types: ['character', 'vehicle'],
    id: `${SYSTEM_ID}.EWActorSheet`,
    className: 'EWActorSheet',
  },
  {
    kind: 'item',
    registry: 'Item',
    types: ['career', 'trait', 'power', 'armor', 'weapon', 'equipment'],
    id: `${SYSTEM_ID}.EWItemSheet`,
    className: 'EWItemSheet',
  },
];

function className(registration) {
  return typeof registration?.cls === 'function' && registration.cls.name ? registration.cls.name : null;
}

function registrationNote(registration) {
  if (!registration) return null;
  return {
    id: registration.id ?? null,
    class: className(registration),
    default: registration.default === true,
  };
}

function hasStoredSetting(game, key) {
  const world = game?.settings?.storage?.get?.('world');
  return world?.getSetting?.(key) !== undefined;
}

function checkRegistration({ check }, config, sheet, type) {
  const expected = sheet.id;
  const name = `${sheet.kind} sheet ${type} registers ${expected} as default`;
  const registry = config?.[sheet.registry]?.sheetClasses;
  const entries = registry?.[type];
  const registration = entries?.[expected];
  if (!registration) {
    const found = entries && typeof entries === 'object' ? Object.keys(entries) : [];
    const foundText = found.length ? ` (found: ${found.join(', ')})` : '';
    const registryText = registry && typeof registry === 'object' ? '' : `; CONFIG.${sheet.registry}.sheetClasses is missing`;
    check(name, false, `missing registration ${expected} for ${sheet.kind} type ${type}${foundText}${registryText}`);
    return null;
  }
  const problems = [];
  if (registration.id !== expected) problems.push(`registration id is ${registration.id ?? 'missing'}, expected ${expected}`);
  if (registration.default !== true) problems.push('registration is not the default sheet');
  const actualClass = className(registration);
  if (actualClass !== sheet.className) problems.push(`class is ${actualClass ?? 'missing'}, expected ${sheet.className}`);
  check(
    name,
    problems.length === 0,
    problems.length ? `registration ${expected} for ${sheet.kind} type ${type}: ${problems.join('; ')}` : undefined
  );
  return registrationNote(registration);
}

export default async function smoke({ check, note }) {
  const game = globalThis.game;
  const config = globalThis.CONFIG;

  const ready = game?.ready === true;
  check('ready', ready, game ? `game.ready is ${String(game.ready)}` : 'game is missing');
  const generation = game?.release?.generation;
  check(
    `Foundry generation ${FOUNDRY_GENERATION}`,
    generation === FOUNDRY_GENERATION,
    `Foundry generation is ${generation ?? 'missing'}, expected ${FOUNDRY_GENERATION}`
  );
  const world = game?.world?.id;
  check(`world ${DEV_WORLD_ID}`, world === DEV_WORLD_ID, `world is ${world ?? 'missing'}, expected ${DEV_WORLD_ID}`);
  const system = game?.system?.id;
  check(`system ${SYSTEM_ID}`, system === SYSTEM_ID, `system is ${system ?? 'missing'}, expected ${SYSTEM_ID}`);
  const isGM = game?.user?.isGM === true;
  check('GM user', isGM, game?.user ? `user ${game.user.name ?? '?'} is not a GM` : 'no user is joined');

  note('session', {
    ready,
    version: game?.version ?? null,
    generation: generation ?? null,
    world: world ?? null,
    system: system ?? null,
    systemVersion: game?.system?.version ?? null,
    user: game?.user?.name ?? null,
    gm: isGM,
  });

  const registrations = { actor: {}, item: {} };
  for (const sheet of SHEETS) {
    for (const type of sheet.types) {
      registrations[sheet.kind][type] = checkRegistration({ check }, config, sheet, type);
    }
  }
  note('registrations', registrations);
  note('settings', {
    stored: {
      [OLD_SETTINGS_KEY]: hasStoredSetting(game, OLD_SETTINGS_KEY),
      [SETTINGS_KEY]: hasStoredSetting(game, SETTINGS_KEY),
    },
  });
}
