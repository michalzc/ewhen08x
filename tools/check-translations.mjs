import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { auditTranslations, formatPlaceholderComparison, REFERENCE_LANGUAGE } from './translations.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

async function readJson(path) {
  return JSON.parse(await readFile(path, 'utf8'));
}

function printKeys(lines, label, entries) {
  lines.push(`  ${label} (${entries.length}):`);
  if (entries.length === 0) {
    lines.push('    (none)');
    return;
  }
  for (const { key, baselined } of entries) {
    lines.push(`    ${key}${baselined ? ' (baselined)' : ''}`);
  }
}

const system = await readJson(join(ROOT, 'src/system.json'));
const catalogs = {};
for (const { lang, path } of system.languages) {
  catalogs[lang] = await readJson(join(ROOT, 'src', path));
}
const baseline = await readJson(join(ROOT, 'tools/translations-baseline.json'));
const report = auditTranslations(catalogs, baseline);

const lines = [`Translation audit (reference: ${REFERENCE_LANGUAGE})`, ''];
for (const [language, result] of Object.entries(report.languages)) {
  lines.push(`${language}:`);
  lines.push(`  coverage: ${result.coverage}`);
  printKeys(lines, 'missing keys', result.missing);
  printKeys(lines, 'extra keys', result.extra);
  lines.push(`  placeholder differences (${result.placeholders.length}):`);
  if (result.placeholders.length === 0) {
    lines.push('    (none)');
  } else {
    for (const { key, reference, translation } of result.placeholders) {
      lines.push(`    ${key}: ${formatPlaceholderComparison(language, reference, translation)}`);
    }
  }
  lines.push('');
}
if (report.staleBaseline.length > 0) {
  lines.push('Stale baseline entries:');
  for (const entry of report.staleBaseline) lines.push(`  ${entry}`);
  lines.push('');
}
console.log(lines.join('\n').trimEnd());

if (report.errors.length > 0) {
  for (const error of report.errors) console.error(`error: ${error}`);
  process.exitCode = 1;
}
