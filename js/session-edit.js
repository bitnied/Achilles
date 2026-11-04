// session-edit.js — registrar um treino já feito e editar/excluir sessões do histórico.
import { h, clear, modal, toast, todayISO, confirmDialog } from './ui.js';
import { pickExercises } from './picker.js';
import * as store from './store.js';
import { availableEquip, usableExercise, isCardioEx, usaMinutos, seriesPadrao, tempoPadrao } from './workout.js';

const mkSet = (timed, tempoSeg = 0) => ({ peso: 0, reps: timed ? 0 : 10, repsAlvo: timed ? 0 : 10,
  tempoSeg: timed ? tempoSeg : 0, distanciaKm: 0, feito: true, esforco: null });

function newItem(ex) {
  const timed = ex.tipo === 'tempo';
  // Caminhada/corrida/bike são um bloco só: 3 séries não fazem sentido aqui.
  const n = seriesPadrao(ex);
  const t = timed ? tempoPadrao(ex) : 0;
  return { exerciseId: ex.id, nome: ex.nome, tipo: ex.tipo || 'reps', timed,
    cardio: isCardioEx(ex), emMinutos: timed && usaMinutos(ex, t),
    series: Array.from({ length: n }, () => mkSet(timed, t)) };
}

const somaTempos = (sess) => sess.itens.reduce((a, it) => a + it.series.reduce((b, s) => b + (+s.tempoSeg || 0), 0), 0);
// Só faz sentido calcular a duração sozinho quando o treino inteiro é cardio (caminhada,
// bike, corrida): aí a duração É a soma dos blocos. Prancha de 3x30s não é um treino de 2 min.
const soCardio = (sess) => sess.itens.length > 0 && sess.itens.every((it) => it.cardio);

export function renderRegister(view, ctx, sessionId) {
  const hist = store.getHistory(ctx.userId);
  const editing = sessionId ? hist.find((s) => s.id === sessionId) : null;
  const sess = editing ? JSON.parse(JSON.stringify(editing))
    : { id: null, data: todayISO(), planNome: 'Treino registrado', diaNome: '', duracaoSeg: 0, itens: [] };
  sess.itens.forEach((it) => {
    const ex = ctx.exercise(it.exerciseId);
    it.timed = it.timed || it.tipo === 'tempo';
    if (it.cardio == null) it.cardio = isCardioEx(ex);
    if (it.emMinutos == null) it.emMinutos = it.timed && usaMinutos(ex, (it.series[0] || {}).tempoSeg);
  });

  view.appendChild(h('h2', { text: editing ? 'Editar treino' : 'Registrar treino feito' }));
  view.appendChild(h('p', { class: 'muted tiny', text: 'Anote um treino que você já fez (data, exercícios, séries). Fica no histórico e conta para os recordes e a progressão. No cardio, o campo principal é o TEMPO (minutos) e a distância é opcional. Se você registrou distância antes, pode corrigir aqui.' }));

  const dataInput = h('input', { class: 'text-input', type: 'date', value: sess.data, max: todayISO() });
  const diasAtras = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toLocaleDateString('sv-SE'); };
  const atalhos = h('div', { class: 'chip-row' }, [['Hoje', 0], ['Ontem', 1], ['Anteontem', 2]].map(([rot, n]) =>
    h('button', { class: 'chip', text: rot, onClick: () => { dataInput.value = diasAtras(n); } })));
  const nomeInput = h('input', { class: 'text-input', value: sess.planNome || '', placeholder: 'Nome (ex.: Treino A, Corrida)' });
  const minInput = h('input', { class: 'text-input', type: 'number', min: 0, value: sess.duracaoSeg ? Math.round(sess.duracaoSeg / 60) : '', placeholder: 'opcional' });
  // Quando o treino é só tempo (caminhada, bike, corrida), a duração É o tempo dos blocos:
  // perguntar de novo aqui em cima seria a mesma pergunta duas vezes.
  const durRow = h('label', { class: 'field-col' }, [h('span', { class: 'flabel', text: 'Duração (min), opcional' }), minInput]);
  const durAuto = h('div', { class: 'muted tiny' });
  view.appendChild(h('div', { class: 'card' }, [
    h('label', { class: 'field-col' }, [h('span', { class: 'flabel', text: 'Data em que treinou' }), dataInput]), atalhos,
    h('label', { class: 'field-col' }, [h('span', { class: 'flabel', text: 'Nome do treino' }), nomeInput]),
    durRow, durAuto,
  ]));

  const itensHost = h('div', {});
  const drawItens = () => {
    clear(itensHost);
    if (!sess.itens.length) itensHost.appendChild(h('p', { class: 'muted tiny', text: 'Nenhum exercício ainda. Toque em "+ Exercício".' }));
    sess.itens.forEach((it, i) => itensHost.appendChild(renderItem(ctx, sess, it, i, drawItens)));
    const auto = soCardio(sess);
    durRow.hidden = auto;
    durAuto.textContent = auto ? `Duração: ${Math.round(somaTempos(sess) / 60)} min (o tempo que você anotou nos blocos abaixo).` : '';
  };
  drawItens();
  view.appendChild(itensHost);

  view.appendChild(h('button', { class: 'btn ghost block', text: '+ Exercício', onClick: () => {
    const avail = availableEquip(ctx);
    pickExercises(ctx, (ids) => { ids.forEach((id) => sess.itens.push(newItem(ctx.exercise(id)))); drawItens(); },
      { multi: true, titulo: 'Exercícios que você fez', excluir: sess.itens.map((i) => i.exerciseId),
        pool: [...ctx.data.exercises.values()].filter((e) => usableExercise(e, avail)) });
  } }));

  view.appendChild(h('div', { class: 'workout-footer' }, [
    h('button', { class: 'btn primary block big', text: 'Salvar no histórico', onClick: () => {
      if (!sess.itens.length) return toast('Adicione ao menos um exercício.');
      const record = {
        id: sess.id || String(Date.now()),
        data: dataInput.value || todayISO(),
        userId: ctx.userId,
        planId: sess.planId || 'manual',
        planNome: nomeInput.value.trim() || 'Treino registrado',
        diaNome: sess.diaNome || '',
        duracaoSeg: soCardio(sess) ? somaTempos(sess) : ((+minInput.value || 0) * 60 || sess.duracaoSeg || 0),
        itens: sess.itens.map((it) => ({
          exerciseId: it.exerciseId, nome: it.nome, tipo: it.tipo,
          series: it.series.map((s) => ({ peso: +s.peso || 0, reps: +s.reps || 0, repsAlvo: +s.repsAlvo || 0,
            tempoSeg: +s.tempoSeg || 0, distanciaKm: +s.distanciaKm || 0, feito: true, esforco: s.esforco || null })),
        })),
      };
      if (editing) store.updateSession(ctx.userId, record); else store.addSession(ctx.userId, record);
      toast(editing ? 'Treino atualizado!' : 'Treino registrado!');
      ctx.navigate('#/history');
    } }),
  ]));
}

// Treino livre: feito por conta própria (corrida, aula, esporte...). Você digita os números
// que o Apple Watch mostrou; não há exercícios nem séries, só o resumo.
export function renderLivre(view, ctx, sessionId) {
  const editing = sessionId ? store.getHistory(ctx.userId).find((s) => s.id === sessionId) : null;
  const l = (editing && editing.livre) || {};
  view.appendChild(h('h2', { text: editing ? 'Editar treino livre' : 'Treino livre' }));
  view.appendChild(h('p', { class: 'muted tiny', text: 'Treinou por conta própria? Anote o resumo do Apple Watch (app Atividade ou Treino). Conta para a meta da semana e fica no histórico.' }));

  const num = (v, ph, step = 1) => h('input', { class: 'text-input', type: 'number', inputmode: 'decimal', min: 0, step, value: v || '', placeholder: ph });
  const nome = h('input', { class: 'text-input', value: editing ? editing.planNome || '' : '', placeholder: 'Ex.: Corrida, Aula de spinning, Futebol' });
  const data = h('input', { class: 'text-input', type: 'date', value: editing ? editing.data : todayISO() });
  const dur = num(editing && editing.duracaoSeg ? Math.round(editing.duracaoSeg / 60) : '', 'minutos');
  const dist = num(l.distanciaKm, 'opcional', 0.01);
  const ativa = num(l.energiaAtivaKcal, 'kcal');
  const repouso = num(l.energiaRepousoKcal, 'kcal');
  const fc = num(l.fcMedia, 'bpm');
  const campo = (rot, inp) => h('label', { class: 'field-col' }, [h('span', { class: 'flabel', text: rot }), inp]);
  view.appendChild(h('div', { class: 'card' }, [
    campo('Nome do treino', nome),
    campo('Data do treino', data),
    campo('Duração (min)', dur),
    campo('Distância total (km), opcional', dist),
    campo('Energia ativa total (kcal)', ativa),
    campo('Energia de repouso total (kcal)', repouso),
    campo('Frequência cardíaca média (bpm)', fc),
  ]));

  view.appendChild(h('div', { class: 'workout-footer' }, [
    h('button', { class: 'btn primary block big', text: 'Salvar no histórico', onClick: () => {
      if (!nome.value.trim()) return toast('Dê um nome ao treino.');
      if (!(+dur.value > 0)) return toast('Informe a duração em minutos.');
      const record = {
        id: editing ? editing.id : String(Date.now()),
        data: data.value || todayISO(),
        userId: ctx.userId,
        planId: 'livre',
        planNome: nome.value.trim(),
        diaNome: 'Treino livre',
        duracaoSeg: Math.round(+dur.value * 60),
        itens: [],
        livre: {
          distanciaKm: +dist.value || 0,
          energiaAtivaKcal: Math.round(+ativa.value) || 0,
          energiaRepousoKcal: Math.round(+repouso.value) || 0,
          fcMedia: Math.round(+fc.value) || 0,
        },
      };
      if (editing) store.updateSession(ctx.userId, record); else store.addSession(ctx.userId, record);
      toast(editing ? 'Treino atualizado!' : 'Treino livre registrado!');
      ctx.navigate('#/history');
    } }),
  ]));
}

function renderItem(ctx, sess, it, idx, rerender) {
  const ex = ctx.exercise(it.exerciseId) || {};
  const emMin = it.emMinutos != null ? it.emMinutos : (it.timed && usaMinutos(ex));
  const tPad = it.timed ? ((it.series[0] && it.series[0].tempoSeg) || tempoPadrao(ex)) : 0;
  const box = h('div', { class: 'sets' });
  const num = (get, set, step = 1) => {
    const inp = h('input', { class: 'mini-num', type: 'number', inputmode: 'decimal', min: 0, step, value: get() });
    inp.addEventListener('change', () => set(+inp.value || 0));
    return inp;
  };
  // As séries seguem a primeira: mexer na série 1 atualiza as outras que você ainda não ajustou.
  const propaga = (si, s, campo) => {
    s['_t_' + campo] = true;
    if (si !== 0) return;
    it.series.slice(1).forEach((o) => { if (!o['_t_' + campo]) { o[campo] = s[campo]; if (campo === 'reps') o.repsAlvo = s[campo]; } });
    box.querySelectorAll('.set-row').forEach((row, i) => {
      if (i === 0) return;
      const ins = row.querySelectorAll('input.mini-num');
      const o = it.series[i];
      if (ins[0] && campo === 'peso' && !o['_t_peso']) ins[0].value = o.peso;
      if (ins[1] && campo === 'reps' && !o['_t_reps']) ins[1].value = o.reps;
    });
  };
  it.series.forEach((s, si) => {
    box.appendChild(h('div', { class: 'set-row' }, [
      h('div', { class: 'set-n', text: si + 1 }),
      h('div', { class: 'set-fields' }, it.timed
        ? [emMin
             ? h('label', { class: 'mini-field' }, [h('span', { class: 'flabel', text: 'min' }),
                 num(() => Math.round((s.tempoSeg || 0) / 60), (v) => s.tempoSeg = Math.max(0, v) * 60, 1)])
             : h('label', { class: 'mini-field' }, [h('span', { class: 'flabel', text: 'seg' }),
                 num(() => s.tempoSeg || 0, (v) => s.tempoSeg = Math.max(0, v), 5)]),
           ex.permiteDistancia ? h('label', { class: 'mini-field' }, [h('span', { class: 'flabel', text: 'km (opc.)' }),
             num(() => s.distanciaKm || 0, (v) => s.distanciaKm = v, 0.1)]) : null]
        : [
            h('label', { class: 'mini-field' }, [h('span', { class: 'flabel', text: 'kg' }), num(() => s.peso, (v) => { s.peso = v; propaga(si, s, 'peso'); })]),
            h('label', { class: 'mini-field' }, [h('span', { class: 'flabel', text: 'reps' }), num(() => s.reps, (v) => { s.reps = v; s.repsAlvo = v; propaga(si, s, 'reps'); })]),
          ]),
      h('button', { class: 'icon-btn', text: '✕', 'aria-label': 'Remover série', onClick: () => { it.series.splice(si, 1); if (!it.series.length) it.series.push(mkSet(it.timed, tPad)); rerender(); } }),
    ]));
  });
  return h('div', { class: 'card' }, [
    h('div', { class: 'row between center' }, [
      h('strong', { text: it.nome }),
      h('button', { class: 'icon-btn', text: '🗑', 'aria-label': 'Remover exercício', onClick: () => { sess.itens.splice(idx, 1); rerender(); } }),
    ]),
    box,
    h('button', { class: 'btn ghost sm', text: it.cardio ? '+ bloco' : '+ série', onClick: () => {
      const n = mkSet(it.timed, tPad), p = it.series[0];
      if (p) { n.peso = p.peso; n.reps = p.reps; n.repsAlvo = p.repsAlvo; n.tempoSeg = p.tempoSeg; n.distanciaKm = p.distanciaKm; }
      it.series.push(n); rerender();
    } }),
  ]);
}
