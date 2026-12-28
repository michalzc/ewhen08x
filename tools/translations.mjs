export const REFERENCE_LANGUAGE = 'en';
const FOUNDRY_PLACEHOLDER = /\{[^}]+\}/g;

function coverageText(translated, total) {
  const percentage = total === 0 ? '100.0' : ((translated / total) * 100).toFixed(1);
  return `${translated}/${total} (${percentage}%)`;
}

export function placeholderTokens(value) {
  return [...new Set(String(value).match(FOUNDRY_PLACEHOLDER) ?? [])].sort();
}

function formatTokens(tokens) {
  return tokens.length === 0 ? '(none)' : tokens.join(' ');
}

function sameTokens(left, right) {
  return left.length === right.length && left.every((token, index) => token === right[index]);
}

export function auditTranslations(catalogs, baseline = {}) {
  if (!Object.hasOwn(catalogs, REFERENCE_LANGUAGE)) {
    throw new Error(`translation catalogs must include "${REFERENCE_LANGUAGE}"`);
  }
  const reference = catalogs[REFERENCE_LANGUAGE];
  const referenceKeys = Object.keys(reference).sort();
  const languages = {};
  const errors = [];
  const staleBaseline = [];

  for (const [language, catalog] of Object.entries(catalogs)) {
    if (language === REFERENCE_LANGUAGE) continue;
    const allowed = baseline[language] ?? {};
    const allowedMissing = new Set(allowed.missing ?? []);
    const allowedExtra = new Set(allowed.extra ?? []);

    const missing = referenceKeys.filter(key => !Object.hasOwn(catalog, key));
    const extra = Object.keys(catalog).filter(key => !Object.hasOwn(reference, key)).sort();
    const missingSet = new Set(missing);
    const extraSet = new Set(extra);
    const placeholders = [];

    for (const key of referenceKeys) {
      if (!Object.hasOwn(catalog, key)) continue;
      const referenceTokens = placeholderTokens(reference[key]);
      const translationTokens = placeholderTokens(catalog[key]);
      if (!sameTokens(referenceTokens, translationTokens)) {
        placeholders.push({ key, reference: referenceTokens, translation: translationTokens });
      }
    }

    for (const key of missing) {
      if (!allowedMissing.has(key)) errors.push(`${language} missing key ${key}`);
    }
    for (const key of extra) {
      if (!allowedExtra.has(key)) errors.push(`${language} extra key ${key}`);
    }
    for (const { key, reference: referenceTokens, translation: translationTokens } of placeholders) {
      errors.push(
        `${language} placeholder mismatch ${key}: ${REFERENCE_LANGUAGE} ${formatTokens(referenceTokens)}`
        + ` != ${language} ${formatTokens(translationTokens)}`,
      );
    }
    for (const key of [...allowedMissing].sort()) {
      if (!missingSet.has(key)) staleBaseline.push(`${language} stale baseline missing ${key}`);
    }
    for (const key of [...allowedExtra].sort()) {
      if (!extraSet.has(key)) staleBaseline.push(`${language} stale baseline extra ${key}`);
    }

    const translated = referenceKeys.length - missing.length;
    const total = referenceKeys.length;
    languages[language] = {
      translated,
      total,
      coverage: coverageText(translated, total),
      missing,
      extra,
      placeholders,
    };
  }

  for (const [language, allowed] of Object.entries(baseline)) {
    if (Object.hasOwn(catalogs, language)) continue;
    for (const key of [...(allowed.missing ?? [])].sort()) {
      staleBaseline.push(`${language} stale baseline missing ${key}`);
    }
    for (const key of [...(allowed.extra ?? [])].sort()) {
      staleBaseline.push(`${language} stale baseline extra ${key}`);
    }
  }

  return { languages, errors, staleBaseline };
}
