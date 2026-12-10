// app.js — inicialização, roteamento (hash) e telas Home / Seleção de usuário / Config.
import { loadAppData } from './data.js';
import * as store from './store.js';
import { h, clear, toast, modal, fmtTime, fmtDateBR, setFeedback, confirmDialog } from './ui.js';
import { renderWorkout, cleanupWorkout } from './workout.js';
import { renderHistory } from './history.js';
import { renderPlans, renderPlanDetail, renderBuilder } from './plans.js';
import { renderStart } from './recommend.js';
import { renderRegister, renderLivre } from './session-edit.js';
import { renderPerfilHome, renderObjetivo } from './perfil.js';
import { dicaDoDia, semanasNaMeta, treinosNaSemana, volumeSemanal, totalTreinos, sessoesDaSemana } from './motivation.js';
import { caloriasSessao, volumeDidatico } from './metrics.js';
import { APP_VERSION, CHANGELOG } from './version.js';
import * as cloud from './cloud.js';

const App = { data: null, userId: null, user: null };

let keepScroll = false;   // mantém a rolagem quando a tela só é redesenhada

const ctx = {
  get data() { return App.data; },
  get userId() { return App.userId; },
  get user() { return App.user; },
  exercise: (id) => App.data.exercises.get(id),
  perfil: () => {
    const base = (App.data.perfis && App.data.perfis[App.userId]) || null;
    const override = store.getPerfilOverride(App.userId);
    if (!override) return base;
    // O override (salvo no aparelho) vence, mas campos vazios ou "a definir" caem para o perfil
    // base, e o que é curado em data/perfis.json (considerações, lesões, exercícios a evitar)
    // sempre vem de lá: assim um perfil atualizado no git chega a quem já tinha salvo dados.
    const vazio = (v) => v == null || v === '' || (Array.isArray(v) && !v.length) || /a definir/i.test(String(v));
    const merged = { ...(base || {}), _override: true };
    for (const [k, v] of Object.entries(override)) if (!vazio(v) || !base || vazio(base[k])) merged[k] = v;
    if (base) for (const k of ['consideracoesTreino', 'lesoes', 'evitarExercicios', 'avaliacaoMedica']) if (k in base) merged[k] = base[k];
    return merged;
  },
  allPlans: () => [...App.data.plans, ...store.getCustomPlans().map((p) => ({ ...p, _origem: 'custom' }))],
  navigate: (hash) => { if (location.hash === hash) { keepScroll = true; route(); } else location.hash = hash; },
  refresh: () => { keepScroll = true; route(); },
};

const view = () => document.getElementById('view');

async function init() {
  const settings = store.getSettings();
  setFeedback(settings);
  view().innerHTML = '<div class="empty"><p class="muted">Carregando seus treinos...</p></div>';
  try {
    // No artefato do Claude, os treinos vêm do banco antes da primeira tela.
    [App.data] = await Promise.all([loadAppData(), cloud.initCloud().catch(() => null)]);
    setFeedback(store.getSettings());
  } catch (e) {
    view().innerHTML = `<div class="empty"><p class="lead">Erro ao carregar os dados.</p><p class="muted">${e.message}</p></div>`;
    return;
  }
  App.userId = store.getActiveUser();
  App.user = App.data.users.find((u) => u.id === App.userId) || null;
  if (!App.user) App.userId = null;

  window.addEventListener('hashchange', route);
  const backBtn = document.getElementById('back-btn');
  if (backBtn) backBtn.addEventListener('click', () => { if (backBtn.dataset.parent) ctx.navigate(backBtn.dataset.parent); });
  buildTabbar();
  if (!location.hash || location.hash === '#/') location.hash = App.userId ? '#/home' : '#/select';
  else route();
}

function buildTabbar() {
  const tabs = [
    { hash: '#/home', label: 'Início', icon: '🏠' },
    { hash: '#/plans', label: 'Treinos', icon: '📋' },
    { hash: '#/history', label: 'Histórico', icon: '📈' },
    { hash: '#/perfil', label: 'Perfil', icon: '👤' },
    { hash: '#/settings', label: 'Config', icon: '⚙️' },
  ];
  const nav = document.getElementById('tabbar');
  clear(nav);
  for (const t of tabs) {
    nav.appendChild(h('button', { class: 'tab', dataset: { hash: t.hash }, onClick: () => ctx.navigate(t.hash) }, [
      h('span', { class: 'tab-ico', text: t.icon }), h('span', { class: 'tab-lbl', text: t.label }),
    ]));
  }
}

function setHeader() {
  const chip = document.getElementById('user-chip');
  clear(chip);
  if (App.user) {
    chip.appendChild(h('button', { class: 'user-chip', style: `--uc:${App.user.cor}`, onClick: () => ctx.navigate('#/select') }, [
      h('span', { text: App.user.emoji || '👤' }), h('span', { text: App.user.nome }),
    ]));
  }
}

function route() {
  const scrollAntes = window.scrollY || window.pageYOffset || 0;
  cleanupWorkout();
  document.getElementById('rest-timer')?.remove();
  const hash = location.hash || '#/home';
  const parts = hash.replace(/^#\//, '').split('/');
  const root = parts[0] || 'home';

  // exige usuário selecionado (exceto na própria tela de seleção)
  if (!App.userId && root !== 'select') { location.hash = '#/select'; return; }

  const v = view();
  clear(v);
  const immersive = ['workout', 'build', 'start', 'register', 'livre', 'objetivo'].includes(root);
  document.body.classList.toggle('immersive', immersive);
  setHeader();
  setBack(root, parts);

  switch (root) {
    case 'select': userSelect(v); break;
    case 'home': home(v); break;
    case 'start': renderStart(v, ctx); break;
    case 'plans': renderPlans(v, ctx); break;
    case 'plan': renderPlanDetail(v, ctx, parts[1]); break;
    case 'workout': renderWorkout(v, ctx, parts[1], parts[2]); break;
    case 'history': renderHistory(v, ctx, parts[1]); break;
    case 'register': renderRegister(v, ctx, parts[1]); break;
    case 'livre': renderLivre(v, ctx, parts[1]); break;
    case 'perfil': renderPerfilHome(v, ctx); break;
    case 'objetivo': renderObjetivo(v, ctx); break;
    case 'build': renderBuilder(v, ctx, parts[1]); break;
    case 'settings': settings(v); break;
    default: home(v);
  }

  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.hash === `#/${root}`));
  // Só volta ao topo quando a tela realmente MUDA (deletar série/exercício ou abrir um
  // modal não deve jogar a rolagem para o primeiro exercício).
  if (keepScroll) requestAnimationFrame(() => window.scrollTo(0, scrollAntes));
  else window.scrollTo(0, 0);
  keepScroll = false;
}

// Botão voltar do cabeçalho: mostra o "pai" da tela atual.
function parentOf(root, parts) {
  switch (root) {
    case 'workout': case 'start': return '#/home';
    case 'objetivo': return '#/perfil';
    case 'plan': case 'build': return '#/plans';
    case 'register': return '#/history';
    case 'livre': return parts[1] ? '#/history' : '#/start';
    case 'history': return parts[1] ? '#/history' : null;
    default: return null;
  }
}
function setBack(root, parts) {
  const btn = document.getElementById('back-btn');
  if (!btn) return;
  const parent = parentOf(root, parts);
  btn.dataset.parent = parent || '';
  btn.classList.toggle('hidden', !parent);
}

// ---------------- Seleção de usuário ----------------
function userSelect(v) {
  v.appendChild(h('div', { class: 'select-screen' }, [
    h('div', { class: 'brand-big' }, [h('div', { class: 'logo', text: '🏋️' }), h('h1', { text: 'Achilles' }), h('p', { class: 'muted', text: 'Quem vai treinar?' })]),
    h('div', { class: 'user-grid' }, App.data.users.map((u) =>
      h('button', { class: 'user-card', style: `--uc:${u.cor}`, onClick: () => {
        App.userId = u.id; App.user = u; store.setActiveUser(u.id); ctx.navigate('#/home');
      } }, [
        h('div', { class: 'user-emoji', text: u.emoji || '👤' }),
        h('strong', { text: u.nome }),
        h('span', { class: 'muted tiny', text: `${totalTreinos(store.getHistory(u.id))} treinos` }),
      ]))),
  ]));
}

// ---------------- Home / Dashboard ----------------
function home(v) {
  const hist = store.getHistory(App.userId);
  const settings = store.getSettings();
  const hideCard = (chave) => { const s = store.getSettings(); s[chave] = false; store.setSettings(s); ctx.refresh(); };

  // Controle de versão (topo) — abre as novidades
  v.appendChild(h('button', { class: 'ver-pill', onClick: showChangelog, title: 'Ver novidades' }, [
    h('span', { class: 'ver-num', text: `Achilles v${APP_VERSION}` }),
    h('span', { class: 'muted', text: ' · novidades' }),
  ]));

  v.appendChild(h('div', { class: 'greet' }, [h('h2', { text: `Olá, ${App.user.nome}! ${App.user.emoji || ''}` })]));

  // Dica do dia (fechável; ligável/desligável em Config)
  if (settings.mostrarDica !== false) {
    v.appendChild(h('div', { class: 'dica' }, [
      h('span', { class: 'dica-tag', text: '💡 Dica' }),
      h('span', { class: 'dica-txt', text: dicaDoDia() }),
      h('button', { class: 'card-close', text: '×', 'aria-label': 'Fechar dica', onClick: () => hideCard('mostrarDica') }),
    ]));
  }

  // Ação principal: montar o treino do dia (pergunta tempo + modalidade)
  v.appendChild(h('button', { class: 'btn primary block big cta-dia', onClick: () => ctx.navigate('#/start') }, [
    h('span', { text: '⚡ Montar treino do dia' }),
  ]));

  // Objetivo (fechável; ligável/desligável em Config)
  const perfil = ctx.perfil();
  const temObjetivo = perfil && perfil.objetivo && !/a definir/i.test(perfil.objetivo);
  if (settings.mostrarObjetivo !== false) {
    const meta = [];
    if (temObjetivo) {
      if (perfil.foco && perfil.foco.length) meta.push('Foco: ' + perfil.foco.join(', '));
      if (perfil.duracaoAlvoMin) meta.push(`${perfil.duracaoAlvoMin} min`);
      if (perfil.frequenciaSemana) meta.push(`${perfil.frequenciaSemana}x/sem`);
    }
    const card = h('div', { class: 'card focus-card' }, [
      h('div', { class: 'grow', onClick: () => temObjetivo ? showPerfil(perfil) : ctx.navigate('#/objetivo'), style: 'cursor:pointer' }, [
        h('div', { class: 'tiny label-accent', text: '🎯 ' + (temObjetivo ? 'Seu objetivo' : 'Objetivo') }),
        h('strong', { text: temObjetivo ? perfil.objetivo : 'Definir meu objetivo' }),
        h('div', { class: 'muted tiny', text: temObjetivo ? meta.join(' · ') : 'Responda um questionário rápido' }),
      ]),
      h('div', { class: 'row gap center' }, [
        h('button', { class: 'go-btn', text: temObjetivo ? '✎' : '›', 'aria-label': 'Objetivo', onClick: () => ctx.navigate('#/objetivo') }),
        h('button', { class: 'card-close', text: '×', 'aria-label': 'Fechar objetivo', onClick: () => hideCard('mostrarObjetivo') }),
      ]),
    ]);
    v.appendChild(card);
  }

  // Continuar treino em andamento
  const cur = store.getCurrent(App.userId);
  if (cur) {
    const done = (cur.itens || []).reduce((a, it) => a + it.series.filter((s) => s.feito).length, 0);
    const tot = (cur.itens || []).reduce((a, it) => a + it.series.length, 0);
    v.appendChild(h('div', { class: 'card resume-card' }, [
      h('div', {}, [h('strong', { text: '▶ Continuar treino' }), h('div', { class: 'muted tiny', text: `${cur.planNome} · ${done}/${tot} séries` })]),
      h('div', { class: 'row gap' }, [
        h('button', { class: 'btn ghost danger sm', text: 'Cancelar', onClick: async () => {
          const ok = await confirmDialog('Cancelar treino', 'Descartar este treino em andamento?');
          if (ok) { store.clearCurrent(App.userId); ctx.refresh(); }
        } }),
        h('button', { class: 'btn primary', text: 'Retomar', onClick: () => ctx.navigate(`#/workout/${cur.planId}/${cur.dayIdx}`) }),
      ]),
    ]));
  }

  // Estatísticas de constância
  const perfilAtual = ctx.perfil() || {};
  const semana = sessoesDaSemana(hist);
  const volSem = volumeSemanal(hist);
  const meta = perfilAtual.frequenciaSemana || 3;
  const kcalSem = semana.reduce((a, s2) => a + (s2.livre ? (+s2.livre.energiaAtivaKcal || 0) : caloriasSessao(s2.itens, perfilAtual.pesoAtual, (id) => ctx.exercise(id))), 0);
  v.appendChild(h('div', { class: 'stats-row' }, [
    stat(`${treinosNaSemana(hist)}/${meta}`, 'meta da semana'),
    stat(semanasNaMeta(hist, meta), 'semanas na meta'),
    stat(kcalSem ? kcalSem.toLocaleString('pt-BR') : '-', 'kcal na semana'),
  ]));
  if (volSem) {
    const did = volumeDidatico(volSem, perfilAtual.pesoAtual);
    v.appendChild(h('p', { class: 'muted tiny' }, [
      h('span', { class: 'label-accent', text: '💪 Peso movido na semana: ' }),
      h('span', { text: `${volSem.toLocaleString('pt-BR')} kg` + (did ? `, ${did}.` : '.') }),
    ]));
  }

  // Iniciar treino (planos)
  v.appendChild(h('div', { class: 'row between center' }, [
    h('h3', { class: 'section-title', text: 'Começar um treino' }),
    h('button', { class: 'btn ghost sm', text: 'Ver todos', onClick: () => ctx.navigate('#/plans') }),
  ]));
  const plans = ctx.allPlans().slice(0, 4);
  if (!plans.length) v.appendChild(h('p', { class: 'muted', text: 'Nenhum plano. Crie um na aba Treinos.' }));
  const quick = h('div', { class: 'plan-list' });
  for (const plan of plans) {
    quick.appendChild(h('button', { class: 'card plan-quick', onClick: () => {
      if ((plan.dias || []).length <= 1) ctx.navigate(`#/workout/${plan.id}/0`);
      else ctx.navigate('#/plan/' + plan.id);
    } }, [
      h('div', {}, [h('strong', { text: plan.nome }), h('div', { class: 'muted tiny', text: `${(plan.dias || []).length} dia(s)` })]),
      h('span', { class: 'go', text: '▶' }),
    ]));
  }
  v.appendChild(quick);
}

function showChangelog() {
  const body = h('div', { class: 'changelog' }, CHANGELOG.map((c) => h('div', { class: 'cl-entry' }, [
    h('div', { class: 'row between center' }, [
      h('strong', { text: `v${c.v}` + (c.titulo ? ` · ${c.titulo}` : '') }),
      h('span', { class: 'muted tiny', text: fmtDateBR(c.data) }),
    ]),
    h('ul', { class: 'inst-list' }, (c.itens || []).map((t) => h('li', { text: t }))),
  ])));
  modal(`Novidades · Achilles v${APP_VERSION}`, body);
}

function showPerfil(perfil) {
  const body = h('div', { class: 'instructions' }, [
    h('p', { class: 'lead', text: perfil.objetivo }),
    (perfil.foco && perfil.foco.length) ? h('div', { class: 'tags' }, perfil.foco.map((f) => h('span', { class: 'tag', text: f }))) : null,
    h('div', { class: 'muted tiny', text: [perfil.duracaoAlvoMin ? `${perfil.duracaoAlvoMin} min/treino` : null, perfil.frequenciaSemana ? `${perfil.frequenciaSemana}x por semana` : null].filter(Boolean).join(' · ') }),
    (perfil.consideracoesTreino && perfil.consideracoesTreino.length)
      ? h('div', { class: 'inst-sec' }, [h('h4', { text: 'Considerações no treino' }), h('ul', { class: 'inst-list' }, perfil.consideracoesTreino.map((c) => h('li', { text: c })))])
      : null,
    perfil.avaliacaoMedica ? h('p', { class: 'muted tiny', text: '⚕️ ' + perfil.avaliacaoMedica }) : null,
  ]);
  const close = modal('Seu perfil de treino', body, [
    h('button', { class: 'btn primary', text: '✎ Editar objetivo', onClick: () => { close(); ctx.navigate('#/objetivo'); } }),
  ]);
}

// ---------------- Configurações / Backup ----------------
function settings(v) {
  v.appendChild(h('h2', { text: 'Configurações' }));

  // Perfil
  v.appendChild(h('div', { class: 'card' }, [
    h('h3', { text: 'Perfil' }),
    h('div', { class: 'row between center' }, [
      h('span', { text: `${App.user.emoji || ''} ${App.user.nome}` }),
      h('button', { class: 'btn ghost sm', text: 'Trocar usuário', onClick: () => ctx.navigate('#/select') }),
    ]),
    h('div', { class: 'row between center switch-row' }, [
      h('span', { text: '👤 Perfil e objetivo' }),
      h('button', { class: 'btn ghost sm', text: 'Abrir', onClick: () => ctx.navigate('#/perfil') }),
    ]),
  ]));

  // Feedback
  const s = store.getSettings();
  const toggle = (label, key) => {
    const inp = h('input', { type: 'checkbox', ...(s[key] ? { checked: 'checked' } : {}) });
    inp.addEventListener('change', () => { s[key] = inp.checked; store.setSettings(s); setFeedback(s); });
    return h('label', { class: 'row between center switch-row' }, [h('span', { text: label }), inp]);
  };
  const toggleDefaultOn = (label, key) => {
    const inp = h('input', { type: 'checkbox', ...(s[key] !== false ? { checked: 'checked' } : {}) });
    inp.addEventListener('change', () => { s[key] = inp.checked; store.setSettings(s); });
    return h('label', { class: 'row between center switch-row' }, [h('span', { text: label }), inp]);
  };
  // ---- preferências salvas no PERFIL (por usuário) ----
  const savePerfil = (patch) => {
    const base = ctx.perfil() || {};
    const merged = { ...base, ...patch };
    delete merged._override;
    store.setPerfilOverride(App.userId, merged);
  };
  const perfilToggle = (label, key, { padrao = false, ajuda = null } = {}) => {
    const cur = ctx.perfil() || {};
    const val = cur[key] == null ? padrao : !!cur[key];
    const inp = h('input', { type: 'checkbox', ...(val ? { checked: 'checked' } : {}) });
    inp.addEventListener('change', () => savePerfil({ [key]: inp.checked }));
    return h('div', {}, [
      h('label', { class: 'row between center switch-row' }, [h('span', { text: label }), inp]),
      ajuda ? h('p', { class: 'muted tiny', text: ajuda }) : null,
    ]);
  };
  const perfilChips = (label, key, opts, { padrao = null, ajuda = null } = {}) => {
    const cur = ctx.perfil() || {};
    const val = cur[key] == null ? padrao : cur[key];
    const wrap = h('div', { class: 'chip-wrap' });
    opts.forEach((o) => wrap.appendChild(h('button', { class: 'chip' + (o.v === val ? ' sel' : ''), text: o.t,
      onClick: () => { savePerfil({ [key]: o.v }); ctx.refresh(); } })));
    return h('div', { class: 'field-col' }, [
      h('span', { class: 'flabel', text: label }), wrap,
      ajuda ? h('p', { class: 'muted tiny', text: ajuda }) : null,
    ]);
  };

  v.appendChild(h('div', { class: 'card' }, [
    h('h3', { text: 'Durante o treino' }),
    toggle('Som nos timers', 'som'),
    toggle('Vibração', 'vibrar'),
    perfilToggle('Timer de descanso entre séries', 'descansoTimer', { padrao: true }),
    perfilToggle('Cronômetro do treino no topo', 'cronometro', { padrao: false,
      ajuda: 'Conta desde o início da sessão. Se você parar e voltar, o tempo real é o do Apple Watch.' }),
    perfilToggle('Lembrar de iniciar o Apple Watch', 'avisoWatch', { padrao: true,
      ajuda: 'O aviso aparece antes de começar; o treino só destrava quando você fecha.' }),
    perfilChips('Perguntar "como foi?"', 'esforcoModo', [
      { v: 'serie', t: 'A cada série' },
      { v: 'exercicio', t: 'A cada exercício' },
      { v: 'fim', t: 'Só no fim' },
    ], { padrao: 'exercicio', ajuda: 'Vem pré-marcado como "Médio". Isso calibra a sugestão de carga.' }),
  ]));

  v.appendChild(h('div', { class: 'card' }, [
    h('h3', { text: 'Treino do dia' }),
    perfilToggle('Sempre incluir abdominal (qualquer tempo)', 'sempreAbdominal'),
    perfilToggle('Incluir boneco de golpes (Bob)', 'dummi', {
      ajuda: 'Boxe no boneco entra como opção de cardio. Quando entrar, o app avisa para levar as luvas.' }),
    perfilChips('Cardio', 'cardioQuando', [
      { v: 'fim', t: 'Depois da musculação' },
      { v: 'inicio', t: 'Antes da musculação' },
      { v: 'separado', t: 'Em dias separados' },
    ], { padrao: 'fim', ajuda: 'Para ganhar força/massa, o cardio no fim rende mais. Antes, vale como aquecimento leve (5-10 min).' }),
    perfilChips('Medir cardio por', 'cardioMetrica', [
      { v: 'tempo', t: 'Tempo (min)' },
      { v: 'distancia', t: 'Distância (km)' },
    ], { padrao: 'tempo', ajuda: 'O padrão é tempo. A distância fica sempre disponível como campo opcional no exercício.' }),
  ]));

  v.appendChild(h('div', { class: 'card' }, [
    h('h3', { text: 'Tela inicial' }),
    toggleDefaultOn('Mostrar dica do dia', 'mostrarDica'),
    toggleDefaultOn('Mostrar objetivo', 'mostrarObjetivo'),
  ]));

  // Backup / Sincronização
  const last = store.getLastBackup();
  const nuvem = cloud.getEstado();
  if (nuvem.modo !== 'local') v.appendChild(cardNuvem(nuvem));
  v.appendChild(h('div', { class: 'card' }, [
    h('h3', { text: 'Backup e sincronização' }),
    nuvem.modo === 'local'
      ? h('p', { class: 'muted tiny', text: 'Seus dados ficam salvos neste aparelho. Atualizações do app NÃO apagam o histórico. Para levar para outro celular (ou deixar o Claude ler e sugerir evolução), exporte um backup e salve na pasta do iCloud do projeto.' })
      : h('p', { class: 'muted tiny', text: 'Importar um backup antigo (do app no GitHub Pages) junta os treinos dele aos da nuvem, sem duplicar.' }),
    nuvem.modo !== 'local' ? null : last ? h('p', { class: 'tiny', text: `Último backup: ${fmtDateBR(last.slice(0, 10))}` }) : h('p', { class: 'tiny warn', text: '⚠️ Você ainda não fez backup.' }),
    h('div', { class: 'row gap wrap' }, [
      nuvem.modo === 'local' ? h('button', { class: 'btn primary', text: '⬇ Exportar backup', onClick: exportBackup }) : null,
      h('button', { class: 'btn ghost', text: '⬆ Importar backup', onClick: importBackup }),
    ]),
    h('button', { class: 'btn ghost block', text: '📋 Copiar histórico (p/ o Claude)', onClick: copyHistory }),
  ]));

  v.appendChild(h('p', { class: 'muted tiny center', text: nuvem.modo === 'local' ? 'Achilles · webapp de musculação · dados locais no navegador' : 'Achilles · artefato do Claude · treinos salvos na nuvem do Claude' }));
}

const horaBR = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'ainda não');

function cardNuvem(e) {
  const linhas = [
    h('h3', { text: '☁️ Nuvem e pastas do projeto' }),
    e.modo === 'nuvem'
      ? h('p', { class: 'tiny', text: 'Cada treino é salvo no banco do artefato e aparece em qualquer aparelho onde você abrir o Achilles.' })
      : h('p', { class: 'tiny warn', text: '⚠️ Sem conexão com o banco agora. Os treinos ficam guardados neste aparelho e sobem quando a conexão voltar.' }),
    h('p', { class: 'muted tiny', text: `Última gravação na nuvem: ${horaBR(e.ultimaGravacao)}` }),
  ];
  if (e.mac) {
    const pasta = h('input', { class: 'text-input', value: cloud.getPasta(), 'aria-label': 'Pasta do projeto no Mac' });
    pasta.addEventListener('change', () => { cloud.setPasta(pasta.value); toast('Pasta salva.'); });
    linhas.push(
      h('h4', { text: 'Gravação no Mac' }),
      h('p', { class: 'tiny', text: e.mac === 'ativo' ? `✓ Ativa. Os treinos vão para Backups/atual/ do projeto assim que chegam. Última: ${horaBR(e.macUltima)}.`
        : e.mac === 'erro' ? `⚠️ ${e.macMsg}` : 'Desligada. Ative para o app gravar os treinos nas pastas do projeto, sem IA.' }),
      e.mac === 'ativo' && e.macMsg ? h('p', { class: 'muted tiny', text: e.macMsg }) : null,
      h('label', { class: 'tiny muted', text: 'Pasta do projeto' }), pasta,
      h('div', { class: 'row gap wrap' }, [
        e.mac !== 'ativo' ? h('button', { class: 'btn primary', text: 'Ativar gravação no Mac', onClick: () => cloud.ativarMac() }) : null,
        e.mac === 'ativo' ? h('button', { class: 'btn ghost', text: 'Gravar agora', onClick: () => cloud.gravarAgora() }) : null,
      ]),
    );
  }
  return h('div', { class: 'card' }, linhas);
}

function exportBackup() {
  const dump = store.exportAll();
  const nome = (App.user?.nome || 'user').toLowerCase();
  store.downloadJSON(dump, `achilles-backup-${nome}-${new Date().toISOString().slice(0, 10)}.json`);
  store.markBackup();
  toast('Backup exportado. Salve na pasta do iCloud.');
  setTimeout(() => ctx.refresh(), 300);
}

function importBackup() {
  const input = h('input', { type: 'file', accept: 'application/json,.json', style: 'display:none' });
  input.addEventListener('change', () => {
    const file = input.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const dump = JSON.parse(reader.result);
        store.importAll(dump, { substituir: false });
        toast('Backup importado e mesclado!');
        App.userId = store.getActiveUser() || App.userId;
        App.user = App.data.users.find((u) => u.id === App.userId) || App.user;
        ctx.refresh();
      } catch (e) { toast('Falha: ' + e.message); }
    };
    reader.readAsText(file);
  });
  document.body.appendChild(input); input.click(); input.remove();
}

async function copyHistory() {
  const data = { usuario: App.user?.nome, historico: store.getHistory(App.userId) };
  const txt = JSON.stringify(data, null, 2);
  try { await navigator.clipboard.writeText(txt); toast('Histórico copiado! Cole no Claude.'); }
  catch (_) { modal('Histórico (copie manualmente)', h('textarea', { class: 'text-input', rows: 12, readonly: 'readonly' }, [txt])); }
}

function stat(v, l) { return h('div', { class: 'stat' }, [h('div', { class: 'stat-v', text: v }), h('div', { class: 'stat-l', text: l })]); }

// Registra o service worker (PWA) e inicia.
cloud.onEstado(() => { if (location.hash === '#/settings') ctx.refresh(); });
if ('serviceWorker' in navigator && !window.claude) {
  window.addEventListener('load', () => navigator.serviceWorker.register('service-worker.js').catch(() => {}));
}
init();
