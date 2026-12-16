/**
 * Copies the system settings a world stored under the original Everywhen system into this system's namespace.
 * A storage failure is logged rather than thrown, so the settings migrations that run after this one still run.
 *
 * @param {object} options
 * @param {boolean} options.isGM  Whether this client is the GM's: only the GM writes world settings.
 * @param {{readOld: () => any, hasNew: () => boolean, writeNew: (value: any) => Promise<unknown>}} options.store
 *   The world's settings storage: reads the original system's record, tells whether this system's record exists,
 *   and writes it.
 * @param {() => void} options.notify  Tells the GM that the settings were copied.
 * @param {(...args: any[]) => void} [options.log]  Reports a storage failure.
 * @returns {Promise<boolean>}  Whether the settings were copied.
 */
export async function copySettingsFromOldNamespace({ isGM, store, notify, log = console.error }) {
  if (!isGM) return false;
  try {
    if (store.hasNew()) return false;
    const old = store.readOld();
    if (old == null) return false;
    await store.writeNew(old);
  } catch (error) {
    log('Everywhen NG | Could not copy the settings of the original Everywhen system', error);
    return false;
  }
  notify();
  return true;
}
