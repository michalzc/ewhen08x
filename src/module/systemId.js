// The system id from system.json. Foundry derives the system folder, the settings namespace and the sheet
// registration scope from it, so everything that refers to one of them is built from this constant.
// This module must not use `game`: the configuration builds template paths when it is imported, and so do the tests.
export const SYSTEM_ID = 'ewhen-ng';

/**
 * The path Foundry serves one of this system's templates at.
 * @param {string} path  The template's path under the templates folder, such as `roll/EWBasicRoll.hbs`.
 * @returns {string}
 */
export const templatePath = path => `systems/${SYSTEM_ID}/templates/${path}`;
