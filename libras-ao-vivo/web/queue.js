// Fila de trechos: o primeiro a ser falado é o primeiro a ser sinalizado.
// Não depende da tela; recebe por parâmetro como traduzir e como tocar.
// Os eventos de onEvent vão para o registro do teste: nomes e campos em português são o formato do arquivo.

export const SECONDS_PER_SIGN = 1.7;   // medido no avatar oficial, em velocidade 1, dentro de uma frase
const SECONDS_PER_LETTER = 1;          // palavra sem sinal é soletrada, letra por letra
export const SPELLING_BOOST = 1.6;     // quanto a soletração corre além do ritmo do momento
const INTERPRETER_PACING = 0.68;       // sinais com as pontas encurtadas levam 68% do tempo (medido)
const TRIMMED_PACING = 0.63;           // com as paradas também curtas (estimado pela duração dos arquivos)
export const BATCH_DELAY = 1.2;        // segundos além dos sinais, já com o início rápido do telão
const DELAY_TO_TIGHTEN = 20;           // a partir daqui, encurta as frases e junta mais sinais por lote
const TIGHT_BATCH_SIGNS = 30;
const NO_PROGRESS_MS = 45000;
const EXPIRY_MS = 2 * 60 * 60 * 1000;
const KEEP_DONE = 200;

export const countSigns = gloss => (gloss || '').split(/\s+/).filter(Boolean).length;

// Quanto um trecho custa, em sinais comuns: a palavra soletrada pesa conforme o número de letras.
export function weigh(gloss, missing = [], boost = 1) {
  const spelled = new Set(missing);
  return (gloss || '').split(/\s+/).filter(Boolean).reduce((sum, w) =>
    sum + (spelled.has(w) ? w.replace(/_/g, '').length * SECONDS_PER_LETTER / SECONDS_PER_SIGN / boost : 1), 0);
}

// Palavras de ligação que podem sair quando há atraso. Negação, pessoas, números e ações ficam.
// Lista a validar com uma pessoa surda ou intérprete.
const DROPPABLE = new Set(['QUE', 'POR', 'COM', 'DE', 'EM', 'O', 'A', 'SER', 'ESTAR']);
export function shorten(gloss) {
  const short = gloss.split(/\s+/).filter(s => s && !DROPPABLE.has(s) && !/^\[.*\]$/.test(s)).join(' ');
  return short || gloss;
}

export function chooseSpeed(delay, maximum, minimum = 1) {
  // segundos de fila -> velocidade: calmo até 8 s, e já em 2x a partir de 12 s
  const steps = [[8, 1], [10, 1.5], [12, 1.75], [60, 2], [120, 2.5]];
  const step = steps.find(([limit]) => delay < limit);
  return Math.min(Math.max(step ? step[1] : 3, minimum), maximum); // a máxima sempre vale
}

export class SignQueue {
  // translate devolve a glosa, ou { gloss, missing }. adjust muda o ritmo do lote que já está no avatar.
  constructor({ translate, play, adjust = () => {}, onChange = () => {}, onEvent = () => {}, now = Date.now, signsPerBatch = 24 }) {
    Object.assign(this, { translate, play, adjust, onChange, onEvent, now, signsPerBatch });
    this.items = [];
    this.nextId = 1;
    this.minSpeed = 1.25;
    this.maxSpeed = 2;
    this.speed = 1;
    this.canShorten = true;
    this.quickSpelling = true;
    this.interpreterPacing = false;
    this.trimHolds = false;
    this.screenReady = false;
    this.paused = false;
    this.batch = null;
    this.translating = false;
  }

  get pending() { return this.items.filter(i => i.status !== 'done'); }

  get #spellingBoost() { return this.quickSpelling ? SPELLING_BOOST : 1; }

  // Segundos para sinalizar tudo o que falta, na velocidade dada.
  #remaining(speed) {
    const waiting = this.pending.filter(i => i.status !== 'signing')
      .reduce((s, i) => s + weigh(i.gloss ?? i.text, i.missing, this.#spellingBoost), 0);
    const onAvatar = this.batch ? this.batch.weight * Math.max(0, 1 - this.batch.done / this.batch.signs) : 0;
    const batches = Math.ceil(waiting / TIGHT_BATCH_SIGNS);
    const pacing = !this.interpreterPacing ? 1 : this.trimHolds ? TRIMMED_PACING : INTERPRETER_PACING;
    const perSign = SECONDS_PER_SIGN * pacing;
    return (waiting + onAvatar) * perSign / speed + batches * BATCH_DELAY;
  }

  // Atraso mostrado no painel: conta com a velocidade atual.
  get delay() { return this.#remaining(this.speed); }

  // Trabalho acumulado em velocidade 1: é por ele que a velocidade é escolhida, para ela não oscilar.
  get load() { return this.#remaining(1); }

  add(text, reason = '', since = this.now()) {
    text = text.trim();
    if (!text) return;
    const item = { id: this.nextId++, text, gloss: null, sent: null, status: 'waiting', warning: '', time: this.now() };
    this.items.push(item);
    this.onEvent('trecho', { id: item.id, texto: text, motivo: reason, desde: since });
    this.#advance();
  }

  #advance() {
    this.#translateNext();
    this.#playNext();
    this.#reassess();
    this.onChange();
  }

  // Com o lote já no avatar, acelera se a fila cresceu e volta ao ritmo do lote quando ela esvazia.
  #reassess() {
    if (!this.batch || this.paused) return;
    const speed = Math.max(this.batch.base, chooseSpeed(this.load, this.maxSpeed, this.minSpeed));
    if (speed === this.speed) return;
    this.speed = speed;
    this.onEvent('ritmo', { lote: this.batch.id, velocidade: speed });
    this.adjust({ batch: this.batch.id, factor: speed / this.batch.base });
  }

  async #translateNext() {
    if (this.translating) return;
    const item = this.items.find(i => i.status === 'waiting');
    if (!item) return;
    this.translating = true;
    item.status = 'translating';
    let response = null;
    for (let attempt = 0; attempt < 2 && response === null; attempt++) {
      try { response = await this.translate(item.text); } catch { /* tenta de novo */ }
    }
    let { gloss = null, missing = [] } = typeof response === 'string' ? { gloss: response } : response ?? {};
    item.missing = missing;
    if (gloss === null) {
      // Mesma saída do player oficial: sinaliza as palavras na ordem do português.
      gloss = item.text.toLocaleUpperCase('pt-BR').replace(/[^\p{L}\p{N}\s-]/gu, ' ').replace(/\s+/g, ' ').trim();
      item.warning = 'sem tradução: palavra por palavra';
    }
    item.gloss = gloss.trim();
    this.onEvent('traduzido', { id: item.id, glosa: item.gloss, aviso: item.warning });
    // Só pontuação ou nada: não há o que sinalizar.
    item.status = item.gloss.replace(/\[[^\]]*\]/g, '').trim() ? 'ready' : 'done';
    this.translating = false;
    this.#advance();
  }

  #playNext() {
    if (this.batch || !this.screenReady || this.paused) return;
    const load = this.load;
    const tight = load > DELAY_TO_TIGHTEN;
    const limit = tight ? Math.max(this.signsPerBatch, TIGHT_BATCH_SIGNS) : this.signsPerBatch;
    const items = [];
    let signs = 0;
    for (const item of this.pending) {
      if (item.status !== 'ready') break;             // nunca passa na frente de um trecho anterior
      const sent = tight && this.canShorten ? shorten(item.gloss) : item.gloss;
      const n = countSigns(sent);
      if (items.length && signs + n > limit) break;
      item.sent = sent;
      items.push(item);
      signs += n;
    }
    if (!items.length) return;
    const base = this.speed = chooseSpeed(load, this.maxSpeed, this.minSpeed);
    items.forEach(i => { i.status = 'signing'; });
    const gloss = items.map(i => i.sent).join(' ');
    const missing = new Set(items.flatMap(i => i.missing ?? []));
    // posição, dentro do lote, das palavras que o avatar vai soletrar
    const spelled = this.quickSpelling ? gloss.split(/\s+/).flatMap((w, n) => missing.has(w) ? [n] : []) : [];
    const weight = items.reduce((s, i) => s + weigh(i.sent, i.missing, this.#spellingBoost), 0);
    this.batch = { id: `${this.now()}-${items[0].id}`, items, signs, weight, base, done: 0, seen: this.now() };
    this.onEvent('lote', {
      lote: this.batch.id, ids: items.map(i => i.id), glosa: gloss, sinais: signs, soletrados: spelled.length,
      velocidade: base, atraso: Math.round(this.delay),
    });
    this.play({
      batch: this.batch.id,
      gloss,
      parts: items.map(i => ({ text: i.text, signs: countSigns(i.sent) })),
      speed: base,
      spelled,
      spellingBoost: SPELLING_BOOST,
    });
  }

  progress(batchId, done) {
    if (this.batch?.id !== batchId) return;
    this.batch.done = done;
    this.batch.seen = this.now();
    this.#reassess();
    this.onChange();
  }

  finished(batchId, warning = '') {
    if (this.batch?.id !== batchId) return;                // aviso atrasado de um lote antigo
    for (const item of this.batch.items) {
      item.status = 'done';
      if (warning) item.warning = warning;
    }
    this.onEvent('fim', { lote: batchId, aviso: warning });
    this.batch = null;
    const excess = this.items.length - this.pending.length - KEEP_DONE;
    if (excess > 0) {
      let toRemove = excess;
      this.items = this.items.filter(i => i.status !== 'done' || toRemove-- <= 0);
    }
    this.#advance();
  }

  // Chamar periodicamente: impede que a fila trave se o avatar não avisar que terminou.
  check() {
    if (this.batch && this.screenReady && !this.paused && this.now() - this.batch.seen > NO_PROGRESS_MS) {
      this.finished(this.batch.id, 'o avatar não respondeu');
    }
  }

  // Telão abriu, recarregou ou sumiu. O lote interrompido volta para o começo da fila.
  setScreenReady(ready) {
    this.screenReady = ready;
    if (this.batch) {
      this.batch.items.forEach(i => { i.status = 'ready'; });
      this.batch = null;
    }
    this.#advance();
  }

  setPaused(paused) {
    this.paused = paused;
    if (this.batch) this.batch.seen = this.now();
    this.#advance();
  }

  clear() {
    this.items = this.items.filter(i => i.status === 'done');
    this.batch = null;
    this.#advance();
  }

  export() {
    return JSON.stringify({ saved: this.now(), nextId: this.nextId, items: this.items.slice(-300) });
  }

  import(json) {
    let data;
    try { data = JSON.parse(json); } catch { return; }
    if (!data || this.now() - data.saved > EXPIRY_MS) return; // sobra de outro culto
    this.nextId = data.nextId;
    this.items = data.items.map(i => ({
      ...i, status: i.status === 'done' ? 'done' : i.gloss ? 'ready' : 'waiting',
    }));
    this.#advance();
  }
}
