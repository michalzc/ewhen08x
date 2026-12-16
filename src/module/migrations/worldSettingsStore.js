import { SYSTEM_ID } from '../systemId.js';

// The settings record of the original Everywhen system. Its namespace is not registered in this system,
// so it is read from the world's settings storage rather than through `game.settings.get`.
const OLD_KEY = 'ewhen.allSettings';
const NEW_KEY = `${SYSTEM_ID}.allSettings`;

/**
 * The world's settings storage, as the settings namespace migration uses it.
 * @param {object} settings  Foundry's `game.settings`.
 */
export function worldSettingsStore(settings) {
  // Looked up on use, so that only the GM's client reads the storage, and a failure surfaces in the migration.
  const world = () => settings.storage.get('world');
  return {
    readOld: () => world().getSetting(OLD_KEY)?.value,
    hasNew: () => world().getSetting(NEW_KEY) !== undefined,
    writeNew: value => settings.set(SYSTEM_ID, 'allSettings', value),
  };
}
