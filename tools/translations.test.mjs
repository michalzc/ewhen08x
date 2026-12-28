import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { runNodeScript } from './test-process.mjs';
import { auditTranslations } from './translations.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

async function readJson(url) {
  return JSON.parse(await readFile(url, 'utf8'));
}

async function fixtureProject(t, { en, fr, baseline }) {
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
  await writeFile(join(root, 'src/lang/en.json'), JSON.stringify(en));
  await writeFile(join(root, 'src/lang/fr.json'), JSON.stringify(fr));
  await writeFile(join(root, 'tools/translations-baseline.json'), JSON.stringify(baseline));
  return root;
}

test('current catalogs: only baselined gaps remain and the baseline has no stale entries', async () => {
  const [en, fr, baseline] = await Promise.all([
    readJson(new URL('../src/lang/en.json', import.meta.url)),
    readJson(new URL('../src/lang/fr.json', import.meta.url)),
    readJson(new URL('./translations-baseline.json', import.meta.url)),
  ]);

  const report = auditTranslations({ en, fr }, baseline);

  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.staleBaseline, []);

  const french = report.languages.fr;
  assert.deepEqual(french.missing.map(entry => entry.key), [...baseline.fr.missing].sort());
  assert.deepEqual(french.extra.map(entry => entry.key), [...baseline.fr.extra].sort());
  assert.ok(french.missing.every(entry => entry.baselined));
  assert.ok(french.extra.every(entry => entry.baselined));
  assert.deepEqual(french.placeholders, []);
});

test('translating baselined keys or adding matching keys passes the real-catalog invariants', async () => {
  const [en, fr, baseline] = await Promise.all([
    readJson(new URL('../src/lang/en.json', import.meta.url)),
    readJson(new URL('../src/lang/fr.json', import.meta.url)),
    readJson(new URL('./translations-baseline.json', import.meta.url)),
  ]);

  const translatedKey = baseline.fr.missing[0];
  const improved = auditTranslations(
    { en, fr: { ...fr, [translatedKey]: en[translatedKey] } },
    {
      ...baseline,
      fr: {
        ...baseline.fr,
        missing: baseline.fr.missing.filter(key => key !== translatedKey),
      },
    },
  );
  assert.deepEqual(improved.errors, []);
  assert.deepEqual(improved.staleBaseline, []);

  const added = auditTranslations(
    { en: { ...en, NEW_KEY: 'Hello {name}' }, fr: { ...fr, NEW_KEY: 'Bonjour {name}' } },
    baseline,
  );
  assert.deepEqual(added.errors, []);
  assert.deepEqual(added.staleBaseline, []);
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
  assert.deepEqual(report.languages.fr.missing, [{ key: 'B', baselined: true }]);
  assert.deepEqual(report.languages.fr.extra, [{ key: 'X', baselined: true }]);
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
  assert.deepEqual(failing.languages.fr.missing, [
    { key: 'B', baselined: true },
    { key: 'C', baselined: false },
  ]);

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
  assert.deepEqual(failing.languages.fr.extra, [{ key: 'EXTRA', baselined: false }]);

  catalogs.fr = { A: 'Alpha FR' };
  assert.deepEqual(auditTranslations(catalogs, {}).errors, []);

  catalogs.fr.EXTRA = 'En trop';
  const baselined = auditTranslations(catalogs, { fr: { missing: [], extra: ['EXTRA'] } });
  assert.deepEqual(baselined.errors, []);
  assert.deepEqual(baselined.languages.fr.extra, [{ key: 'EXTRA', baselined: true }]);
});

test('an incompatible placeholder fails naming the language and key, and a corrected fixture passes', () => {
  const catalogs = {
    en: { GREETING: 'Hello {name}' },
    fr: { GREETING: 'Bonjour {nom}' },
  };

  const failing = auditTranslations(catalogs);
  assert.deepEqual(failing.errors, [
    'fr placeholder mismatch GREETING: en {name} != fr {nom}',
  ]);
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

test('nested translation groups are flattened into dotted keys and audited', () => {
  const catalogs = {
    en: { EW: { one: 'A {a}', two: 'B' } },
    fr: { EW: { one: 'F {b}' } },
  };

  const report = auditTranslations(catalogs);

  assert.equal(report.languages.fr.coverage, '1/2 (50.0%)');
  assert.deepEqual(report.languages.fr.missing, [{ key: 'EW.two', baselined: false }]);
  assert.deepEqual(report.languages.fr.placeholders, [
    { key: 'EW.one', reference: ['{a}'], translation: ['{b}'] },
  ]);
  assert.deepEqual(report.errors, [
    'fr missing key EW.two',
    'fr placeholder mismatch EW.one: en {a} != fr {b}',
  ]);

  catalogs.fr.EW.two = 'B FR';
  catalogs.fr.EW.one = 'F {a}';
  const corrected = auditTranslations(catalogs);
  assert.deepEqual(corrected.errors, []);
  assert.equal(corrected.languages.fr.coverage, '2/2 (100.0%)');
});

test('non-string translation leaves are rejected explicitly', () => {
  const reference = { en: { EW: { one: 'x' } } };
  for (const [bad, pattern] of [
    [{ EW: { count: 5 } }, /EW\.count.*must be a string/],
    [{ EW: { list: ['x'] } }, /EW\.list.*must be a string/],
    [{ EW: { empty: null } }, /EW\.empty.*must be a string/],
    [{ EW: {} }, /EW.*must not be empty/],
  ]) {
    assert.throws(() => auditTranslations({ ...reference, fr: bad }), pattern);
  }
});

test('stale baseline entries fail as errors until the baseline is corrected', () => {
  const catalogs = {
    en: { A: 'Alpha' },
    fr: { A: 'Alpha FR' },
  };
  const baseline = { fr: { missing: ['GONE'], extra: ['OLD_EXTRA'] } };

  const report = auditTranslations(catalogs, baseline);

  assert.deepEqual(report.errors, [
    'fr stale baseline missing GONE',
    'fr stale baseline extra OLD_EXTRA',
  ]);
  assert.deepEqual(report.staleBaseline, report.errors);

  const corrected = auditTranslations(catalogs, { fr: { missing: [], extra: [] } });
  assert.deepEqual(corrected.errors, []);
  assert.deepEqual(corrected.staleBaseline, []);

  const removedLanguage = auditTranslations(catalogs, {
    fr: { missing: [], extra: [] },
    de: { missing: ['GONE'], extra: [] },
  });
  assert.ok(removedLanguage.errors.includes('de stale baseline missing GONE'));
});

test('check-translations CLI reports all four categories per language and exits 0 on the real catalogs', async () => {
  const system = await readJson(new URL('../src/system.json', import.meta.url));
  const languages = system.languages.map(entry => entry.lang).filter(lang => lang !== 'en');

  const { code, stdout, stderr } = await runNodeScript(join(ROOT, 'tools/check-translations.mjs'));

  assert.equal(code, 0, stderr);
  assert.equal(stderr, '');
  assert.match(stdout, /^Translation audit \(reference: en\)$/m);
  assert.ok(languages.length > 0);
  const sections = stdout.split('\n\n');
  for (const language of languages) {
    const section = sections.find(block => block.startsWith(`${language}:\n`));
    assert.ok(section, `report has a section for ${language}`);
    assert.match(section, /^ {2}coverage: \d+\/\d+ \(\d+\.\d%\)$/m);
    assert.match(section, /^ {2}missing keys \(\d+\):$/m);
    assert.match(section, /^ {2}extra keys \(\d+\):$/m);
    assert.match(section, /^ {2}placeholder differences \(\d+\):$/m);
  }
  assert.doesNotMatch(stdout, /Stale baseline entries/);
});

test('check-translations CLI formats a controlled report and fails on errors until fixed', async t => {
  const root = await fixtureProject(t, {
    en: { A: 'Hello {name}', B: 'Beta', C: 'Gamma {n}' },
    fr: { A: 'Bonjour {nom}', EP: 'Extra' },
    baseline: { fr: { missing: ['B', 'GONE'], extra: ['EP', 'OLD'] } },
  });

  const failing = await runNodeScript(join(root, 'tools/check-translations.mjs'), { cwd: root });

  assert.equal(failing.code, 1);
  assert.equal(failing.stdout, [
    'Translation audit (reference: en)',
    '',
    'fr:',
    '  coverage: 1/3 (33.3%)',
    '  missing keys (2):',
    '    B (baselined)',
    '    C',
    '  extra keys (1):',
    '    EP (baselined)',
    '  placeholder differences (1):',
    '    A: en {name} != fr {nom}',
    '',
    'Stale baseline entries:',
    '  fr stale baseline missing GONE',
    '  fr stale baseline extra OLD',
    '',
  ].join('\n'));
  assert.match(failing.stderr, /^error: fr missing key C$/m);
  assert.match(failing.stderr, /^error: fr placeholder mismatch A: en \{name\} != fr \{nom\}$/m);
  assert.match(failing.stderr, /^error: fr stale baseline missing GONE$/m);
  assert.match(failing.stderr, /^error: fr stale baseline extra OLD$/m);

  await writeFile(join(root, 'src/lang/fr.json'), JSON.stringify({
    A: 'Bonjour {name}',
    C: 'Gamma {n}',
    EP: 'Extra',
  }));
  await writeFile(join(root, 'tools/translations-baseline.json'), JSON.stringify({
    fr: { missing: ['B'], extra: ['EP'] },
  }));
  const passing = await runNodeScript(join(root, 'tools/check-translations.mjs'), { cwd: root });
  assert.equal(passing.code, 0, passing.stderr);
  assert.equal(passing.stderr, '');
  assert.match(passing.stdout, /^ {4}B \(baselined\)$/m);
  assert.match(passing.stdout, /^ {4}EP \(baselined\)$/m);
  assert.doesNotMatch(passing.stdout, /Stale baseline entries/);
});
