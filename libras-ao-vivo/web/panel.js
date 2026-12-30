import { SpeechCapture } from './speech.js';
import { SignQueue } from './queue.js';

const $ = id => document.getElementById(id);
// No celular não há segunda janela: o telão fica dentro desta página e conversa pelo mesmo canal.
const phone = new URLSearchParams(location.search).has('phone');
if (phone) {
  document.documentElement.classList.add('phone');
  $('stage').append(Object.assign(document.createElement('iframe'), { src: 'screen.html', title: 'Avatar em Libras' }));
}
const keepScreenOn = () => { if (phone && listening) navigator.wakeLock?.request('screen').catch(() => {}); };
document.addEventListener('visibilitychange', () => { if (!document.hidden) keepScreenOn(); });
const channel = new BroadcastChannel('libras-ao-vivo');
const send = (type, data = {}) => channel.postMessage({ from: 'panel', type, ...data });
function setState(id, text, level = '') { $(id).textContent = text; $(id).className = level; }

// ---------- registro do teste (só texto e tempos, só neste computador) ----------
// Os tipos de evento e os campos ficam em português: é o formato que o analyze_log.py lê.
let recording = null, events = [], uploading = false;
function logEvent(type, data = {}) {
  if (recording) events.push({ t: Date.now() - recording, tipo: type, ...data });
}
async function upload(start) {
  if (uploading || !events.length || !start) return;
  uploading = true;
  const chunk = events.slice(0, 300);
  try {
    const r = await fetch('/record', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ start, events: chunk }),
    });
    if (!r.ok) throw new Error(r.status);
    events.splice(0, chunk.length);
    const { file } = await r.json();
    setState('stRecord', recording ? `Gravando texto em ${file}` : `Teste salvo em ${file}`, recording ? 'warn' : 'good');
  } catch { setState('stRecord', 'O registro não está sendo salvo: reabra o run.bat', 'error'); }
  uploading = false;
}
let lastStart = null;
$('record').onclick = async () => {
  if (recording) { logEvent('parou', { atraso: Math.round(queue.delay) }); recording = null; }
  else {
    if (events.length && lastStart) await upload(lastStart);
    events = [];
    recording = lastStart = Date.now();
    logEvent('comecou', { pausa: capture.pause, minima: queue.minSpeed, maxima: queue.maxSpeed, encurtar: queue.canShorten, soletrar: queue.quickSpelling, ritmoInterprete: queue.interpreterPacing, encurtarParadas: queue.interpreterPacing && queue.trimHolds, vozLocal: $('localVoice').checked, navegador: navigator.userAgent });
    $('stRecord').hidden = false;
    setState('stRecord', 'Gravando texto', 'warn');
  }
  $('record').textContent = recording ? 'Parar gravação' : 'Gravar teste';
  $('record').setAttribute('aria-pressed', String(!!recording));
  upload(lastStart);
};
setInterval(() => upload(lastStart), 2000);
setInterval(() => logEvent('atraso', { segundos: Math.round(queue.delay), trechos: queue.pending.length }), 5000);

// ---------- fila ----------
async function translate(text) {
  const r = await fetch('/translate', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }), signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error(`tradutor: ${r.status}`);
  const { gloss, missing } = await r.json();
  if (missing?.length) logEvent('soletrados', { sinais: missing });
  return { gloss, missing };
}

let drawScheduled = false;
const queue = new SignQueue({
  translate,
  play: batch => send('play', { batch }),
  adjust: pacing => send('pacing', pacing),
  onEvent: logEvent,
  onChange: () => {
    if (drawScheduled) return;
    drawScheduled = true;
    setTimeout(() => { drawScheduled = false; draw(); localStorage.setItem('queue', queue.export()); }, 100);
  },
});

const STATUS_LABELS = { waiting: 'aguardando', translating: 'traduzindo', ready: 'na fila', signing: 'sinalizando agora' };
function row(item) {
  const li = document.createElement('li');
  li.className = item.status;
  li.append(item.text);
  const detail = document.createElement('small');
  const time = new Date(item.time).toLocaleTimeString('pt-BR');
  detail.textContent = [time, STATUS_LABELS[item.status], item.sent ?? item.gloss, item.sent && item.sent !== item.gloss && 'encurtada'].filter(Boolean).join(' · ');
  li.append(detail);
  if (item.warning) {
    const warning = document.createElement('small');
    warning.className = 'warning';
    warning.textContent = item.warning;
    li.append(warning);
  }
  return li;
}
function draw() {
  const pending = queue.pending;
  $('queue').replaceChildren(...pending.map(row));
  $('history').replaceChildren(...queue.items.filter(i => i.status === 'done').reverse().map(row));
  $('total').textContent = pending.length === 1 ? '1 trecho' : `${pending.length} trechos`;
  const s = Math.round(queue.delay);
  const duration = s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`;
  setState('stDelay', `Atraso: ${duration} · velocidade ${String(queue.speed).replace('.', ',')}x`, s < 30 ? 'good' : s < 90 ? 'warn' : 'error');
}

// ---------- telão ----------
let screenSession = null, screenSeen = 0;
channel.onmessage = ({ data }) => {
  if (data.from !== 'screen') return;
  screenSeen = Date.now();
  if (data.session !== screenSession || !queue.screenReady) {
    screenSession = data.session;
    setState('stScreen', 'Telão pronto', 'good');
    queue.setScreenReady(true);
  }
  if (data.type === 'progress') queue.progress(data.batch, data.done);
  if (data.type === 'finished') queue.finished(data.batch);
};
setInterval(() => {
  if (queue.screenReady && Date.now() - screenSeen > 10000) {
    setState('stScreen', 'Telão sem resposta', 'error');
    queue.setScreenReady(false);
  }
  queue.check();
}, 1000);

// ---------- voz ----------
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let listening = false, recognition = null, retryDelay = 300;
const capture = new SpeechCapture((text, reason, since) => queue.add(text, reason, recording ? since - recording : 0), {
  onCorrection: (before, after) => logEvent('corrigido', { antes: before, depois: after }),
});
let lastHeard = '';
setInterval(() => {
  capture.check();
  if (listening) $('hearing').textContent = capture.pending || '...';
}, 100);
const FATAL_ERRORS = {
  'not-allowed': 'Microfone bloqueado: libere no cadeado da barra de endereço',
  'service-not-allowed': 'O Chrome não permitiu o reconhecimento de voz',
  'audio-capture': 'Nenhum microfone encontrado',
  'language-not-supported': 'Português não disponível neste modo de voz',
};

function startRecognition() {
  recognition = new Recognition();
  recognition.lang = 'pt-BR';
  recognition.continuous = true;
  recognition.interimResults = true;
  if ($('localVoice').checked) recognition.processLocally = true;
  recognition.onstart = () => setState('stVoice', 'Ouvindo', 'good');
  recognition.onresult = e => {
    retryDelay = 300;
    capture.process(e.results);
    if (capture.pending !== lastHeard) logEvent('ouvindo', { texto: lastHeard = capture.pending });
  };
  recognition.onerror = e => {
    logEvent('erroVoz', { erro: e.error });
    if (FATAL_ERRORS[e.error]) { listening = false; setState('stVoice', FATAL_ERRORS[e.error], 'error'); }
    else if (e.error === 'network') { retryDelay = Math.min(retryDelay * 2, 5000); setState('stVoice', 'Sem internet para a voz; tentando de novo', 'error'); }
  };
  recognition.onend = () => {
    capture.finish();
    if (listening) setTimeout(() => { if (listening) startRecognition(); }, retryDelay);
    else {
      if (!$('stVoice').classList.contains('error')) setState('stVoice', 'Escuta desligada');
      updateListenButton();
    }
  };
  recognition.start();
}
function updateListenButton() {
  $('listen').textContent = listening ? 'Parar escuta' : 'Iniciar escuta';
  $('listen').classList.toggle('on', listening);
}
$('listen').onclick = () => {
  if (!Recognition) return setState('stVoice', 'Abra esta página no Google Chrome', 'error');
  if (!isSecureContext) return setState('stVoice', 'O microfone só funciona em endereço https', 'error');
  listening = !listening;
  if (listening) { retryDelay = 300; setState('stVoice', 'Ligando...'); startRecognition(); keepScreenOn(); }
  else recognition.stop();
  updateListenButton();
};
addEventListener('offline', () => { if (listening && !$('localVoice').checked) setState('stVoice', 'Sem internet para a voz', 'error'); });

// Voz na própria máquina: só aparece se este Chrome oferecer português.
const LOCAL_VOICE = { langs: ['pt-BR'], processLocally: true };
const saveLocalVoice = () => localStorage.setItem('vozLocal', $('localVoice').checked ? 'sim' : 'nao');
// No celular a opção não aparece: o acesso por ele já precisa de internet.
if (!phone) Recognition?.available?.(LOCAL_VOICE).then(r => {
  $('localVoiceLabel').hidden = r === 'unavailable';
  if (localStorage.getItem('vozLocal') !== 'sim') return;
  $('localVoice').checked = r === 'available';
  if (r !== 'available') setState('stVoice', 'Voz local não instalada: marque "Voz sem internet" de novo', 'warn');
}).catch(() => {});
$('localVoice').onchange = async () => {
  if (!$('localVoice').checked) return saveLocalVoice();
  setState('stVoice', 'Preparando a voz local (baixa uma vez)...', 'warn');
  const ok = await Recognition.install(LOCAL_VOICE).catch(() => false);
  if (!ok) $('localVoice').checked = false;
  saveLocalVoice();
  setState('stVoice', ok ? 'Voz local pronta: pare e inicie a escuta' : 'Não foi possível instalar a voz local', ok ? 'good' : 'error');
};

// ---------- controles ----------
$('pause').onclick = () => {
  const paused = !queue.paused;
  send('pause', { paused });
  queue.setPaused(paused);
  $('pause').textContent = paused ? 'Continuar avatar' : 'Pausar avatar';
};
$('clear').onclick = () => {
  if (!queue.pending.length || !confirm('Descartar tudo o que ainda não foi sinalizado?')) return;
  send('stop');
  queue.clear();
};
$('openScreen').onclick = () => window.open('screen.html', 'telao', 'popup,width=1280,height=720');
// Cada ajuste é lido ao abrir, aplicado e salvo ao mudar.
// As chaves salvas no navegador ficam em português para não perder o que já foi ajustado.
function bindSelect(id, key, fallback, target, field) {
  const apply = () => { target[field] = Number($(id).value); };
  $(id).value = localStorage.getItem(key) || fallback;
  apply();
  $(id).onchange = () => { apply(); localStorage.setItem(key, $(id).value); };
}
function bindCheckbox(id, key, defaultOn, field) {
  const saved = localStorage.getItem(key);
  $(id).checked = queue[field] = defaultOn ? saved !== 'nao' : saved === 'sim';
  $(id).onchange = () => { queue[field] = $(id).checked; localStorage.setItem(key, queue[field] ? 'sim' : 'nao'); };
}
bindSelect('minSpeed', 'minima', '1.25', queue, 'minSpeed');
bindSelect('maxSpeed', 'maxima', '2', queue, 'maxSpeed');
bindSelect('cutPause', 'pausaCorte', '700', capture, 'pause');
bindCheckbox('shorten', 'encurtar', true, 'canShorten');
bindCheckbox('spelling', 'soletrar', true, 'quickSpelling');
// O telão lê esta escolha e recarrega sozinho quando ela muda.
bindCheckbox('interpreter', 'ritmoInterprete', false, 'interpreterPacing');
bindCheckbox('trimHolds', 'encurtarParadas', false, 'trimHolds');
// Encurtar paradas só vale junto com o ritmo de intérprete.
const updateTrimHolds = () => { $('trimHolds').disabled = !$('interpreter').checked; };
$('interpreter').addEventListener('change', updateTrimHolds);
updateTrimHolds();
$('manual').onsubmit = e => { e.preventDefault(); queue.add($('text').value, 'digitado', recording ? Date.now() - recording : 0); $('text').value = ''; };

async function checkServer() {
  try {
    const s = await (await fetch('/status', { signal: AbortSignal.timeout(4000) })).json();
    if (s.translator === 'rules') setState('stTranslator', 'Tradutor local pronto', 'good');
    else if (s.translator === 'loading') setState('stTranslator', 'Tradutor carregando', 'warn');
    else setState('stTranslator', 'Tradutor indisponível: usando palavra por palavra', 'error');
    const n = x => x.toLocaleString('pt-BR');
    if (!s.signs) setState('stSigns', 'Nenhum sinal baixado: tudo será soletrado', 'error');
    else if (s.total && s.signs < s.total) setState('stSigns', `Sinais: ${n(s.signs)} de ${n(s.total)}`, 'warn');
    else setState('stSigns', `${n(s.signs)} sinais locais`, 'good');
  } catch { setState('stTranslator', 'Servidor local parado: abra o run.bat', 'error'); }
}
checkServer();
setInterval(checkServer, 5000);

queue.import(localStorage.getItem('queue') || 'null');
draw();
send('who');
