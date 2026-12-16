/* eslint-disable eqeqeq -- legacy loose comparisons, fix during v14 port */
// Imports

import '../styles/ewhen.css';

import { preloadHandlebarsTemplates } from './templates.js';
import { EW } from './config.js';
import { EWActor } from './actor/EWActor.js';
import { EWCombat } from './combat/EWCombat.js';
import EWItemSheet from './sheets/item/EWItemSheet.js';
import EWActorSheet from './sheets/actor/EWActorSheet.js';
import { registerSettings } from './settings.js';
import { EWMessageHelper } from './interaction/EWMessageHelper.js';
import { EWDialogHelper } from './interaction/EWDialogHelper.js';
import { SYSTEM_ID } from './systemId.js';
import { copySettingsFromOldNamespace } from './migrations/settingsNamespace.js';
import { worldSettingsStore } from './migrations/worldSettingsStore.js';



Hooks.once('init', () => {
  console.log('ewhen | Initializing Everywhen System');

  CONFIG.ewhen = EW;

  // Add namespace in global

  game.EW = {
    EWActor,
    EWActorSheet,
    EWItemSheet,
    EWCombat,
    EWMessageHelper,
    EWDialogHelper,
    registerSettings
  };


  // Unregister core sheets
  Actors.unregisterSheet('core', ActorSheet);
  Items.unregisterSheet('core', ItemSheet);

  // Register System sheets
  Actors.registerSheet(SYSTEM_ID, EWActorSheet, { types:['character', 'vehicle'], makeDefault:true });

  Items.registerSheet(SYSTEM_ID, EWItemSheet, {types: ['career', 'trait', 'power', 'armor', 'weapon', 'equipment'], makeDefault:true });

  // CONFIG.debug.hooks = true;

  CONFIG.Actor.documentClass = EWActor;
  CONFIG.Combat.documentClass = EWCombat;


  // Register system settings
  registerSettings();
  // migrate old System settings




  // initiative value investigation



  // set linked attributes for combat

  if ('combatLinks' in game.system) {
    // leave it be
  } else {
    game.system.combatLinks = {
      melee:'agility',
      ranged:'agility',
      defense:'agility',
      initiative:'mind'
    };
  }

  // Register partials templates
  preloadHandlebarsTemplates();

  // Register handlebar helpers
  Handlebars.registerHelper('ife', function(arg1, arg2, options) {
    return (arg1 == arg2) ? options.fn(this) : options.inverse(this);
  });

  Handlebars.registerHelper('times', function(n, content) {
    let result = '';
    if (n==0 || n == null) return;
    for (let i = 0; i < n; i++) {
      result += content.fn(i);
    }

    return result;

  });

  //uppercases; needs work
  Handlebars.registerHelper('proper', function(content) {

    const result = content[0].toUpperCase() + content.substring(1);

    return result;

  });

  Handlebars.registerHelper('minus', function(arg1, arg2) {
    const result = arg1 - arg2;

    return result;
  });

  Handlebars.registerHelper('render', function(arg1){

    return new Handlebars.SafeString(arg1);
  });

  // Checks whether a game setting is active
  Handlebars.registerHelper('setting', function(arg){
    // console.warn("Passed Setting Name: ", arg);
    if (arg == '' || arg == 'non' || arg == undefined) { return ; }
    return game.settings.get(SYSTEM_ID, 'allSettings')[arg];
  });


  Handlebars.registerHelper('concat', function(...args){
    let result = '';
    for (const a of args) {
      result += a;
    }

    return result;
  });

  Handlebars.registerHelper('getCustomName', function(a) {
    if (a == 'none' || a == 'None' || a == '') { return; }
    let result = 'Name';
    const truncA = a.substring(0,3);
    result = truncA+result;
    // console.warn("Custom Name", result);
    return result;
  });

  Handlebars.registerHelper('and', function(a, b){
    return (a && b);
  });

  Handlebars.registerHelper('or', function(a, b){
    return (a || b);
  });
});

Hooks.once('ready', async () => {
  // A world moved from the original Everywhen system keeps its settings under the old namespace: copy them first,
  // so the migrations below also bring them up to date.
  await copySettingsFromOldNamespace({
    isGM: game.user.isGM,
    store: worldSettingsStore(game.settings),
    notify: () => ui.notifications.info(game.i18n.localize('EW.SETTINGS.migratedFromEverywhen'))
  });

  const settings = game.settings.get(SYSTEM_ID,'allSettings');

  // migrate from 1.1.0
  if(!Object.hasOwn(settings, 'creditName') && !Object.hasOwn(settings, 'currencyName')){
    settings.creditName = 'credit';
    settings.currencyName = 'currency';
    game.settings.set(SYSTEM_ID,'allSettings',settings);
  }


  // migrate from pre-1.1.0

  if (game.settings.settings.has(`${SYSTEM_ID}.diceType`)) {
    console.log('Migrating Everywhen Settings...');
    const migrate = {
      diceType : game.settings.get(SYSTEM_ID,'diceType'),
      singleDieInit : game.settings.get(SYSTEM_ID,'singleDieInit'),
      initAttribute : game.settings.get(SYSTEM_ID,'initAttribute'),
      initCombat : game.settings.get(SYSTEM_ID, 'initCombat'),
      priority : game.settings.get(SYSTEM_ID, 'priority'),
      rerollPerRound : game.settings.get(SYSTEM_ID, 'rerollPerRound'),
      meleeLink : game.settings.get(SYSTEM_ID, 'meleeLink'),
      rangedLink : game.settings.get(SYSTEM_ID, 'rangedLink'),
      defenseLink : game.settings.get(SYSTEM_ID, 'defenseLink'),
      useResolve : game.settings.get(SYSTEM_ID, 'useResolve'),
      useCritical : game.settings.get(SYSTEM_ID, 'useCritical'),
      useArcana : game.settings.get(SYSTEM_ID, 'useArcana'),
      useFaith : game.settings.get(SYSTEM_ID, 'useFaith'),
      usePsionics : game.settings.get(SYSTEM_ID, 'usePsionics'),
      useScale : game.settings.get(SYSTEM_ID, 'useScale'),
      useCredit : game.settings.get(SYSTEM_ID, 'useCredit'),
      rabbleStrength : game.settings.get(SYSTEM_ID, 'rabbleStrength'),
      strName : game.settings.get(SYSTEM_ID, 'strName'),
      agiName : game.settings.get(SYSTEM_ID, 'agiName'),
      minName : game.settings.get(SYSTEM_ID, 'minName'),
      appName : game.settings.get(SYSTEM_ID, 'appName'),
      melName : game.settings.get(SYSTEM_ID, 'melName'),
      ranName : game.settings.get(SYSTEM_ID, 'ranName'),
      defName : game.settings.get(SYSTEM_ID, 'defName'),
      iniName : game.settings.get(SYSTEM_ID, 'iniName'),
      lbdName : game.i18n.localize('EW.attribute.resource.lifeblood'),
      resName : game.i18n.localize('EW.attribute.resource.resolve'),
      critName : game.i18n.localize('EW.attribute.resource.critical'),
      faithName : game.i18n.localize('EW.attribute.resource.faith'),
      arcanaName : game.i18n.localize('EW.attribute.resource.arcana'),
      psionicsName : game.i18n.localize('EW.attribute.resource.psionics'),
      heroName : game.i18n.localize('EW.attribute.resource.hero'),
      creditName : game.i18n.localize('EW.game_term.creditval'),
      currencyName : game.i18n.localize('EW.game_term.currency')
    };
    game.settings.set(SYSTEM_ID, 'allSettings', migrate);
  }

});

/**
 * Item Hooks - update, delete, make sure to adjust stats
 * for armor and so forth, initiative.
 *
 * Todo - consolidate and move to method(s) in EWActor?
 */

Hooks.on('updateItem', function(item, changed, _options, userId){

  // The hook runs on every client: only the one that made the change updates the actor.
  const actor = item.parent;
  if (userId !== game.user.id || !actor) { return; }

  const ma = ['strength', 'agility', 'mind', 'appeal'];
  const ca = ['melee', 'ranged', 'defense', 'initiative'];

  if(item.type == 'armor' && foundry.utils.hasProperty(changed, 'system.equipped')) {

    const armData = item.system;
    const actorData = foundry.utils.duplicate(actor.system);
    const equipped = armData.equipped;
    const fixed = armData.protection.fixed;
    const isAccessory = armData.accessory;
    const bAttrib = armData.bonus.to;
    const bVal = armData.bonus.amount;
    const pAttrib = armData.penalty.to;
    const pVal = armData.penalty.amount;


    console.log('actor data', actorData);
    console.log('bAttrib / val: ', bAttrib, bVal);
    console.log('pAttrib / val: ', pAttrib, pVal);

    if(equipped) {

      if(bAttrib != 'none' && ma.includes(bAttrib)) {
        actorData.main_attributes[bAttrib].rank += bVal;
      } else if (bAttrib != 'none' && ca.includes(bAttrib)) {
        actorData.combat_attributes[bAttrib].rank += bVal;
      }
      if(pAttrib != 'none' && ma.includes(pAttrib)) {
        actorData.main_attributes[pAttrib].rank -= pVal;
      } else if (pAttrib != 'none' && ca.includes(pAttrib)) {
        actorData.combat_attributes[pAttrib].rank -= pVal;
      }
      if(isAccessory){
        actorData.armorbonus += fixed;
        console.log('Actor armor bonus: ', actorData.armorbonus);
      }
    }
    if(!equipped) {

      if(bAttrib != 'none' && ma.includes(bAttrib)) {
        actorData.main_attributes[bAttrib].rank -= bVal;
      } else if (bAttrib != 'none' && ca.includes(bAttrib)) {
        actorData.combat_attributes[bAttrib].rank -= bVal;
      }
      if(pAttrib != 'none' && ma.includes(pAttrib)) {
        actorData.main_attributes[pAttrib].rank += pVal;
      } else if (pAttrib != 'none' && ca.includes(pAttrib)) {
        actorData.combat_attributes[pAttrib].rank += pVal;
      }
      if(isAccessory) {
        actorData.armorbonus = Math.max(0, actorData.armorbonus - fixed);
        console.log('Actor armor bonus: ', actorData.armorbonus);
      }
    }

    actor.update({ 'system': actorData});

  }

});



// the item actually vanishes from the inventory

Hooks.on('deleteItem', function(item, _options, userId){

  // The hook runs on every client: only the one that deleted the item updates the actor.
  const actor = item.parent;
  if (userId !== game.user.id || !actor) { return; }

  const ma = ['strength', 'agility', 'mind', 'appeal'];
  const ca = ['melee', 'ranged', 'defense', 'initiative'];

  const type = item.type;



  if (type == 'armor') {

    const armData = item.system;
    const actorData = foundry.utils.duplicate(actor.system);
    const equipped = armData.equipped;
    const fixed = armData.protection.fixed;
    const isAccessory = armData.accessory;
    const bAttrib = armData.bonus.to;
    const bVal = armData.bonus.amount;
    const pAttrib = armData.penalty.to;
    const pVal = armData.penalty.amount;

    console.log('actor data', actorData);
    console.log('bAttrib / val: ', bAttrib, bVal);
    console.log('pAttrib / val: ', pAttrib, pVal);

    if(equipped) {
      if(bAttrib != 'none' && ma.includes(bAttrib)) {
        actorData.main_attributes[bAttrib].rank -= bVal;
      } else if (bAttrib != 'none' && ca.includes(bAttrib)) {
        actorData.combat_attributes[bAttrib].rank -= bVal;
      }
      if(pAttrib != 'none' && ma.includes(pAttrib)) {
        actorData.main_attributes[pAttrib].rank += pVal;
      } else if (pAttrib != 'none' && ca.includes(pAttrib)) {
        actorData.combat_attributes[pAttrib].rank += pVal;
      }
      if(isAccessory){
        actorData.armorbonus = Math.max(0, actorData.armorbonus - fixed);
      }
    }

    actor.update({ 'system': actorData});
  }
});

/**
 * Chat Display Hooks
 */

// Add the necessary tooltip toggles

Hooks.on('renderChatMessage', (app, html) => {

  html.on('click', '.taskroll-msg', event => {
    event.preventDefault();
    // NOTE: This depends on the exact card template HTML structure.
    $(event.currentTarget).siblings('.taskroll-tt').slideToggle('fast');
  });

  html.on('click', '.taskroll-info', event => {
    event.preventDefault();
    // NOTE: This depends on the exact card template HTML structure.
    $(event.currentTarget).siblings('.taskroll-tt').slideToggle('fast');
  });

  html.on('click', '#legendize', event => {
    event.preventDefault();

    const element = event.currentTarget;

    const actorId = element.dataset.actorId;

    const actor = game.actors.get(actorId);


    if(!actor.system.isRival && !actor.system.isRabble && !actor.system.isTough) {
      actor.spendHeroPoint();
    }
  });

});

/**
 * Initiative / Combat Hooks
 */

// Convert initiative to Everywhen Priority "ladder" if setting active
Hooks.on('preUpdateCombatant', function(combatant, changed, _diff) {


  if(game.settings.get(SYSTEM_ID, 'allSettings').priority) { return; }

  if (!('initiative' in changed)) { return; }

});

/**
 * Combat hook - maybe for future work


Hooks.on('getCombatTrackerEntryContext', (tracker, options) => {

    //options.splice(2,1);
});
 */

/**
 * Actor / Token Hooks
 */

Hooks.on('updateToken', function(token, _changed, _diff){

  console.log('Also Updating Token: ', token.name, token._id);

});

/** DEPRECATED - Not necessary and breaks custom item icons
Hooks.on('preCreateItem', function(item, data) {
    //console.warn("first argument: ", item, "second arg", data);
    //console.warn("item type: ", item.type);
    if (item.type == "weapon") {
         item._source.img = "icons/svg/sword.svg";
     } else if (item.type == "armor") {
        item._source.img = "icons/svg/shield.svg";
     } else if (item.type == "trait") {
        item._source.img = "icons/svg/dice-target.svg";
     } else if (item.type == "career") {
        item._source.img = "icons/svg/book.svg";
     } else if (item.type == "equipment") {
        item._source.img = "icons/svg/chest.svg";
     } else if (item.type == "power") {
        item._source.img = "icons/svg/daze.svg";
     }

 });

 // remove this? shouldn't revert
 Hooks.on('preCreateOwnedItem', function(item, data) {
   //console.warn("enter precreateowneditem hook");
    //console.warn("first argument: ", item, "second arg", data);
    if (item.type == "weapon") {
        item._source.img = "icons/svg/sword.svg";
    } else if (item.type == "armor") {
       item._source.img = "icons/svg/shield.svg";
    } else if (item.type == "trait") {
       item._source.img = "icons/svg/dice-target.svg";
    } else if (item.type == "career") {
       item._source.img = "icons/svg/book.svg";
    } else if (item.type == "equipment") {
       item._source.img = "icons/svg/chest.svg";
    } else if (item.type == "power") {
       item._source.img = "icons/svg/daze.svg";
    }
 }); */

