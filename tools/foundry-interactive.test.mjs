import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KNOWN_REROLL_REASON, isKnownRerollFailure, rerollPcInitiative } from '../tests/foundry/interactive.mjs';

function recorder() {
  const checks = [];
  const skipped = {};
  return {
    checks,
    skipped,
    context: {
      check(name, ok, detail) {
        checks.push({ name, ok: Boolean(ok), ...(detail === undefined ? {} : { detail }) });
        return Boolean(ok);
      },
      skip(name, reason) {
        skipped[name] = String(reason);
      },
    },
  };
}

test('a known single-PC reroll failure is skipped separately from checks', async () => {
  const { checks, skipped, context } = recorder();
  const combat = {
    async rollInitiative() {
      throw new ReferenceError('diceModel is not defined');
    },
  };
  const name = 'combat:priority:rerollPC';

  await rerollPcInitiative(context, name, combat, 'combatant-1');

  assert.deepEqual(checks, []);
  assert.equal(skipped[name], KNOWN_REROLL_REASON);
  assert.match(skipped[name], /EW-3/);
  assert.match(skipped[name], /#11/);
  assert.equal(isKnownRerollFailure(new Error('diceModel is not defined')), true);
  assert.equal(isKnownRerollFailure(new Error('something else')), false);
});

test('an unexpected single-PC reroll error is thrown as a regression', async () => {
  for (const failure of [new Error('unexpected reroll regression'), 0]) {
    const { checks, skipped, context } = recorder();
    const combat = {
      async rollInitiative() {
        throw failure;
      },
    };

    let caught;
    try {
      await rerollPcInitiative(context, 'combat:rolled:rerollPC', combat, 'combatant-1');
    } catch (error) {
      caught = error;
    }
    assert.equal(caught, failure);
    assert.deepEqual(checks, []);
    assert.deepEqual(skipped, {});
  }
});

test('a fixed single-PC reroll records a passing check instead of a known failure', async () => {
  const { checks, skipped, context } = recorder();
  const rolls = [];
  const combat = {
    async rollInitiative(ids) {
      rolls.push(ids);
    },
  };

  await rerollPcInitiative(context, 'combat:rolled:rerollPC', combat, 'combatant-1');

  assert.deepEqual(rolls, [['combatant-1']]);
  assert.deepEqual(checks, [{ name: 'combat:rolled:rerollPC', ok: true }]);
  assert.deepEqual(skipped, {});
});
