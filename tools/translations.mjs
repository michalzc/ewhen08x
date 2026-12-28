export const REFERENCE_LANGUAGE = 'en';
const FOUNDRY_PLACEHOLDER = /\{[^}]+\}/g;

function coverageText(translated, total) {
  const percentage = total === 0 ? '100.0' : ((translated / total) * 100).toFixed(1);
  return `${translated}/${total} (${percentage}%)`;
}

function placeholderTokens(value) {
  return [...new Set(value.match(FOUNDRY_PLACEHOLDER) ?? [])].sort();
}

function formatTokens(tokens) {
  return tokens.length === 0 ? '(none)' : tokens.join(' ');
}

export function formatPlaceholderComparison(language, referenceTokens, translationTokens) {
  return `${REFERENCE_LANGUAGE} ${formatTokens(referenceTokens)} != ${language} ${formatTokens(translationTokens)}`;
}

function sameTokens(left, right) {
  return left.length === right.length && left.every((token, index) => token === right[index]);
}

// Nested JSON groups are flattened to dotted keys so every leaf is audited.
function flattenCatalog(catalog, language) {
  if (catalog === null || typeof catalog !== 'object' || Array.isArray(catalog)) {
    throw new Error(`translation catalog for "${language}" must be an object`);
  }
  const flat = {};
  const visit = (value, path) => {
    if (typeof value === 'string') {
      if (Object.hasOwn(flat, path)) {
        throw new Error(`duplicate translation key ${path} in "${language}"`);
      }
      flat[path] = value;
      return;
    }
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      const entries = Object.entries(value);
      if (entries.length === 0) {
        throw new Error(`translation group ${path} in "${language}" must not be empty`);
      }
      for (const [key, child] of entries) visit(child, `${path}.${key}`);
      return;
    }
    throw new Error(`translation value at ${path} in "${language}" must be a string`);
  };
  for (const [key, value] of Object.entries(catalog)) visit(value, key);
  return flat;
}

function classifyKeys(actualKeys, allowed = []) {
  const actualSet = new Set(actualKeys);
  const allowedSet = new Set(allowed);
  return {
    entries: actualKeys.map(key => ({ key, baselined: allowedSet.has(key) })),
    unexpected: actualKeys.filter(key => !allowedSet.has(key)),
    stale: [...allowedSet].filter(key => !actualSet.has(key)).sort(),
  };
}

export function auditTranslations(catalogs, baseline = {}) {
  if (!Object.hasOwn(catalogs, REFERENCE_LANGUAGE)) {
    throw new Error(`translation catalogs must include "${REFERENCE_LANGUAGE}"`);
  }
  const reference = flattenCatalog(catalogs[REFERENCE_LANGUAGE], REFERENCE_LANGUAGE);
  const referenceKeys = Object.keys(reference).sort();
  const languages = {};
  const errors = [];
  const staleBaseline = [];

  const recordStale = (language, category, keys) => {
    for (const key of keys) {
      const message = `${language} stale baseline ${category} ${key}`;
      staleBaseline.push(message);
      errors.push(message);
    }
  };

  for (const [language, rawCatalog] of Object.entries(catalogs)) {
    if (language === REFERENCE_LANGUAGE) continue;
    const catalog = flattenCatalog(rawCatalog, language);
    const allowed = baseline[language] ?? {};

    const missingKeys = referenceKeys.filter(key => !Object.hasOwn(catalog, key));
    const extraKeys = Object.keys(catalog).filter(key => !Object.hasOwn(reference, key)).sort();
    const missing = classifyKeys(missingKeys, allowed.missing ?? []);
    const extra = classifyKeys(extraKeys, allowed.extra ?? []);
    const placeholders = [];

    for (const key of referenceKeys) {
      if (!Object.hasOwn(catalog, key)) continue;
      const referenceTokens = placeholderTokens(reference[key]);
      const translationTokens = placeholderTokens(catalog[key]);
      if (!sameTokens(referenceTokens, translationTokens)) {
        placeholders.push({ key, reference: referenceTokens, translation: translationTokens });
      }
    }

    for (const key of missing.unexpected) errors.push(`${language} missing key ${key}`);
    for (const key of extra.unexpected) errors.push(`${language} extra key ${key}`);
    for (const { key, reference: referenceTokens, translation: translationTokens } of placeholders) {
      errors.push(
        `${language} placeholder mismatch ${key}: ${formatPlaceholderComparison(language, referenceTokens, translationTokens)}`,
      );
    }
    recordStale(language, 'missing', missing.stale);
    recordStale(language, 'extra', extra.stale);

    const translated = referenceKeys.length - missingKeys.length;
    const total = referenceKeys.length;
    languages[language] = {
      translated,
      total,
      coverage: coverageText(translated, total),
      missing: missing.entries,
      extra: extra.entries,
      placeholders,
    };
  }

  for (const [language, allowed] of Object.entries(baseline)) {
    if (Object.hasOwn(catalogs, language)) continue;
    const missing = classifyKeys([], allowed.missing ?? []);
    const extra = classifyKeys([], allowed.extra ?? []);
    recordStale(language, 'missing', missing.stale);
    recordStale(language, 'extra', extra.stale);
  }

  return { languages, errors, staleBaseline };
}
