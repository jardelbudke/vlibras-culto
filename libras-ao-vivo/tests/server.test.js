// Roda o teste em Python junto com o npm test.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runPython } from './python.js';

test('link do celular usa outra porta quando a 443 está ocupada (Python)', () => {
  const r = runPython('test_server.py');
  assert.equal(r.status, 0, r.stdout + r.stderr);
});
