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

test('comparison uses the final path segment', async () => {
  const matching = await ruleMessages(
    '<form>\n  <input type="text" name="system.main_attributes.mind.rank" value="{{main_attributes.agility.rank}}">\n</form>\n',
  );
  assert.deepEqual(matching, []);

  const mismatching = await ruleMessages(
    '<form>\n  <input type="text" name="system.main_attributes.mind.rank" value="{{main_attributes.agility.agility}}">\n</form>\n',
  );
  assert.equal(mismatching.length, 1);
  assert.match(mismatching[0].message, /"system\.main_attributes\.mind\.rank"/);
  assert.match(mismatching[0].message, /"main_attributes\.agility\.agility"/);
  assert.match(mismatching[0].message, /"rank"/);
});

test('matching simple, nested, equivalent-root and context-relative bindings pass', async () => {
  const messages = await ruleMessages([
    '<form>',
    '  <input type="text" name="system.foo" value="{{foo}}">',
    '  <input type="text" name="system.foo" value="{{system.foo}}">',
    '  <input type="text" name="system.foo" value="{{this.foo}}">',
    '  <input type="text" name="system.foo" value="{{@root.foo}}">',
    '  <input type="text" name="system.foo" value="{{actor.system.foo}}">',
    '  <input type="text" name="system.resources.lifeblood.misc_lfb" value="{{resources.lifeblood.misc_lfb}}">',
    '  {{#with main_attributes.mind}}',
    '    <input type="text" name="system.main_attributes.mind.rank" value="{{rank}}">',
    '  {{/with}}',
    '</form>',
    '',
  ].join('\n'));
  assert.deepEqual(messages, []);
});

test('only exact name and value attributes are read', async () => {
  const ignored = await ruleMessages([
    '<form>',
    '  <input data-name="system.bar" name="system.foo" value="{{foo}}">',
    '  <input data-name="system.foo" id="dialog" value="{{bar}}">',
    '</form>',
    '',
  ].join('\n'));
  assert.deepEqual(ignored, []);

  const mismatch = await ruleMessages('<input data-value="{{foo}}" name="system.foo" value="{{bar}}">');
  assert.equal(mismatch.length, 1);
  assert.match(mismatch[0].message, /"system\.foo"/);
  assert.match(mismatch[0].message, /"bar"/);
  assert.match(mismatch[0].message, /"foo"/);
});

test('attribute spacing, quoted angle brackets, comments and hyphen paths are handled', async () => {
  const messages = await ruleMessages([
    '<form>',
    '  <input name = "system.foo" value = "{{bar}}">',
    '  <input title="a > b" name="system.foo" value="{{bar}}">',
    '  <input name="system.foo" value="{{other-field}}">',
    '  <!-- <input name="system.foo" value="{{bar}}"> -->',
    '  <input name="system.other-field" value="{{other-field}}">',
    '</form>',
    '',
  ].join('\n'));
  assert.equal(messages.length, 3);
  for (const message of messages) {
    assert.equal(message.ruleId, RULE);
    assert.match(message.message, /"system\.foo"/);
  }
  assert.deepEqual(messages.map(message => message.line), [2, 3, 4]);
  assert.match(messages[2].message, /"other-field"/);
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
