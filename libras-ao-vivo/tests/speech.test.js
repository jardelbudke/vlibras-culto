import test from 'node:test';
import assert from 'node:assert/strict';
import { SpeechCapture } from '../web/speech.js';

const results = (...list) => list.map(([transcript, isFinal]) => Object.assign([{ transcript }], { isFinal: !!isFinal }));
const create = () => { const output = []; return [new SpeechCapture(t => output.push(t)), output]; };

test('final entra uma única vez', () => {
  const [c, s] = create();
  c.process(results(['Deus ama você', true]));
  c.process(results(['Deus ama você', true], [' e a sua família']));
  c.process(results(['Deus ama você', true], [' e a sua família', true]));
  assert.deepEqual(s, ['Deus ama você', 'e a sua família']);
});

test('provisório curto não é enviado e a correção vale', () => {
  const [c, s] = create();
  c.process(results(['Deus a mar']));
  assert.deepEqual(s, []);
  c.process(results(['Deus amar vocês', true]));
  assert.deepEqual(s, ['Deus amar vocês']);
});

test('fala longa sem pausa sai em partes, sem repetir nem pular', () => {
  const [c, s] = create();
  const p = Array.from({ length: 40 }, (_, i) => 'p' + i);
  for (let n = 1; n <= 40; n++) c.process(results([p.slice(0, n).join(' ')]));
  assert.ok(s.length >= 2);
  c.process(results([p.join(' '), true]));
  assert.equal(s.join(' '), p.join(' '));
});

test('provisórios divididos e depois juntados não duplicam', () => {
  const [c, s] = create();
  const p = Array.from({ length: 20 }, (_, i) => 'p' + i);
  const split = results([p.slice(0, 6).join(' ')], [p.slice(6).join(' ')]);
  c.process(split); c.process(split);
  assert.equal(s.length, 1);
  c.process(results([p.slice(0, 6).join(' '), true], [p.slice(6).join(' ')]));
  c.process(results([p.slice(0, 6).join(' '), true], [p.slice(6).join(' '), true]));
  assert.equal(s.join(' '), p.join(' '));
});

test('reinício envia a sobra e a nova sessão começa do zero', () => {
  const [c, s] = create();
  c.process(results(['vamos orar', true], ['pela igreja']));
  c.finish(); c.finish();
  c.process(results(['amém', true]));
  assert.deepEqual(s, ['vamos orar', 'pela igreja', 'amém']);
});

function withClock() {
  const output = [], corrections = [], clock = { t: 0 };
  const c = new SpeechCapture((t, reason) => output.push([t, reason]), { now: () => clock.t, onCorrection: (a, b) => corrections.push([a, b]) });
  const speak = sentence => { // uma palavra a cada 300 ms
    const p = sentence.split(' ');
    for (let n = 1; n <= p.length; n++) { clock.t += 300; c.process(results([p.slice(0, n).join(' ')])); c.check(); }
  };
  return { c, output, corrections, clock, speak };
}

test('pausa envia tudo, e o final que chega depois não repete', () => {
  const { c, output, clock, speak } = withClock();
  speak('Deus ama você');
  assert.deepEqual(output, []);
  clock.t += 700; c.check(); c.check();
  assert.deepEqual(output, [['Deus ama você', 'pausa']]);
  c.process(results(['Deus ama você', true]));
  assert.equal(output.length, 1);
});

test('corta antes do conectivo', () => {
  const { output, speak } = withClock();
  speak('a vida às vezes é difícil mas Deus cuida de cada um');
  assert.deepEqual(output, [['a vida às vezes é difícil', 'conectivo']]);
});

test('palavra solta não encerra o trecho e não se perde', () => {
  const { c, output, clock, speak } = withClock();
  speak('vamos speak sobre a');
  clock.t += 700; c.check();
  assert.deepEqual(output, [['vamos speak sobre', 'pausa']]);
  c.process(results(['vamos speak sobre a graça', true]));
  assert.deepEqual(output[1], ['a graça', 'final']);
});

test('fala sem pausa nem conectivo respeita o limite', () => {
  const { output, speak } = withClock();
  speak(Array.from({ length: 30 }, (_, i) => 'p' + i).join(' '));
  assert.ok(output.length >= 1);
  assert.ok(output.every(([t, r]) => r === 'limite' && t.split(' ').length <= 16));
});

test('correção depois do corte é avisada e não duplica', () => {
  const { c, output, corrections, clock, speak } = withClock();
  speak('Jesus salva todos');
  clock.t += 700; c.check();
  c.process(results(['Jesus salvou todos nós', true]));
  assert.deepEqual(output.map(s => s[0]), ['Jesus salva todos', 'nós']);
  assert.deepEqual(corrections, [['Jesus salva todos', 'Jesus salvou todos']]);
});

test('teste real: corta antes de "para que" e não deixa "sem" solto', () => {
  const { c, output, clock, speak } = withClock();
  const sentence = 'que Deus criou unigênito para que todo o que nele crê não pereça sem';
  speak(sentence);
  clock.t += 700; c.check();
  assert.deepEqual(output, [['que Deus criou unigênito', 'conectivo'], ['para que todo o que nele crê não pereça', 'pausa']]);
  assert.equal(c.pending, 'sem');
});
