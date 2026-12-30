// Roda um script com o mesmo Python do run.bat.
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PYTHON_DIR = 'C:\\IgrejaLibras\\python';

export function runPython(script, ...args) {
  const version = readdirSync(PYTHON_DIR).find(n => n.startsWith('cpython-3.12.'));
  if (!version) throw new Error('Rode primeiro o install.bat');
  const path = fileURLToPath(new URL(script, import.meta.url));
  return spawnSync(`${PYTHON_DIR}\\${version}\\python.exe`, ['-B', path, ...args], { encoding: 'utf8', env: { ...process.env, PYTHONUTF8: '1' } });
}
