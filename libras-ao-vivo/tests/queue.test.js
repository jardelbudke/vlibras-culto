import test from 'node:test';
import assert from 'node:assert/strict';
import { SignQueue, shorten, chooseSpeed, weigh } from '../web/queue.js';

const tick = () => new Promise(r => setImmediate(r));
function create(extra = {}) {
  const played = [];
  const clock = { t: 1000 };
  const queue = new SignQueue({ translate: async t => t.toUpperCase(), play: b => played.push(b), now: () => clock.t, ...extra });
  return { queue, played, clock };
}

test('20 trechos tocam em ordem, um lote por vez', async () => {
  const { queue, played } = create();
  queue.setScreenReady(true);
  for (let i = 0; i < 20; i++) queue.add(`trecho ${i} com cinco palavras`);
  let n = 0;
  while (queue.pending.length && n++ < 100) {
    for (let k = 0; k < 50; k++) await tick();
    assert.equal(played.length, n, 'só um lote enquanto o avatar não termina');
    queue.finished(played.at(-1).batch);
  }
  const order = played.map(b => b.gloss).join(' ').match(/TRECHO \d+/g);
  assert.deepEqual(order, Array.from({ length: 20 }, (_, i) => `TRECHO ${i}`));
});

test('tradução lenta do primeiro segura os seguintes', async () => {
  let release;
  const { queue, played } = create({ translate: t => t === 'a' ? new Promise(r => { release = () => r('A'); }) : Promise.resolve(t.toUpperCase()) });
  queue.setScreenReady(true);
  queue.add('a'); queue.add('b');
  await tick();
  assert.equal(played.length, 0);
  release(); await tick(); await tick();
  assert.equal(played[0].gloss, 'A');
});

test('aviso de término repetido ou antigo é ignorado', async () => {
  const { queue, played } = create({ signsPerBatch: 1 });
  queue.setScreenReady(true);
  queue.add('a'); queue.add('b');
  await tick(); await tick();
  const first = played[0].batch;
  queue.finished(first); queue.finished(first);
  assert.equal(played.length, 2);
  assert.equal(queue.pending.length, 1);
});

test('avatar sem resposta não trava a fila, mas pausa não conta', async () => {
  const { queue, played, clock } = create({ signsPerBatch: 1 });
  queue.setScreenReady(true);
  queue.add('a'); queue.add('b');
  await tick(); await tick();
  queue.setPaused(true); clock.t += 100000; queue.check();
  assert.equal(played.length, 1);
  queue.setPaused(false); clock.t += 46000; queue.check();
  assert.equal(played.length, 2);
  assert.match(queue.items[0].warning, /não respondeu/);
});

test('falha do tradutor cai para palavra por palavra, com aviso', async () => {
  const { queue, played } = create({ translate: async () => { throw new Error('x'); } });
  queue.setScreenReady(true);
  queue.add('Jesus, ama você!');
  await tick(); await tick();
  assert.equal(played[0].gloss, 'JESUS AMA VOCÊ');
  assert.match(queue.items[0].warning, /sem tradução/);
});

test('telão recarregado repete o lote interrompido', async () => {
  const { queue, played } = create();
  queue.setScreenReady(true);
  queue.add('a'); await tick();
  queue.setScreenReady(false); queue.setScreenReady(true);
  assert.equal(played.length, 2);
  assert.equal(played[1].gloss, 'A');
});

test('recarregar o painel recupera a fila; sobra de outro culto não volta', async () => {
  const { queue } = create();
  queue.add('a'); queue.add('b'); await tick(); await tick();
  const saved = queue.export();
  const reloaded = create(); reloaded.queue.import(saved);
  assert.deepEqual(reloaded.queue.pending.map(i => i.text), ['a', 'b']);
  const later = create(); later.clock.t += 3 * 3600 * 1000; later.queue.import(saved);
  assert.equal(later.queue.items.length, 0);
});

test('velocidade sobe com o atraso e respeita o máximo', () => {
  assert.equal(chooseSpeed(0, 2), 1);
  assert.equal(chooseSpeed(9, 2), 1.5);
  assert.equal(chooseSpeed(11, 2), 1.75);
  assert.equal(chooseSpeed(12, 2), 2);
  assert.equal(chooseSpeed(30, 2), 2);
  assert.equal(chooseSpeed(500, 2), 2);
  assert.equal(chooseSpeed(500, 3), 3);
});

test('velocidade mínima vale sem atraso, mas nunca passa da máxima', () => {
  assert.equal(chooseSpeed(0, 2, 1.25), 1.25);
  assert.equal(chooseSpeed(9, 2, 1.25), 1.5);
  assert.equal(chooseSpeed(0, 1.5, 2), 1.5);
});

test('encurtar preserva negação, pessoa e número e nunca devolve vazio', () => {
  assert.equal(shorten('EU NÃO QUERER QUE VOCÊ SER TRISTE [PONTO]'), 'EU NÃO QUERER VOCÊ TRISTE');
  assert.equal(shorten('CAPÍTULO 3 DE JOÃO'), 'CAPÍTULO 3 JOÃO');
  assert.equal(shorten('NÃO_ESTAR'), 'NÃO_ESTAR');
  assert.equal(shorten('QUE [PONTO]'), 'QUE [PONTO]');
});

test('só encurta e junta lotes maiores quando há atraso', async () => {
  const { queue, played } = create();
  queue.add('deus que ama');
  await tick(); await tick();
  queue.setScreenReady(true);
  assert.equal(played[0].gloss, 'DEUS QUE AMA');
  for (let i = 0; i < 12; i++) queue.add('deus que ama você');
  for (let k = 0; k < 50; k++) await tick();
  queue.finished(played[0].batch);
  assert.ok(!played[1].gloss.includes('QUE'));
  assert.equal(played[1].gloss.split(' ').length, 30);
  assert.equal(played[1].parts.reduce((s, p) => s + p.signs, 0), 30);
});

test('fila que cresce acelera o lote que já está no avatar, sem passar da máxima', async () => {
  const adjustments = [];
  const { queue, played } = create({ adjust: a => adjustments.push(a) });
  queue.setScreenReady(true);
  queue.add('deus ama você');
  await tick(); await tick();
  assert.equal(played[0].speed, 1.25);
  assert.equal(adjustments.length, 0, 'sem fila, o ritmo do lote não muda');
  for (let i = 0; i < 12; i++) queue.add('jesus ama a igreja toda');
  for (let k = 0; k < 60; k++) await tick();
  assert.equal(played.length, 1, 'o lote em andamento não é interrompido');
  assert.equal(adjustments.at(-1).batch, played[0].batch);
  assert.equal(queue.speed, 2);
  assert.equal(adjustments.at(-1).factor, 2 / 1.25);
  queue.clear();
});

test('palavra soletrada é marcada pela posição no lote e pesa mais no atraso', async () => {
  const translate = async t => ({ gloss: t.toUpperCase(), missing: ['JARDEL'] });
  const { queue, played } = create({ translate });
  queue.setScreenReady(true);
  queue.add('olá jardel'); queue.add('jardel ama');
  await tick(); await tick();
  assert.deepEqual(played[0].spelled, [1]);
  queue.finished(played[0].batch);
  assert.deepEqual(played[1].spelled, [0]);
  assert.ok(weigh('OLÁ JARDEL', ['JARDEL']) > 4, 'seis letras custam mais que um sinal');
  assert.equal(weigh('OLÁ JARDEL'), 2);
  const unhurried = create({ translate });
  unhurried.queue.quickSpelling = false;
  unhurried.queue.setScreenReady(true);
  unhurried.queue.add('olá jardel');
  await tick(); await tick();
  assert.deepEqual(unhurried.played[0].spelled, []);
});

test('trecho só com vício de fala não vai para o avatar e não trava a fila', async () => {
  const { queue, played } = create({ translate: async t => ({ gloss: t === 'né' ? '' : t.toUpperCase(), missing: [] }) });
  queue.setScreenReady(true);
  queue.add('né'); queue.add('amém');
  for (let k = 0; k < 10; k++) await tick();
  assert.equal(played.length, 1);
  assert.equal(played[0].gloss, 'AMÉM');
  assert.equal(queue.items[0].status, 'done');
});

test('encurtar paradas só reduz o atraso estimado com o ritmo de intérprete', () => {
  const { queue } = create();
  queue.add('deus ama você e a sua família');
  const normal = queue.delay;
  queue.trimHolds = true;
  assert.equal(queue.delay, normal);
  queue.interpreterPacing = true;
  const shortest = queue.delay;
  queue.trimHolds = false;
  assert.ok(shortest < queue.delay);
});
