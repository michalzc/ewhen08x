// Smoke run for the ewhen-dev world. Evaluate in the joined page: chrome-devtools evaluate_script with
// sourcePath pointing at this file. Creates throwaway documents, drives the sheets, roll dialogs, chat cards,
// resource dialogs, settings menu and combat through the same controls a user clicks, then deletes everything
// it created and restores the system settings. Every entry of `checks` should be true; `failed` lists the ones
// that aren't. `known` lists failures that match an open issue.
async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const errors = [];
  const until = async (condition, timeout = 5000, description) => {
    const end = Date.now() + timeout;
    let value;
    while (!(value = condition()) && Date.now() < end) await wait(100);
    if (!value) errors.push(`Timed out after ${timeout} ms waiting for ${description ?? condition.toString()}`);
    return value;
  };
  for (let i = 0; i < 120 && !globalThis.game?.ready; i++) await wait(500);
  // Refuse an unintended session before touching console, window listeners, settings or documents.
  const g = globalThis.game;
  const refuse = (reason, actual, expected) => ({
    refused: `${reason}: actual ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`,
    actual,
    expected
  });
  if (g?.ready !== true) return { ready: false, ...refuse('not ready: game.ready', g?.ready, true) };
  if (g.release?.generation !== 14) return refuse('wrong Foundry generation: game.release.generation', g.release?.generation, 14);
  if (g.world?.id !== 'ewhen-dev') return refuse('wrong world: game.world.id', g.world?.id, 'ewhen-dev');
  if (g.system?.id !== 'ewhen-ng') return refuse('wrong system: game.system.id', g.system?.id, 'ewhen-ng');
  if (g.user?.isGM !== true) return refuse('not a GM: game.user.isGM', g.user?.isGM, true);

  const origError = console.error;
  console.error = (...args) => {
    errors.push(args.map(String).join(' ').slice(0, 300));
    origError.apply(console, args);
  };
  const onError = (e) => errors.push(`${e.message ?? e.reason?.message ?? e.reason ?? e}`.slice(0, 300));
  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onError);

  const id = game.system.id;
  const checks = {};
  const known = {};
  const notes = {};

  // The roll and resource dialogs are App V1 `Dialog`s, listed in ui.windows.
  const dialogs = () => Object.values(ui.windows).filter((w) => w instanceof foundry.appv1.api.Dialog);
  const sectionFailed = async (name, e) => {
    errors.push(`${name} threw: ${e.message} (${e.stack?.split('\n')[1]?.trim()})`);
    await wait(500);
    for (const d of dialogs()) await d.close();
  };
  const change = (input, value) => {
    if (input.type === 'checkbox') input.checked = value;
    else input.value = value;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  };
  // A sheet re-renders after every update and replaces its elements: query them again after each action.
  const sheetEl = (doc) => doc.sheet.element[0];
  const openSheet = async (doc) => {
    doc.sheet.render(true);
    return until(() => doc.sheet.rendered && sheetEl(doc), 5000, `${doc.name} sheet`);
  };
  // Opens a dialog with `open`, optionally fills it, then clicks `button` (roll, ok, ...).
  const throughDialog = async (open, button, fill = {}) => {
    const before = new Set(dialogs());
    await open();
    const dialog = await until(() => dialogs().find((d) => !before.has(d) && d.rendered), 5000, 'a dialog');
    if (!dialog) return false;
    const root = dialog.element[0];
    for (const [selector, value] of Object.entries(fill)) change(root.querySelector(selector), value);
    root.querySelector(`button[data-button="${button}"]`).click();
    return true;
  };
  const newMessage = (count) => until(() => game.messages.size > count, 5000, 'a chat message');
  // Foundry rolls a die face as ceil((1 - u) * faces), so u near 0 rolls the maximum.
  const withMaxDice = async (fn) => {
    const orig = CONFIG.Dice.randomUniform;
    CONFIG.Dice.randomUniform = () => 0.000001;
    try {
      await fn();
    } finally {
      CONFIG.Dice.randomUniform = orig;
    }
  };

  const settings = foundry.utils.deepClone(game.settings.get(id, 'allSettings'));
  const messagesBefore = new Set(game.messages.map((m) => m.id));
  const combatsBefore = new Set(game.combats.map((c) => c.id));
  const actors = {};
  let scene;

  try {
    // Actors: one per character variant, and a vehicle.
    try {
      const specs = {
        hero: ['character', {}],
        rival: ['character', { isRival: true }],
        tough: ['character', { isTough: true }],
        rabble: ['character', { isRabble: true }],
        vehicle: ['vehicle', {}]
      };
      for (const [key, [type, system]] of Object.entries(specs)) {
        actors[key] = await Actor.create({ name: `Smoke ${key}`, type, system });
        checks[`sheet:${key}`] = !!(await openSheet(actors[key]));
      }
    } catch (e) {
      await sectionFailed('actors', e);
    }

    const hero = actors.hero;

    // An edit on the sheet saves, and derived lifeblood follows it.
    try {
      change(sheetEl(hero).querySelector('input[name="system.main_attributes.strength.rank"]'), 2);
      await until(() => hero.system.main_attributes.strength.rank === 2, 5000, 'strength saved');
      checks['sheet:saves'] = hero.system.main_attributes.strength.rank === 2;
      checks['sheet:derivesLifeblood'] = hero.system.resources.lifeblood.max === 12;
    } catch (e) {
      await sectionFailed('sheet edit', e);
    }

    // The sheet's add buttons create every item type; boons and flaws keep their subtype.
    try {
      const buttons = [...sheetEl(hero).querySelectorAll('.item-create')].map((b) => ({
        type: b.dataset.type,
        sub: b.dataset.subType
      }));
      for (const { type, sub } of buttons) {
        const selector = `.item-create[data-type="${type}"]${sub ? `[data-sub-type="${sub}"]` : ''}`;
        const count = hero.items.size;
        sheetEl(hero).querySelector(selector).click();
        await until(() => hero.items.size > count, 5000, `${sub ?? type} created`);
        await wait(300);
      }
      for (const type of ['career', 'trait', 'power', 'armor', 'weapon', 'equipment']) {
        checks[`create:${type}`] = hero.items.some((i) => i.type === type);
      }
      for (const sub of ['boon', 'flaw']) {
        checks[`create:${sub}Subtype`] = hero.items.some((i) => i.type === 'trait' && i.system.type === sub);
      }
    } catch (e) {
      await sectionFailed('add items', e);
    }

    // Every item sheet opens and saves its name.
    try {
      for (const item of hero.items) {
        const el = await openSheet(item);
        const renamed = `${item.name} edited`;
        change(el.querySelector('input[name="name"]'), renamed);
        await until(() => item.name === renamed, 5000, `${item.type} renamed`);
        checks[`itemSheet:${item.type}${item.type === 'trait' ? `:${item.system.type}` : ''}`] = item.name === renamed;
        await item.sheet.close();
      }
    } catch (e) {
      await sectionFailed('item sheets', e);
    }

    // Equipping armor applies its bonus, penalty and accessory armorbonus; unequipping and deleting revert them.
    try {
      const armor = hero.items.find((i) => i.type === 'armor');
      await armor.update({
        system: { accessory: true, protection: { fixed: 2 }, bonus: { to: 'strength', amount: 1 }, penalty: { to: 'melee', amount: 1 } }
      });
      const state = () => [
        hero.system.main_attributes.strength.rank,
        hero.system.combat_attributes.melee.rank,
        hero.system.armorbonus
      ];
      const base = state();
      const equipBox = () =>
        [...sheetEl(hero).querySelectorAll('.equip-item')].find((e) => e.closest('[data-item-id]')?.dataset.itemId === armor.id);
      const toggle = async (value, expected, label) => {
        change(equipBox(), value);
        await until(() => state().join() === expected.join(), 5000, label);
        return state().join() === expected.join();
      };
      const applied = [base[0] + 1, base[1] - 1, base[2] + 2];
      checks['armor:equip'] = await toggle(true, applied, 'armor applied');
      checks['armor:unequip'] = await toggle(false, base, 'armor reverted');
      checks['armor:reequip'] = await toggle(true, applied, 'armor applied again');
      await armor.delete();
      await until(() => state().join() === base.join(), 5000, 'armor reverted on delete');
      checks['armor:delete'] = state().join() === base.join();
    } catch (e) {
      await sectionFailed('armor', e);
    }

    // Each roll goes through its dialog and posts a chat card.
    try {
      const sheetRoll = async (key, selector, button = 'roll') => {
        const count = game.messages.size;
        const opened = await throughDialog(() => sheetEl(hero).querySelector(selector).click(), button);
        checks[`roll:${key}`] = opened && !!(await newMessage(count));
      };
      await sheetRoll('attribute', '.att-roll');
      await sheetRoll('basic', '.basic-roll');
      await sheetRoll('career', '.career-roll');
      await hero.items.find((i) => i.type === 'weapon').update({ 'system.damage.dice': '1d6' });
      await sheetRoll('weaponDamage', '.weapon-roll');
      await hero.createEmbeddedDocuments('Item', [
        { name: 'Smoke armor roll', type: 'armor', system: { protection: { variable: '1d3' } } }
      ]);
      await wait(500);
      const count = game.messages.size;
      sheetEl(hero).querySelector('.armor-roll').click();
      checks['roll:armor'] = !!(await newMessage(count));
    } catch (e) {
      await sectionFailed('rolls', e);
    }

    // Chat cards: the tooltip toggle, and "legendize" on a Mighty Success spends a Hero Point.
    try {
      await hero.update({ 'system.resources.hero_points': 2 });
      let count = game.messages.size;
      // The roll is evaluated after the dialog closes: keep the dice forced until its message exists.
      await withMaxDice(async () => {
        await throughDialog(() => sheetEl(hero).querySelector('.basic-roll').click(), 'roll');
        await newMessage(count);
      });
      const message = game.messages.contents.at(-1);
      const card = await until(
        () => ui.chat.element.querySelector(`[data-message-id="${message.id}"] #legendize`)?.closest('[data-message-id]'),
        5000,
        'legendize button'
      );
      const tooltip = card.querySelector('.taskroll-tt');
      card.querySelector('.taskroll-msg').click();
      checks['chat:tooltipToggle'] = !!(await until(() => getComputedStyle(tooltip).display !== 'none', 3000, 'tooltip shown'));
      count = game.messages.size;
      card.querySelector('#legendize').click();
      await newMessage(count);
      checks['chat:legendizeSpends'] = hero.system.resources.hero_points === 1;
      checks['chat:heroPointMessage'] = game.messages.contents.at(-1).content.includes('roll-mighty-sux');
    } catch (e) {
      await sectionFailed('chat', e);
    }

    // Resource dialogs: lifeblood on a character, frame and shield on a vehicle. The critical field exists only
    // with the useCritical setting, so it is left alone.
    try {
      await throughDialog(() => sheetEl(hero).querySelector('.adj-resource').click(), 'ok', {
        '#regular-dmg': 2,
        '#fatigue-dmg': 1,
        '#lasting-dmg': 1
      });
      checks['resource:lifeblood'] = !!(await until(() => hero.system.resources.lifeblood.regular === 2, 5000, 'lifeblood'));
      const vehicle = actors.vehicle;
      await vehicle.update({ 'system.frame.rank': 6 });
      await wait(500);
      await throughDialog(() => sheetEl(vehicle).querySelector('.adj-frame').click(), 'ok', { '#lasting-dmg': 2 });
      checks['resource:frame'] = !!(await until(() => vehicle.system.frame.lasting === 2, 5000, 'frame'));
      await throughDialog(() => sheetEl(vehicle).querySelector('.adj-shield').click(), 'ok', { '#regular-dmg': 1 });
      checks['resource:shield'] = !!(await until(() => vehicle.system.resources.shield.regular === 1, 5000, 'shield'));
    } catch (e) {
      await sectionFailed('resources', e);
    }

    // The settings menu opens and saves; restoreDefaults has no button (commented out in header.hbs).
    try {
      const Menu = game.settings.menus.get(`${id}.ewhenSettingsMenu`).type;
      const menu = new Menu();
      await menu.render(true);
      await until(() => menu.rendered, 5000, 'settings menu');
      change(menu.element.querySelector('[name="rabbleStrength"]'), 3);
      menu.element.querySelector('button[type="submit"]').click();
      await until(() => !menu.rendered, 5000, 'settings menu closed');
      checks['settings:saves'] = game.settings.get(id, 'allSettings').rabbleStrength === 3;
    } catch (e) {
      await sectionFailed('settings menu', e);
    }

    // Combat across the initiative settings, on a scene that is never activated.
    try {
      scene = await Scene.create({ name: 'Smoke scene', width: 1000, height: 1000 });
      const npcs = ['hero', 'rival', 'tough', 'rabble'];
      const tokens = [];
      for (const [i, key] of npcs.entries()) {
        tokens.push((await actors[key].getTokenDocument({ x: 100 + i * 200, y: 100 })).toObject());
      }
      await scene.createEmbeddedDocuments('Token', tokens);
      const ladder = { rival: 5, tough: 4, rabble: 2 };
      const modes = {
        priority: { priority: true },
        priorityReroll: { priority: true, rerollPerRound: true },
        prioritySingleDie: { priority: true, singleDieInit: true, rerollPerRound: true },
        rolled: { priority: false },
        rolledReroll: { priority: false, rerollPerRound: true },
        rolledSingleDie: { priority: false, singleDieInit: true, rerollPerRound: true }
      };
      for (const [mode, cfg] of Object.entries(modes)) {
        await game.settings.set(id, 'allSettings', { ...settings, singleDieInit: false, rerollPerRound: false, ...cfg });
        const combat = await Combat.create({ scene: scene.id, active: true });
        await combat.createEmbeddedDocuments(
          'Combatant',
          scene.tokens.map((t) => ({ tokenId: t.id, sceneId: scene.id, actorId: t.actorId }))
        );
        const byKey = (key) => combat.combatants.find((c) => c.actorId === actors[key].id);
        const allRolled = () => combat.combatants.every((c) => Number.isFinite(c.initiative));
        if (!cfg.priority) await combat.rollAll();
        // In priority mode startCombat returns at once and calls core startCombat once per combatant, later: wait
        // for every call, or a late one resets the round after nextRound.
        let starts = 0;
        const hook = Hooks.on('combatStart', (c) => c === combat && starts++);
        try {
          await combat.startCombat();
          await until(() => starts >= (cfg.priority ? combat.combatants.size : 1), 5000, `${mode} combatStart`);
          await wait(500);
        } finally {
          Hooks.off('combatStart', hook);
        }
        checks[`combat:${mode}:start`] = !!(await until(() => combat.round === 1 && allRolled(), 5000, `${mode} initiative`));
        if (cfg.priority) {
          checks[`combat:${mode}:npcLadder`] = Object.entries(ladder).every(([k, v]) => byKey(k).initiative === v);
        }
        await combat.nextRound();
        checks[`combat:${mode}:nextRound`] = !!(await until(() => combat.round === 2 && allRolled(), 5000, `${mode} round 2`));
        try {
          await combat.rollInitiative([byKey('hero').id]);
        } catch (e) {
          if (e.message.includes('diceModel is not defined')) known[`combat:${mode}:rerollPC`] = '#11';
          else throw e;
        }
        await combat.delete();
      }
    } catch (e) {
      await sectionFailed('combat', e);
    }
  } finally {
    await game.settings.set(id, 'allSettings', settings);
    for (const d of dialogs()) await d.close();
    for (const c of game.combats.filter((c) => !combatsBefore.has(c.id))) await c.delete();
    await scene?.delete();
    for (const actor of Object.values(actors)) await actor?.delete();
    const created = game.messages.filter((m) => !messagesBefore.has(m.id)).map((m) => m.id);
    await ChatMessage.deleteDocuments(created);
    console.error = origError;
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onError);
  }

  const failed = Object.keys(checks).filter((k) => !checks[k]);
  return { version: game.version, system: game.system.version, failed, known, errors, notes, checks };
};
