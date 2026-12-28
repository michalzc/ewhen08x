import { spawn } from 'node:child_process';
import { once } from 'node:events';

// Runs a Node script in a child process and resolves after its output streams have closed.
export async function runNodeScript(script, { args = [], cwd = process.cwd() } = {}) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const child = spawn(process.execPath, [script, ...args], { cwd, env });
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', chunk => stdout += chunk);
  child.stderr.on('data', chunk => stderr += chunk);
  const [code] = await once(child, 'close');
  return { code, stdout, stderr };
}
