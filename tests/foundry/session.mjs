// Session expectations shared by the browser suites: the joined tab must be a ready Foundry 14 GM in ewhen-dev
// running ewhen-ng.
import { SYSTEM_ID } from '../../src/module/systemId.js';

export const DEV_WORLD_ID = 'ewhen-dev';
export const FOUNDRY_GENERATION = 14;

export function sessionState(game) {
  return {
    ready: game?.ready === true,
    generation: game?.release?.generation,
    world: game?.world?.id,
    system: game?.system?.id,
    isGM: game?.user?.isGM === true,
  };
}

export function sessionProblems(game) {
  const { ready, generation, world, system, isGM } = sessionState(game);
  const issues = [];
  if (!ready) issues.push(`not ready: game.ready is ${String(game?.ready)}, expected true`);
  if (generation !== FOUNDRY_GENERATION) {
    issues.push(`wrong Foundry generation: ${String(generation)}, expected ${FOUNDRY_GENERATION}`);
  }
  if (world !== DEV_WORLD_ID) issues.push(`wrong world: ${String(world)}, expected ${DEV_WORLD_ID}`);
  if (system !== SYSTEM_ID) issues.push(`wrong system: ${String(system)}, expected ${SYSTEM_ID}`);
  if (!isGM) issues.push(`not a GM: game.user.isGM is ${String(game?.user?.isGM)}, expected true`);
  return issues;
}
