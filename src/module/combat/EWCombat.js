/* eslint-disable eqeqeq -- legacy loose comparisons, fix during v14 port */
import { getDiceModel } from '../diceModels.js';
import { SYSTEM_ID } from '../systemId.js';

export class EWCombat extends Combat {

  constructor(...args) {
    super(...args);
  }

  /**
     * @override
     */

  startCombat() {
    // let updateDiffs = new Array();
    if(game.settings.get(SYSTEM_ID, 'allSettings').priority) {
      this.combatants.forEach(combatant => {
        this.convertInitiative(combatant)
          .then((result) => {
            const updateDiffs = new Array();
            const combatant = result[1];
            const adjInit = result[0];
            const diff = {_id:combatant._id, 'initiative':adjInit};
            updateDiffs.push(diff);
            // console.log("Combatant: ", combatant);
            // console.log("Adjinit: ", adjInit);
            // console.log("Update Diffs: ", updateDiffs);
            return updateDiffs;
          })
          .then((updateDiffs) => this.updateEmbeddedDocuments('Combatant', updateDiffs))
          .then(() => super.startCombat());
        // combatant.update({"initiative":adjInit, "data.initiative":adjInit});
      });
    } else {

      super.startCombat();
    }
  }

  /**
     * @override
     * When priority roll is active, Rivals, Rabble, and Toughs don't roll initiative
     */

  rollAll() {

    if (game.settings.get(SYSTEM_ID,'allSettings').priority) {
      return;
    }

    super.rollAll();
  }

  /**
     * @override
     */

  rollNPC() {
    if (game.settings.get(SYSTEM_ID,'allSettings').priority) {
      return;
    }

    super.rollNPC();
  }

  /**
     * @override
     */
  rollInitiative(ids,options){
    if(ids.length == 1){
      // this is rerolling a single person in the list. we want to snuff it if it's a nonPC
      const actor = this.combatants.get(ids[0]).token.actor;
      const isPC = (!actor.system.isRival && !actor.system.isRabble && !actor.system.isTough) ? true : false;
      if(isPC){
        const initAttribute = game.settings.get(SYSTEM_ID, 'allSettings').initAttribute;
        const initCombat = game.settings.get(SYSTEM_ID, 'allSettings').initCombat;
        // eslint-disable-next-line no-undef -- #11
        let initFormula = `${diceModel.numberOfDice + diceModel.baseDie}kh${diceModel.numberOfDice} + ${initAttribute} + ${initCombat}`;

        if(game.settings.get(SYSTEM_ID, 'allSettings').singleDieInit) {
          initFormula = `1d6 + ${initAttribute} + ${initCombat}`;
        }

        super.rollInitiative(ids,{formula:initFormula});
      } else {
        // nope!
      }
    } else {
      super.rollInitiative(ids, options);
    }
  }

  /**
     * @override
     */
  nextRound(){
    super.nextRound();
    if(!game.settings.get(SYSTEM_ID, 'allSettings').rerollPerRound) { return; }
    const rrlist = new Array();

    const diceModel = getDiceModel(game);

    // console.warn("Combatants: ", this.combatants);
    // console.warn("DiceModel: ", diceModel);


    if(game.settings.get(SYSTEM_ID, 'allSettings').priority) {
      this.combatants.forEach(combatant => {
        this.convertInitiative(combatant)
          .then((result) => {
            const updateDiffs = new Array();
            const combatant = result[1];
            const adjInit = result[0];
            const diff = {_id:combatant._id, 'initiative':adjInit};
            updateDiffs.push(diff);
            // console.log("Combatant: ", combatant);
            /* console.log("Adjinit: ", adjInit);
                        console.log("Update Diffs: ", updateDiffs); */
            return updateDiffs;
          })
          .then((updateDiffs) => this.updateEmbeddedDocuments('Combatant', updateDiffs));
      });
    } else {
      // example @combat_attributes.melee.rank, main_attributes.strength.rank; 0 is none selected
      // need to be split apart to parse the
      const initAttribute = game.settings.get(SYSTEM_ID, 'allSettings').initAttribute;
      const initCombat = game.settings.get(SYSTEM_ID, 'allSettings').initCombat;

      for (const c of this.combatants) {
        rrlist.push(c.id);
        /*cibd = c.actor.system.priority_roll.bd;
                cipd = c.actor.system.priority_roll.pd;
                cimd = c.actor.system.priority_roll.md;*/
      }
      // let tInitDiceMods = cibd + cipd + cimd;

      let initFormula = `${diceModel.numberOfDice + diceModel.baseDie}kh${diceModel.numberOfDice} + ${initAttribute} + ${initCombat}`;

      if(game.settings.get(SYSTEM_ID, 'allSettings').singleDieInit) {
        initFormula = `1d6 + ${initAttribute} + ${initCombat}`;
      }
      // console.warn("RRlist and initformula: ", rrlist, initFormula);
      this.rollInitiative(rrlist, {formula:initFormula});
    }

  }

  /**
     * Converts initiative from rolled initiative to Priority Ladder position
     * @param {Combatant} com - combatant object drawn from the current combat
     */
  async convertInitiative(com, _init) {

    if(game.settings.get(SYSTEM_ID, 'allSettings').priority === false) { return; }

    const diceModel = getDiceModel(game);
    // console.warn("DiceModel: ", diceModel);
    let adjInit = 0;
    let isPC;
    // console.log("Combatant in convertInit: ", com.actor.name);

    // let actorId = com.actorId;
    const actor = com.token.actor;

    // console.warn("Actor from Combatant Information: ", actor);
    // get initiative expression mods
    const initAttribute = game.settings.get(SYSTEM_ID, 'allSettings').initAttribute;
    const initCombat = game.settings.get(SYSTEM_ID, 'allSettings').initCombat;

    // couple dummy variables for building the initiative expression below
    let iaVal = 0;
    let icVal = 0;
    // get the actual values to insert into the roll expression, since they don't appear to interpret the macro shorthand
    // example @combat_attributes.melee.rank, main_attributes.strength.rank; 0 is none selected
    // kludgy string fiddling to get the actual name; a smarter person would have solved this through elegant redesign. I am not that person.

    if (initAttribute === '0') {
      // do nothing; the values will just be zero
    } else {
      const iaString = initAttribute.split('.')[1];
      // console.log("init attribute: ", iaString);
      iaVal = actor.system.main_attributes[iaString].rank;
      // console.log("init att val: ", iaVal);
    }

    if (initCombat === '0') {
      // do nothing
    } else {
      const icString = initCombat.split('.')[1];
      // console.log("init com: ", icString);
      icVal = actor.system.combat_attributes[icString].rank;
      // console.log("init com val: ", actor, actor.system.combat_attributes[icString].rank);
    }





    const actorInitMods = actor.system.priority_roll.bd + actor.system.priority_roll.pd + actor.system.priority_roll.miscMod;
    let initExpr = `${(actorInitMods + diceModel.numberOfDice) + diceModel.baseDie}kh${diceModel.numberOfDice} + ${iaVal} + ${icVal}`;
    if(game.settings.get(SYSTEM_ID, 'allSettings').singleDieInit) {
      initExpr = `1d6 + ${iaVal} + ${icVal}`;
    }
    //console.warn("Init Expression: ", initExpr);
    const initiative = await new Roll(initExpr).evaluate();
    const initRoll = initiative.total;
    //console.log("INitExpr: ", initExpr);
    // console.log("InitRoll: ", initRoll);
    const isRival = actor.system.isRival;
    const isTough = actor.system.isTough;
    const isRabble = actor.system.isRabble;

    if(!isRival && !isTough && !isRabble) { isPC = true; } else { isPC = false; }

    const mnd = actor.getAttribute('mind').rank;
    const ini = actor.getAttribute('initiative').rank;
    const diceOnly = initRoll - mnd - ini;

    if(!isPC){
      // todo - work on Rivals with "Diabolical Plan" feat;
      if (isRival) { adjInit = 5; }
      if (isTough) { adjInit = 4; }
      if (isRabble) { adjInit = 2; }

    }

    //  // console.log(name, " isPC: ", isPC);;

    /* console.log("Dice Model (target): ", diceModel.tn);
      console.log("Dice Model (success): ", diceModel.success);
      console.log("Dice Model (failure): ", diceModel.failure); */

    if (isPC) {
      if(diceOnly >= diceModel.success) {
        // console.log("mighty success; initiative = 8");
        adjInit = 8;
      } else if (initRoll >= diceModel.tn && diceOnly < diceModel.success && diceOnly > diceModel.failure) {
        // console.log("regular success; initiative = 6");
        adjInit = 6;
      } else if (initRoll < diceModel.tn && diceOnly < diceModel.success && diceOnly > diceModel.failure) {
        // console.log("regular failure; initiative = 3");
        adjInit = 3;
      } else if (diceOnly <= diceModel.failure) {
        // console.log("calamitous failure, initiative = 1");
        adjInit = 1;
      }
    }

    //   console.log("Adj Init: ", adjInit);
    const returnVal = [adjInit, com];

    return returnVal;

  }

}
