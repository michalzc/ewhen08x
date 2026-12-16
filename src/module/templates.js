import { templatePath } from './systemId.js';

const partial = name => [`ew.${name}`, templatePath(`partials/${name}.hbs`)];

// The partials, by the name templates include them with, such as `{{> 'ew.MainAttributes'}}`.
// The names hold no system id, so the templates need no change when the system is renamed.
export const PARTIALS = Object.fromEntries([
  // Shared Partials
  'DiffList',

  // Actor Sheet Partials
  'MainAttributes',
  'CombatAttributes',
  'CareerList',
  'HealthTracks',
  'BoonList',
  'FlawList',
  'PowerList',
  'WeaponList',
  'EquipmentList',
  'ArmorList',
  'VehicleSpecs',

  // Item Sheet Partials
  'EraSelect',
  'AttributeSelect'
].map(partial));

export const preloadHandlebarsTemplates = async function() {
  return loadTemplates(PARTIALS);
};
