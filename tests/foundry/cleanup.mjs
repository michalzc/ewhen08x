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
  const settings = foundry.utils.deepClone(game.settings.get(systemId, SETTINGS_KEY));
  const initialWindows = new Set(Object.keys(ui.windows));
  const instances = foundry.applications?.instances ?? new Map();
  const initialInstances = new Set(instances.keys());
  const initialMessages = new Set(game.messages.map(message => message.id));

  async function restoreSettings() {
    try {
      await game.settings.set(systemId, SETTINGS_KEY, foundry.utils.deepClone(settings));
    } catch (error) {
      throw new Error(`Could not restore ${systemId}.${SETTINGS_KEY} in ${world}: ${errorText(error)}.`, { cause: error });
    }
    const restored = game.settings.get(systemId, SETTINGS_KEY);
    if (JSON.stringify(restored) !== JSON.stringify(settings)) {
      throw new Error(`Could not restore ${systemId}.${SETTINGS_KEY} in ${world}: the stored value differs from the snapshot.`);
    }
  }

  async function closeWindows() {
    const failures = [];
    const close = async (kind, id, app) => {
      try {
        // Forcing and skipping animation also closes windows that are already in the CLOSING state.
        await app.close({ force: true, animate: false });
      } catch (error) {
        failures.push(`${kind} ${id}: ${errorText(error)}`);
      }
    };
    for (const [id, app] of Object.entries({ ...ui.windows })) {
      if (!initialWindows.has(id)) await close('window', id, app);
    }
    for (const [id, app] of [...instances.entries()]) {
      if (!initialInstances.has(id)) await close('application', id, app);
    }
    const openV1 = Object.keys(ui.windows).filter(id => !initialWindows.has(id));
    const openV2 = [...instances.keys()].filter(id => !initialInstances.has(id));
    if (openV1.length) failures.push(`window(s) still open: ${openV1.join(', ')}`);
    if (openV2.length) failures.push(`application(s) still open: ${openV2.join(', ')}`);
    if (failures.length) throw new Error(`Could not close interactive smoke windows in ${world}: ${failures.join('; ')}.`);
  }

  async function removeMessages() {
    const created = game.messages.filter(message => !initialMessages.has(message.id)).map(message => message.id);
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

  return { settings, restoreSettings, removeMessages, closeWindows, removeDocument };
}
