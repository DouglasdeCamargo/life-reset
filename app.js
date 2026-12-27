/* Life Reset — rastreador de hábitos gamificado
 * Tudo roda no navegador; os dados ficam no localStorage.
 */
(() => {
  'use strict';

  const STORAGE_KEY = 'lifeReset.v1';
  const MAX_COUNT = 99; // limite do contador de hábitos cumulativos por dia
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
    { icon: '🏋️', name: 'Treinar / exercício (30 min)',     attr: 'corpo',      xp: 30, multi: true },
    { icon: '🥗', name: 'Comer limpo (sem ultraprocessados)', attr: 'corpo',    xp: 20 },
    { icon: '☀️', name: 'Pegar sol / caminhar ao ar livre', attr: 'corpo',      xp: 10 },
    { icon: '📚', name: 'Ler 10 páginas',                   attr: 'mente',      xp: 20, multi: true },
    { icon: '🎯', name: 'Bloco de trabalho focado (90 min)', attr: 'mente',     xp: 30, multi: true },
    { icon: '📵', name: 'Sem redes sociais até o meio-dia', attr: 'disciplina', xp: 20 },
    { icon: '🧘', name: 'Meditar (10 min)',                 attr: 'alma',       xp: 20, multi: true },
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
      counts: {},         // { 'YYYY-MM-DD': { habitId: vezes } }, só quando vezes > 1
      journal: {},        // { 'YYYY-MM-DD': 'texto' }
      vision: '', antiVision: '', mission: '',
      unlocked: {},       // { achievementId: 'YYYY-MM-DD' }
      training: { levels: {}, hits: {} }, // nível atual e metas seguidas por exercício
      workouts: [],       // [{ date, results: { trilha: true/false } }]
    };
  }

  // Completa dados salvos por versões anteriores. Hábitos padrão que hoje são
  // cumulativos ganham o contador, a menos que a pessoa já tenha escolhido.
  function upgrade(data) {
    const s = { ...freshState(), ...data };
    const multiNames = new Set(DEFAULT_HABITS.filter((h) => h.multi).map((h) => h.name));
    for (const h of s.habits) if (h.multi === undefined) h.multi = multiNames.has(h.name);
    return s;
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return freshState();
      return upgrade(JSON.parse(raw));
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

  // Quantas vezes o hábito foi feito no dia (0 se não foi)
  function habitCount(k, id) {
    return (state.log[k] || []).includes(id) ? (state.counts[k]?.[id] || 1) : 0;
  }

  function setHabitCount(k, id, n) {
    const ids = (state.log[k] || []).filter((x) => x !== id);
    if (n > 0) ids.push(id);
    if (ids.length) state.log[k] = ids; else delete state.log[k];
    const c = { ...state.counts[k] };
    if (n > 1) c[id] = n; else delete c[id];
    if (Object.keys(c).length) state.counts[k] = c; else delete state.counts[k];
  }

  // "Ler 10 páginas" feito 3 vezes → "30 páginas"
  function countTotal(name, n) {
    const m = name.match(/(\d+(?:[.,]\d+)?)\s*(\p{L}+)/u);
    return m ? `${(Number(m[1].replace(',', '.')) * n).toLocaleString('pt-BR')} ${m[2]}` : '';
  }

  function dayInfo(k) {
    const habits = habitsForDay(k);
    const done = (state.log[k] || []).filter((id) => habits.some((h) => h.id === id));
    const total = habits.length;
    const pct = total ? done.length / total : 0;
    const base = done.reduce((s, id) => s + (habitById(id)?.xp || 0), 0);
    const perfect = total > 0 && done.length === total;
    // repetições extras valem o XP normal; o bônus de dia perfeito só conta a primeira
    const extra = done.reduce((s, id) => s + (habitById(id)?.xp || 0) * (habitCount(k, id) - 1), 0);
    const xp = Math.round(base * (perfect ? 1 + PERFECT_BONUS : 1)) + extra;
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
        if (h && attrXp[h.attr] !== undefined) attrXp[h.attr] += h.xp * habitCount(k, id);
      }
    }
    const workouts = (state.workouts || []).length;
    xp += workouts * WORKOUT_XP; attrXp.corpo += workouts * WORKOUT_XP;
    return { xp, checks, perfectDays, successDays, attrXp, workouts };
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
    { id: 'treino1',  icon: '🏋️', name: 'Primeiro Treino',  desc: 'Conclua seu primeiro treino', test: (t) => t.workouts >= 1 },
    { id: 'treino12', icon: '🦾', name: 'Um Mês de Treino', desc: 'Conclua 12 treinos',                   test: (t) => t.workouts >= 12 },
    { id: 'pullup',   icon: '🧗', name: 'Primeira Barra',   desc: 'Chegue ao nível "Barra fixa"',       test: () => trackLevel('barra') >= 5 },
    { id: 'run5k',    icon: '🏃', name: 'Primeiros 5 km',   desc: 'Corra 30 min sem parar (≈ 5 km)',     test: () => trackLevel('corrida') >= 9 },
    { id: 'pushup20', icon: '🤸', name: 'Peito de Aço',     desc: 'Chegue a 3 × 20 flexões',              test: () => trackLevel('flexao') >= 4 },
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
          const n = habitCount(k, h.id);
          if (h.multi) {
            const total = n > 1 ? countTotal(h.name, n) : '';
            return `<div class="habit multi ${n ? 'done' : ''}" style="--c:${a.color}">
            <button class="hmain" data-id="${h.id}" data-step="1" aria-label="${esc(h.name)}: marcar mais uma vez (${n} hoje)">
              <span class="hicon">${esc(h.icon || '•')}</span>
              <span class="hname">${esc(h.name)}<small><span class="xp-tag">+${h.xp * (n || 1)} XP</span>${total ? ` · ${esc(total)}` : ''}${st > 1 ? ` · 🔥 ${st} dias` : ''}</small></span>
            </button>
            ${n ? `<button class="hstep" data-id="${h.id}" data-step="-1" aria-label="${esc(h.name)}: tirar uma vez">−</button><span class="hcount">${n}×</span>` : ''}
            <button class="hstep plus" data-id="${h.id}" data-step="1" aria-label="${esc(h.name)}: somar uma vez" ${n >= MAX_COUNT ? 'disabled' : ''}>+</button>
          </div>`;
          }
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
        <span class="hl-name">${esc(h.name)}<small class="muted">${ATTRS[h.attr]?.label || ''} · ${h.xp} XP${h.multi ? ' · com contador' : ''}${h.archived ? ' · arquivado' : ''}</small></span>
        <button data-act="multi" class="${h.multi ? 'on' : ''}" aria-pressed="${!!h.multi}" aria-label="Contador" title="Contador: marcar várias vezes por dia">🔁</button>
        <button data-act="edit" title="Renomear">✏️</button>
        <button data-act="archive" title="${h.archived ? 'Reativar' : 'Arquivar'}">${h.archived ? '♻️' : '📦'}</button>
        <button data-act="delete" title="Excluir">🗑️</button>
      </div>`).join('') || '<p class="muted">Nenhum hábito ainda.</p>';
  }

  function renderAll() {
    renderHeader(); renderToday(); renderProgress(); renderTraining(); renderAchievements(); renderSettings();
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

  // step: +1 ou -1 no contador; sem step, marca ou desmarca
  function toggleHabit(id, evt, step = 0) {
    const k = viewDay;
    const beforeInfo = dayInfo(k);
    const beforeLevel = levelFromXp(totals().xp).level;
    const n = habitCount(k, id);
    setHabitCount(k, id, step ? Math.max(0, Math.min(MAX_COUNT, n + step)) : (n ? 0 : 1));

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
      const btn = e.target.closest('button[data-id]');
      if (btn) toggleHabit(btn.dataset.id, e, Number(btn.dataset.step || 0));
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
        attr: $('#hfAttr').value, xp: Number($('#hfXp').value), multi: $('#hfMulti').checked, created: todayKey(), archived: false,
      });
      $('#hfName').value = ''; $('#hfIcon').value = ''; $('#hfMulti').checked = false;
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
      } else if (b.dataset.act === 'multi') {
        h.multi = !h.multi;
        toast('🔁', h.multi ? 'Contador ligado' : 'Contador desligado', h.name);
      } else if (b.dataset.act === 'archive') {
        h.archived = !h.archived;
        h.archivedOn = h.archived ? todayKey() : undefined;
      } else if (b.dataset.act === 'delete') {
        if (!await modal({ title: `Excluir "${h.name}"?`, text: 'O XP ganho com ele será removido. Para manter o histórico, prefira arquivar.', ok: 'Excluir', danger: true })) return;
        state.habits = state.habits.filter((x) => x.id !== id);
        for (const k of Object.keys(state.log)) setHabitCount(k, id, 0);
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

  // ---------- treinos: calistenia, academia, corrida e híbrido ----------
  const WORKOUT_XP = 40;
  const HITS_TO_ADVANCE = 2; // bater a meta em 2 treinos seguidos para avançar
  const yt = (q) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;

  // Cada trilha vai do mais fácil ao mais difícil. tip = dica de execução; q = busca de vídeos.
  const TRACKS = [
    { id: 'barra', icon: '🧗', name: 'Barra (puxar)', steps: [
      { name: 'Pendurar na barra (dead hang)', target: '3 × 20–30 s', tip: 'Braços estendidos, ombros ativos (longe das orelhas). Constrói pegada e ombros saudáveis.', q: 'dead hang barra fixa como fazer' },
      { name: 'Retração escapular na barra', target: '3 × 10', tip: 'Sem dobrar os cotovelos, puxe as escápulas para baixo e para trás. É o início de toda barra.', q: 'scapular pull up como fazer' },
      { name: 'Remada australiana', target: '3 × 12', tip: 'Corpo reto como prancha, puxe o peito até a barra baixa ou mesa. Quanto mais deitado, mais difícil.', q: 'remada australiana calistenia como fazer' },
      { name: 'Barra negativa', target: '3 × 5 (descida de 5 s)', tip: 'Suba com ajuda de um banco e desça devagar, controlando até estender os braços.', q: 'barra fixa negativa como fazer' },
      { name: 'Barra com elástico ou ajuda', target: '3 × 8', tip: 'Use elástico no pé ou joelho. Diminua a ajuda conforme fica fácil.', q: 'barra fixa com elástico iniciante' },
      { name: 'Barra fixa', target: '3 × 3–5', tip: 'Pegada pronada, queixo acima da barra, descida completa. Sem balanço.', q: 'como fazer barra fixa corretamente' },
      { name: 'Barra fixa', target: '3 × 8', tip: 'Mantenha o core firme e pernas juntas. Descanse 2–3 min entre séries.', q: 'como aumentar repetições barra fixa' },
      { name: 'Barra fixa', target: '3 × 12', tip: 'Varie a pegada (supinada, neutra, aberta) para trabalhar todo o dorso.', q: 'variações barra fixa calistenia' },
      { name: 'Barra arqueiro', target: '3 × 5 por lado', tip: 'Um braço puxa, o outro fica estendido de apoio. Caminho para a barra de um braço.', q: 'archer pull up tutorial' },
    ] },
    { id: 'flexao', icon: '🤸', name: 'Flexão (empurrar)', steps: [
      { name: 'Flexão na parede', target: '3 × 20', tip: 'Corpo reto, mãos na linha do peito. Foque em controlar a descida.', q: 'flexão na parede iniciante' },
      { name: 'Flexão inclinada (banco/mesa)', target: '3 × 15', tip: 'Quanto mais baixa a superfície, mais difícil. Cotovelos a ~45° do corpo.', q: 'flexão inclinada como fazer' },
      { name: 'Flexão com joelhos', target: '3 × 15', tip: 'Quadril alinhado com tronco e coxas, sem deixar o bumbum subir.', q: 'flexão com joelho apoiado forma correta' },
      { name: 'Flexão completa', target: '3 × 10', tip: 'Peito quase no chão, corpo em prancha, glúteo e abdômen contraídos.', q: 'como fazer flexão corretamente' },
      { name: 'Flexão completa', target: '3 × 20', tip: 'Ritmo constante: 2 s descendo, 1 s subindo.', q: 'como aumentar repetições flexão' },
      { name: 'Flexão diamante', target: '3 × 12', tip: 'Mãos juntas formando um diamante. Mais tríceps.', q: 'flexão diamante como fazer' },
      { name: 'Flexão declinada', target: '3 × 12', tip: 'Pés elevados num banco. Mais ombro e peito superior.', q: 'flexão declinada como fazer' },
      { name: 'Flexão arqueiro', target: '3 × 6 por lado', tip: 'Desça para um lado com o outro braço estendido. Caminho para flexão de um braço.', q: 'archer push up tutorial' },
      { name: 'Pike push-up', target: '3 × 10', tip: 'Quadril alto em V invertido, cabeça desce entre as mãos. Prepara para a parada de mão.', q: 'pike push up tutorial' },
    ] },
    { id: 'paralela', icon: '🪑', name: 'Paralelas (dips)', steps: [
      { name: 'Mergulho no banco', target: '3 × 12', tip: 'Mãos no banco atrás de você, desça até 90° nos cotovelos. Ombros para baixo.', q: 'mergulho no banco tríceps como fazer' },
      { name: 'Sustentação nas paralelas', target: '3 × 20 s', tip: 'Braços estendidos, ombros afastados das orelhas, corpo estável.', q: 'dip support hold tutorial' },
      { name: 'Paralela negativa', target: '3 × 5 (descida de 5 s)', tip: 'Comece em cima e desça devagar até 90°.', q: 'negative dips tutorial' },
      { name: 'Paralelas', target: '3 × 8', tip: 'Tronco levemente inclinado à frente, desça até o ombro ficar na linha do cotovelo.', q: 'como fazer paralelas dips corretamente' },
      { name: 'Paralelas', target: '3 × 15', tip: 'Controle total, sem balanço. Depois disso, adicione peso numa mochila.', q: 'paralelas calistenia progressão' },
    ] },
    { id: 'pernas', icon: '🦵', name: 'Pernas', steps: [
      { name: 'Agachamento livre', target: '3 × 20', tip: 'Pés na largura dos ombros, joelhos acompanham a ponta dos pés, coluna neutra.', q: 'agachamento livre forma correta' },
      { name: 'Afundo (avanço)', target: '3 × 12 por perna', tip: 'Passo largo, joelho de trás quase toca o chão, tronco ereto.', q: 'afundo avanço como fazer' },
      { name: 'Agachamento búlgaro', target: '3 × 10 por perna', tip: 'Pé de trás apoiado num banco. Desça controlando.', q: 'agachamento búlgaro como fazer' },
      { name: 'Agachamento com salto', target: '3 × 12', tip: 'Aterrisse suave, absorvendo com os joelhos. Explosão e condicionamento.', q: 'agachamento com salto como fazer' },
      { name: 'Pistol assistido', target: '3 × 6 por perna', tip: 'Segure num batente ou poste e agache numa perna só, com a outra estendida à frente.', q: 'pistol squat assistido progressão' },
      { name: 'Pistol squat', target: '3 × 5 por perna', tip: 'Agachamento completo numa perna, sem apoio. Braços à frente para equilibrar.', q: 'pistol squat tutorial' },
    ] },
    { id: 'core', icon: '🧱', name: 'Abdômen e core', steps: [
      { name: 'Prancha', target: '3 × 30 s', tip: 'Cotovelos sob os ombros, glúteo contraído, sem afundar o quadril.', q: 'prancha abdominal forma correta' },
      { name: 'Prancha', target: '3 × 60 s', tip: 'Respire normalmente. Se ficar fácil, tire um pé do chão.', q: 'prancha abdominal variações' },
      { name: 'Hollow body hold', target: '3 × 20 s', tip: 'Deitado, lombar colada no chão, braços e pernas estendidos fora do chão.', q: 'hollow body hold tutorial' },
      { name: 'Elevação de joelhos na barra', target: '3 × 10', tip: 'Pendurado, suba os joelhos até o peito sem balançar.', q: 'elevação de joelhos na barra como fazer' },
      { name: 'Elevação de pernas na barra', target: '3 × 10', tip: 'Pernas estendidas até 90° ou mais. Desça devagar.', q: 'hanging leg raise tutorial' },
      { name: 'L-sit', target: '3 × 15 s', tip: 'No chão ou nas paralelas, sustente o corpo com as pernas estendidas à frente.', q: 'l sit tutorial progressão' },
    ] },
  ];

  // Corrida: progressão de caminhada/corrida até 10 km
  TRACKS.push({ id: 'corrida', icon: '🏃', name: 'Corrida', steps: [
    { name: 'Caminhada rápida', target: '30 min', tip: 'Passo firme, braços acompanhando. Constrói a base sem impacto.', q: 'caminhada rápida para iniciantes' },
    { name: 'Corre 1 min / anda 2 min', target: '8 ciclos (24 min)', tip: 'Corra num ritmo em que você ainda consegue conversar. Devagar mesmo!', q: 'corrida intervalada iniciante caminhada' },
    { name: 'Corre 2 min / anda 1 min', target: '8 ciclos (24 min)', tip: 'Passadas curtas, pisando embaixo do corpo, não lá na frente.', q: 'como correr corretamente pisada' },
    { name: 'Corre 3 min / anda 1 min', target: '6 ciclos (24 min)', tip: 'Respire pelo nariz e pela boca, ritmado. Se ficou sem fôlego, diminua o ritmo.', q: 'respiração na corrida iniciante' },
    { name: 'Corre 5 min / anda 1 min', target: '4 ciclos (24 min)', tip: 'Postura alta, olhar à frente, ombros relaxados.', q: 'postura na corrida' },
    { name: 'Corre 8 min / anda 1 min', target: '3 ciclos (27 min)', tip: 'Hidrate-se antes e depois. Em dias quentes, corra cedo.', q: 'hidratação corrida' },
    { name: 'Correr sem parar', target: '15 min', tip: 'Primeira corrida contínua! O ritmo não importa, o importante é não parar.', q: 'como correr sem parar iniciante' },
    { name: 'Correr sem parar', target: '20 min', tip: 'Se a canela doer, volte um nível e alterne com dias de bicicleta ou caminhada.', q: 'canelite corrida como evitar' },
    { name: 'Correr sem parar', target: '30 min (≈ 5 km)', tip: 'Você está correndo 5 km! Aumente no máximo 10% de volume por semana.', q: 'primeiros 5 km corrida dicas' },
    { name: '5 km mais rápido', target: '5 km abaixo de 30 min', tip: 'Uma vez por semana, termine os últimos 1 km um pouco mais forte.', q: 'como melhorar tempo 5 km' },
    { name: 'Intervalado', target: '6 × 400 m forte / 2 min leve', tip: 'Aqueça 10 min antes. Os tiros devem ser fortes, mas sustentáveis até o último.', q: 'treino intervalado 400 metros' },
    { name: 'Corrida longa', target: '8 km', tip: 'Ritmo confortável, de conversa. A corrida longa constrói resistência.', q: 'corrida longa ritmo leve' },
    { name: 'Corrida longa', target: '10 km', tip: 'Meta clássica! Que tal se inscrever numa prova de 10 km?', q: 'como correr 10 km primeira vez' },
  ] });

  // Academia: progressão por carga (bateu a meta 2x → aumenta o peso)
  const LOAD = (id, icon, name, target, start, inc, tip, q) => ({ id, icon, name, type: 'load', target, start, inc, tip, q });
  TRACKS.push(
    // peito
    LOAD('supino', '🏋️', 'Supino reto', '3 × 8–10', 20, 2.5, 'Escápulas juntas e apoiadas no banco, pés firmes no chão. Barra desce até o meio do peito, cotovelos a ~45°.', 'supino reto técnica correta'),
    LOAD('supinoinc', '🏋️', 'Supino inclinado com halteres', '3 × 10', 10, 2, 'Banco a 30–45°. Desça os halteres até a linha do peito e suba juntando levemente no alto.', 'supino inclinado com halteres técnica'),
    LOAD('crucifixo', '🦋', 'Crucifixo (halteres ou peck deck)', '3 × 12', 8, 2, 'Cotovelos levemente dobrados e fixos, abra até sentir alongar o peito. Movimento de abraço.', 'crucifixo peito técnica'),
    LOAD('crossover', '✖️', 'Crossover na polia', '3 × 12–15', 10, 2.5, 'Passo à frente, tronco levemente inclinado, junte as mãos à frente do corpo apertando o peito.', 'crossover polia técnica'),
    // costas
    LOAD('puxada', '🧗', 'Puxada frontal', '3 × 10', 25, 5, 'Peito aberto, puxe a barra até a parte de cima do peito, levando os cotovelos para baixo.', 'puxada frontal técnica correta'),
    LOAD('remada', '🚣', 'Remada curvada', '3 × 10', 20, 2.5, 'Tronco inclinado a ~45°, coluna neutra. Puxe a barra em direção ao umbigo juntando as escápulas.', 'remada curvada técnica'),
    LOAD('remadabaixa', '🚣', 'Remada baixa (polia)', '3 × 12', 25, 5, 'Sentado, coluna ereta. Puxe o triângulo até o abdômen, sem jogar o tronco para trás.', 'remada baixa triângulo técnica'),
    LOAD('serrote', '🪚', 'Remada unilateral (serrote)', '3 × 10 por lado', 12, 2, 'Joelho e mão apoiados no banco. Puxe o halter em direção ao quadril, cotovelo rente ao corpo.', 'remada unilateral serrote técnica'),
    LOAD('pulldown', '⬇️', 'Pulldown braço estendido', '3 × 12', 15, 2.5, 'Braços quase retos, puxe a barra da polia alta até as coxas usando as costas.', 'pulldown braço estendido polia'),
    LOAD('terra', '🏗️', 'Levantamento terra romeno', '3 × 8', 20, 5, 'Joelhos levemente dobrados, leve o quadril para trás com a coluna reta. A barra desliza rente às pernas.', 'levantamento terra romeno técnica'),
    // pernas
    LOAD('agachamento', '🦵', 'Agachamento livre', '3 × 8–10', 20, 5, 'Barra nas costas (trapézio), pés na largura dos ombros, desça até a coxa ficar paralela ao chão. Joelhos acompanham a ponta dos pés.', 'agachamento livre com barra técnica'),
    LOAD('legpress', '🦿', 'Leg press', '3 × 10–12', 40, 10, 'Pés na largura dos ombros, desça até 90° nos joelhos sem tirar a lombar do encosto. Não trave os joelhos.', 'leg press 45 técnica correta'),
    LOAD('extensora', '🦵', 'Cadeira extensora', '3 × 12', 20, 5, 'Estenda totalmente os joelhos e segure 1 s no alto. Desça devagar.', 'cadeira extensora técnica'),
    LOAD('flexora', '🦵', 'Mesa flexora', '3 × 12', 15, 5, 'Quadril colado no banco, puxe os calcanhares em direção ao glúteo.', 'mesa flexora técnica'),
    LOAD('bulgaro', '🦵', 'Búlgaro com halteres', '3 × 10 por perna', 6, 2, 'Pé de trás no banco, desça reto até o joelho de trás quase tocar o chão.', 'agachamento búlgaro halteres técnica'),
    LOAD('panturrilha', '🦶', 'Panturrilha em pé', '4 × 15', 20, 5, 'Suba na ponta dos pés o mais alto possível, segure 1 s e desça alongando bem.', 'panturrilha em pé técnica'),
    // ombros
    LOAD('desenvolvimento', '🙆', 'Desenvolvimento (ombro)', '3 × 8–10', 10, 2.5, 'Com barra ou halteres, em pé ou sentado. Abdômen firme, empurre acima da cabeça sem arquear a lombar.', 'desenvolvimento ombro técnica'),
    LOAD('lateral', '🙆', 'Elevação lateral', '3 × 12–15', 4, 1, 'Cotovelos levemente dobrados, suba os halteres até a altura dos ombros. Sem roubar com o tronco.', 'elevação lateral técnica correta'),
    LOAD('facepull', '🎯', 'Face pull', '3 × 15', 10, 2.5, 'Corda na polia alta, puxe em direção ao rosto abrindo os cotovelos. Ótimo para a saúde dos ombros.', 'face pull técnica'),
    LOAD('crucinv', '🦅', 'Crucifixo inverso', '3 × 12', 4, 1, 'Tronco inclinado, abra os braços para os lados apertando a parte de trás do ombro.', 'crucifixo inverso deltoide posterior'),
    // braços
    LOAD('rosca', '💪', 'Rosca direta', '3 × 12', 10, 2.5, 'Cotovelos parados ao lado do corpo, sem balançar o tronco. Desça devagar.', 'rosca direta técnica correta'),
    LOAD('martelo', '🔨', 'Rosca martelo', '3 × 12', 8, 2, 'Pegada neutra (palmas uma de frente para a outra). Trabalha bíceps e antebraço.', 'rosca martelo técnica'),
    LOAD('triceps', '💪', 'Tríceps na polia', '3 × 12', 10, 2.5, 'Cotovelos colados ao corpo, só o antebraço se move. Estenda tudo no final.', 'tríceps na polia técnica'),
    LOAD('frances', '💪', 'Tríceps francês', '3 × 12', 8, 2, 'Halter atrás da cabeça, cotovelos apontando para cima e parados. Estenda os braços.', 'tríceps francês halter técnica'),
    // abdômen
    LOAD('abdpolia', '🧱', 'Abdominal na polia', '3 × 15', 15, 2.5, 'Ajoelhado, corda atrás da cabeça. Enrole o tronco levando os cotovelos aos joelhos.', 'abdominal na polia técnica'),
  );

  // Divisões de academia (cada dia é uma lista de exercícios)
  const GYM_SPLITS = {
    fullbody: { name: 'Full body', goal: 3, desc: 'Corpo todo em cada treino, alternando A e B. Ótimo para iniciantes e quem treina 3x por semana.',
      days: [
        { name: 'Full body A', tracks: ['agachamento', 'supino', 'remada', 'desenvolvimento', 'core'] },
        { name: 'Full body B', tracks: ['terra', 'legpress', 'puxada', 'supinoinc', 'lateral', 'core'] },
      ] },
    upperlower: { name: 'Superior / Inferior', goal: 4, desc: 'Um dia de parte de cima, outro de pernas. Faça 4x por semana: superior, inferior, descanso, repete.',
      days: [
        { name: 'Superiores', tracks: ['supino', 'remada', 'desenvolvimento', 'puxada', 'rosca', 'triceps'] },
        { name: 'Inferiores', tracks: ['agachamento', 'terra', 'legpress', 'flexora', 'panturrilha', 'core'] },
      ] },
    abc: { name: 'ABC', goal: 3, desc: 'Clássico de academia: A peito e tríceps, B costas e bíceps, C pernas e ombros. 3x ou 6x por semana.',
      days: [
        { name: 'A · Peito e tríceps', tracks: ['supino', 'supinoinc', 'crucifixo', 'triceps', 'frances'] },
        { name: 'B · Costas e bíceps', tracks: ['puxada', 'remada', 'remadabaixa', 'serrote', 'rosca', 'martelo'] },
        { name: 'C · Pernas e ombros', tracks: ['agachamento', 'legpress', 'extensora', 'flexora', 'desenvolvimento', 'lateral'] },
      ] },
    ppl: { name: 'Push / Pull / Legs', goal: 3, desc: 'Empurrar (peito, ombro, tríceps), puxar (costas, bíceps) e pernas. Faça 3x, ou 6x para mais volume.',
      days: [
        { name: 'Push · empurrar', tracks: ['supino', 'supinoinc', 'desenvolvimento', 'lateral', 'triceps', 'frances'] },
        { name: 'Pull · puxar', tracks: ['puxada', 'remada', 'remadabaixa', 'facepull', 'rosca', 'martelo'] },
        { name: 'Legs · pernas', tracks: ['agachamento', 'terra', 'legpress', 'extensora', 'flexora', 'panturrilha'] },
      ] },
    grupos: { name: 'Por grupo muscular', goal: 4, desc: 'Escolha o grupo que quer treinar hoje e siga a sugestão de treino.',
      days: [
        { name: 'Peito', tracks: ['supino', 'supinoinc', 'crucifixo', 'crossover'] },
        { name: 'Costas', tracks: ['puxada', 'remada', 'remadabaixa', 'serrote', 'pulldown'] },
        { name: 'Pernas', tracks: ['agachamento', 'legpress', 'extensora', 'flexora', 'bulgaro', 'panturrilha'] },
        { name: 'Ombros', tracks: ['desenvolvimento', 'lateral', 'crucinv', 'facepull'] },
        { name: 'Braços', tracks: ['rosca', 'martelo', 'triceps', 'frances'] },
        { name: 'Abdômen', tracks: ['core', 'abdpolia'] },
      ] },
  };

  const HYBRID = {
    calistenia: { name: 'Calistenia + corrida', goal: 4, desc: 'Alterna dias de força com o peso do corpo e dias de corrida.',
      days: [
        { name: 'Força (calistenia)', tracks: ['barra', 'flexao', 'pernas', 'core'] },
        { name: 'Corrida', tracks: ['corrida', 'core'] },
      ] },
    academia: { name: 'Academia + corrida', goal: 4, desc: 'Superiores, corrida, inferiores, corrida. Força e resistência na mesma semana.',
      days: [
        { name: 'Academia · superiores', tracks: ['supino', 'remada', 'desenvolvimento', 'puxada', 'triceps'] },
        { name: 'Corrida 1', tracks: ['corrida', 'core'] },
        { name: 'Academia · inferiores', tracks: ['agachamento', 'terra', 'legpress', 'panturrilha'] },
        { name: 'Corrida 2', tracks: ['corrida', 'core'] },
      ] },
  };

  const PROGRAMS = {
    calistenia: { name: 'Calistenia', icon: '🤸' },
    academia: { name: 'Academia', icon: '🏋️' },
    corrida: { name: 'Corrida', icon: '🏃' },
    hibrido: { name: 'Híbrido', icon: '⚡' },
  };

  const TIPS = {
    geral: [
      ['🔥 Aquecimento (5–10 min)', 'Polichinelos, rotação de ombros, punhos e quadril, e uma série leve do primeiro exercício. Nunca comece frio.', 'aquecimento antes do treino'],
      ['📈 Como progredir', `Marque "Bati a meta" quando completar todas as séries. Bateu em ${HITS_TO_ADVANCE} treinos seguidos, o app sobe o nível ou a carga. Travou? Use o botão − e volte um passo.`, 'sobrecarga progressiva explicação'],
      ['😴 Recuperação', 'O corpo melhora no descanso: durma 7–9 h, beba água e coma proteína (ovos, frango, feijão, iogurte) em todas as refeições.', 'recuperação muscular sono'],
      ['🩹 Dor x desconforto', 'Ardência no músculo é normal. Dor aguda em articulação (ombro, cotovelo, joelho) não é: pare e volte um nível.', 'diferença dor muscular e lesão'],
    ],
    calistenia: [
      ['✅ Forma antes de quantidade', 'Uma repetição bem-feita vale mais que três roubadas. Amplitude completa e movimento controlado.', 'erros comuns calistenia'],
      ['⏱️ Descanso entre séries', '1–2 min nos exercícios fáceis e 2–3 min em barra e paralelas. Um dia de folga entre os treinos.', 'descanso entre séries calistenia'],
    ],
    academia: [
      ['🗓️ Qual divisão escolher?', 'Treina 3x por semana? Full body, ABC ou Push/Pull/Legs. 4x? Superior/Inferior. 6x? ABC ou PPL duas vezes. Quer focar num músculo específico? Use "Por grupo muscular".', 'divisão de treino abc ppl full body qual escolher'],
      ['⚖️ Escolhendo a carga', 'Comece leve para aprender a técnica. A carga certa é aquela em que as últimas 2 repetições são difíceis, mas saem com boa forma.', 'como escolher a carga na musculação'],
      ['⏱️ Descanso entre séries', '2–3 min nos exercícios grandes (agachamento, supino, terra) e 1–2 min nos menores.', 'tempo de descanso musculação'],
      ['🙋 Peça ajuda', 'Na dúvida sobre um aparelho ou técnica, peça ao professor da academia. Para supino pesado, use alguém de apoio.', 'musculação para iniciantes primeiro dia'],
    ],
    corrida: [
      ['👟 Ritmo de conversa', 'Quase todas as corridas devem ser leves, num ritmo em que você consegue falar frases inteiras. Velocidade vem com o tempo.', 'correr devagar para melhorar'],
      ['📏 Regra dos 10%', 'Não aumente o volume semanal em mais de 10%. É assim que se evitam canelite e dor no joelho.', 'como evitar lesão na corrida'],
      ['🥿 Tênis', 'Use um tênis confortável de corrida e troque a cada 600–800 km.', 'como escolher tênis de corrida'],
    ],
  };
  TIPS.hibrido = [['🔀 Força e corrida juntas', 'Evite correr forte no dia seguinte a um treino pesado de pernas. Se fizer os dois no mesmo dia, faça a força primeiro.', 'treino concorrente musculação e corrida'], ...TIPS.corrida.slice(0, 2)];

  function trainingState() {
    if (!state.training) state.training = {};
    const tr = state.training;
    tr.levels ||= {}; tr.hits ||= {}; tr.loads ||= {};
    if (!PROGRAMS[tr.program]) tr.program = 'calistenia';
    if (!GYM_SPLITS[tr.split]) tr.split = 'fullbody';
    if (!HYBRID[tr.hybrid]) tr.hybrid = 'calistenia';
    if (!state.workouts) state.workouts = [];
    return tr;
  }

  // Plano em uso: { key, name, goal, desc, days }
  function planFor(program, tr = trainingState()) {
    if (program === 'calistenia') return { key: 'calistenia', name: 'Calistenia', goal: 3, desc: 'Só com o peso do corpo: barra, flexão, paralelas, pernas e abdômen. Dá para treinar em casa ou na praça.', days: [{ name: 'Corpo todo', tracks: ['barra', 'flexao', 'paralela', 'pernas', 'core'] }] };
    if (program === 'corrida') return { key: 'corrida', name: 'Corrida', goal: 3, desc: 'Do zero aos 10 km, alternando corrida e caminhada até correr sem parar. Inclui abdômen para proteger a lombar.', days: [{ name: 'Corrida', tracks: ['corrida', 'core'] }] };
    if (program === 'academia') return { key: `academia:${tr.split}`, ...GYM_SPLITS[tr.split] };
    return { key: `hibrido:${tr.hybrid}`, ...HYBRID[tr.hybrid] };
  }
  // treinos antigos (sem "plan") pertencem ao plano padrão do programa
  const workoutPlanKey = (w) => w.plan || ({ academia: 'academia:fullbody', hibrido: 'hibrido:calistenia' }[w.program] || w.program || 'calistenia');

  const trackById = (id) => TRACKS.find((t) => t.id === id);
  const trackLevel = (id) => Math.min(trainingState().levels[id] || 0, (trackById(id).steps?.length || 1) - 1);
  const trackLoad = (id) => trainingState().loads[id] ?? trackById(id).start;
  const kg = (n) => `${String(n).replace('.', ',')} kg`;

  function weekStart(k) { const d = fromKey(k); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd); return toKey(d); }
  function workoutsThisWeek() { const ws = weekStart(todayKey()); return state.workouts.filter((w) => w.date >= ws).length; }
  const todayWorkout = () => (state.workouts || []).find((w) => w.date === todayKey());
  let sessionHits = {};
  let dayOverride = null;

  // Qual dia do plano é hoje: segue a ordem dos treinos feitos nesse plano, a menos que a pessoa escolha outro
  function currentDay(plan) {
    if (dayOverride != null) return dayOverride % plan.days.length;
    return state.workouts.filter((w) => workoutPlanKey(w) === plan.key).length % plan.days.length;
  }

  function exerciseCard(t, done) {
    const hits = trainingState().hits[t.id] || 0;
    const checked = done ? !!done.results?.[t.id] : !!sessionHits[t.id];
    const isLoad = t.type === 'load';
    let info, ctrl, steps = '', tip, q;
    if (isLoad) {
      info = `<small>Academia · carga</small><b>${esc(t.name)}</b><span class="ex-target">${esc(t.target)} · ${kg(trackLoad(t.id))}</span>`;
      ctrl = `<button class="icon-btn sm" data-load="-1" data-t="${t.id}" aria-label="Diminuir carga">−</button><button class="icon-btn sm" data-load="1" data-t="${t.id}" aria-label="Aumentar carga">+</button>`;
      tip = t.tip; q = t.q;
    } else {
      const lv = trackLevel(t.id), st = t.steps[lv];
      info = `<small>${esc(t.name)} · nível ${lv + 1}/${t.steps.length}</small><b>${esc(st.name)}</b><span class="ex-target">${esc(st.target)}</span>`;
      ctrl = `<button class="icon-btn sm" data-lv="-1" data-t="${t.id}" aria-label="Voltar nível" ${lv === 0 ? 'disabled' : ''}>−</button><button class="icon-btn sm" data-lv="1" data-t="${t.id}" aria-label="Avançar nível" ${lv === t.steps.length - 1 ? 'disabled' : ''}>+</button>`;
      steps = `<div class="ex-steps">${t.steps.map((_, i) => `<i class="${i < lv ? 'past' : i === lv ? 'cur' : ''}"></i>`).join('')}</div>`;
      tip = st.tip; q = st.q;
    }
    const next = isLoad ? ` → +${kg(t.inc)}` : '';
    return `<div class="ex">
      <div class="ex-top"><span class="ex-icon">${t.icon}</span><div class="ex-info">${info}</div><div class="ex-lv">${ctrl}</div></div>
      ${steps || '<div class="ex-steps"></div>'}
      <p class="ex-tip">💡 ${esc(tip)}</p>
      <div class="ex-actions">
        <label class="hit ${checked ? 'on' : ''}"><input type="checkbox" data-hit="${t.id}" ${checked ? 'checked' : ''} ${done ? 'disabled' : ''}/> Bati a meta ${hits ? `<small>(${hits}/${HITS_TO_ADVANCE}${next})</small>` : ''}</label>
        <a class="video" href="${yt(q)}" target="_blank" rel="noopener">▶ Vídeos</a>
      </div>
    </div>`;
  }

  const chips = (items, attr, cur) => items.map(([id, label]) =>
    `<button class="chip-btn ${id === cur ? 'on' : ''}" ${attr}="${id}" aria-pressed="${id === cur}">${esc(label)}</button>`).join('');

  function renderTraining() {
    const tr = trainingState(), plan = planFor(tr.program);
    const done = todayWorkout();
    const week = workoutsThisWeek();

    $('#programPick').innerHTML = Object.entries(PROGRAMS).map(([id, x]) =>
      `<button class="prog ${id === tr.program ? 'on' : ''}" data-prog="${id}" aria-pressed="${id === tr.program}"><span>${x.icon}</span>${x.name}</button>`).join('');

    // escolha da divisão (academia) ou do tipo de força (híbrido)
    const sub = tr.program === 'academia'
      ? `<small class="muted">Divisão</small><div class="chips">${chips(Object.entries(GYM_SPLITS).map(([k, v]) => [k, v.name]), 'data-split', tr.split)}</div>`
      : tr.program === 'hibrido'
        ? `<small class="muted">Força com</small><div class="chips">${chips([['calistenia', '🤸 Calistenia'], ['academia', '🏋️ Academia']], 'data-hybrid', tr.hybrid)}</div>`
        : '';
    $('#subPick').innerHTML = sub;
    $('#subPick').hidden = !sub;

    $('#programTitle').textContent = `${PROGRAMS[tr.program].icon} ${plan.name} · ${plan.goal} treinos por semana`;
    $('#programDesc').textContent = plan.desc;
    $('#trainWeek').textContent = `${week}/${plan.goal}`;
    $('#trainTotal').textContent = state.workouts.length;
    $('#trainWeekFill').style.width = `${Math.min(1, week / plan.goal) * 100}%`;

    let day, title;
    if (done) {
      // mostra o treino que foi feito hoje, mesmo que tenha sido em outro plano
      day = { name: done.dayName || 'Treino', tracks: Object.keys(done.results || {}).filter(trackById) };
      title = `Hoje: ${day.name}`;
      $('#dayPick').hidden = true;
    } else {
      const idx = currentDay(plan);
      day = plan.days[idx];
      title = `Hoje: ${day.name}`;
      $('#dayPick').hidden = plan.days.length < 2;
      $('#dayPick').innerHTML = chips(plan.days.map((d, i) => [String(i), d.name]), 'data-day', String(idx));
    }
    $('#dayTitle').textContent = title;
    $('#trainList').innerHTML = day.tracks.map((id) => exerciseCard(trackById(id), done)).join('');

    $('#finishWorkout').hidden = !!done;
    $('#workoutDone').hidden = !done;
    $('#finishWorkout').textContent = `Concluir treino de hoje (+${WORKOUT_XP} XP)`;

    const hist = [...state.workouts].reverse().slice(0, 8);
    $('#trainHistory').innerHTML = hist.length
      ? hist.map((w) => {
          const wp = PROGRAMS[w.program || 'calistenia'] || PROGRAMS.calistenia;
          const r = Object.values(w.results || {});
          return `<div class="hs-row"><span>${wp.icon} ${esc(fmtDate(w.date))}${w.dayName ? `<small class="muted"> · ${esc(w.dayName)}</small>` : ''}</span><span>${r.filter(Boolean).length}/${r.length} metas</span></div>`;
        }).join('')
      : '<p class="muted">Nenhum treino ainda. O primeiro é o mais importante. 💪</p>';

    $('#trainTips').innerHTML = [...TIPS.geral, ...TIPS[tr.program]].map(([t, d, q]) =>
      `<details><summary>${esc(t)}</summary><p>${esc(d)}</p><a class="video" href="${yt(q)}" target="_blank" rel="noopener">▶ Vídeos sobre isso</a></details>`).join('');
  }

  function finishWorkout() {
    if (todayWorkout()) return;
    const tr = trainingState(), plan = planFor(tr.program);
    const dayIdx = currentDay(plan), day = plan.days[dayIdx];
    const beforeLevel = levelFromXp(totals().xp).level;
    const results = {};
    for (const id of day.tracks) {
      const t = trackById(id);
      const hit = !!sessionHits[id];
      results[id] = hit;
      tr.hits[id] = hit ? (tr.hits[id] || 0) + 1 : 0;
      if (tr.hits[id] < HITS_TO_ADVANCE) continue;
      if (t.type === 'load') {
        tr.loads[id] = trackLoad(id) + t.inc; tr.hits[id] = 0;
        toast(t.icon, `Suba a carga: ${kg(tr.loads[id])}!`, `${t.name}: ${t.target}`);
      } else if (trackLevel(id) < t.steps.length - 1) {
        tr.levels[id] = trackLevel(id) + 1; tr.hits[id] = 0;
        const nx = t.steps[tr.levels[id]];
        toast(t.icon, `Nova progressão: ${nx.name}!`, `${t.name}: ${nx.target}`);
      }
    }
    state.workouts.push({ date: todayKey(), program: tr.program, plan: plan.key, day: dayIdx, dayName: day.name, results });
    sessionHits = {}; dayOverride = null;
    confetti();
    toast('🏋️', 'Treino concluído!', `+${WORKOUT_XP} XP em Corpo`);
    const afterLevel = levelFromXp(totals().xp).level;
    if (afterLevel > beforeLevel) { const [, title, av] = titleFor(afterLevel); toast(av, `Subiu para o nível ${afterLevel}!`, `Título: ${title}`); }
    checkAchievements(); save(); renderAll();
  }

  function bindTraining() {
    const reset = () => { sessionHits = {}; dayOverride = null; save(); renderTraining(); };
    $('#programPick').addEventListener('click', (e) => {
      const b = e.target.closest('[data-prog]'); if (!b) return;
      trainingState().program = b.dataset.prog; reset();
    });
    $('#subPick').addEventListener('click', (e) => {
      const b = e.target.closest('[data-split],[data-hybrid]'); if (!b) return;
      if (b.dataset.split) trainingState().split = b.dataset.split;
      else trainingState().hybrid = b.dataset.hybrid;
      reset();
    });
    $('#dayPick').addEventListener('click', (e) => {
      const b = e.target.closest('[data-day]'); if (!b) return;
      dayOverride = Number(b.dataset.day); sessionHits = {};
      renderTraining();
    });
    $('#trainList').addEventListener('click', (e) => {
      const b = e.target.closest('[data-lv],[data-load]'); if (!b) return;
      const t = trackById(b.dataset.t), tr = trainingState();
      if (b.dataset.load) tr.loads[t.id] = Math.max(0, trackLoad(t.id) + Number(b.dataset.load) * t.inc);
      else tr.levels[t.id] = Math.max(0, Math.min(t.steps.length - 1, trackLevel(t.id) + Number(b.dataset.lv)));
      tr.hits[t.id] = 0;
      save(); renderTraining();
    });
    $('#trainList').addEventListener('change', (e) => {
      const id = e.target.dataset.hit; if (!id) return;
      sessionHits[id] = e.target.checked;
      e.target.closest('.hit').classList.toggle('on', e.target.checked);
    });
    $('#finishWorkout').addEventListener('click', finishWorkout);
    $('#undoWorkout').addEventListener('click', async () => {
      const w = todayWorkout(); if (!w) return;
      if (!await modal({ title: 'Desfazer treino de hoje?', text: 'O XP do treino será removido. Os níveis e cargas continuam como estão.', ok: 'Desfazer' })) return;
      state.workouts = state.workouts.filter((x) => x !== w);
      if (workoutPlanKey(w) === planFor(trainingState().program).key) { sessionHits = { ...w.results }; dayOverride = w.day || 0; }
      save(); renderAll();
    });
  }

  function importText(txt) {
    try {
      const data = JSON.parse(txt);
      if (!Array.isArray(data.habits) || typeof data.log !== 'object') throw new Error('formato');
      state = upgrade(data);
      save(); renderAll(); renderVision();
      toast('✅', 'Backup importado', `${state.habits.length} hábitos carregados`);
    } catch {
      modal({ title: 'Backup inválido', text: 'Não consegui ler esse backup. Confira se copiou o texto inteiro.', cancel: '', ok: 'Fechar' });
    }
  }

  bind();
  bindTraining();
  renderAll();
  renderVision();
  checkAchievements();
  save();

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
