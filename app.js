/* Life Reset — rastreador de hábitos gamificado
 * Tudo roda no navegador; os dados ficam no localStorage.
 */
(() => {
  'use strict';

  const STORAGE_KEY = 'lifeReset.v1';
  const PERFECT_BONUS = 0.5; // +50% de XP em dia perfeito

  const ATTRS = {
    corpo:      { label: 'Corpo',      icon: '💪', color: 'var(--corpo)' },
    mente:      { label: 'Mente',      icon: '🧠', color: 'var(--mente)' },
    alma:       { label: 'Alma',       icon: '🧘', color: 'var(--alma)' },
    disciplina: { label: 'Disciplina', icon: '⚔️', color: 'var(--disciplina)' },
  };

  const DEFAULT_HABITS = [
    { icon: '⏰', name: 'Acordar cedo (sem soneca)',       attr: 'disciplina', xp: 20 },
    { icon: '🛏️', name: 'Arrumar a cama',                  attr: 'disciplina', xp: 10 },
    { icon: '💧', name: 'Beber 2L de água',                 attr: 'corpo',      xp: 10 },
    { icon: '🏋️', name: 'Treinar / exercício (30 min)',     attr: 'corpo',      xp: 30 },
    { icon: '🥗', name: 'Comer limpo (sem ultraprocessados)', attr: 'corpo',    xp: 20 },
    { icon: '☀️', name: 'Pegar sol / caminhar ao ar livre', attr: 'corpo',      xp: 10 },
    { icon: '📚', name: 'Ler 10 páginas',                   attr: 'mente',      xp: 20 },
    { icon: '🎯', name: 'Bloco de trabalho focado (90 min)', attr: 'mente',     xp: 30 },
    { icon: '📵', name: 'Sem redes sociais até o meio-dia', attr: 'disciplina', xp: 20 },
    { icon: '🧘', name: 'Meditar (10 min)',                 attr: 'alma',       xp: 20 },
    { icon: '📝', name: 'Escrever no diário',               attr: 'alma',       xp: 10 },
    { icon: '🙏', name: 'Gratidão: 3 coisas',               attr: 'alma',       xp: 10 },
    { icon: '😴', name: 'Dormir antes das 23h',             attr: 'disciplina', xp: 20 },
  ];

  const TITLES = [
    [1, 'Iniciante', '🌱'], [3, 'Aprendiz', '🌿'], [5, 'Disciplinado', '🛡️'],
    [8, 'Guerreiro', '⚔️'], [12, 'Veterano', '🏹'], [16, 'Mestre', '🧙'],
    [21, 'Lenda', '👑'], [30, 'Transcendido', '🌟'],
  ];

  const QUOTES = [
    'Você não sobe ao nível dos seus objetivos. Você cai ao nível dos seus sistemas.',
    'Disciplina é escolher entre o que você quer agora e o que você mais quer.',
    'Pequenas vitórias diárias constroem uma vida extraordinária.',
    'A motivação te faz começar. O hábito te faz continuar.',
    'Não quebre a corrente.',
    'Seja 1% melhor do que ontem.',
    'Cada hábito é um voto na pessoa que você quer se tornar.',
    'O desconforto de hoje é a força de amanhã.',
    'Você é o personagem principal. Suba de nível.',
    'Faça o difícil enquanto é fácil.',
    'Ninguém vem te salvar. Isso é uma boa notícia.',
    'Um dia ruim não apaga sua jornada. Volte amanhã.',
    'Ação gera clareza. Comece.',
    'Seu futuro eu está assistindo. Dê orgulho a ele.',
  ];

  // ---------- utilidades de data ----------
  const pad = (n) => String(n).padStart(2, '0');
  const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return toKey(d); };
  const todayKey = () => toKey(new Date());
  const diffDays = (a, b) => Math.round((fromKey(b) - fromKey(a)) / 86400000);
  const fmtDate = (k) => fromKey(k).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  const shortDay = (k) => fromKey(k).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
  const uid = () => Math.random().toString(36).slice(2, 10);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- estado ----------
  function freshState() {
    return {
      version: 1,
      startDate: todayKey(),
      resetLength: 30,
      successThreshold: 0.7,
      habits: DEFAULT_HABITS.map((h) => ({ ...h, id: uid(), archived: false })),
      log: {},            // { 'YYYY-MM-DD': [habitId, ...] }
      journal: {},        // { 'YYYY-MM-DD': 'texto' }
      vision: '', antiVision: '', mission: '',
      unlocked: {},       // { achievementId: 'YYYY-MM-DD' }
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return freshState();
      return { ...freshState(), ...JSON.parse(raw) };
    } catch {
      return freshState();
    }
  }

  let state = load();
  const save = () => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* armazenamento indisponível */ } };

  // ---------- modal (substitui alert/confirm/prompt) ----------
  function modal({ title, text = '', fields = [], ok = 'OK', cancel = 'Cancelar', danger = false, body = '' }) {
    return new Promise((resolve) => {
      const wrap = document.createElement('div');
      wrap.className = 'modal-back';
      wrap.innerHTML = `<div class="modal" role="dialog" aria-modal="true">
        <h3>${esc(title)}</h3>${text ? `<p>${esc(text)}</p>` : ''}${body}
        ${fields.map((f, i) => `<label class="field">${esc(f.label)}<input id="mf${i}" type="text" value="${esc(f.value || '')}" maxlength="${f.max || 80}" /></label>`).join('')}
        <div class="row end">${cancel ? `<button class="btn" data-r="0">${esc(cancel)}</button>` : ''}<button class="btn ${danger ? 'danger' : 'primary'}" data-r="1">${esc(ok)}</button></div>
      </div>`;
      const close = (r) => { wrap.remove(); resolve(r ? fields.map((_, i) => wrap.querySelector(`#mf${i}`).value) : null); };
      wrap.addEventListener('click', (e) => {
        if (e.target === wrap) return close(false);
        const b = e.target.closest('[data-r]'); if (b) close(b.dataset.r === '1');
      });
      wrap.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(false); if (e.key === 'Enter' && e.target.tagName === 'INPUT') close(true); });
      document.body.appendChild(wrap);
      (wrap.querySelector('input') || wrap.querySelector('[data-r="1"]')).focus();
    });
  }
  let viewDay = todayKey();

  // ---------- cálculos ----------
  const habitById = (id) => state.habits.find((h) => h.id === id);

  // Hábitos que "contavam" num dia: criados até aquele dia e não arquivados antes dele
  function habitsForDay(k) {
    return state.habits.filter((h) => (!h.created || h.created <= k) && (!h.archived || (h.archivedOn && h.archivedOn > k)));
  }

  function dayInfo(k) {
    const habits = habitsForDay(k);
    const done = (state.log[k] || []).filter((id) => habits.some((h) => h.id === id));
    const total = habits.length;
    const pct = total ? done.length / total : 0;
    const base = done.reduce((s, id) => s + (habitById(id)?.xp || 0), 0);
    const perfect = total > 0 && done.length === total;
    const xp = Math.round(base * (perfect ? 1 + PERFECT_BONUS : 1));
    return { habits, done, total, pct, xp, perfect, success: total > 0 && pct >= state.successThreshold };
  }

  function allLoggedDays() {
    return Object.keys(state.log).filter((k) => (state.log[k] || []).length).sort();
  }

  function totals() {
    let xp = 0, checks = 0, perfectDays = 0, successDays = 0;
    const attrXp = { corpo: 0, mente: 0, alma: 0, disciplina: 0 };
    for (const k of allLoggedDays()) {
      const info = dayInfo(k);
      xp += info.xp; checks += info.done.length;
      if (info.perfect) perfectDays++;
      if (info.success) successDays++;
      for (const id of info.done) {
        const h = habitById(id);
        if (h && attrXp[h.attr] !== undefined) attrXp[h.attr] += h.xp;
      }
    }
    return { xp, checks, perfectDays, successDays, attrXp };
  }

  // Nível L -> L+1 custa 100 * L XP
  function levelFromXp(xp) {
    let level = 1, need = 100, rest = xp;
    while (rest >= need) { rest -= need; level++; need = 100 * level; }
    return { level, into: rest, need };
  }
  const titleFor = (level) => TITLES.filter(([l]) => level >= l).pop();
  const attrLevel = (xp) => { const l = Math.floor(Math.sqrt(xp / 20)); const cur = 20 * l * l, next = 20 * (l + 1) * (l + 1); return { level: l, pct: (xp - cur) / (next - cur) }; };

  function streaks() {
    const today = todayKey();
    // sequência atual: conta de hoje (se já foi bem-sucedido) ou de ontem para trás
    let cur = 0, k = dayInfo(today).success ? today : addDays(today, -1);
    while (dayInfo(k).success) { cur++; k = addDays(k, -1); }
    // melhor sequência
    let best = 0, run = 0, prev = null;
    for (const d of allLoggedDays()) {
      if (!dayInfo(d).success) { run = 0; prev = d; continue; }
      run = prev && diffDays(prev, d) === 1 && run > 0 ? run + 1 : 1;
      best = Math.max(best, run); prev = d;
    }
    return { cur, best: Math.max(best, cur) };
  }

  function habitStreak(id) {
    let n = 0, k = todayKey();
    if (!(state.log[k] || []).includes(id)) k = addDays(k, -1);
    while ((state.log[k] || []).includes(id)) { n++; k = addDays(k, -1); }
    return n;
  }

  // ---------- conquistas ----------
  const ACHIEVEMENTS = [
    { id: 'first',    icon: '👣', name: 'Primeiro Passo',   desc: 'Complete seu primeiro hábito',        test: (t) => t.checks >= 1 },
    { id: 'perfect1', icon: '⭐', name: 'Dia Perfeito',     desc: 'Complete todos os hábitos de um dia',  test: (t) => t.perfectDays >= 1 },
    { id: 'streak3',  icon: '🔥', name: 'Aquecendo',        desc: 'Sequência de 3 dias',                  test: (t, s) => s.best >= 3 },
    { id: 'streak7',  icon: '🗓️', name: 'Uma Semana Forte', desc: 'Sequência de 7 dias',                  test: (t, s) => s.best >= 7 },
    { id: 'streak14', icon: '⚡', name: 'Imparável',        desc: 'Sequência de 14 dias',                 test: (t, s) => s.best >= 14 },
    { id: 'streak21', icon: '🧱', name: 'Hábito Formado',   desc: 'Sequência de 21 dias',                 test: (t, s) => s.best >= 21 },
    { id: 'streak30', icon: '🏆', name: 'Reset Completo',   desc: 'Sequência de 30 dias',                 test: (t, s) => s.best >= 30 },
    { id: 'perfect7', icon: '🌟', name: 'Perfeccionista',   desc: '7 dias perfeitos',                     test: (t) => t.perfectDays >= 7 },
    { id: 'checks50', icon: '✅', name: 'Meio Centenário',  desc: '50 hábitos concluídos',                test: (t) => t.checks >= 50 },
    { id: 'checks250',icon: '💯', name: 'Máquina',          desc: '250 hábitos concluídos',               test: (t) => t.checks >= 250 },
    { id: 'lvl5',     icon: '🛡️', name: 'Disciplinado',     desc: 'Alcance o nível 5',                    test: (t) => levelFromXp(t.xp).level >= 5 },
    { id: 'lvl10',    icon: '⚔️', name: 'Guerreiro',        desc: 'Alcance o nível 10',                   test: (t) => levelFromXp(t.xp).level >= 10 },
    { id: 'lvl20',    icon: '👑', name: 'Rumo à Lenda',     desc: 'Alcance o nível 20',                   test: (t) => levelFromXp(t.xp).level >= 20 },
    { id: 'body',     icon: '💪', name: 'Corpo Forte',      desc: 'Corpo nível 5',                        test: (t) => attrLevel(t.attrXp.corpo).level >= 5 },
    { id: 'mind',     icon: '🧠', name: 'Mente Afiada',     desc: 'Mente nível 5',                        test: (t) => attrLevel(t.attrXp.mente).level >= 5 },
    { id: 'soul',     icon: '🧘', name: 'Paz Interior',     desc: 'Alma nível 5',                         test: (t) => attrLevel(t.attrXp.alma).level >= 5 },
    { id: 'disc',     icon: '🗡️', name: 'Vontade de Ferro', desc: 'Disciplina nível 5',                   test: (t) => attrLevel(t.attrXp.disciplina).level >= 5 },
    { id: 'vision',   icon: '🧭', name: 'Clareza',          desc: 'Escreva sua visão e anti-visão',       test: () => state.vision.trim().length > 20 && state.antiVision.trim().length > 20 },
    { id: 'journal7', icon: '📖', name: 'Escritor',         desc: 'Escreva no diário em 7 dias',          test: () => Object.values(state.journal).filter((v) => v.trim()).length >= 7 },
    { id: 'early',    icon: '🌅', name: 'Comeback',         desc: 'Volte após falhar um dia e faça um dia bem-sucedido', test: () => {
        const days = allLoggedDays();
        return days.some((d) => dayInfo(d).success && !dayInfo(addDays(d, -1)).success && days[0] < d);
      } },
  ];

  // ---------- feedback visual ----------
  function toast(icon, title, sub) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `<div class="ti">${icon}</div><div><b>${esc(title)}</b><span>${esc(sub)}</span></div>`;
    const box = $('#toasts');
    box.appendChild(el);
    while (box.children.length > 3) box.firstElementChild.remove();
    setTimeout(() => el.remove(), 3700);
  }

  function floatXp(x, y, text) {
    const el = document.createElement('div');
    el.className = 'float-xp'; el.textContent = text;
    el.style.left = `${x}px`; el.style.top = `${y}px`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 900);
  }

  function confetti() {
    const box = $('#confetti');
    const colors = ['#7c5cff', '#22d3a6', '#f5c044', '#ff7a59', '#4aa8ff', '#b77cff'];
    for (let i = 0; i < 80; i++) {
      const p = document.createElement('i');
      p.style.left = `${Math.random() * 100}%`;
      p.style.background = colors[i % colors.length];
      p.style.animationDuration = `${1.6 + Math.random() * 1.6}s`;
      p.style.animationDelay = `${Math.random() * 0.4}s`;
      p.style.transform = `rotate(${Math.random() * 360}deg)`;
      box.appendChild(p);
      setTimeout(() => p.remove(), 3600);
    }
  }

  function vibrate(ms) { if (navigator.vibrate) navigator.vibrate(ms); }

  // ---------- render ----------
  const $ = (s) => document.querySelector(s);

  function renderHeader() {
    const t = totals();
    const lv = levelFromXp(t.xp);
    const [, title, avatar] = titleFor(lv.level);
    $('#level').textContent = lv.level;
    $('#playerTitle').textContent = title;
    $('#avatar').textContent = avatar;
    $('#xpFill').style.width = `${(lv.into / lv.need) * 100}%`;
    $('#xpText').textContent = `${lv.into} / ${lv.need} XP · total ${t.xp}`;
    $('#streak').textContent = streaks().cur;
    const day = Math.max(1, Math.min(state.resetLength, diffDays(state.startDate, todayKey()) + 1));
    $('#resetDay').textContent = diffDays(state.startDate, todayKey()) < 0 ? 0 : day;
    $('#resetLen').textContent = state.resetLength;
  }

  function renderToday() {
    const k = viewDay;
    const isToday = k === todayKey();
    $('#dayName').textContent = isToday ? 'Hoje' : (k === addDays(todayKey(), -1) ? 'Ontem' : shortDay(k));
    $('#dayDate').textContent = fmtDate(k);
    $('#nextDay').disabled = isToday;

    const info = dayInfo(k);
    const circ = 326.7;
    const ring = $('#ringFg');
    ring.style.strokeDashoffset = circ * (1 - info.pct);
    ring.classList.toggle('perfect', info.perfect);
    $('#dayPct').textContent = `${Math.round(info.pct * 100)}%`;
    $('#dayXp').textContent = `+${info.xp} XP`;
    $('#quote').textContent = `“${QUOTES[(diffDays('2024-01-01', k) % QUOTES.length + QUOTES.length) % QUOTES.length]}”`;
    $('#dayHint').innerHTML = info.perfect
      ? '🌟 <strong>Dia Perfeito!</strong> Bônus de +50% XP aplicado.'
      : info.success
        ? `✅ Dia bem-sucedido! Falta${info.total - info.done.length > 1 ? 'm' : ''} ${info.total - info.done.length} para o <strong>Dia Perfeito</strong>.`
        : `Complete ${Math.ceil(info.total * state.successThreshold)} hábitos para manter a sequência, ou todos para um <strong>Dia Perfeito</strong> (+50% XP).`;

    const wrap = $('#habitGroups');
    if (!info.habits.length) {
      wrap.innerHTML = '<div class="card empty">Nenhum hábito ativo. Adicione hábitos em ⚙️ Config.</div>';
      return;
    }
    const done = new Set(state.log[k] || []);
    wrap.innerHTML = Object.entries(ATTRS).map(([key, a]) => {
      const hs = info.habits.filter((h) => h.attr === key);
      if (!hs.length) return '';
      return `<div class="group-title"><span class="dot" style="background:${a.color}"></span>${a.icon} ${a.label}</div>` +
        hs.map((h) => {
          const st = habitStreak(h.id);
          return `<button class="habit ${done.has(h.id) ? 'done' : ''}" data-id="${h.id}" style="--c:${a.color}">
            <span class="hicon">${esc(h.icon || '•')}</span>
            <span class="hname">${esc(h.name)}<small><span class="xp-tag">+${h.xp} XP</span>${st > 1 ? ` · 🔥 ${st} dias` : ''}</small></span>
            <span class="check">${done.has(h.id) ? '✓' : ''}</span>
          </button>`;
        }).join('');
    }).join('');
  }

  function cellLevel(info) {
    if (!info.total || !info.done.length) return 0;
    if (info.perfect) return 4;
    if (info.pct >= 0.8) return 3;
    if (info.pct >= 0.5) return 2;
    return 1;
  }

  function renderProgress() {
    const t = totals();
    const s = streaks();
    const today = todayKey();
    $('#resetLen2').textContent = state.resetLength;

    // grade do reset
    let successInReset = 0;
    const cells = [];
    for (let i = 0; i < state.resetLength; i++) {
      const k = addDays(state.startDate, i);
      const future = k > today;
      const info = dayInfo(k);
      if (!future && info.success) successInReset++;
      cells.push(`<div class="cell ${future ? 'future' : `l${cellLevel(info)}`} ${k === today ? 'today' : ''}" data-day="${k}" title="${fmtDate(k)} — ${Math.round(info.pct * 100)}%">${i + 1}</div>`);
    }
    $('#resetGrid').innerHTML = cells.join('');
    const dayN = diffDays(state.startDate, today) + 1;
    $('#resetInfo').textContent = dayN < 1
      ? `Seu reset começa em ${fmtDate(state.startDate)}.`
      : dayN > state.resetLength
        ? `Reset concluído! ${successInReset} de ${state.resetLength} dias bem-sucedidos. Inicie um novo em ⚙️ Config.`
        : `Dia ${dayN} de ${state.resetLength} · ${successInReset} dias bem-sucedidos até agora.`;

    // atributos
    $('#attrs').innerHTML = Object.entries(ATTRS).map(([key, a]) => {
      const al = attrLevel(t.attrXp[key]);
      return `<div class="attr-row"><span>${a.icon} ${a.label}</span>
        <div class="attr-bar"><div class="attr-fill" style="width:${al.pct * 100}%;background:${a.color}"></div></div>
        <span class="attr-lvl">Nv ${al.level}</span></div>`;
    }).join('');

    // estatísticas
    const rate = allLoggedDays().length ? Math.round((t.successDays / Math.max(1, diffDays(allLoggedDays()[0], today) + 1)) * 100) : 0;
    $('#statgrid').innerHTML = [
      ['🔥', s.cur, 'Sequência atual'], ['🏅', s.best, 'Melhor sequência'],
      ['⭐', t.perfectDays, 'Dias perfeitos'], ['✅', t.checks, 'Hábitos concluídos'],
      ['✨', t.xp, 'XP total'], ['📊', `${rate}%`, 'Taxa de sucesso'],
    ].map(([i, v, l]) => `<div class="stat"><b>${i} ${v}</b><span>${l}</span></div>`).join('');

    // últimos 7 dias
    const bars = [];
    for (let i = 6; i >= 0; i--) {
      const k = addDays(today, -i);
      const info = dayInfo(k);
      bars.push(`<div class="bar"><small>${Math.round(info.pct * 100)}%</small><div class="b ${info.perfect ? 'perfect' : ''}" style="height:${Math.max(3, info.pct * 100)}%"></div><small>${shortDay(k)}</small></div>`);
    }
    $('#weekBars').innerHTML = bars.join('');

    // sequência por hábito
    const active = state.habits.filter((h) => !h.archived);
    $('#habitStreaks').innerHTML = active.length
      ? active.map((h) => ({ h, n: habitStreak(h.id) })).sort((a, b) => b.n - a.n)
          .map(({ h, n }) => `<div class="hs-row"><span>${esc(h.icon)} ${esc(h.name)}</span><span>${n ? `🔥 ${n}` : '—'}</span></div>`).join('')
      : '<p class="muted">Sem hábitos ativos.</p>';
  }

  function renderAchievements() {
    const n = Object.keys(state.unlocked).length;
    $('#achCount').textContent = `${n}/${ACHIEVEMENTS.length}`;
    $('#achievements').innerHTML = ACHIEVEMENTS.map((a) => {
      const on = state.unlocked[a.id];
      return `<div class="ach ${on ? 'unlocked' : 'locked'}"><div class="ai">${a.icon}</div><b>${a.name}</b><span>${a.desc}${on ? `<br>🗓️ ${fromKey(on).toLocaleDateString('pt-BR')}` : ''}</span></div>`;
    }).join('');
  }

  function renderVision() {
    $('#vision').value = state.vision;
    $('#antiVision').value = state.antiVision;
    $('#mission').value = state.mission;
    $('#journal').value = state.journal[viewDay] || '';
    $('#journalDate').textContent = `Entrada de ${fmtDate(viewDay)}`;
  }

  function renderSettings() {
    $('#hfAttr').innerHTML = Object.entries(ATTRS).map(([k, a]) => `<option value="${k}">${a.icon} ${a.label}</option>`).join('');
    $('#startDate').value = state.startDate;
    $('#resetLength').value = String(state.resetLength);
    $('#successThreshold').value = String(state.successThreshold);
    const sorted = [...state.habits].sort((a, b) => Number(a.archived) - Number(b.archived));
    $('#habitList').innerHTML = sorted.map((h) => `
      <div class="hl-row ${h.archived ? 'archived' : ''}" data-id="${h.id}">
        <span>${esc(h.icon)}</span>
        <span class="hl-name">${esc(h.name)}<small class="muted">${ATTRS[h.attr]?.label || ''} · ${h.xp} XP${h.archived ? ' · arquivado' : ''}</small></span>
        <button data-act="edit" title="Renomear">✏️</button>
        <button data-act="archive" title="${h.archived ? 'Reativar' : 'Arquivar'}">${h.archived ? '♻️' : '📦'}</button>
        <button data-act="delete" title="Excluir">🗑️</button>
      </div>`).join('') || '<p class="muted">Nenhum hábito ainda.</p>';
  }

  function renderAll() {
    renderHeader(); renderToday(); renderProgress(); renderAchievements(); renderSettings();
  }

  // ---------- lógica de jogo ----------
  function checkAchievements() {
    const t = totals(), s = streaks();
    for (const a of ACHIEVEMENTS) {
      if (!state.unlocked[a.id] && a.test(t, s)) {
        state.unlocked[a.id] = todayKey();
        toast(a.icon, `Conquista desbloqueada: ${a.name}`, a.desc);
        vibrate([30, 40, 30]);
      }
    }
  }

  function toggleHabit(id, evt) {
    const k = viewDay;
    const beforeInfo = dayInfo(k);
    const beforeLevel = levelFromXp(totals().xp).level;
    const set = new Set(state.log[k] || []);
    if (set.has(id)) set.delete(id); else set.add(id);
    state.log[k] = [...set];
    if (!state.log[k].length) delete state.log[k];

    const afterInfo = dayInfo(k);
    const afterLevel = levelFromXp(totals().xp).level;
    const gained = afterInfo.xp - beforeInfo.xp;
    if (evt && gained) floatXp(evt.clientX - 20, evt.clientY - 20, `${gained > 0 ? '+' : ''}${gained} XP`);
    if (gained > 0) vibrate(15);

    if (afterInfo.perfect && !beforeInfo.perfect) {
      confetti();
      toast('🌟', 'Dia Perfeito!', 'Todos os hábitos concluídos. +50% XP de bônus!');
    }
    if (afterLevel > beforeLevel) {
      const [, title, av] = titleFor(afterLevel);
      confetti();
      toast(av, `Subiu para o nível ${afterLevel}!`, `Título: ${title}`);
      vibrate([50, 50, 80]);
    }
    checkAchievements();
    save();
    renderAll();
  }

  // ---------- eventos ----------
  function bind() {
    // abas
    document.querySelectorAll('.tabbar button').forEach((b) => b.addEventListener('click', () => {
      document.querySelectorAll('.tabbar button').forEach((x) => x.classList.toggle('active', x === b));
      document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.id === `tab-${b.dataset.tab}`));
      if (b.dataset.tab === 'vision') renderVision();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }));

    // hábitos de hoje
    $('#habitGroups').addEventListener('click', (e) => {
      const btn = e.target.closest('.habit');
      if (btn) toggleHabit(btn.dataset.id, e);
    });

    // navegação de dias
    $('#prevDay').addEventListener('click', () => { viewDay = addDays(viewDay, -1); renderToday(); });
    $('#nextDay').addEventListener('click', () => { if (viewDay < todayKey()) { viewDay = addDays(viewDay, 1); renderToday(); } });

    // clicar num dia da grade abre esse dia
    $('#resetGrid').addEventListener('click', (e) => {
      const c = e.target.closest('.cell');
      if (!c || c.classList.contains('future')) return;
      viewDay = c.dataset.day;
      document.querySelector('.tabbar button[data-tab="today"]').click();
      renderToday();
    });

    // visão / diário (salva enquanto digita)
    const persist = (field) => (e) => { state[field] = e.target.value; save(); };
    $('#vision').addEventListener('input', persist('vision'));
    $('#antiVision').addEventListener('input', persist('antiVision'));
    $('#mission').addEventListener('input', persist('mission'));
    $('#journal').addEventListener('input', (e) => {
      if (e.target.value.trim()) state.journal[viewDay] = e.target.value; else delete state.journal[viewDay];
      save();
    });
    ['#vision', '#antiVision', '#journal'].forEach((s) => $(s).addEventListener('blur', () => { checkAchievements(); save(); renderAchievements(); }));

    // novo hábito
    $('#habitForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('#hfName').value.trim();
      if (!name) return;
      state.habits.push({
        id: uid(), name, icon: $('#hfIcon').value.trim() || '⭐',
        attr: $('#hfAttr').value, xp: Number($('#hfXp').value), created: todayKey(), archived: false,
      });
      $('#hfName').value = ''; $('#hfIcon').value = '';
      save(); renderAll();
    });

    // editar / arquivar / excluir
    $('#habitList').addEventListener('click', async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const id = b.closest('.hl-row').dataset.id;
      const h = habitById(id); if (!h) return;
      if (b.dataset.act === 'edit') {
        const r = await modal({ title: 'Editar hábito', ok: 'Salvar', fields: [{ label: 'Nome', value: h.name }, { label: 'Ícone (emoji)', value: h.icon, max: 4 }] });
        if (!r) return;
        if (r[0].trim()) h.name = r[0].trim();
        if (r[1].trim()) h.icon = r[1].trim();
      } else if (b.dataset.act === 'archive') {
        h.archived = !h.archived;
        h.archivedOn = h.archived ? todayKey() : undefined;
      } else if (b.dataset.act === 'delete') {
        if (!await modal({ title: `Excluir "${h.name}"?`, text: 'O XP ganho com ele será removido. Para manter o histórico, prefira arquivar.', ok: 'Excluir', danger: true })) return;
        state.habits = state.habits.filter((x) => x.id !== id);
        for (const k of Object.keys(state.log)) {
          state.log[k] = state.log[k].filter((x) => x !== id);
          if (!state.log[k].length) delete state.log[k];
        }
      }
      save(); renderAll();
    });

    // config do reset
    $('#startDate').addEventListener('change', (e) => { if (e.target.value) { state.startDate = e.target.value; save(); renderAll(); } });
    $('#resetLength').addEventListener('change', (e) => { state.resetLength = Number(e.target.value); save(); renderAll(); });
    $('#successThreshold').addEventListener('change', (e) => { state.successThreshold = Number(e.target.value); save(); renderAll(); });

    // backup
    $('#exportBtn').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `life-reset-backup-${todayKey()}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
    $('#copyBtn').addEventListener('click', async () => {
      const json = JSON.stringify(state);
      try { await navigator.clipboard.writeText(json); toast('📋', 'Backup copiado', 'Cole num bloco de notas ou mande para você mesmo.'); }
      catch { await modal({ title: 'Copie seu backup', text: 'Selecione e copie o texto abaixo.', cancel: '', ok: 'Fechar', body: `<textarea rows="6" readonly>${esc(json)}</textarea>` }); }
    });
    $('#pasteBtn').addEventListener('click', async () => {
      const r = await modal({ title: 'Restaurar backup', text: 'Cole o texto do backup.', ok: 'Restaurar', fields: [{ label: 'Backup', max: 2000000 }] });
      if (r) importText(r[0]);
    });
    $('#importFile').addEventListener('change', async (e) => {
      const file = e.target.files[0]; if (!file) return;
      try {
        importText(await file.text());
      } catch { /* ignorado */ }
      e.target.value = '';
    });
    $('#resetBtn').addEventListener('click', async () => {
      if (!await modal({ title: 'Apagar tudo?', text: 'Todos os dados serão apagados e você começa do zero. Isso não pode ser desfeito.', ok: 'Apagar tudo', danger: true })) return;
      state = freshState(); viewDay = todayKey();
      save(); renderAll(); renderVision();
    });

    // virou o dia com o app aberto
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') renderAll();
    });
  }

  function importText(txt) {
    try {
      const data = JSON.parse(txt);
      if (!Array.isArray(data.habits) || typeof data.log !== 'object') throw new Error('formato');
      state = { ...freshState(), ...data };
      save(); renderAll(); renderVision();
      toast('✅', 'Backup importado', `${state.habits.length} hábitos carregados`);
    } catch {
      modal({ title: 'Backup inválido', text: 'Não consegui ler esse backup. Confira se copiou o texto inteiro.', cancel: '', ok: 'Fechar' });
    }
  }

  bind();
  renderAll();
  renderVision();
  checkAchievements();
  save();

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
