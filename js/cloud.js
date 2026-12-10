// cloud.js — quando o app roda como artefato do Claude, espelha os dados no banco do artefato
// (coleção "registros") e, no app instalado no Mac, grava os arquivos em Backups/atual/.
// Fora do artefato (GitHub Pages) não faz nada: o app segue só com o localStorage.
// Contrato dos documentos: docs/SYNC.md.
import * as store from './store.js';

const COL = 'registros';
const NS = 'achilles:';
const K_PEND = NS + 'nuvem:pendentes';
const K_PASTA = NS + 'nuvem:pastaProjeto';
const PASTA_PADRAO = '~/Desktop/Claude Projects/Achilles';

const estado = {
  modo: 'local',          // local | nuvem | offline
  ultimaGravacao: null,   // última escrita confirmada no banco
  mac: null,              // null (não é o app do Mac) | 'inativo' | 'ativo' | 'erro'
  macMsg: '',
  macUltima: null,
};
let db = null;
let desktop = null;
const ouvintesEstado = [];
export const getEstado = () => ({ ...estado });
export const onEstado = (fn) => ouvintesEstado.push(fn);
const mudou = () => ouvintesEstado.forEach((fn) => { try { fn(getEstado()); } catch (_) {} });

const agoraISO = () => new Date().toISOString();
const comPrazo = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('tempo esgotado')), ms))]);

async function esperarClaude(ms) {
  const fim = Date.now() + ms;
  while (Date.now() < fim) {
    if (window.claude && typeof window.claude.use === 'function') return window.claude;
    await new Promise((r) => setTimeout(r, 100));
  }
  return null;
}

// ---- Fila de pendências (grava de novo o que não chegou ao banco) ----
const pendentes = () => store.peek(K_PEND, {}) || {};
const salvarPendentes = (p) => store.hydrate(K_PEND, p);

const filas = new Map(); // uma escrita por documento de cada vez
function enviar(docId, dados) {
  const corpo = { ...dados, atualizadoEm: agoraISO() };
  const p = pendentes(); p[docId] = corpo; salvarPendentes(p);
  if (!db) return Promise.resolve();
  const anterior = filas.get(docId) || Promise.resolve();
  const atual = anterior.then(async () => {
    const corpoAtual = pendentes()[docId];
    if (!corpoAtual) return;
    try {
      await db.collection(COL).doc(docId).set(corpoAtual);
      const q = pendentes();
      if (q[docId] && q[docId].atualizadoEm === corpoAtual.atualizadoEm) { delete q[docId]; salvarPendentes(q); }
      estado.ultimaGravacao = agoraISO();
      if (estado.modo === 'offline') estado.modo = 'nuvem';
      mudou();
    } catch (e) {
      console.warn('Achilles: não gravou no banco, fica pendente', docId, e);
    }
  });
  filas.set(docId, atual);
  return atual;
}

async function enviarPendentes() {
  for (const [docId, corpo] of Object.entries(pendentes())) {
    try { await db.collection(COL).doc(docId).set(corpo); const q = pendentes(); delete q[docId]; salvarPendentes(q); }
    catch (e) { console.warn('pendente continua', docId, e); }
  }
}

// ---- Mapeamento app <-> documentos ----
const docSessao = (uid, sid) => `${uid}_${sid}`.replace(/[^A-Za-z0-9_\-.~:@+]/g, '-');
const enviados = new Map(); // uid -> Map(sessionId -> json)

function aparelhoDoUsuario(uid) {
  const perfil = { ...(store.peek(`${NS}perfil:${uid}`, null) || {}) };
  delete perfil.fcMedicacao; // marcação de medicação fica só no aparelho
  return { tipoDoc: 'aparelho', userId: uid, cargas: store.peek(`${NS}weights:${uid}`, {}) || {}, perfil };
}
const geral = () => ({ tipoDoc: 'geral', preferencias: store.getSettings(), planos: store.getCustomPlans() });

function aoGravar(key, val) {
  if (!key.startsWith(NS) || key.startsWith(NS + 'nuvem')) return;
  const [, tipo, uid] = key.split(':');
  if (tipo === 'history' && uid) {
    const antes = enviados.get(uid) || new Map();
    const agora = new Map();
    for (const s of val || []) {
      const json = JSON.stringify(s);
      agora.set(String(s.id), json);
      if (antes.get(String(s.id)) !== json) enviar(docSessao(uid, s.id), { ...s, userId: uid });
    }
    for (const sid of antes.keys()) {
      if (!agora.has(sid)) enviar(docSessao(uid, sid), { id: sid, userId: uid, excluido: true });
    }
    enviados.set(uid, agora);
  } else if ((tipo === 'weights' || tipo === 'perfil') && uid) {
    enviar(`aparelho-${uid}`, aparelhoDoUsuario(uid));
  } else if (tipo === 'settings' || tipo === 'customPlans') {
    enviar('geral', geral());
  }
}

// Junta o que está no banco com o que está no aparelho. O banco vence; sessões que só existem
// no aparelho (ex.: backup importado antes) sobem.
function hidratar(docs) {
  const porUsuario = new Map();
  const excluidos = new Set();
  for (const d of docs) {
    const x = d.data() || {};
    if (x.tipoDoc === 'aparelho' && x.userId) {
      if (x.cargas) store.hydrate(`${NS}weights:${x.userId}`, { ...(store.peek(`${NS}weights:${x.userId}`, {}) || {}), ...x.cargas });
      if (x.perfil && Object.keys(x.perfil).length) {
        const local = store.peek(`${NS}perfil:${x.userId}`, null) || {};
        store.hydrate(`${NS}perfil:${x.userId}`, { ...local, ...x.perfil, ...(local.fcMedicacao != null ? { fcMedicacao: local.fcMedicacao } : {}) });
      }
    } else if (x.tipoDoc === 'geral') {
      if (x.preferencias) store.hydrate(`${NS}settings`, x.preferencias);
      if (Array.isArray(x.planos)) store.hydrate(`${NS}customPlans`, x.planos);
    } else if (x.userId && x.id != null) {
      if (x.excluido) { excluidos.add(`${x.userId}|${x.id}`); continue; }
      const { userId, atualizadoEm, tipoDoc, ...sessao } = x;
      if (!porUsuario.has(userId)) porUsuario.set(userId, new Map());
      porUsuario.get(userId).set(String(sessao.id), sessao);
    }
  }
  const usuarios = new Set([...porUsuario.keys()]);
  const ativo = store.getActiveUser(); if (ativo) usuarios.add(ativo);
  for (const uid of usuarios) {
    const nuvem = porUsuario.get(uid) || new Map();
    const local = store.getHistory(uid);
    const final = new Map(nuvem);
    const subir = [];
    for (const s of local) {
      const sid = String(s.id);
      if (excluidos.has(`${uid}|${sid}`) || final.has(sid)) continue;
      final.set(sid, s); subir.push(s);
    }
    const lista = [...final.values()].sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0));
    store.hydrate(`${NS}history:${uid}`, lista);
    enviados.set(uid, new Map(lista.filter((s) => !subir.includes(s)).map((s) => [String(s.id), JSON.stringify(s)])));
    if (subir.length) aoGravar(`${NS}history:${uid}`, lista);
  }
}

// ---- Início ----
export async function initCloud() {
  // O artefato roda dentro de um frame do claude.ai; no GitHub Pages não há o que esperar.
  const claude = window.claude ? window.claude : (window.parent === window ? null : await esperarClaude(3000));
  if (!claude) return getEstado();
  try { db = await comPrazo(claude.use('db'), 15000); } catch (_) { db = null; }
  if (!db) return getEstado();
  store.onChange(aoGravar);
  try {
    await comPrazo(enviarPendentes(), 10000);
    const snap = await comPrazo(db.collection(COL).get(), 12000);
    hidratar(snap.docs);
    estado.modo = 'nuvem';
  } catch (e) {
    console.warn('Achilles: banco fora do ar, usando dados do aparelho', e);
    estado.modo = 'offline';
  }
  iniciarMac(claude).catch((e) => console.warn('desktop', e));
  mudou();
  return getEstado();
}

// ---- App instalado no Mac: grava Backups/atual/ sem IA ----
export const getPasta = () => store.peek(K_PASTA, PASTA_PADRAO) || PASTA_PADRAO;
export const setPasta = (p) => store.hydrate(K_PASTA, p.trim() || PASTA_PADRAO);

let desligarSnapshot = null;
let timer = null;
let ultimosDocs = null;

async function iniciarMac(claude) {
  desktop = await claude.use('desktop').catch(() => null);
  if (!desktop || !desktop.fs) return;
  estado.mac = 'inativo';
  iconeDoApp();
  const st = await desktop.permissions.state('full-access').catch(() => 'unavailable');
  if (st === 'granted') ligarMac(); else mudou();
}

// Precisa vir de um clique (o Mac pede permissão).
export async function ativarMac() {
  if (!desktop) return;
  try {
    const r = await desktop.permissions.request(['full-access', 'menu-bar']);
    if (r['full-access'] !== 'granted') { estado.mac = 'erro'; estado.macMsg = 'Permissão de arquivos não concedida.'; mudou(); return; }
    ligarMac();
  } catch (e) { estado.mac = 'erro'; estado.macMsg = e.message; mudou(); }
}

function ligarMac() {
  if (desligarSnapshot) return;
  estado.mac = 'ativo'; estado.macMsg = 'Aguardando dados...'; mudou();
  bandeja();
  desligarSnapshot = db.collection(COL).onSnapshot((snap) => {
    if (snap.metadata.fromCache) return;
    ultimosDocs = snap.docs;
    clearTimeout(timer);
    timer = setTimeout(() => gravarMac(ultimosDocs), 2500);
  }, (e) => { estado.mac = 'erro'; estado.macMsg = 'Banco indisponível: ' + (e.message || e.code); desligarSnapshot = null; mudou(); });
}

export async function gravarAgora() { if (ultimosDocs) await gravarMac(ultimosDocs); }

async function gravarMac(docs) {
  try {
    let pasta = getPasta();
    if (pasta.startsWith('~/')) pasta = (await desktop.os.homedir()) + pasta.slice(1);
    const dir = `${pasta}/Backups/atual`;
    await desktop.fs.mkdir(dir, { recursive: true });
    const linhas = docs.map((d) => JSON.stringify({ id: d.id, data: d.data() })).join('\n');
    await desktop.fs.writeFile(`${dir}/entrada.jsonl`, linhas + '\n', 'utf8');
    const r = await desktop.childProcess.exec('/usr/bin/python3 tools/sync_registros.py --entrada Backups/atual/entrada.jsonl', { cwd: pasta, timeout: 60000 });
    if (r.code !== 0) throw new Error((r.stderr || r.stdout || 'falhou').trim().slice(0, 200));
    estado.mac = 'ativo';
    estado.macMsg = (r.stdout || '').trim().split('\n').pop();
    estado.macUltima = agoraISO();
    bandeja();
  } catch (e) {
    estado.mac = 'erro'; estado.macMsg = e.message;
  }
  mudou();
}

function bandeja() {
  if (!desktop || !desktop.tray) return;
  const hora = estado.macUltima ? new Date(estado.macUltima).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '...';
  desktop.tray.set({
    title: 'Achilles',
    toolTip: `Registros gravados no projeto às ${hora}`,
    menu: [
      { label: `Última gravação: ${hora}`, enabled: false },
      { label: 'Gravar agora', click: () => gravarAgora() },
      { label: 'Abrir Achilles', click: () => desktop.window.show() },
    ],
  }).catch(() => {});
}

function iconeDoApp() {
  const img = new Image();
  img.onload = () => {
    try {
      const c = document.createElement('canvas'); c.width = c.height = 256;
      c.getContext('2d').drawImage(img, 0, 0, 256, 256);
      desktop.app.dock.setIcon(c.toDataURL('image/png')).catch(() => {});
    } catch (_) {}
  };
  img.src = 'assets/icons/icon-512.png';
}
