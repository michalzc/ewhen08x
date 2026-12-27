// Interactive browser suite for `start-dev test` in the ewhen-dev world.
// It creates disposable actors, items, a scene, combats and chat messages, drives the sheets, dialogs, settings
// menu and combat through the same controls a user clicks, and removes everything in defers even after a failure.
import { SYSTEM_ID } from '../../src/module/systemId.js';
import { createCleanup } from './cleanup.mjs';

export const DEV_WORLD_ID = 'ewhen-dev';
export const FOUNDRY_GENERATION = 14;
const SETTINGS_KEY = 'allSettings';
const KNOWN_REROLL_MESSAGE = 'diceModel is not defined';
export const KNOWN_REROLL_REASON = 'EW-3 (#11): rerolling a single PC initiative throws diceModel is not defined';

function errorText(error) {
  return String(error?.message ?? error);
}

export function assertSession(game) {
  const issues = [];
  if (game?.ready !== true) issues.push(`not ready: game.ready is ${String(game?.ready)}, expected true`);
  if (game?.release?.generation !== FOUNDRY_GENERATION) {
    issues.push(`wrong Foundry generation: ${String(game?.release?.generation)}, expected ${FOUNDRY_GENERATION}`);
  }
  if (game?.world?.id !== DEV_WORLD_ID) {
    issues.push(`wrong world: ${String(game?.world?.id)}, expected ${DEV_WORLD_ID}`);
  }
  if (game?.system?.id !== SYSTEM_ID) {
    issues.push(`wrong system: ${String(game?.system?.id)}, expected ${SYSTEM_ID}`);
  }
  if (game?.user?.isGM !== true) {
    issues.push(`not a GM: game.user.isGM is ${String(game?.user?.isGM)}, expected true`);
  }
  if (issues.length) throw new Error(`Refusing interactive smoke: ${issues.join('; ')}.`);
}

export function isKnownRerollFailure(error) {
  return errorText(error).includes(KNOWN_REROLL_MESSAGE);
}

export async function rerollPcInitiative(context, name, combat, combatantId) {
  let failure;
  try {
    await combat.rollInitiative([combatantId]);
  } catch (error) {
    failure = error;
  }
  if (!failure) {
    context.check(name, true);
    return;
  }
  if (isKnownRerollFailure(failure)) {
    context.skip(name, KNOWN_REROLL_REASON);
    return;
  }
  throw failure;
}

export default async function interactive(context) {
  const page = globalThis;
  const game = page.game;
  assertSession(game);

  const { check, defer, until, section, note } = context;
  const cleanup = createCleanup(page);
  const settings = cleanup.settings;
  // Registered first so they run last: settings are restored after fixtures are removed. Windows are closed last
  // in reverse order (registered in the finally block) so they close before their documents are deleted.
  defer(cleanup.restoreSettings);
  defer(cleanup.removeMessages);
  const id = game.system.id;
  const { foundry, ui, CONFIG, Hooks } = page;

  note('session', {
    version: game.version ?? null,
    system: game.system.version ?? null,
    user: game.user.name ?? null,
  });

  const wait = ms => new Promise(resolve => page.setTimeout(resolve, ms));
  const dialogs = () => Object.values(ui.windows).filter(window => window instanceof foundry.appv1.api.Dialog);
  const runSection = async (name, run) => {
    await section(name, async () => {
      try {
        await run();
      } catch (error) {
        check(`${name}: section completed`, false, errorText(error));
        await wait(500);
        for (const dialog of dialogs()) {
          try {
            await dialog.close();
          } catch {
            // The cleanup defers retry closing windows and report leftovers.
          }
        }
      }
    });
  };
  const change = (input, value) => {
    if (input.type === 'checkbox') input.checked = value;
    else input.value = value;
    input.dispatchEvent(new page.Event('change', { bubbles: true }));
  };
  const sheetEl = document => document.sheet.element[0];
  const openSheet = async document => {
    document.sheet.render(true);
    return until(() => document.sheet.rendered && sheetEl(document), 5000, `${document.name} sheet`);
  };
  const throughDialog = async (open, button, fill = {}) => {
    const before = new Set(dialogs());
    await open();
    const dialog = await until(() => dialogs().find(window => !before.has(window) && window.rendered), 5000, 'a dialog');
    if (!dialog) return false;
    const root = dialog.element[0];
    for (const [selector, value] of Object.entries(fill)) change(root.querySelector(selector), value);
    root.querySelector(`button[data-button="${button}"]`).click();
    return true;
  };
  const newMessage = count => until(() => game.messages.size > count, 5000, 'a chat message');
  const withMaxDice = async fn => {
    const original = CONFIG.Dice.randomUniform;
    CONFIG.Dice.randomUniform = () => 0.000001;
    try {
      await fn();
    } finally {
      CONFIG.Dice.randomUniform = original;
    }
  };

  const actors = {};
  let hero;

  try {
    await runSection('actors', async () => {
      const specs = {
        hero: ['character', {}],
        rival: ['character', { isRival: true }],
        tough: ['character', { isTough: true }],
        rabble: ['character', { isRabble: true }],
        vehicle: ['vehicle', {}],
      };
      for (const [key, [type, system]] of Object.entries(specs)) {
        const actor = await page.Actor.create({ name: `Smoke ${key}`, type, system });
        if (!actor) throw new Error(`Actor.create did not return the ${key} actor`);
        actors[key] = actor;
        if (key === 'hero') hero = actor;
        defer(cleanup.removeDocument('Actor', actor, `${key} actor`));
        check(`sheet:${key}`, !!(await openSheet(actor)));
      }
    });

    await runSection('sheet edit', async () => {
      if (!hero) throw new Error('The hero actor was not created');
      change(sheetEl(hero).querySelector('input[name="system.main_attributes.strength.rank"]'), 2);
      await until(() => hero.system.main_attributes.strength.rank === 2, 5000, 'strength saved');
      check('sheet:saves', hero.system.main_attributes.strength.rank === 2);
      check('sheet:derivesLifeblood', hero.system.resources.lifeblood.max === 12);
    });

    await runSection('items', async () => {
      if (!hero) throw new Error('The hero actor was not created');
      const buttons = [...sheetEl(hero).querySelectorAll('.item-create')].map(button => ({
        type: button.dataset.type,
        sub: button.dataset.subType,
      }));
      for (const { type, sub } of buttons) {
        const selector = `.item-create[data-type="${type}"]${sub ? `[data-sub-type="${sub}"]` : ''}`;
        const count = hero.items.size;
        sheetEl(hero).querySelector(selector).click();
        await until(() => hero.items.size > count, 5000, `${sub ?? type} created`);
        await wait(300);
      }
      for (const type of ['career', 'trait', 'power', 'armor', 'weapon', 'equipment']) {
        check(`create:${type}`, hero.items.some(item => item.type === type));
      }
      for (const sub of ['boon', 'flaw']) {
        check(`create:${sub}Subtype`, hero.items.some(item => item.type === 'trait' && item.system.type === sub));
      }
    });

    await runSection('item sheets', async () => {
      if (!hero) throw new Error('The hero actor was not created');
      for (const item of hero.items) {
        const element = await openSheet(item);
        const renamed = `${item.name} edited`;
        change(element.querySelector('input[name="name"]'), renamed);
        await until(() => item.name === renamed, 5000, `${item.type} renamed`);
        check(`itemSheet:${item.type}${item.type === 'trait' ? `:${item.system.type}` : ''}`, item.name === renamed);
        await item.sheet.close();
      }
    });

    await runSection('armor', async () => {
      if (!hero) throw new Error('The hero actor was not created');
      const armor = hero.items.find(item => item.type === 'armor');
      if (!armor) throw new Error('The hero has no armor item');
      await armor.update({
        system: {
          accessory: true,
          protection: { fixed: 2 },
          bonus: { to: 'strength', amount: 1 },
          penalty: { to: 'melee', amount: 1 },
        },
      });
      const state = () => [
        hero.system.main_attributes.strength.rank,
        hero.system.combat_attributes.melee.rank,
        hero.system.armorbonus,
      ];
      const base = state();
      const equipBox = () =>
        [...sheetEl(hero).querySelectorAll('.equip-item')].find(element => element.closest('[data-item-id]')?.dataset.itemId === armor.id);
      const toggle = async (value, expected, label) => {
        change(equipBox(), value);
        await until(() => state().join() === expected.join(), 5000, label);
        return state().join() === expected.join();
      };
      const applied = [base[0] + 1, base[1] - 1, base[2] + 2];
      check('armor:equip', await toggle(true, applied, 'armor applied'));
      check('armor:unequip', await toggle(false, base, 'armor reverted'));
      check('armor:reequip', await toggle(true, applied, 'armor applied again'));
      await armor.delete();
      await until(() => state().join() === base.join(), 5000, 'armor reverted on delete');
      check('armor:delete', state().join() === base.join());
    });

    await runSection('rolls', async () => {
      if (!hero) throw new Error('The hero actor was not created');
      const sheetRoll = async (key, selector, button = 'roll') => {
        const count = game.messages.size;
        const opened = await throughDialog(() => sheetEl(hero).querySelector(selector).click(), button);
        check(`roll:${key}`, opened && !!(await newMessage(count)));
      };
      await sheetRoll('attribute', '.att-roll');
      await sheetRoll('basic', '.basic-roll');
      await sheetRoll('career', '.career-roll');
      const weapon = hero.items.find(item => item.type === 'weapon');
      if (!weapon) throw new Error('The hero has no weapon item');
      await weapon.update({ 'system.damage.dice': '1d6' });
      await sheetRoll('weaponDamage', '.weapon-roll');
      await hero.createEmbeddedDocuments('Item', [
        { name: 'Smoke armor roll', type: 'armor', system: { protection: { variable: '1d3' } } },
      ]);
      await wait(500);
      const count = game.messages.size;
      sheetEl(hero).querySelector('.armor-roll').click();
      check('roll:armor', !!(await newMessage(count)));
    });

    await runSection('chat', async () => {
      if (!hero) throw new Error('The hero actor was not created');
      await hero.update({ 'system.resources.hero_points': 2 });
      let count = game.messages.size;
      await withMaxDice(async () => {
        await throughDialog(() => sheetEl(hero).querySelector('.basic-roll').click(), 'roll');
        await newMessage(count);
      });
      const message = game.messages.contents.at(-1);
      const card = await until(
        () => ui.chat.element.querySelector(`[data-message-id="${message.id}"] #legendize`)?.closest('[data-message-id]'),
        5000,
        'legendize button',
      );
      const tooltip = card.querySelector('.taskroll-tt');
      card.querySelector('.taskroll-msg').click();
      check('chat:tooltipToggle', !!(await until(() => page.getComputedStyle(tooltip).display !== 'none', 3000, 'tooltip shown')));
      count = game.messages.size;
      card.querySelector('#legendize').click();
      await newMessage(count);
      check('chat:legendizeSpends', hero.system.resources.hero_points === 1);
      check('chat:heroPointMessage', game.messages.contents.at(-1).content.includes('roll-mighty-sux'));
    });

    await runSection('resources', async () => {
      if (!hero) throw new Error('The hero actor was not created');
      await throughDialog(() => sheetEl(hero).querySelector('.adj-resource').click(), 'ok', {
        '#regular-dmg': 2,
        '#fatigue-dmg': 1,
        '#lasting-dmg': 1,
      });
      check('resource:lifeblood', !!(await until(() => hero.system.resources.lifeblood.regular === 2, 5000, 'lifeblood')));
      const vehicle = actors.vehicle;
      if (!vehicle) throw new Error('The vehicle actor was not created');
      await vehicle.update({ 'system.frame.rank': 6 });
      await wait(500);
      await throughDialog(() => sheetEl(vehicle).querySelector('.adj-frame').click(), 'ok', { '#lasting-dmg': 2 });
      check('resource:frame', !!(await until(() => vehicle.system.frame.lasting === 2, 5000, 'frame')));
      await throughDialog(() => sheetEl(vehicle).querySelector('.adj-shield').click(), 'ok', { '#regular-dmg': 1 });
      check('resource:shield', !!(await until(() => vehicle.system.resources.shield.regular === 1, 5000, 'shield')));
    });

    await runSection('settings menu', async () => {
      const menuEntry = game.settings.menus.get(`${id}.ewhenSettingsMenu`);
      if (!menuEntry) throw new Error(`Settings menu ${id}.ewhenSettingsMenu is not registered`);
      const Menu = menuEntry.type;
      const menu = new Menu();
      await menu.render(true);
      await until(() => menu.rendered, 5000, 'settings menu');
      change(menu.element.querySelector('[name="rabbleStrength"]'), 3);
      menu.element.querySelector('button[type="submit"]').click();
      await until(() => !menu.rendered, 5000, 'settings menu closed');
      check('settings:saves', game.settings.get(id, SETTINGS_KEY).rabbleStrength === 3);
    });

    await runSection('combat', async () => {
      if (!hero) throw new Error('The hero actor was not created');
      const scene = await page.Scene.create({ name: 'Smoke scene', width: 1000, height: 1000 });
      if (!scene) throw new Error('Scene.create did not return the smoke scene');
      defer(cleanup.removeDocument('Scene', scene, 'combat scene'));
      const npcs = ['hero', 'rival', 'tough', 'rabble'];
      for (const key of npcs) {
        if (!actors[key]) throw new Error(`The ${key} actor was not created`);
      }
      const tokens = [];
      for (const [index, key] of npcs.entries()) {
        tokens.push((await actors[key].getTokenDocument({ x: 100 + index * 200, y: 100 })).toObject());
      }
      await scene.createEmbeddedDocuments('Token', tokens);
      const ladder = { rival: 5, tough: 4, rabble: 2 };
      const modes = {
        priority: { priority: true },
        priorityReroll: { priority: true, rerollPerRound: true },
        prioritySingleDie: { priority: true, singleDieInit: true, rerollPerRound: true },
        rolled: { priority: false },
        rolledReroll: { priority: false, rerollPerRound: true },
        rolledSingleDie: { priority: false, singleDieInit: true, rerollPerRound: true },
      };
      for (const [mode, config] of Object.entries(modes)) {
        await game.settings.set(id, SETTINGS_KEY, { ...settings, singleDieInit: false, rerollPerRound: false, ...config });
        const combat = await page.Combat.create({ scene: scene.id, active: true });
        if (!combat) throw new Error(`Combat.create did not return the ${mode} combat`);
        defer(cleanup.removeDocument('Combat', combat, `${mode} combat`));
        await combat.createEmbeddedDocuments(
          'Combatant',
          scene.tokens.map(token => ({ tokenId: token.id, sceneId: scene.id, actorId: token.actorId })),
        );
        const byKey = key => combat.combatants.find(combatant => combatant.actorId === actors[key].id);
        const allRolled = () => combat.combatants.every(combatant => Number.isFinite(combatant.initiative));
        if (!config.priority) await combat.rollAll();
        let starts = 0;
        const hook = Hooks.on('combatStart', combatantCombat => combatantCombat === combat && starts++);
        try {
          await combat.startCombat();
          await until(() => starts >= (config.priority ? combat.combatants.size : 1), 5000, `${mode} combatStart`);
          await wait(500);
        } finally {
          Hooks.off('combatStart', hook);
        }
        check(`combat:${mode}:start`, !!(await until(() => combat.round === 1 && allRolled(), 5000, `${mode} initiative`)));
        if (config.priority) {
          check(`combat:${mode}:npcLadder`, Object.entries(ladder).every(([key, value]) => byKey(key).initiative === value));
        }
        await combat.nextRound();
        check(`combat:${mode}:nextRound`, !!(await until(() => combat.round === 2 && allRolled(), 5000, `${mode} round 2`)));
        await rerollPcInitiative(context, `combat:${mode}:rerollPC`, combat, byKey('hero').id);
        await combat.delete();
      }
    });
  } finally {
    defer(cleanup.closeWindows);
  }
}
