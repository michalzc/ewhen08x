/**
 * Copies the system settings a world stored under the original Everywhen system into this system's namespace.
 *
 * @param {object} options
 * @param {boolean} options.isGM  Whether this client is the GM's: only the GM writes world settings.
 * @param {{readOld: () => any, hasNew: () => boolean, writeNew: (value: any) => Promise<unknown>}} options.store
 *   The world's settings storage: reads the original system's record, tells whether this system's record exists,
 *   and writes it.
 * @param {() => void} options.notify  Tells the GM that the settings were copied.
 * @returns {Promise<boolean>}  Whether the settings were copied.
 */
export async function copySettingsFromOldNamespace({ isGM, store, notify }) {
  if (!isGM || store.hasNew()) return false;
  const old = store.readOld();
  if (old == null) return false;
  await store.writeNew(old);
  notify();
  return true;
}
