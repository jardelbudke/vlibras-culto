import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runPython } from './python.js';

test('resumo aceita lote com trecho falado antes de gravar', () => {
  const folder = mkdtempSync(join(tmpdir(), 'libras-'));
  const log = join(folder, 'teste.jsonl');
  const events = [
    { t: 0, tipo: 'comecou', pausa: 700, maxima: 2, encurtar: true, vozLocal: true },
    { t: 100, tipo: 'lote', lote: 'a', ids: [19], sinais: 4, velocidade: 1 },
    { t: 1000, tipo: 'trecho', id: 20, texto: 'amém', motivo: 'pausa', desde: 500 },
    { t: 1010, tipo: 'traduzido', id: 20, glosa: 'AMÉM', aviso: '' },
    { t: 3000, tipo: 'lote', lote: 'b', ids: [20], sinais: 1, velocidade: 1 },
  ];
  writeFileSync(log, events.map(e => JSON.stringify(e)).join('\n'));
  const r = runPython('../analyze_log.py', log);
  rmSync(folder, { recursive: true });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Do corte ao avatar .*: mediana 2\.0 s/);
});
