import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const TEMPLATE_PATH = join(ROOT, 'public/templates/fixture.hbs');
const RULE = 'handlebars/input-shows-named-field';
const eslint = new ESLint({ cwd: ROOT });

const messagesFor = async text => (await eslint.lintText(text, { filePath: TEMPLATE_PATH }))[0].messages;
const ruleMessages = async text => (await messagesFor(text)).filter(message => message.ruleId === RULE);

test('a mismatched simple field binding fails with its location and field names', async () => {
  const messages = await ruleMessages('<form>\n  <input type="text" name="system.foo" value="{{bar}}">\n</form>\n');
  assert.equal(messages.length, 1);
  assert.equal(messages[0].ruleId, RULE);
  assert.deepEqual({ line: messages[0].line, column: messages[0].column }, { line: 2, column: 3 });
  assert.match(messages[0].message, /"system\.foo"/);
  assert.match(messages[0].message, /"bar"/);
  assert.match(messages[0].message, /"foo"/);
});

test('a mismatch under the same leaf fails with the full expected field path', async () => {
  const messages = await ruleMessages(
    '<form>\n  <input type="text" name="system.main_attributes.mind.rank" value="{{main_attributes.agility.rank}}">\n</form>\n',
  );
  assert.equal(messages.length, 1);
  assert.match(messages[0].message, /"system\.main_attributes\.mind\.rank"/);
  assert.match(messages[0].message, /"main_attributes\.agility\.rank"/);
  assert.match(messages[0].message, /"main_attributes\.mind\.rank"/);
});

test('matching simple and nested bindings pass', async () => {
  const messages = await ruleMessages([
    '<form>',
    '  <input type="text" name="system.foo" value="{{foo}}">',
    '  <input type="text" name="system.foo" value="{{system.foo}}">',
    '  <input type="text" name="system.resources.lifeblood.misc_lfb" value="{{resources.lifeblood.misc_lfb}}">',
    '</form>',
    '',
  ].join('\n'));
  assert.deepEqual(messages, []);
});

test('dynamic field names pass', async () => {
  const messages = await ruleMessages([
    '<form>',
    '  <input type="text" name="system.{{field}}" value="{{other}}">',
    '  <input type="text" name="system.attributes.{{key}}.base" value="{{other}}">',
    '  <input type="text" name="{{field}}" value="{{other}}">',
    '</form>',
    '',
  ].join('\n'));
  assert.deepEqual(messages, []);
});

test('a mismatch in a multiline input reports at the input tag', async () => {
  const messages = await ruleMessages([
    '<form>',
    '  <input',
    '    type="text"',
    '    name="system.foo"',
    '    value="{{bar}}"',
    '  >',
    '</form>',
    '',
  ].join('\n'));
  assert.equal(messages.length, 1);
  assert.deepEqual({ line: messages[0].line, column: messages[0].column }, { line: 2, column: 3 });
});

test('legacy dialog and non-system inputs pass', async () => {
  const messages = await ruleMessages([
    '<form>',
    '  <input type="text" id="bonus" value="{{foo}}">',
    '  <input type="text" id="penalty" value="{{bar}}">',
    '  <input type="text" name="bonus" value="{{other}}">',
    '  <input type="text" name="armor.system.equipped" value="{{armor.system.equipped}}">',
    '  <input type="text" name="name" value="{{actor.name}}">',
    '</form>',
    '',
  ].join('\n'));
  assert.deepEqual(messages, []);
});

test('checkboxes, static values and helper values pass', async () => {
  const messages = await ruleMessages([
    '<form>',
    '  <input type="checkbox" name="system.foo" {{checked foo}} >',
    '  <input type="text" name="system.foo" value="0">',
    '  <input type="text" name="system.foo" value="{{proper bar}}">',
    '</form>',
    '',
  ].join('\n'));
  assert.deepEqual(messages, []);
});

test('current templates lint cleanly', async () => {
  const results = await eslint.lintFiles(['public/templates/**/*.hbs']);
  assert.ok(results.length > 0);
  for (const result of results) {
    assert.deepEqual(result.messages, [], result.filePath);
  }
});
