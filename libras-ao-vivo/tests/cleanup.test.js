// Roda o teste em Python junto com o npm test.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runPython } from './python.js';

test('limpeza da fala (Python)', () => {
  const r = runPython('test_cleanup.py');
  assert.equal(r.status, 0, r.stdout + r.stderr);
});
