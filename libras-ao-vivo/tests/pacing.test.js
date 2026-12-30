// Roda o teste em Python junto com o npm test.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runPython } from './python.js';

test('encurtar paradas dos sinais (Python)', () => {
  const r = runPython('test_pacing.py');
  assert.equal(r.status, 0, r.stdout + r.stderr);
});
