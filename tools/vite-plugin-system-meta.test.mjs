import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { access, cp, mkdir, mkdtemp, open, readdir, readFile, rename, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { runNodeScript } from './test-process.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const EMITTED = ['system.json', 'template.json', 'lang/en.json', 'lang/fr.json'];
const PROJECT_INPUTS = ['src', 'public', 'vite.config.js', 'package.json', 'tools/vite-plugin-system-meta.mjs'];

// Copies the build inputs into a temporary directory, so a test can change them freely.
async function copyProject(root) {
  for (const name of PROJECT_INPUTS) {
    await cp(join(ROOT, name), join(root, name), { recursive: true });
  }
  await symlink(join(ROOT, 'node_modules'), join(root, 'node_modules'), 'dir');
}

async function project(t) {
  const root = await mkdtemp(join(tmpdir(), 'ewhen-build-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await copyProject(root);
  return root;
}

async function stopProcess(child) {
  const graceMs = 5000;
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  const exited = once(child, 'exit');
  child.kill('SIGTERM');
  const timer = setTimeout(() => child.kill('SIGKILL'), graceMs);
  try { await exited; } finally { clearTimeout(timer); }
}

// Runs a temporary Vite watch build and waits for its log to show builds and failures.
async function watchProject(t) {
  const root = await mkdtemp(join(tmpdir(), 'ewhen-watch-'));
  const logPath = join(root, 'watch.log');
  const log = await open(logPath, 'w');
  let child = null;
  t.after(async () => {
    try { await stopProcess(child); }
    finally {
      await log.close();
      await rm(root, { recursive: true, force: true });
    }
  });
  await copyProject(root);
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;

  let output = '';
  const refresh = async () => {
    output = await readFile(logPath, 'utf8');
    return output;
  };
  const buildCount = () => [...output.matchAll(/built in /g)].length;
  const failureCount = () => [...output.matchAll(/Build failed with /g)].length;
  const alive = () => child.exitCode === null && child.signalCode === null;

  async function waitForLog(predicate, message) {
    const deadline = Date.now() + 10000;
    await refresh();
    while (!predicate() && alive() && Date.now() < deadline) {
      await delay(50);
      await refresh();
    }
    assert.ok(predicate(), `${message}:\n${output}`);
    // Allow the watcher to settle before making the next independent change.
    await delay(200);
    await refresh();
  }

  return {
    root,
    source: name => join(root, 'public', name),
    built: name => join(root, 'build', name),
    async start() {
      child = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'build', '--watch'], {
        cwd: root,
        env,
        // File-backed output also captures logs while the native watcher is idle.
        stdio: ['ignore', log.fd, log.fd],
      });
      await waitForLog(() => buildCount() > 0, 'Initial watch build did not finish');
    },
    async change(action) {
      const previous = buildCount();
      await action();
      await waitForLog(() => buildCount() > previous, 'Watch build did not finish');
    },
    async fail(action) {
      const previousBuild = buildCount();
      const previousFailure = failureCount();
      await action();
      await waitForLog(() => failureCount() > previousFailure, 'Watch build did not fail');
      assert.equal(buildCount(), previousBuild, `Failed build unexpectedly succeeded:\n${output}`);
      assert.ok(alive(), `Watcher exited after failed build:\n${output}`);
    },
  };
}

async function replaceAtomically(path, content) {
  const temporary = `${path}.tmp`;
  await writeFile(temporary, content);
  await rename(temporary, path);
}

async function build(root) {
  const { code, stdout, stderr } = await runNodeScript(join(ROOT, 'node_modules/vite/bin/vite.js'), {
    args: ['build'],
    cwd: root,
  });
  return { code, output: stdout + stderr };
}

const exists = path => access(path).then(() => true, () => false);
const readJson = async path => JSON.parse(await readFile(path, 'utf8'));

test('build emits the manifest, the data model and every language file', { timeout: 30000 }, async t => {
  const root = await project(t);
  const { code, output } = await build(root);
  assert.equal(code, 0, output);
  for (const name of EMITTED) {
    assert.deepEqual(await readJson(join(root, 'build', name)), await readJson(join(root, 'src', name)), name);
  }
});

test('build fails on malformed source JSON and does not emit it', { timeout: 30000 }, async t => {
  const root = await project(t);
  const source = join(root, 'src/template.json');
  await writeFile(source, (await readFile(source, 'utf8')).replace(/}\s*$/, ''));
  const { code, output } = await build(root);
  assert.notEqual(code, 0, output);
  assert.equal(await exists(join(root, 'build/template.json')), false);
});

test('build fails when the language directory is missing', { timeout: 30000 }, async t => {
  const root = await project(t);
  await rm(join(root, 'src', 'lang'), { recursive: true });
  const { code, output } = await build(root);
  assert.notEqual(code, 0, output);
  assert.equal(await exists(join(root, 'build/lang')), false);
});

test('watch builds add, rename, delete and atomically replace JSON catalogs, template.json and system.json', { timeout: 60000 }, async t => {
  const project = await watchProject(t);
  const { root, built } = project;
  const langSource = name => join(root, 'src', 'lang', name);
  const readBuilt = name => readJson(built(name));
  await project.start();
  assert.deepEqual(await readBuilt('lang/en.json'), await readJson(langSource('en.json')));
  assert.deepEqual(await readBuilt('lang/fr.json'), await readJson(langSource('fr.json')));

  const catalog = langSource('new.json');
  await project.change(() => writeFile(catalog, JSON.stringify({ Title: 'Created', count: 1 })));
  assert.deepEqual(await readBuilt('lang/new.json'), { Title: 'Created', count: 1 });
  await project.change(() => writeFile(catalog, JSON.stringify({ Title: 'Edited', count: 2 })));
  assert.deepEqual(await readBuilt('lang/new.json'), { Title: 'Edited', count: 2 });

  const renamed = langSource('renamed.json');
  await project.change(() => rename(catalog, renamed));
  assert.deepEqual(await readBuilt('lang/renamed.json'), { Title: 'Edited', count: 2 });
  await assert.rejects(stat(built('lang/new.json')), { code: 'ENOENT' });
  await project.change(() => rm(renamed));
  await assert.rejects(stat(built('lang/renamed.json')), { code: 'ENOENT' });
  assert.deepEqual((await readdir(built('lang'))).sort(), ['en.json', 'fr.json']);

  const en = await readJson(langSource('en.json'));
  const enReplaced = { ...en, 'EW.watch.atomic': 'replaced' };
  await project.change(() => replaceAtomically(langSource('en.json'), JSON.stringify(enReplaced)));
  assert.equal((await readBuilt('lang/en.json'))['EW.watch.atomic'], 'replaced');

  const template = await readJson(join(root, 'src', 'template.json'));
  for (const name of ['system.json', 'template.json']) {
    const path = join(root, 'src', name);
    const original = await readJson(path);
    await project.change(() => replaceAtomically(path, JSON.stringify({ ...original, watchMarker: 'replaced' })));
    assert.equal((await readBuilt(name)).watchMarker, 'replaced');
  }

  // A normal edit after atomic replacements still rebuilds the watched inputs.
  await project.change(() => writeFile(
    langSource('en.json'),
    JSON.stringify({ ...enReplaced, 'EW.watch.final': true }),
  ));
  assert.equal((await readBuilt('lang/en.json'))['EW.watch.final'], true);
  await project.change(() => writeFile(
    join(root, 'src', 'template.json'),
    JSON.stringify({ ...template, watchMarker: 'final' }),
  ));
  assert.equal((await readBuilt('template.json')).watchMarker, 'final');
  assert.deepEqual((await readdir(built('lang'))).sort(), ['en.json', 'fr.json']);
});

test('watch builds copy public templates through creation, edits, renames, deletion and atomic replacement without stale output', { timeout: 60000 }, async t => {
  const project = await watchProject(t);
  const { root, source, built } = project;
  await project.start();
  const existing = await readFile(source('templates/actor/charactersheet.hbs'), 'utf8');
  assert.equal(await readFile(built('templates/actor/charactersheet.hbs'), 'utf8'), existing);
  await writeFile(join(root, 'build', 'stale-watch.txt'), 'stale');

  const partial = 'templates/new/nested/partial.hbs';
  let content = '<p>New partial</p>\n';
  await project.change(async () => {
    await mkdir(dirname(source(partial)), { recursive: true });
    await writeFile(source(partial), content);
  });
  assert.equal(await readFile(built(partial), 'utf8'), content);
  await assert.rejects(stat(join(root, 'build', 'stale-watch.txt')), { code: 'ENOENT' });

  content += '<!-- edited after creation -->\n';
  await project.change(() => writeFile(source(partial), content));
  assert.equal(await readFile(built(partial), 'utf8'), content);

  const replaced = `${content}<!-- atomic replacement -->\n`;
  await project.change(() => replaceAtomically(source(partial), replaced));
  assert.equal(await readFile(built(partial), 'utf8'), replaced);
  await assert.rejects(stat(built(`${partial}.tmp`)), { code: 'ENOENT' });

  const renamed = partial.replace('/nested/', '/nested/renamed-');
  await project.change(() => rename(source(partial), source(renamed)));
  assert.equal(await readFile(built(renamed), 'utf8'), replaced);
  await assert.rejects(stat(built(partial)), { code: 'ENOENT' });
  await project.change(() => rm(source(renamed)));
  await assert.rejects(stat(built(renamed)), { code: 'ENOENT' });

  const replacedExisting = `${existing}\n<!-- atomic replacement -->\n`;
  await project.change(() => replaceAtomically(source('templates/actor/charactersheet.hbs'), replacedExisting));
  assert.equal(await readFile(built('templates/actor/charactersheet.hbs'), 'utf8'), replacedExisting);

  // Atomic replacement of the code entry keeps watching for later edits.
  const entry = join(root, 'src', 'module', 'ewhen.js');
  const originalEntry = await readFile(entry, 'utf8');
  const marker = 'watch-entry-replacement-marker';
  await project.change(() => replaceAtomically(
    entry,
    `${originalEntry}\nglobalThis.__watchMarker = '${marker}';\n`,
  ));
  assert.ok((await readFile(built('module/ewhen.js'), 'utf8')).includes(marker));
  const followUp = 'watch-entry-follow-up-marker';
  await project.change(() => writeFile(entry, `${originalEntry}\nglobalThis.__watchMarker = '${followUp}';\n`));
  assert.ok((await readFile(built('module/ewhen.js'), 'utf8')).includes(followUp));
});

const LIVE_FILES = [
  'system.json',
  'template.json',
  'module/ewhen.js',
  'styles/ewhen.css',
  'lang/en.json',
  'lang/fr.json',
  'templates/actor/charactersheet.hbs',
];

async function snapshotBuild(project) {
  const { root, built } = project;
  return {
    entries: (await readdir(join(root, 'build'))).sort(),
    lang: (await readdir(built('lang'))).sort(),
    files: Object.fromEntries(await Promise.all(LIVE_FILES.map(async name => [name, await readFile(built(name), 'utf8')]))),
  };
}

async function assertFailedBuildKeepsOutput(project, action) {
  const before = await snapshotBuild(project);
  await project.fail(action);
  assert.deepEqual(await snapshotBuild(project), before);
}

test('watch builds keep live output after failed builds and recover on the next valid edit', { timeout: 60000 }, async t => {
  const project = await watchProject(t);
  const { root, built } = project;
  await project.start();
  const badCatalog = join(root, 'src', 'lang', 'bad.json');
  await assertFailedBuildKeepsOutput(project, () => writeFile(badCatalog, '{"broken": ['));
  await assert.rejects(stat(built('lang/bad.json')), { code: 'ENOENT' });
  await project.change(() => writeFile(badCatalog, JSON.stringify({ fixed: true })));
  assert.deepEqual(await readJson(built('lang/bad.json')), { fixed: true });
  // The directory watch must keep reporting new catalogs after recovery.
  const after = join(root, 'src', 'lang', 'after.json');
  await project.change(() => writeFile(after, JSON.stringify({ name: 'After recovery' })));
  assert.deepEqual(await readJson(built('lang/after.json')), { name: 'After recovery' });

  const templateSource = join(root, 'src', 'template.json');
  const originalTemplate = await readFile(templateSource, 'utf8');
  await assertFailedBuildKeepsOutput(project, () => writeFile(templateSource, '{"broken": ['));
  await project.change(() => writeFile(templateSource, originalTemplate));
  assert.deepEqual(await readJson(built('template.json')), JSON.parse(originalTemplate));

  const entry = join(root, 'src', 'module', 'ewhen.js');
  const originalEntry = await readFile(entry, 'utf8');
  await assertFailedBuildKeepsOutput(project, () => writeFile(entry, 'export const = ;\n'));
  await project.change(() => writeFile(entry, originalEntry));
  assert.ok((await readFile(built('module/ewhen.js'), 'utf8')).includes('Initializing Everywhen System'));
  const final = join(root, 'src', 'lang', 'final.json');
  await project.change(() => writeFile(final, JSON.stringify({ name: 'Final recovery' })));
  assert.deepEqual(await readJson(built('lang/final.json')), { name: 'Final recovery' });
});
