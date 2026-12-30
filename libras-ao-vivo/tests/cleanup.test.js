// Roda o teste em Python junto com o npm test, com o mesmo Python do run.bat.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PYTHON_DIR = 'C:\\IgrejaLibras\\python';

test('limpeza da fala (Python)', () => {
  const version = readdirSync(PYTHON_DIR).find(n => n.startsWith('cpython-3.12.'));
  assert.ok(version, 'Rode primeiro o install.bat');
  const script = fileURLToPath(new URL('test_cleanup.py', import.meta.url));
  const r = spawnSync(`${PYTHON_DIR}\\${version}\\python.exe`, ['-B', script], { encoding: 'utf8', env: { ...process.env, PYTHONUTF8: '1' } });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});
