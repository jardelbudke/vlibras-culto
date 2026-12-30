// Transforma os resultados do reconhecimento de voz do Chrome em trechos, cortando em
// pontos naturais da fala: resultado final, pausa, conectivo ou tamanho máximo.
// Tudo o que vem depois do último resultado final é tratado como um texto só, porque o
// Chrome divide e junta os resultados provisórios livremente.
// Os motivos do corte ('pausa', 'limite'...) vão para o registro do teste, por isso em português.

const splitWords = t => t.trim().split(/\s+/).filter(Boolean);
const normalize = w => (w ?? '').toLocaleLowerCase('pt-BR').replace(/[^\p{L}\p{N}-]/gu, '');
const same = (a, b) => normalize(a) === normalize(b);
const wordSet = t => new Set(t.split(' '));

// Abrem uma ideia nova: bom lugar para cortar antes delas.
const CONNECTIVES = wordSet('mas porém porque pois então portanto quando enquanto embora');
const PRONOUNS = wordSet('eu você ele ela nós vocês eles elas');
// Não fazem sentido no fim de um trecho: ficam para o próximo.
const DANGLING = wordSet('a o as os um uma de da do das dos em na no nas nos por pelo pela com sem para pra que e ou se ao à aos às meu minha seu sua nosso nossa mas porque quando');

export class SpeechCapture {
  constructor(onSegment, { now = Date.now, onCorrection = () => {}, pause = 700, minimum = 4, maximum = 14, margin = 3 } = {}) {
    Object.assign(this, { onSegment, now, onCorrection, pause, minimum, maximum });
    this.margin = margin;   // últimas palavras seguradas durante a fala, pois o Chrome ainda pode corrigi-las
    this.#reset();
  }

  #reset() {
    this.finals = 0;        // quantos resultados finais já foram tratados nesta sessão
    this.sent = [];         // palavras já enviadas do texto ainda não finalizado
    this.interim = [];
    this.changedAt = this.now();
    this.since = null;      // quando apareceu a primeira palavra ainda não enviada
  }

  #send(words, reason) {
    if (!words.length) return;
    this.onSegment(words.join(' '), reason, this.since ?? this.now());
    this.since = null;
  }

  #sendUpTo(end, reason) {
    const start = this.sent.length;
    while (end > start && DANGLING.has(normalize(this.interim[end - 1]))) end--;
    if (end <= start) return false;
    const words = this.interim.slice(start, end);
    this.#send(words, reason);
    this.sent.push(...words);
    if (this.interim.length > end) this.since = this.now();
    return true;
  }

  #startsIdea(i) {
    const word = normalize(this.interim[i]);
    const following = normalize(this.interim[i + 1]);
    return CONNECTIVES.has(word) || (word === 'e' && PRONOUNS.has(following)) || (word === 'para' && following === 'que');
  }

  process(results) {
    while (this.finals < results.length && results[this.finals].isFinal) {
      const words = splitWords(results[this.finals][0].transcript);
      const before = this.sent.slice(0, words.length);
      const after = words.slice(0, before.length);
      if (before.some((w, i) => !same(w, after[i]))) this.onCorrection(before.join(' '), after.join(' '));
      this.#send(words.slice(before.length), 'final');
      this.sent = this.sent.slice(words.length);
      this.interim = this.interim.slice(words.length);
      this.finals++;
    }

    let text = '';
    for (let i = this.finals; i < results.length; i++) text += ' ' + results[i][0].transcript;
    const current = splitWords(text);

    let stable = 0;
    while (stable < current.length && stable < this.interim.length &&
           same(current[stable], this.interim[stable])) stable++;
    if (stable < current.length || current.length !== this.interim.length) this.changedAt = this.now();
    this.interim = current;
    if (current.length > this.sent.length) this.since ??= this.now();

    const upTo = Math.min(stable, current.length - this.margin);
    for (let i = this.sent.length + this.minimum; i < upTo; i++) {
      if (this.#startsIdea(i) && this.#sendUpTo(i, 'conectivo')) i = this.sent.length + this.minimum - 1;
    }
    if (upTo - this.sent.length >= this.maximum) this.#sendUpTo(upTo, 'limite');
  }

  // Chamar várias vezes por segundo: percebe a pausa pelo texto que parou de mudar.
  check() {
    if (this.interim.length > this.sent.length && this.now() - this.changedAt >= this.pause) {
      this.#sendUpTo(this.interim.length, 'pausa');
    }
  }

  // Parte ainda não enviada, para mostrar no painel.
  get pending() { return this.interim.slice(this.sent.length).join(' '); }

  // Chamar quando a escuta termina ou reinicia: envia a sobra e começa do zero.
  finish() {
    this.#send(this.interim.slice(this.sent.length), 'fim da escuta');
    this.#reset();
  }
}
