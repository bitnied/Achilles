// picker.js — seletor de exercícios com busca (sem acento) e filtros de equipamento e grupo muscular.
import { h, clear, modal } from './ui.js';

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function nomeEquip(ctx, id) {
  if (id === 'peso_corporal') return 'Peso do corpo';
  const eq = ((ctx.data.equipment && ctx.data.equipment.equipamentos) || []).find((e) => e.id === id);
  return eq ? eq.nome.replace(/\s*\(.*\)/, '') : id;
}

// opts.multi: permite marcar vários e confirma no rodapé. onPick recebe um id (único) ou uma lista de ids (multi).
// opts.pool: lista de exercícios permitidos; opts.destacar: Set de ids "equivalentes" (vêm primeiro, com selo); opts.aviso: texto no topo.
// opts.excluir: ids que já estão no treino (aparecem marcados e desativados).
export function pickExercises(ctx, onPick, opts = {}) {
  const { multi = false, titulo = 'Adicionar exercício', excluir = [], pool = null, destacar = null, aviso = null } = opts;
  const all = pool || [...ctx.data.exercises.values()];
  const chosen = new Set();
  const f = { term: '', equip: null, grupo: null };

  const contar = (key) => {
    const m = new Map();
    for (const e of all) for (const v of (key === 'equip' ? (e.equipamento || []) : (e.grupos || []))) m.set(v, (m.get(v) || 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  };
  const equips = contar('equip'), grupos = contar('grupo');

  const search = h('input', { class: 'text-input', placeholder: 'Buscar por nome...', type: 'search' });
  const listEl = h('div', { class: 'picker-list' });
  const equipBox = h('div', { class: 'chip-row' });
  const grupoBox = h('div', { class: 'chip-row' });
  const counter = h('div', { class: 'muted tiny picker-count' });
  let confirmBtn = null;

  const drawChips = (box, items, key, rotulo) => {
    clear(box);
    const mk = (val, label) => h('button', { class: 'chip' + (f[key] === val ? ' sel' : ''), text: label,
      onClick: () => { f[key] = val; drawChips(box, items, key, rotulo); draw(); } });
    box.appendChild(mk(null, 'Todos'));
    for (const [v, n] of items) box.appendChild(mk(v, `${key === 'equip' ? nomeEquip(ctx, v) : v} · ${n}`));
  };

  const atualizaRodape = () => {
    if (!confirmBtn) return;
    confirmBtn.textContent = chosen.size ? `Adicionar ${chosen.size} exercício${chosen.size > 1 ? 's' : ''}` : 'Escolha os exercícios';
    confirmBtn.disabled = !chosen.size;
  };

  const draw = () => {
    clear(listEl);
    const t = norm(f.term);
    const filt = all.filter((e) => (!t || norm(e.nome).includes(t))
      && (!f.equip || (e.equipamento || []).includes(f.equip))
      && (!f.grupo || (e.grupos || []).includes(f.grupo)))
      .sort((a, b) => (destacar ? (destacar.has(b.id) ? 1 : 0) - (destacar.has(a.id) ? 1 : 0) : 0) || a.nome.localeCompare(b.nome, 'pt'));
    counter.textContent = `${filt.length} exercício${filt.length === 1 ? '' : 's'}`;
    if (!filt.length) listEl.appendChild(h('p', { class: 'muted tiny', text: 'Nada encontrado. Tente limpar um filtro.' }));
    for (const e of filt) {
      const ja = excluir.includes(e.id), sel = chosen.has(e.id);
      const btn = h('button', { class: 'picker-item' + (sel ? ' sel' : ''), disabled: ja, onClick: () => {
        if (!multi) { close(); onPick(e.id); return; }
        if (chosen.has(e.id)) chosen.delete(e.id); else chosen.add(e.id);
        btn.classList.toggle('sel', chosen.has(e.id));
        btn.querySelector('.pick-mark').textContent = chosen.has(e.id) ? '✓' : '';
        atualizaRodape();
      } }, [
        h('span', {}, [
          h('span', { text: e.nome }),
          destacar && destacar.has(e.id) ? h('span', { class: 'badge', text: 'equivalente' }) : null,
          h('div', { class: 'muted tiny', text: [(e.grupos || []).join(', '), e.tipo === 'tempo' ? 'tempo' : (e.equipamento || []).map((q) => nomeEquip(ctx, q)).join(', ')].filter(Boolean).join(' · ') }),
        ]),
        h('span', { class: 'pick-mark', text: ja ? 'no treino' : (sel ? '✓' : '') }),
      ]);
      listEl.appendChild(btn);
    }
  };

  search.addEventListener('input', () => { f.term = search.value; draw(); });
  drawChips(equipBox, equips, 'equip');
  drawChips(grupoBox, grupos, 'grupo');
  draw();

  const body = h('div', { class: 'picker' }, [
    aviso ? h('p', { class: 'muted tiny', text: aviso }) : null,
    search,
    h('div', { class: 'tiny label-accent', text: 'Equipamento' }), equipBox,
    h('div', { class: 'tiny label-accent', text: 'Grupo muscular' }), grupoBox,
    counter, listEl,
  ]);
  const actions = [];
  if (multi) {
    confirmBtn = h('button', { class: 'btn primary', onClick: () => { const ids = [...chosen]; close(); onPick(ids); } });
    actions.push(confirmBtn);
    atualizaRodape();
  }
  const close = modal(titulo, body, actions, { wide: true });
}
