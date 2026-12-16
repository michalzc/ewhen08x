/* eslint-disable eqeqeq -- legacy loose comparisons, fix during v14 port */
import { EWRoll } from '../roll/EWRoll.js';
import { EWDialogHelper } from '../interaction/EWDialogHelper.js';
import { getDiceModel } from '../diceModels.js';
import { SYSTEM_ID, templatePath } from '../systemId.js';

export class EWActor extends Actor {

  mainAttributes = {
    STRENGTH: 'strength',
    AGILITY: 'agility',
    MIND: 'mind',
    APPEAL: 'appeal',
  };

  combatAttributes = {
    MELEE: 'melee',
    RANGED: 'ranged',
    DEFENSE: 'defense',
    INITIATIVE: 'initiative'
  };


  /**
   * @override
   */

  prepareBaseData(){
    super.prepareBaseData();

    const actorData = this.system; // actorData is "actor.data.data"

    //console.warn("Actor Object: ", this);
    if (this.type === 'character') {
      this._prepareCharacterData(actorData);
    } else if (this.type === 'vehicle') {
      this._prepareVehicleData(actorData);
    }
  }

  /**
    * @param actorData {EWActor} - this EWActor object's system-specific data
    */
  _prepareCharacterData(actorData) {
    super.prepareDerivedData();

    const data = actorData;
    // console.warn("PrepareCharacterData data object: ", data);

    const str = data.main_attributes.strength.rank;
    const mnd = data.main_attributes.mind.rank;
    const mlf = data.resources.lifeblood.misc_lfb;
    const mre = data.resources.resolve.misc_res;

    // Initialize derived traits - lifeblood and resolve
    // but not for rabble or toughs!
    // console.warn("Rabble? ", data.isRabble, " Tough? ", data.isTough);
    if (!data.isRabble && !data.isTough){
      foundry.utils.setProperty(actorData, 'resources.lifeblood.max', Number(str) + 10 + mlf);
      foundry.utils.setProperty(actorData, 'resources.resolve.max', Number(mnd) + 10 + mre);
    }

    if (data.isRabble) {
      foundry.utils.setProperty(actorData, 'resources.lifeblood.max', game.settings.get(SYSTEM_ID, 'allSettings').rabbleStrength);
      foundry.utils.setProperty(actorData, 'resources.resolve.max', game.settings.get(SYSTEM_ID, 'allSettings').rabbleStrength);
    }

    if (data.isTough) {
      foundry.utils.setProperty(actorData, 'resources.lifeblood.max', Number(str)+5);
      foundry.utils.setProperty(actorData, 'resources.resolve.max', Number(mnd)+5);
    }

    const totalLbd = data.resources.lifeblood.regular + data.resources.lifeblood.lasting + data.resources.lifeblood.fatigue;
    const totalRsd = data.resources.resolve.regular + data.resources.resolve.lasting + data.resources.resolve.fatigue;

    foundry.utils.setProperty(actorData, 'resources.lifeblood.value', Math.max(0, data.resources.lifeblood.max - totalLbd));

    foundry.utils.setProperty(actorData, 'resources.resolve.value', Math.max(0, data.resources.resolve.max - totalRsd));

    // Calculate priority roll expression based on base info and misc BD/PD bonuses

    foundry.utils.setProperty(actorData, 'system.priority_roll', this.setPriorityRoll());
  }

  _prepareVehicleData(actorData) {
    // Stub
    super.prepareDerivedData();
    const data = actorData;
    // console.warn("vehicle data", data);

    const frame = data.frame.rank;
    const lasting = data.frame.lasting;
    const shieldDmg = data.resources.shield.lasting + data.resources.shield.regular + data.resources.shield.fatigue;

    foundry.utils.setProperty(actorData, 'frame.max', Math.max(5, frame));
    foundry.utils.setProperty(actorData, 'frame.value', Math.max(0, data.frame.max - lasting));
    foundry.utils.setProperty(actorData, 'resources.shield.max', Math.max(5, frame));
    foundry.utils.setProperty(actorData, 'resources.shield.value', Math.max(0, data.resources.shield.max - shieldDmg));
  }

  /**
     * Calculate the roll formula for priority rolls based on various character bonuses
     */
  setPriorityRoll() {
    const diceModel = getDiceModel(game);
    const priority = foundry.utils.duplicate(this.system.priority_roll);
    const netExtraDice = priority.bd - priority.pd;
    let numberOfDice = diceModel.numberOfDice;
    let baseDie = diceModel.baseDie;

    // If using H+I or BoL compatible initiative - uses just a single D6
    if(game.settings.get(SYSTEM_ID, 'allSettings').singleDieInit) {
      numberOfDice = 1;
      baseDie = 'd6';
    }

    const newSuffix = netExtraDice < 0 ? `kl${numberOfDice}` : `kh${numberOfDice}`;
    // console.warn("net extra dice: ", netExtraDice);

    const finalFormula = (Number(numberOfDice) + Math.abs(netExtraDice)) + baseDie + newSuffix + '+' + priority.miscMod;

    priority.expression = finalFormula;

    // console.warn("Priority Final Expression: ", finalFormula);

    return priority;

  }
  /**
    * Generate a basic Everywhen dice roll
    * Could be refactored out to its own class eventually
    * it's here for easy access to attributes
    */

  basicRoll() {
    const pri = foundry.utils.duplicate(this.system.main_attributes);
    const com = foundry.utils.duplicate(this.system.combat_attributes);
    const car = this.items.filter(function(item) {return item.type == 'career';});

    const priSelect = {
      'strength':game.settings.get(SYSTEM_ID,'allSettings').strName,
      'agility':game.settings.get(SYSTEM_ID, 'allSettings').agiName,
      'mind':game.settings.get(SYSTEM_ID, 'allSettings').minName,
      'appeal':game.settings.get(SYSTEM_ID, 'allSettings').appName
    };

    const comSelect = {
      'none':'-',
      'melee':game.settings.get(SYSTEM_ID,'allSettings').melName,
      'ranged':game.settings.get(SYSTEM_ID,'allSettings').ranName,
      'defense':game.settings.get(SYSTEM_ID, 'allSettings').defName,
      'initiative':game.settings.get(SYSTEM_ID,'allSettings').iniName
    };

    console.log('Primary Attributes constant: ', pri);
    console.log('Primary select: ', priSelect);
    console.log('Careers: ', car);
    const maPicked = 'strength';
    const caPicked = 'melee';



    const dialogData = {
      primary: pri,
      priSelect: priSelect,
      combat: com,
      comSelect: comSelect,
      careers: car,
      maPicked: maPicked,
      caPicked: caPicked,
      attr: '',
      attr2: '',
      isCombat: false,
      actor:this,
      item:{},
      config:CONFIG.ewhen
    };

    console.log('Dialog Data: ', dialogData);
    EWDialogHelper.generateRollDialog(CONFIG.ewhen.DIALOG_TYPE.TASK, dialogData);

  }

  /**
    * @param res {String} - the name of the resource being updated (lifeblood or resolve)
    */
  updateResource(res, html) {
    const resData = foundry.utils.deepClone(this.system.resources[res]);
    // console.warn("Actor Pre: ", this);
    // console.warn("ResData Pre: ", resData);

    const type = this.type;
    let totalDmg;

    if (type == 'character') {

      const fatDmg = Number(html.find('#fatigue-dmg').val());
      const regDmg = Number(html.find('#regular-dmg').val());
      const lastDmg = Number(html.find('#lasting-dmg').val());
      const critDmg = Number(html.find('#crit-dmg').val());

      resData.regular = regDmg;
      resData.fatigue = fatDmg;
      resData.lasting = lastDmg;
      resData.critical = Math.min(critDmg, 5);
      totalDmg = regDmg + fatDmg + lastDmg;
      const currentLb = resData.max - totalDmg;
      resData.value = currentLb;


      // console.warn("Resdata post: ", resData);
      // console.warn("Total Damage: ", totalDmg);

      if(totalDmg > resData.max) {
        ui.notifications.error(game.i18n.localize('EW.warnings.damageoverrun'));
      } else {

        const field = `system.resources.${res}`;
        console.warn(field);
        this.update({[field]: resData});
        // foundry.utils.setProperty(this, `data.data.resources.${res}`, resData);
        // this.sheet.render(true);
      }

    } else {

      ui.notifications.warn('Not a character');
      return;

    }


    // console.log("ResData after math (current,reg,fat,last): ", resData.current, resData.regular, resData.fatigue, resData.lasting);

  }

  updateFrame(html) {
    // console.warn("Called UpdateFrame");
    // const actorData = foundry.utils.duplicate(this.data);
    const resData = foundry.utils.deepClone(this.system.frame);



    const lastDmg = Number(html.find('#lasting-dmg').val());
    const critDmg = Number(html.find('#crit-dmg').val());

    resData.lasting = lastDmg;
    resData.critical = Math.min(critDmg, 5);
    const totalDmg = lastDmg;
    const currentLb = resData.max - totalDmg;
    resData.value = currentLb;

    if(totalDmg > resData.max) {
      ui.notifications.error(game.i18n.localize('EW.warnings.damageoverrun'));
    } else {
      this.update({ 'system.frame': resData });

    }

  }

  updateShield(html) {
    // console.warn("Called UpdateShields");

    const resData = foundry.utils.deepClone(this.system.resources.shield);

    const fatDmg = Number(html.find('#fatigue-dmg').val());
    const regDmg = Number(html.find('#regular-dmg').val());
    const lastDmg = Number(html.find('#lasting-dmg').val());


    resData.regular = regDmg;
    resData.fatigue = fatDmg;
    resData.lasting = lastDmg;

    const totalDmg = regDmg + fatDmg + lastDmg;
    const currentLb = resData.max - totalDmg;
    resData.value = currentLb;

    if(totalDmg > resData.max) {
      ui.notifications.error(game.i18n.localize('EW.warnings.damageoverrun'));
    } else {


      //  console.log("Actor Data post-update: ", actorData);

      this.update({ 'system.resources.shield' : resData} );

    }

  }

  /**
    * @param attr {String} - the main attribute in the roll (e.g., "strength")
    * @param attr2 {String} - the combat attribute (e.g., "melee")
    * @param isCombat {Boolean} - if the player clicked on the combat attribute
    *                             then assume this is a combat roll; isCombat = true
    * @optStr {String} - the id of an associated item used, or "" if none
    */

  rollAttribute(maPicked, caPicked, isCombat, optStr){

    const ma = foundry.utils.duplicate(this.system.main_attributes);
    const ca = foundry.utils.duplicate(this.system.combat_attributes);
    const cr = foundry.utils.duplicate(this.items.filter(function(item) {return item.type == 'career';}));

    const priSelect = {
      'strength':game.settings.get(SYSTEM_ID,'allSettings').strName,
      'agility':game.settings.get(SYSTEM_ID, 'allSettings').agiName,
      'mind':game.settings.get(SYSTEM_ID, 'allSettings').minName,
      'appeal':game.settings.get(SYSTEM_ID, 'allSettings').appName
    };

    const comSelect = {
      'none':'-',
      'melee':game.settings.get(SYSTEM_ID,'allSettings').melName,
      'ranged':game.settings.get(SYSTEM_ID,'allSettings').ranName,
      'defense':game.settings.get(SYSTEM_ID, 'allSettings').defName,
      'initiative':game.settings.get(SYSTEM_ID,'allSettings').iniName
    };

    let item;
    let itemImg = '';
    let itemName = '';
    let isWeapon = false;

    if(optStr != '') {
      item = this.actor.items.get(optStr);
      itemImg = item.img;
      itemName = item.name;
      isWeapon = true;
    }

    const dialogData = {
      primary: ma,
      priSelect: priSelect,
      combat: ca,
      comSelect: comSelect,
      careers: cr,
      maPicked: maPicked,
      caPicked: caPicked,
      attr: '',
      attr2: '',
      isCombat: isCombat,
      isWeapon: isWeapon,
      itemImg: itemImg,
      itemName: itemName,
      item: {},
      actor:this,
      config:CONFIG.ewhen

    };

    console.log('DialogData (EWActor.rollAttribute): ', dialogData);

    EWDialogHelper.generateRollDialog(CONFIG.ewhen.DIALOG_TYPE.TASK, dialogData);


  }

  rollCareer(career) {
    const cr = foundry.utils.duplicate(this.items.filter(function(item) {return item.type == 'career';}));
    const ma = foundry.utils.duplicate(this.system.main_attributes);
    const ca = foundry.utils.duplicate(this.system.combat_attributes);

    const priSelect = {
      'strength':game.settings.get(SYSTEM_ID,'allSettings').strName,
      'agility':game.settings.get(SYSTEM_ID, 'allSettings').agiName,
      'mind':game.settings.get(SYSTEM_ID, 'allSettings').minName,
      'appeal':game.settings.get(SYSTEM_ID, 'allSettings').appName
    };

    const comSelect = {
      'none':'-',
      'melee':game.settings.get(SYSTEM_ID,'allSettings').melName,
      'ranged':game.settings.get(SYSTEM_ID,'allSettings').ranName,
      'defense':game.settings.get(SYSTEM_ID, 'allSettings').defName,
      'initiative':game.settings.get(SYSTEM_ID,'allSettings').iniName
    };

    const dialogData = {

      primary:ma,
      priSelect:priSelect,
      combat:ca,
      comSelect:comSelect,
      careers:cr,
      maPicked:'strength',
      caPicked:'none',
      attr:'',
      attr2:'',
      isCombat:false,
      isWeapon:false,
      itemImg:'',
      itemName:career.name,
      item:career,
      actor:this,
      config:CONFIG.ewhen
    };

    EWDialogHelper.generateRollDialog(CONFIG.ewhen.DIALOG_TYPE.TASK, dialogData);


  }

  /**
    * @param weapon {Item} - the Item object for the weapon in use
    */
  rollWeaponDamage(weapon) {

    const weaponData = weapon.system;

    let attRank;



    const weaponDamage = weaponData.damage;
    const wName = weapon.name;
    const wImg = weapon.img;
    const range = weaponData.range;

    const baseExpr = weaponDamage.dice;
    const addAttr = weaponDamage.add_attribute;
    const half = weaponDamage.half_attribute;
    const miscMod = weaponDamage.mod;

    // console.warn("Added Attribute: ", addAttr);

    if (addAttr != 'none') {
      attRank = this.system.main_attributes[addAttr].rank;
    } else {
      attRank = 0;
    }

    // console.warn("Added Rank: ", attRank);

    const attMod = half ? Math.floor(attRank/2) : attRank;

    const finalExpr = baseExpr + '+' + attMod + '+' + miscMod;

    // console.warn("Final Attmod: ", attMod, baseExpr, finalExpr);

    const dialogData = {
      wname: wName,
      wimg: wImg,
      range: range,
      baseExpr: baseExpr,
      attName: addAttr,
      half:half,
      attMod: attMod,
      miscMod: miscMod,
      finalExpr: finalExpr,
      item:weapon,
      actor:this,
      config:CONFIG.ewhen
    };

    EWDialogHelper.generateRollDialog(CONFIG.ewhen.DIALOG_TYPE.DAMAGE, dialogData);


  }

  /**
     * @param armor - the armor object being rolled
     */
  rollArmor(armor) {

    const armorData = armor.system;

    //Bail out if it's a shield or helmet; those don't get rolled
    if(armorData.accessory) return;

    const rData = {
      html: '',
      actor:this,
      isDamage:false,
      item: armor
    };

    const armorRoll = new EWRoll(rData);
    console.warn('Armor Roll: ', armorRoll);
    armorRoll.rollDice().then(() =>
    {
      armorRoll.rollObj.getTooltip().then((tt) => armorRoll.createArmorMessage(tt, false));
    });



  }

  /**
     * Adjusts current lifeblood to match the maximum lifeblood, so it's rendered correctly on the sheet
     * @param {String} res - the resource being changed
     */
  adjustResource(res) {
    const data = this.system;

    if (res == 'frame') {
      const dmgSum = data.frame.lasting;
      const adjustedResource = data.frame.max - dmgSum;
      foundry.utils.setProperty(this, 'system.frame.value', adjustedResource);

    } else {
      const dmgSum = data.resources[res].regular + data.resources[res].lasting + data.resources[res].fatigue;

      // console.log("DmgSum: ", dmgSum);
      // console.log("Max: ", data.resources[res].max);
      // console.log("Value: ", data.resources[res].value);

      const adjustedResource = data.resources[res].max - dmgSum;


      // console.log("Value after: ", adjustedResource);

      this.system.resources[res].value = adjustedResource;
      // console.log("Actor updated or not? ", this);

      foundry.utils.setProperty(this, `system.resources.${res}.value`, adjustedResource);
    }
  }

  spendHeroPoint() {
    const hp = this.system.resources.hero_points;
    if(hp == 0) { ui.notifications.error(game.i18n.localize('EW.warnings.noHeroPoints')); return; }
    const newHp= Math.max(0, hp - 1);
    // console.log("HP / NewHP: ", hp, newHp);
    this.update({'system.resources.hero_points': newHp});

    const chatData = {
      actor:this.name
    };

    renderTemplate(templatePath('roll/EWHeroPoint.hbs'), chatData).then((msg)=>{
      ChatMessage.create({
        user: game.user._id,
        type:CONST.CHAT_MESSAGE_STYLES.ROLL,
        speaker: ChatMessage.getSpeaker(),
        content: msg
      });



    });

  }

  /**
     * Handles updating or removing modifiers derived from traits; considering whether this should not
     * just be manual even for initiative
     *
     * @param {Item} item - the trait being handled
     * @param {String} action - whether to update (overwrite) or remove the modifier - this is where it's tricky
     */

  applyRemoveTraitModifier (item, _action) {

    if(item.type == 'trait') {
      const diceModel = getDiceModel(game);

      const type = item.type;
      const pmod = item.system.priority_dieMod;
      const adata = foundry.utils.duplicate(this.system.priority_roll);


      if(pmod == 'bonus') {
        // expression is: 3d6kh2 for 2d6, 3d12kh2 for 2d12, 4d6kh3 for 3d6
        adata.expression = `${diceModel.numberOfDice + 1}${diceModel.baseDie}kh${diceModel.numberOfDice}`;
      } else if (type == 'trait' && pmod == 'penalty') {
        adata.expression = `${diceModel.numberOfDice + 1}${diceModel.baseDie}kl${diceModel.numberOfDice}`;
      }

      // eslint-disable-next-line no-undef -- #9
      actor.update({ 'system.priority_roll': adata});
    }

  }

  /**
     * Handle equipping or unequipping items like armor and shields, and
     * applying necessary modifiers.
     * @param {Item} item - the item being equipped or unequipped
     * @param {Boolean} equip - if true, the item is being equipped; if false, it's being removed
     */

  equipItem(item, _equip) {
    const ma = ['strength', 'agility', 'mind', 'appeal'];
    const ca = ['melee', 'ranged', 'defense', 'initiative'];



    // eslint-disable-next-line no-undef -- #10
    if(item.type == 'armor' && ('equipped' in changed.data)) {

      const armData = item.system;
      // eslint-disable-next-line no-undef -- #10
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

      // eslint-disable-next-line no-undef -- #10
      actor.update({ 'system': actorData});

    }
  }

  //getters
  getAttribute(attribute){
    let attSet;
    Object.values(this.mainAttributes).includes(attribute) ? attSet='main_attributes' : attSet = 'combat_attributes';
    return this.system[attSet][attribute];
  }

  getLifeblood() {
    return this.system.resources.lifeblood;
  }

  getResolve() {
    return this.system.resources.resolve;
  }

  getHeroPoints() {
    return this.system.resources.hero_points;
  }

  getArcanaPoints() {
    return this.system.resources.arcana_points;
  }

  getFaithPoints() {
    return this.system.resources.faith_points;
  }

  getPsiPoints() {
    return this.system.resources.psi_points;
  }

  get isTough() {
    return this.system.isTough;
  }

  get isRabble() {
    return this.system.isRabble;
  }

  get isCreature() {
    return this.system.isCreature;
  }

  get isEntity() {
    return this.system.isEntity;
  }

  get isNPC() {
    return this.system.isNPC;
  }

  get size() {
    return this.system.size;
  }
}

