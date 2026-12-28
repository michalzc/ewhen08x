import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { auditTranslations } from './translations.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

async function readJson(url) {
  return JSON.parse(await readFile(url, 'utf8'));
}

async function runCli(script, cwd = ROOT) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const child = spawn(process.execPath, [script], { cwd, env });
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', chunk => stdout += chunk);
  child.stderr.on('data', chunk => stderr += chunk);
  const [code] = await once(child, 'exit');
  return { code, stdout, stderr };
}

test('current catalogs: French coverage is 262/299 (87.6%) with only baselined gaps', async () => {
  const [en, fr, baseline] = await Promise.all([
    readJson(new URL('../src/lang/en.json', import.meta.url)),
    readJson(new URL('../src/lang/fr.json', import.meta.url)),
    readJson(new URL('./translations-baseline.json', import.meta.url)),
  ]);

  const report = auditTranslations({ en, fr }, baseline);

  assert.equal(Object.keys(en).length, 299);
  assert.equal(Object.keys(fr).length, 264);
  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.staleBaseline, []);

  const french = report.languages.fr;
  assert.equal(french.translated, 262);
  assert.equal(french.total, 299);
  assert.equal(french.coverage, '262/299 (87.6%)');
  assert.equal(french.missing.length, 37);
  assert.equal(french.extra.length, 2);
  assert.deepEqual(french.placeholders, []);
  assert.equal(baseline.fr.missing.length, 37);
  assert.equal(baseline.fr.extra.length, 2);
  assert.ok(french.missing.every(key => baseline.fr.missing.includes(key)));
  assert.ok(french.extra.every(key => baseline.fr.extra.includes(key)));
});

test('baselined missing and extra keys are allowed', () => {
  const catalogs = {
    en: { A: 'Alpha', B: 'Beta' },
    fr: { A: 'Alpha FR', X: 'Extra FR' },
  };
  const baseline = { fr: { missing: ['B'], extra: ['X'] } };

  const report = auditTranslations(catalogs, baseline);

  assert.deepEqual(report.errors, []);
  assert.equal(report.languages.fr.coverage, '1/2 (50.0%)');
  assert.deepEqual(report.languages.fr.missing, ['B']);
  assert.deepEqual(report.languages.fr.extra, ['X']);
  assert.deepEqual(report.languages.fr.placeholders, []);
});

test('a new missing key fails naming the language and key, and passes once translated', () => {
  const catalogs = {
    en: { A: 'Alpha', B: 'Beta', C: 'Gamma' },
    fr: { A: 'Alpha FR' },
  };
  const baseline = { fr: { missing: ['B'], extra: [] } };

  const failing = auditTranslations(catalogs, baseline);
  assert.equal(failing.errors.length, 1);
  assert.ok(failing.errors[0].includes('fr') && failing.errors[0].includes('C'));
  assert.ok(failing.errors[0].includes('missing'));

  catalogs.fr.C = 'Gamma FR';
  assert.deepEqual(auditTranslations(catalogs, baseline).errors, []);
});

test('a new extra key fails naming the language and key', () => {
  const catalogs = {
    en: { A: 'Alpha' },
    fr: { A: 'Alpha FR', EXTRA: 'En trop' },
  };

  const failing = auditTranslations(catalogs, {});
  assert.equal(failing.errors.length, 1);
  assert.ok(failing.errors[0].includes('fr') && failing.errors[0].includes('EXTRA'));

  catalogs.fr = { A: 'Alpha FR' };
  assert.deepEqual(auditTranslations(catalogs, {}).errors, []);

  catalogs.fr.EXTRA = 'En trop';
  assert.deepEqual(auditTranslations(catalogs, { fr: { missing: [], extra: ['EXTRA'] } }).errors, []);
});

test('an incompatible placeholder fails naming the language and key, and a corrected fixture passes', () => {
  const catalogs = {
    en: { GREETING: 'Hello {name}' },
    fr: { GREETING: 'Bonjour {nom}' },
  };

  const failing = auditTranslations(catalogs);
  assert.equal(failing.errors.length, 1);
  assert.ok(failing.errors[0].includes('fr') && failing.errors[0].includes('GREETING'));
  assert.ok(failing.errors[0].includes('{name}') && failing.errors[0].includes('{nom}'));
  assert.deepEqual(failing.languages.fr.placeholders, [
    { key: 'GREETING', reference: ['{name}'], translation: ['{nom}'] },
  ]);

  catalogs.fr.GREETING = 'Bonjour {name}';
  assert.deepEqual(auditTranslations(catalogs).errors, []);
  assert.deepEqual(auditTranslations(catalogs).languages.fr.placeholders, []);
});

test('placeholder comparison ignores order and catches missing or extra placeholders', () => {
  const orderOnly = {
    en: { PAIR: '{a} and {b}' },
    fr: { PAIR: '{b} et {a}' },
  };
  assert.deepEqual(auditTranslations(orderOnly).errors, []);

  const missing = {
    en: { PAIR: '{a} and {b}' },
    fr: { PAIR: '{a}' },
  };
  assert.equal(auditTranslations(missing).errors.length, 1);
  assert.ok(auditTranslations(missing).errors[0].includes('PAIR'));

  const extra = {
    en: { PAIR: '{a}' },
    fr: { PAIR: '{a} {b}' },
  };
  assert.equal(auditTranslations(extra).errors.length, 1);
  assert.ok(auditTranslations(extra).errors[0].includes('PAIR'));
});

test('stale baseline entries are informational rather than errors', () => {
  const catalogs = {
    en: { A: 'Alpha' },
    fr: { A: 'Alpha FR' },
  };
  const baseline = { fr: { missing: ['GONE'], extra: ['OLD_EXTRA'] } };

  const report = auditTranslations(catalogs, baseline);

  assert.deepEqual(report.errors, []);
  assert.ok(report.staleBaseline.includes('fr stale baseline missing GONE'));
  assert.ok(report.staleBaseline.includes('fr stale baseline extra OLD_EXTRA'));
});

test('check-translations CLI lists coverage, missing, extra and placeholders and exits 0', async () => {
  const { code, stdout, stderr } = await runCli(join(ROOT, 'tools/check-translations.mjs'));

  assert.equal(code, 0, stderr);
  assert.match(stdout, /^fr:$/m);
  assert.match(stdout, /^ {2}coverage: 262\/299 \(87\.6%\)$/m);
  assert.match(stdout, /^ {2}missing keys \(37\):$/m);
  assert.match(stdout, /^ {2}extra keys \(2\):$/m);
  assert.match(stdout, /^ {2}placeholder differences \(0\):$/m);
  assert.match(stdout, /EW\.SETTINGS\.2d10 \(baselined\)/);
  assert.match(stdout, /EW\.game_term\.bonusdice\.abbrev \(baselined\)/);
});

test('check-translations CLI exits non-zero on an unbaselined gap and passes once fixed', async t => {
  const root = await mkdtemp(join(tmpdir(), 'ewhen-translations-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'tools'), { recursive: true });
  await mkdir(join(root, 'src/lang'), { recursive: true });
  await cp(join(ROOT, 'tools/translations.mjs'), join(root, 'tools/translations.mjs'));
  await cp(join(ROOT, 'tools/check-translations.mjs'), join(root, 'tools/check-translations.mjs'));
  await writeFile(join(root, 'src/system.json'), JSON.stringify({
    languages: [
      { lang: 'en', path: 'lang/en.json' },
      { lang: 'fr', path: 'lang/fr.json' },
    ],
  }));
  await writeFile(join(root, 'src/lang/en.json'), JSON.stringify({ A: 'Alpha', B: 'Beta' }));
  await writeFile(join(root, 'src/lang/fr.json'), JSON.stringify({ A: 'Alpha FR' }));
  await writeFile(join(root, 'tools/translations-baseline.json'), JSON.stringify({
    fr: { missing: [], extra: [] },
  }));

  const failing = await runCli(join(root, 'tools/check-translations.mjs'), root);
  assert.notEqual(failing.code, 0);
  assert.match(failing.stderr, /fr missing key B/);
  assert.match(failing.stdout, /missing keys \(1\)/);

  await writeFile(join(root, 'src/lang/fr.json'), JSON.stringify({ A: 'Alpha FR', B: 'Beta FR' }));
  const passing = await runCli(join(root, 'tools/check-translations.mjs'), root);
  assert.equal(passing.code, 0, passing.stderr);
});
