// Project cleanup for interactive browser suites: snapshots settings, messages and windows, and removes only
// fixtures created after the snapshot. Every cleanup task reports the recoverable document ids or window ids.
const SETTINGS_KEY = 'allSettings';
const COLLECTION_KEYS = { Actor: 'actors', Scene: 'scenes', Combat: 'combats' };

function errorText(error) {
  return error?.message ?? String(error);
}

export function createCleanup(page) {
  const { game, ui, foundry } = page;
  const systemId = game.system?.id;
  if (!systemId) throw new Error('Cannot prepare cleanup without a system id.');
  const world = game.world?.id ?? 'the current world';
  const settingsKey = `${systemId}.${SETTINGS_KEY}`;
  const settings = foundry.utils.deepClone(game.settings.get(systemId, SETTINGS_KEY));
  const worldSettings = game.settings.storage?.get?.('world');
  const tracksSettingExistence = typeof worldSettings?.getSetting === 'function';
  const settingsWereStored = tracksSettingExistence ? Boolean(worldSettings.getSetting(settingsKey)) : true;
  const initialWindows = new Set(Object.keys(ui.windows));
  const instances = foundry.applications?.instances ?? new Map();
  const initialInstances = new Set(instances.keys());
  const initialMessages = new Set(game.messages.map(message => message.id));
  const Dialog = foundry.appv1?.api?.Dialog;

  const newWindowEntries = () => Object.entries({ ...ui.windows }).filter(([id]) => !initialWindows.has(id));
  const isDialog = app => typeof Dialog === 'function' && app instanceof Dialog;

  async function closeApp(kind, id, app, failures) {
    try {
      // Forcing and skipping animation also closes windows that are already in the CLOSING state.
      await app.close({ force: true, animate: false });
    } catch (error) {
      failures.push(`${kind} ${id}: ${errorText(error)}`);
    }
  }

  async function closeDialogs() {
    const failures = [];
    for (const [id, app] of newWindowEntries()) {
      if (isDialog(app)) await closeApp('dialog', id, app, failures);
    }
    const open = newWindowEntries().filter(([, app]) => isDialog(app)).map(([id]) => id);
    if (open.length) failures.push(`dialog(s) still open: ${open.join(', ')}`);
    if (failures.length) throw new Error(`Could not close interactive smoke dialogs in ${world}: ${failures.join('; ')}.`);
  }

  async function closeWindows() {
    const failures = [];
    for (const [id, app] of newWindowEntries()) await closeApp('window', id, app, failures);
    for (const [id, app] of [...instances.entries()]) {
      if (!initialInstances.has(id)) await closeApp('application', id, app, failures);
    }
    const openV1 = newWindowEntries().map(([id]) => id);
    const openV2 = [...instances.keys()].filter(id => !initialInstances.has(id));
    if (openV1.length) failures.push(`window(s) still open: ${openV1.join(', ')}`);
    if (openV2.length) failures.push(`application(s) still open: ${openV2.join(', ')}`);
    if (failures.length) throw new Error(`Could not close interactive smoke windows in ${world}: ${failures.join('; ')}.`);
  }

  async function restoreSettings() {
    try {
      if (settingsWereStored) {
        await game.settings.set(systemId, SETTINGS_KEY, foundry.utils.deepClone(settings));
      } else {
        const stored = worldSettings.getSetting(settingsKey);
        if (stored) await stored.delete();
      }
    } catch (error) {
      throw new Error(`Could not restore ${settingsKey} in ${world}: ${errorText(error)}.`, { cause: error });
    }
    const restored = game.settings.get(systemId, SETTINGS_KEY);
    if (JSON.stringify(restored) !== JSON.stringify(settings)) {
      throw new Error(`Could not restore ${settingsKey} in ${world}: the value differs from the snapshot.`);
    }
    if (tracksSettingExistence) {
      const remainsStored = Boolean(worldSettings.getSetting(settingsKey));
      if (remainsStored !== settingsWereStored) {
        throw new Error(
          `Could not restore ${settingsKey} in ${world}: stored record exists is ${remainsStored}, expected ${settingsWereStored}.`,
        );
      }
    }
  }

  async function removeMessages() {
    const created = game.messages
      .filter(message => !initialMessages.has(message.id) && message.isAuthor === true)
      .map(message => message.id);
    if (!created.length) return;
    try {
      await page.ChatMessage.deleteDocuments(created);
    } catch (error) {
      throw new Error(`Could not remove interactive smoke chat messages ${created.join(', ')} in ${world}: ${errorText(error)}.`, { cause: error });
    }
    const createdIds = new Set(created);
    const remaining = game.messages.filter(message => createdIds.has(message.id)).map(message => message.id);
    if (remaining.length) {
      throw new Error(`Could not remove interactive smoke chat messages ${remaining.join(', ')} in ${world}: still present after delete.`);
    }
  }

  function removeDocument(collectionName, doc, label) {
    return async () => {
      if (!doc?.id) return;
      const collectionKey = COLLECTION_KEYS[collectionName];
      const store = game[collectionKey];
      if (!store) throw new Error(`Cannot clean up ${collectionName} ${doc.id}: game.${collectionKey} is missing.`);
      if (!store.has(doc.id)) return;
      const description = `interactive smoke fixture ${label} ${collectionName} ${doc.id}${doc.name ? ` (${doc.name})` : ''}`;
      const fail = (detail, cause) => new Error(
        `Could not remove ${description} in ${world}: ${detail}. Delete ${doc.id} in ${world} or retry cleanup.`,
        cause ? { cause } : undefined,
      );
      try {
        await doc.delete();
      } catch (error) {
        throw fail(errorText(error), error);
      }
      if (store.has(doc.id)) throw fail('still present after delete');
    };
  }

  return { settings, restoreSettings, removeMessages, closeDialogs, closeWindows, removeDocument };
}
