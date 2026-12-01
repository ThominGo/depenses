(() => {
'use strict';
const S = Store;
const $ = (q, el = document) => el.querySelector(q);
const $$ = (q, el = document) => [...el.querySelectorAll(q)];
const app = $('#app'), view = $('#view'), nav = $('#nav'), overlay = $('#overlay'), sheet = $('#sheet'), scrim = $('#scrim');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- formats ---------- */
const NB = ' ';
const group = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, NB);
function money(c, { dec = 'auto', sign = false } = {}) {
  const neg = c < 0, a = Math.abs(Math.round(c)), r = a % 100;
  const showDec = dec === true || (dec === 'auto' && r);
  const body = showDec ? `${group(Math.floor(a / 100))},${S.pad(r)}` : group(Math.round(a / 100));
  const zero = !showDec && a < 50; // jamais de « −0 € » après arrondi
  return `${zero ? '' : neg ? '−' : sign && c > 0 ? '+' : ''}${body}${NB}€`;
}
const bigMoney = (c, o) => money(c, o).replace(/,(\d\d)/, '<small>,$1</small>');
const MONTHS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
const SHORT = ['Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.'];
const mName = m => MONTHS[+m.slice(5) - 1];
const mLabel = m => mName(m) + (m.slice(0, 4) === S.thisMonth().slice(0, 4) ? '' : ' ' + m.slice(0, 4));
const deM = m => (/^[aeiouéè]/i.test(mName(m)) ? 'd’' : 'de ') + mName(m).toLowerCase();
function dayLabel(d) {
  const t = new Date(); if (d === S.today()) return 'Aujourd’hui';
  t.setDate(t.getDate() - 1); if (d === S.iso(t)) return 'Hier';
  return `${+d.slice(8)} ${mName(d.slice(0, 7)).toLowerCase()}${d.slice(0, 4) === S.today().slice(0, 4) ? '' : ' ' + d.slice(0, 4)}`;
}

/* ---------- icônes ---------- */
const P = { x: 'M6 6l12 12M18 6L6 18', down: 'M7 10l5 5 5-5', right: 'M5 12h14M13 6l6 6-6 6', home: 'M4 11l8-7 8 7v9h-5v-6h-6v6H4z', stats: 'M5 20v-7M12 20V5M19 20v-11', gauge: 'M4 17a8 8 0 1116 0M12 17l4-5', list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01', plus: 'M12 5v14M5 12h14', search: 'M10.5 17a6.5 6.5 0 100-13 6.500 6.500 0 000 13zM15.500 15.500L20 20', back: 'M9 6h11v12H9l-6-6zM11.500 9.500l5 5M16.500 9.500l-5 5', check: 'M5 12.500l4.500 4.500L19 7', dots: 'M5 12h.01M12 12h.01M19 12h.01', repeat: 'M5 11V9a3 3 0 013-3h11M16 3l3 3-3 3M19 13v2a3 3 0 01-3 3H5M8 21l-3-3 3-3', doc: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6' };
const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;

/* ---------- état d'interface ---------- */
const ui = { tab: 'home', month: S.thisMonth(), stats: 'month', sel: null, filter: 'all', q: '', limit: 80, overlay: null, e: null, detail: null, back: false };
const memo = {};          // dernières valeurs affichées, pour animer d'une valeur à l'autre

/* ---------- animations ---------- */
const ease = t => 1 - Math.pow(1 - t, 4);
const running = new Map();
function tween(key, to, ms, draw, from) {
  const start = memo[key] || from || to.map(() => 0);
  const a = to.map((_, i) => start[i] ?? 0);
  cancelAnimationFrame(running.get(key));
  const t0 = performance.now();
  const step = now => {
    const k = reduced.matches ? 1 : ease(Math.min(1, (now - t0) / ms));
    const v = to.map((x, i) => a[i] + (x - a[i]) * k);
    memo[key] = v; draw(v, k);
    if (k < 1) running.set(key, requestAnimationFrame(step));
  };
  step(t0);
}
// chiffres qui défilent
function count(el, key, value, opts = {}) {
  const cents = value % 100 !== 0;
  tween(key, [value], 1000, ([v], k) => {
    const shown = k === 1 ? value : cents ? Math.round(v) : Math.round(v / 100) * 100;
    el.innerHTML = (opts.big ? bigMoney : money)(shown, opts);
  });
}
const counts = root => $$('[data-count]', root).forEach(el =>
  count(el, el.dataset.key, +el.dataset.count, { big: el.classList.contains('big'), sign: el.dataset.sign === '1', dec: el.dataset.round ? false : 'auto' }));
const stagger = root => $$('.in', root).forEach((el, i) => el.style.setProperty('--i', Math.min(i, 14)));

function glowFor(name) {
  const g = { home: ['blue', .64, 1], budgets: ['blue', .46, 1], stats: ['blue', .3, .32], history: ['blue', .28, .34], exp: ['pink', .62, 1], inc: ['green', .62, 1], fixes: ['pink', .5, 1], cat: ['pink', .42, .8], bilan: ['green', .55, 1], settings: ['blue', .34, .6], welcome: ['blue', .86, 1] }[name];
  Glow.set(...g);
}

/* ---------- feuille ---------- */
let sheetTimer, sheetReturn;
function openSheet(html, bind) {
  clearTimeout(sheetTimer);
  if (sheet.hidden) sheetReturn = document.activeElement;
  sheet.innerHTML = `<div class="grab"></div>${html}`;
  if (sheet.hidden) {
    sheet.hidden = scrim.hidden = false; sheet.classList.add('off'); scrim.classList.add('off');
    void sheet.offsetHeight; sheet.classList.remove('off'); scrim.classList.remove('off');
  }
  sheet.scrollTop = 0; stagger(sheet); bind && bind(sheet);
  if (matchMedia('(pointer: fine)').matches) ($('input:not([type=file])', sheet) || $('[data-no]', sheet) || $('button', sheet))?.focus({ preventScroll: true });
}
function closeSheet() {
  if (sheet.hidden) return;
  document.activeElement && document.activeElement.blur();
  sheet.classList.add('off'); scrim.classList.add('off');
  sheetTimer = setTimeout(() => { sheet.hidden = scrim.hidden = true; sheet.innerHTML = ''; sheetReturn && sheetReturn.focus && sheetReturn.focus({ preventScroll: true }); }, 480);
}
scrim.onclick = closeSheet;
function dragToClose() {
  let y0 = null, dy = 0;
  sheet.addEventListener('touchstart', e => { y0 = sheet.scrollTop <= 0 ? e.touches[0].clientY : null; dy = 0; }, { passive: true });
  sheet.addEventListener('touchmove', e => { if (y0 === null) return; dy = e.touches[0].clientY - y0; if (dy > 0) { sheet.style.transition = 'none'; sheet.style.transform = `translateY(${dy}px)`; } }, { passive: true });
  sheet.addEventListener('touchend', () => { sheet.style.transition = sheet.style.transform = ''; if (y0 !== null && dy > 90) closeSheet(); y0 = null; });
}

let toastTimer;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 2200);
}
function commit(msg) { S.save(); if (!S.persisted) toast('Impossible d’enregistrer sur cet appareil'); else if (msg) toast(msg); }

function confirmSheet(title, text, label, fn) {
  openSheet(`<h3>${esc(title)}</h3><p class="note">${esc(text)}</p><div class="sheet-actions"><button class="cta" data-ok>${esc(label)}</button><button class="sub" data-no>Annuler</button></div>`, el => {
    $('[data-ok]', el).onclick = () => { closeSheet(); fn(); };
    $('[data-no]', el).onclick = closeSheet;
  });
}

/* ---------- navigation ---------- */
function renderNav() {
  const tabs = [['home', 'Accueil'], ['stats', 'Stats'], null, ['budgets', 'Budgets', 'gauge'], ['history', 'Historique', 'list']];
  if (!nav.firstChild) {
    nav.innerHTML = tabs.map(t => t ? `<button data-tab="${t[0]}">${icon(t[2] || t[0])}${t[1]}</button>` : `<button class="add" aria-label="Ajouter une opération">${icon('plus')}<span class="desk">Ajouter<kbd>N</kbd></span></button>`).join('');
    nav.insertAdjacentHTML('beforeend', `<span class="desk spacer"></span>${[['fixes', 'Dépenses fixes', 'repeat'], ['bilan', 'Bilan du mois', 'doc'], ['settings', 'Réglages', 'dots']].map(([k, l, i]) => `<button class="desk" data-open="${k}">${icon(i)}${l}</button>`).join('')}`);
    nav.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.classList.contains('add')) openEntry(); else if (b.dataset.open) openOverlay(b.dataset.open); else go(b.dataset.tab); };
  }
  $$('[data-tab]', nav).forEach(b => b.toggleAttribute('aria-current', b.dataset.tab === ui.tab));
}
let switching;
function go(tab) {
  if (tab === ui.tab) return render();
  ui.tab = tab; ui.sel = null; renderNav(); Glow.bump(.7);
  clearTimeout(switching);
  view.style.opacity = '0'; view.style.transform = 'translateY(8px)'; view.style.transition = 'opacity .16s,transform .16s';
  switching = setTimeout(() => { view.style.cssText = ''; render(); }, reduced.matches ? 0 : 150);
}
function render(quiet) {
  if (!S.s.started) return;
  const scroll = $('.scroll', view)?.scrollTop || 0;
  ({ home: renderHome, stats: renderStats, budgets: renderBudgets, history: renderHistory })[ui.tab]();
  stagger(view); if (quiet) { $$('.in,h1,.big', view).forEach(e => e.style.animation = 'none'); const s = $('.scroll', view); if (s) s.scrollTop = scroll; }
  if (!ui.overlay) glowFor(ui.tab);
}

/* ---------- courbe ---------- */
function curve(el, key, months, active, onPick) {
  const n = months.length, j = Math.max(0, months.findIndex(m => m >= S.firstMonth())); // j : premier mois avec des données
  const spent = months.map(m => Math.max(0, S.spent(m))), earned = months.map(m => Math.max(0, S.earned(m)));
  const have = [...spent.slice(j), ...earned.slice(j)];
  const lo = Math.min(...have), hi = Math.max(...have, 1);
  const step = n > 1 ? 313 / (n - 1) : 0, X = i => n > 1 ? 40 + i * step : 196.5, hitW = n > 1 ? step : 313;
  const Y = v => hi === lo ? 96 : 130 - Math.max(0, (v - lo) / (hi - lo)) * 78;
  const series = [{ k: 'inc', color: '#1fe58a', vals: earned, fill: .22 }, { k: 'exp', color: '#ff078b', vals: spent, fill: .34 }];
  el.innerHTML = `<svg class="chart" viewBox="0 0 393 184" role="img" aria-label="Gagné et dépensé, mois par mois">
    <defs>${series.map(r => `<linearGradient id="g${key}${r.k}" x1="0" y1="40" x2="0" y2="156" gradientUnits="userSpaceOnUse"><stop stop-color="${r.color}" stop-opacity="${r.fill}"/><stop offset="1" stop-color="${r.color}" stop-opacity="0"/></linearGradient>`).join('')}</defs>
    ${series.map(r => `<path class="area" data-s="${r.k}" fill="url(#g${key}${r.k})"/>`).join('')}${series.map(r => `<path class="line" data-s="${r.k}" fill="none" stroke="${r.color}" stroke-width="3" stroke-linecap="round"/>`).join('')}
    ${series.map(r => `<circle class="halo" data-s="${r.k}" r="7" fill="#fff"/><circle class="core" data-s="${r.k}" r="4" fill="${r.color}"/>`).join('')}
    ${months.map((m, i) => `${series.map(r => `<text class="val ${r.k}${m === active ? ' on' : ''}" x="${X(i)}"></text>`).join('')}<text class="${m === active ? 'on' : ''}" x="${X(i)}" y="178">${SHORT[+m.slice(5) - 1]}</text><rect class="hit" x="${X(i) - hitW / 2}" y="0" width="${hitW}" height="184" data-m="${m}" tabindex="0" role="button" aria-label="${mName(m)} : ${money(earned[i])} gagnés, ${money(spent[i])} dépensés"/>`).join('')}
  </svg>`;
  const ai = months.indexOf(active), q = (k, c) => $(`.${c}[data-s="${k}"]`, el);
  const labels = series.map(r => $$(`.val.${r.k}`, el));
  const targetX = X(Math.max(0, ai)), memoKey = key + n;
  const prevX = memo[memoKey + 'x']?.[0] ?? targetX;
  // hauteur de la courbe à l'abscisse px (Bézier à poignées horizontales)
  const yAt = (y, px) => {
    if (n < 2) return y[0];
    const seg = Math.min(n - 2, Math.max(0, Math.floor((px - 40) / step))), t = (px - X(seg)) / step;
    let a = 0, b = 1; for (let k = 0; k < 18; k++) { const m = (a + b) / 2, u = 1 - m; const bx = 3 * u * u * m * .5 + 3 * u * m * m * .5 + m * m * m; bx < t ? a = m : b = m; }
    const m = (a + b) / 2; return y[seg] + (y[seg + 1] - y[seg]) * m * m * (3 - 2 * m);
  };
  // les mois sans données, au début, restent posés en bas : la courbe part ainsi dès septembre
  const base = (vals, y0) => vals.map((v, i) => i < j ? y0 : Y(v));
  const target = [...base(earned, 128), ...base(spent, 133), ...earned, ...spent, targetX];
  tween(memoKey, target, 950, v => {
    const ys = [v.slice(0, n), v.slice(n, 2 * n)], ns = [v.slice(2 * n, 3 * n), v.slice(3 * n, 4 * n)], px = v[4 * n];
    series.forEach((r, k) => {
      const y = ys[k];
      let d = `M${X(0)} ${y[0]}`;
      for (let i = 1; i < n; i++) { const c = (X(i - 1) + X(i)) / 2; d += ` C${c} ${y[i - 1]} ${c} ${y[i]} ${X(i)} ${y[i]}`; }
      q(r.k, 'line').setAttribute('d', d); q(r.k, 'area').setAttribute('d', `${d} L${X(n - 1)} 156 L${X(0)} 156Z`);
      [q(r.k, 'halo'), q(r.k, 'core')].forEach(c => { c.setAttribute('cx', px); c.setAttribute('cy', yAt(y, px)); c.style.display = ai < 0 ? 'none' : ''; });
      // la valeur la plus haute s'écrit au-dessus de son point, l'autre en dessous
      labels[k].forEach((t, i) => {
        const o = ys[1 - k][i], above = y[i] < o || (y[i] === o && k === 0);
        t.setAttribute('y', above ? y[i] - 14 : y[i] + 23); t.textContent = i >= j && (series[k].vals[i] || months[i] === active) ? group(Math.round(ns[k][i] / 100)) : '';
      });
    });
  }, [...months.map(() => 150), ...months.map(() => 150), ...months.map(() => 0), ...months.map(() => 0), prevX]);
  memo[memoKey + 'x'] = [targetX];
  if (!reduced.matches) {
    $$('.line', el).forEach(line => { line.setAttribute('pathLength', 1); line.animate([{ strokeDasharray: '1 1', strokeDashoffset: 1 }, { strokeDasharray: '1 1', strokeDashoffset: 0 }], { duration: 1300, easing: 'cubic-bezier(.6,0,.2,1)' }); });
    $$('.area', el).forEach(a => a.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1400, easing: 'ease-in' }));
    $$('.halo,.core', el).forEach(c => c.animate([{ opacity: 0 }, { opacity: 0, offset: .55 }, { opacity: 1 }], { duration: 1300 }));
  }
  $$('.hit', el).forEach(r => { const pick = () => onPick(r.dataset.m); r.onclick = pick; r.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } }; });
}
// Le graphique de l'accueil commence en septembre 2026, puis garde les six derniers mois.
const CHART_START = '2026-09';
function homeMonths(m) {
  if (m < CHART_START) return six(m);
  const now = S.thisMonth(), end = m > S.addMonths(now, -6) ? now : m;
  const list = six(end).filter(x => x >= CHART_START);
  return list.length ? list : [m];
}
const six = end => [-5, -4, -3, -2, -1, 0].map(k => S.addMonths(end, k));

// Moyenne mise de côté sur les mois terminés (depuis septembre 2026), mois sans opération exclus.
function avgSaved() {
  const now = S.thisMonth(), list = [];
  for (let m = CHART_START; m < now; m = S.addMonths(m, 1)) if (S.inMonth(m).length) list.push(m);
  return list.length ? { n: list.length, v: Math.round(list.reduce((s, m) => s + S.earned(m) - S.spent(m), 0) / list.length) } : null;
}
function avgRow() {
  const a = avgSaved(); if (!a) return '';
  return `<div class="row between pad avg"><div><p class="t">Économies en moyenne</p><p class="muted">sur ${a.n} mois passé${a.n > 1 ? 's' : ''}</p></div>
    <p class="v ${a.v <= -50 ? 'pink' : 'green'}">${money(a.v, { sign: true, dec: false })}<small> / mois</small></p></div>`;
}

/* ---------- accueil ---------- */
function monthButton() { return `<button class="month in" data-month>${mLabel(ui.month)} ${icon('down')}</button>`; }
function pickMonth() {
  const list = []; for (let m = S.thisMonth(); m >= S.firstMonth() && list.length < 60; m = S.addMonths(m, -1)) list.push(m);
  openSheet(`<h3>Mois</h3>${list.map(m => `<button class="item" data-m="${m}"><span class="grow t">${mLabel(m)}</span>${m === ui.month ? icon('check') : `<span class="muted">${money(S.spent(m), { dec: false })}</span>`}</button>`).join('')}`, el => {
    el.onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; el.onclick = null; ui.month = b.dataset.m; closeSheet(); Glow.bump(); render(true); };
  });
}
function renderHome() {
  const m = ui.month, l = S.left(m), e = S.earned(m), s = S.spent(m), p = S.addMonths(m, -1), c = S.carry(m);
  const diff = s - S.spent(p), hasPrev = p >= S.firstMonth();
  const pend = m === S.thisMonth() && S.pendingFixed(m).length;
  const full = view.firstElementChild?.classList.contains('home') && view.dataset.screen === 'home';
  view.dataset.screen = 'home';
  view.innerHTML = `<div class="home">
    <header>${monthButton()}<button class="icon in" data-settings aria-label="Réglages">${icon('dots')}</button></header>
    <div class="hero in"><p class="soft">${l <= -50 ? 'Il te manque' : 'Il te reste'}</p>
      <p class="big${Math.abs(l) >= 1000000 ? ' long' : ''}" data-key="left" data-round="1" data-count="${Math.abs(l)}"></p>
      <p class="muted">${c ? `dont ${money(c, { dec: false })} reportés ${deM(p)}` : '&nbsp;'}</p></div>
    <div class="row between pad in"><div class="stat"><p class="muted">Gagné</p><p class="v green" data-key="earned" data-round="1" data-sign="1" data-count="${e}"></p></div>
      <div class="stat" style="text-align:right"><p class="muted">Dépensé</p><p class="v pink" data-key="spent" data-round="1" data-count="${-s}"></p></div></div>
    <div class="in"><div class="row between pad"><h2>Mois par mois</h2>${hasPrev ? `<span class="${diff <= 0 ? 'green' : 'pink'}" style="font-weight:700;font-size:15px">${money(diff, { sign: true, dec: false })} dépensés</span>` : ''}</div><div class="curve"></div>${avgRow()}</div>
    <div class="row between pad in"><button class="link" data-bilan>Bilan du mois ${icon('right')}</button><button class="link" data-fixes>${pend ? '<i class="badge"></i>' : ''}Dépenses fixes ${icon('right')}</button></div>
    <aside class="desk recent in"><div class="row between pad"><h2>Dernières opérations</h2><button class="link" data-all>Tout voir ${icon('right')}</button></div>${S.inMonth(m).sort(byDate).slice(0, 8).map(o => opRow(o, false)).join('') || '<p class="note">Rien ce mois-ci. Touche N pour ajouter une dépense.</p>'}${pend ? `<button class="link pad" data-fixes2><i class="badge"></i>${pend} dépense${pend > 1 ? 's' : ''} fixe${pend > 1 ? 's' : ''} à valider</button>` : ''}</aside>
  </div>`;
  $('[data-all]', view).onclick = () => go('history');
  $('[data-fixes2]', view)?.addEventListener('click', () => openOverlay('fixes'));
  $$('.recent [data-o]', view).forEach(b => b.onclick = () => openEntry(S.s.ops.find(o => o.id === b.dataset.o)));
  counts(view);
  curve($('.curve', view), 'home', homeMonths(m), m, mm => { if (mm < S.firstMonth() || mm === ui.month) return; ui.month = mm; Glow.bump(); render(true); });
  $('[data-month]', view).onclick = pickMonth;
  $('[data-settings]', view).onclick = () => openOverlay('settings');
  $('[data-bilan]', view).onclick = () => openOverlay('bilan');
  $('[data-fixes]', view).onclick = () => openOverlay('fixes');
}

/* ---------- stats ---------- */
// Dégradé de bord de la charte : la couleur reste au cœur de l'anneau et s'éclaire vers les deux arêtes.
const mix = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
function ringGradient(color, i) {
  const pale = [1, 3, 5].reduce((s, j, k) => s + parseInt(color.slice(j, j + 2), 16) * [.21, .72, .07][k], 0) > 215; // teinte très claire : on creuse le cœur
  const core = pale ? mix(color, '#6f7384', .16) : color;
  const rim = k => mix(color, '#ffffff', k);
  const stops = [[98.5, rim(.3)], [105, rim(.08)], [111, core], [119, core], [124, rim(.04)], [129.5, rim(.18)]];
  return `<radialGradient id="dg${i}" gradientUnits="userSpaceOnUse" cx="135" cy="135" r="135">${stops.map(([r, c]) => `<stop offset="${(r / 135).toFixed(4)}" stop-color="${c}"/>`).join('')}</radialGradient>`;
}
// Part d'anneau aux quatre coins arrondis. from et span en fraction de tour.
const CORNER = 12;
function sector(from, span, rIn, rOut, gap) {
  const T = 2 * Math.PI, f = n => n.toFixed(2), P = (r, a) => `${f(135 + r * Math.cos(a))} ${f(135 + r * Math.sin(a))}`;
  const ring = r => `M${f(135 + r)} 135A${r} ${r} 0 1 1 ${f(135 - r)} 135A${r} ${r} 0 1 1 ${f(135 + r)} 135Z`;
  if (!gap && span > .9999) return ring(rOut) + ring(rIn);
  const a0 = from * T + gap / 2, a1 = (from + span) * T - gap / 2, w = a1 - a0;
  if (w <= .002) return '';
  const h = Math.sin(Math.min(w, Math.PI) / 2), c = Math.min(CORNER, (rOut - rIn) / 2, .98 * rIn * h / Math.max(.01, 1 - h));
  const o = Math.asin(c / (rOut - c)), i = Math.asin(c / (rIn + c)), eo = (rOut - c) * Math.cos(o), ei = (rIn + c) * Math.cos(i);
  const arc = (r, big, sweep, p) => `A${f(r)} ${f(r)} 0 ${big} ${sweep} ${p}`;
  return `M${P(rOut, a0 + o)}${arc(rOut, +(w - 2 * o > Math.PI), 1, P(rOut, a1 - o))}${arc(c, 0, 1, P(eo, a1))}L${P(ei, a1)}${arc(c, 0, 1, P(rIn, a1 - i))}${arc(rIn, +(w - 2 * i > Math.PI), 0, P(rIn, a0 + i))}${arc(c, 0, 1, P(ei, a0))}L${P(eo, a0)}${arc(c, 0, 1, P(rOut, a0 + o))}Z`;
}
function renderStats() {
  view.dataset.screen = 'stats';
  const wide = ui.stats === 'six';
  const months = wide ? six(ui.month).filter(m => m >= S.firstMonth()) : [ui.month];
  const tot = S.byCat(months);
  const all = Object.entries(tot).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const total = all.reduce((s, [, v]) => s + v, 0);
  const expanded = ui.allCats || all.length <= 5;
  const head = expanded ? all : all.slice(0, 4);
  const rows = head.map(([id, v]) => ({ id, v, name: S.cat(id).name, color: S.cat(id).color }));
  if (!expanded) rows.push({ id: '_rest', v: all.slice(4).reduce((s, [, v]) => s + v, 0), name: `${all.length - 4} autres`, color: '#5c6070' });
  if (ui.sel && !rows.some(r => r.id === ui.sel)) ui.sel = null;
  const R = 114;
  view.innerHTML = `<header class="in"><h1>Stats</h1><div class="tabs"><button data-s="month" aria-pressed="${!wide}">Mois</button><button data-s="six" aria-pressed="${wide}">6 mois</button></div></header>
    <div class="scroll"><p class="muted pad in">${wide && months.length > 1 ? `${mLabel(months[0])} à ${mLabel(ui.month).toLowerCase()}` : mLabel(ui.month)}</p>
    ${total ? `<div class="donut in"><svg viewBox="0 0 270 270" aria-hidden="true"><defs>${rows.map((r, i) => ringGradient(r.color, i)).join('')}</defs>${rows.map((r, i) => `<path data-id="${esc(r.id)}" fill="url(#dg${i})" fill-rule="evenodd"/>`).join('')}</svg>
      <div class="mid"><p class="big" id="mid"></p><p class="muted" id="midl"></p></div></div>
    <div class="legend">${rows.map(r => `<button class="item in" data-id="${esc(r.id)}"><i class="sq" style="background:${r.color}"></i><span class="grow t ell">${esc(r.name)}</span><span class="p">${Math.round(r.v / total * 100)}${NB}%</span><span class="a">${money(r.v, { dec: false })}</span></button>`).join('')}
      ${ui.allCats && all.length > 5 ? '<button class="item in" data-less><span class="muted">Réduire</span></button>' : ''}</div>
    <p class="note hint-cat in" style="padding-top:10px">${wide ? `En moyenne ${money(Math.round(total / months.length), { dec: false })} dépensés par mois. ` : ''}Touche une catégorie pour voir ses dépenses.</p>`
    : '<p class="note in" style="padding-top:60px;text-align:center">Aucune dépense sur cette période.<br>Ajoute ta première avec le bouton +.</p>'}</div>`;
  $$('[data-s]', view).forEach(b => b.onclick = () => { ui.stats = b.dataset.s; ui.sel = null; Glow.bump(.6); render(true); });
  if (!total) return;
  const parts = $$('.donut path', view), keys = rows.map(r => r.id);
  const target = []; let acc = 0; rows.forEach(r => { const f = r.v / total; target.push(acc, f); acc += f; });
  const prev = memo.donutKeys || [], from = [];
  keys.forEach((k, i) => { const j = prev.indexOf(k); j >= 0 && memo.donut && !memo.donutFresh ? from.push(memo.donut[j * 2], memo.donut[j * 2 + 1]) : from.push(target[i * 2], 0); });
  const first = view.dataset.donut !== '1';
  delete memo.donut; memo.donutKeys = keys;
  // position des parts et épaisseur (la part choisie s'élargit) s'animent séparément
  let pos = [], grow = rows.map(() => 0);
  const draw = () => pos.length && parts.forEach((p, i) => {
    const e = 3.5 * (grow[i] || 0);
    p.setAttribute('d', sector(pos[i * 2], pos[i * 2 + 1], R - 15.5 - e, R + 15.5 + e, rows.length > 1 ? 5 / R : 0));
  });
  tween('donut', target, 1100, v => { pos = v; draw(); }, first ? target.map((x, i) => i % 2 ? 0 : x * .3) : from);
  delete memo.grow;
  const mid = (fresh) => {
    const r = rows.find(x => x.id === ui.sel);
    count($('#mid', view), 'mid', r ? r.v : total, { big: true, dec: false });
    $('#midl', view).textContent = r ? r.name : 'dépensés';
    $('.legend', view).classList.toggle('sel', !!r);
    $$('.legend [data-id]', view).forEach(b => b.classList.toggle('on', b.dataset.id === ui.sel));
    parts.forEach(c => { c.style.opacity = !r || c.dataset.id === ui.sel ? 1 : .22; });
    tween('grow', rows.map(x => x === r ? 1 : 0), 450, v => { grow = v; draw(); });
  };
  mid();
  const pick = id => { if (id === '_rest') { ui.allCats = true; ui.sel = null; return render(true); } ui.sel = ui.sel === id ? null : id; mid(); };
  parts.forEach(c => c.onclick = () => pick(c.dataset.id));
  $$('.legend [data-id]', view).forEach(b => b.onclick = () => { const id = b.dataset.id; if (id === '_rest') return pick(id); ui.detail = { id, months }; openOverlay('cat'); });
  $('[data-less]', view)?.addEventListener('click', () => { ui.allCats = false; ui.sel = null; render(true); });
}

/* ---------- détail d'une catégorie ---------- */
function renderCat() {
  const { id, months } = ui.detail, c = S.cat(id);
  const ops = S.s.ops.filter(o => o.cat === id && (o.type === 'exp' || S.refund(o)) && months.includes(o.date.slice(0, 7))).sort(byDate);
  const sum = ops.reduce((s, o) => s + (o.type === 'exp' ? o.amount : -o.amount), 0);
  let day = '', html = '';
  ops.forEach(o => {
    if (o.date !== day) { day = o.date; html += `<p class="day in">${dayLabel(day)}</p>`; }
    html += opRow(o).replace('class="item"', 'class="item in"');
  });
  overlay.innerHTML = `<header>${closeBtn}</header>
    <div class="pad in" style="padding-top:8px;padding-bottom:8px;flex:none"><h1 class="row" style="font-size:clamp(28px,4.6dvh,38px)"><i class="dot" style="background:${c.color};width:14px;height:14px"></i><span class="ell">${esc(c.name)}</span></h1>
      <p class="big" style="font-size:clamp(48px,8dvh,64px);margin-top:14px">${money(sum)}</p><p class="soft" style="margin-top:8px">${months.length > 1 ? `${mLabel(months[0])} à ${mLabel(months[months.length - 1]).toLowerCase()}` : mLabel(months[0])}</p></div>
    <div class="scroll">${html || '<p class="note in" style="padding-top:30px">Plus rien ici sur cette période.</p>'}</div>
    ${ops.length ? '<p class="muted center pad in" style="padding-top:8px;flex:none">Touche une ligne pour la déplacer, la modifier ou la supprimer.</p>' : ''}`;
  $('[data-close]', overlay).onclick = closeOverlay;
  $$('[data-o]', overlay).forEach(b => b.onclick = () => opSheet(S.s.ops.find(o => o.id === b.dataset.o)));
}
const redrawCat = () => { const y = $('.scroll', overlay).scrollTop; renderCat(); stagger(overlay); still(); $('.scroll', overlay).scrollTop = y; };
function opSheet(op) {
  const from = S.cat(op.cat);
  openSheet(`<h3 class="ell">${esc(op.name)}</h3><p class="note">${money(op.type === 'exp' ? -op.amount : op.amount, { dec: true, sign: true })} · ${dayLabel(op.date)}<br>Déplacer vers :</p>
    <div class="cats pick">${S.s.cats.map(c => `<button class="in" data-to="${esc(c.id)}" aria-pressed="${c === from}"><i class="dot" style="background:${c.color}"></i><span class="ell">${esc(c.name)}</span>${icon('check')}</button>`).join('')}</div>
    <div class="sheet-actions" style="padding-top:14px"><button class="cta" data-mod>Modifier</button><button class="sub" data-rm>Supprimer</button></div>`, el => {
    $$('[data-to]', el).forEach(b => b.onclick = () => {
      const to = S.cat(b.dataset.to); if (to === from) return closeSheet();
      if (op.name === from.name) op.name = to.name;
      op.cat = to.id; op.u = Date.now(); commit(`Déplacé dans ${to.name}`); closeSheet(); redrawCat();
    });
    $('[data-mod]', el).onclick = () => { openEntry(op); ui.back = true; };
    $('[data-rm]', el).onclick = () => confirmSheet('Supprimer ?', `${op.name} sera retiré de ton historique.`, 'Supprimer', () => { S.s.ops = S.s.ops.filter(o => o !== op); S.forget(op.id); commit('Supprimé'); redrawCat(); });
  });
}

/* ---------- budgets ---------- */
const ring = (ratio, color) => `<svg class="ring" viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="14.500" stroke="rgba(255,255,255,.13)"/>${ratio > 0 ? `<circle class="v" cx="17" cy="17" r="14.500" pathLength="100" stroke="${color}" style="--v:${Math.min(100, ratio * 100)}"/>` : ''}</svg>`;
function renderBudgets() {
  view.dataset.screen = 'budgets';
  const m = ui.month, t = S.byCat([m]);
  const list = S.s.cats.filter(c => c.budget > 0).map(c => ({ c, v: Math.max(0, t[c.id] || 0) })).sort((a, b) => (b.v > b.c.budget) - (a.v > a.c.budget) || b.v / b.c.budget - a.v / a.c.budget);
  const total = list.reduce((s, x) => s + x.c.budget, 0), used = list.reduce((s, x) => s + x.v, 0), rest = total - used;
  const none = S.s.cats.filter(c => !(c.budget > 0));
  view.innerHTML = `<header class="in"><h1>Budgets</h1>${monthButton()}</header>
    <div class="scroll">${total ? `<div class="pad in" style="padding-top:12px;padding-bottom:26px"><p class="big" style="font-size:72px" data-key="budget" data-count="${Math.abs(rest)}"></p><p class="soft" style="margin-top:8px">${rest >= 0 ? 'restants' : 'au-dessus'} sur ${money(total)}</p></div>` : '<p class="note in">Fixe un plafond sur une catégorie pour suivre ce qu’il te reste.</p>'}
    ${list.map(({ c, v }, i) => { const d = c.budget - v, over = d < 0; return `<button class="item in" data-c="${esc(c.id)}">${ring(v / c.budget, over ? 'var(--pink)' : c.color).replace('class="ring"', `class="ring" style="--i:${i}"`)}<span class="grow"><span class="t ell" style="display:block">${esc(c.name)}</span><span class="muted">${money(v)} sur ${money(c.budget)}</span></span><span class="a${over ? ' pink' : ''}" style="font-size:20px">${over ? '+' + money(-d) : money(d)}<br><span style="font-size:12px;font-weight:500;${over ? '' : 'color:var(--w45)'}">${over ? 'dépassé' : 'restants'}</span></span></button>`; }).join('')}
    ${none.length ? `<p class="day">Sans budget</p>${none.map(c => `<button class="item in" data-c="${esc(c.id)}"><span style="width:34px;display:grid;place-items:center"><i class="dot" style="background:${c.color}"></i></span><span class="grow t ell">${esc(c.name)}</span><span class="muted">Modifier</span></button>`).join('')}` : ''}
    <button class="item in" data-newcat><span style="width:34px;display:grid;place-items:center">${icon('plus')}</span><span class="grow t">Nouvelle catégorie</span></button>
    <p class="note in" style="padding-top:8px">Touche une catégorie pour changer son nom, sa couleur ou son budget.</p></div>`;
  counts(view);
  $('[data-month]', view).onclick = pickMonth;
  $$('[data-c]', view).forEach(b => b.onclick = () => editCat(S.cat(b.dataset.c)));
  $('[data-newcat]', view).onclick = () => { const add = () => newCategory(() => { closeSheet(); render(true); }, closeSheet); add(); };
}
const parseEuros = s => { const n = Number(String(s).replace(/[\s €]/g, '').replace(',', '.')); return Number.isFinite(n) && n >= 0 && n < 1e8 ? Math.round(n * 100) : NaN; };
const asInput = c => c ? (c % 100 ? (c / 100).toFixed(2) : String(c / 100)).replace('.', ',') : '';
const PALETTE = ['#5b6cff', '#7c9bff', '#4cc9f0', '#22d3ee', '#2ec4b6', '#9bdeac', '#d6f24a', '#ffc233', '#ffd6a5', '#ff9f1c', '#ff7a45', '#ff6b6b', '#ef476f', '#f15bb5', '#e0a3ff', '#b65cff', '#f4f4f6', '#5c6070'];
const swatches = (colors, on) => `<div class="swatches">${colors.map((c, i) => `<button type="button" data-col="${c}" aria-pressed="${c === on}" aria-label="Couleur ${i + 1}"><i style="background:${c}"></i></button>`).join('')}</div>`;
function editCat(c, draft) {
  const d = draft || { name: c.name, color: c.color, budget: asInput(c.budget) };
  const colors = PALETTE.includes(c.color) ? PALETTE : [c.color, ...PALETTE];
  openSheet(`<h3>Catégorie</h3><form><label class="field"><span>Nom</span><input name="n" maxlength="24" autocomplete="off" required value="${esc(d.name)}"></label>
    <label class="field"><span>Budget par mois, en euros (vide : aucun)</span><input name="b" inputmode="decimal" autocomplete="off" value="${esc(d.budget)}" placeholder="0"></label>${swatches(colors, d.color)}<button class="cta">Enregistrer</button></form>${S.s.cats.length > 1 ? '<button class="sub" data-del style="width:100%">Supprimer la catégorie</button>' : ''}`, el => {
    const form = $('form', el); let color = d.color;
    $$('[data-col]', el).forEach(b => b.onclick = () => { color = b.dataset.col; $$('[data-col]', el).forEach(x => x.setAttribute('aria-pressed', x === b)); });
    form.onsubmit = e => {
      e.preventDefault(); const name = form.n.value.trim(), budget = parseEuros(form.b.value || '0');
      if (!name) return toast('Donne un nom');
      if (Number.isNaN(budget)) return toast('Montant invalide');
      if (S.s.cats.some(x => x !== c && x.name.toLowerCase() === name.toLowerCase())) return toast('Ce nom existe déjà');
      // les opérations sans nom portent celui de la catégorie : elles suivent le renommage
      if (name !== c.name) S.s.ops.forEach(o => { if (o.cat === c.id && o.name === c.name) { o.name = name; o.u = Date.now(); } });
      Object.assign(c, { name, color, budget, u: Date.now() }); commit(); closeSheet(); render(true);
    };
    $('[data-del]', el)?.addEventListener('click', () => deleteCat(c, { name: form.n.value, color, budget: form.b.value }));
  });
}
function deleteCat(c, draft) {
  const others = S.s.cats.filter(x => x !== c);
  const n = S.s.ops.filter(o => o.cat === c.id).length, f = S.s.fixed.filter(x => x.cat === c.id).length;
  let dest = (others.find(x => x.id === 'inconnu') || others[others.length - 1]).id;
  const what = [n && `${n} opération${n > 1 ? 's' : ''}`, f && `${f} dépense${f > 1 ? 's' : ''} fixe${f > 1 ? 's' : ''}`].filter(Boolean).join(' et ');
  openSheet(`<h3>Supprimer ${esc(c.name)} ?</h3><p class="note">${what ? `Où ranger ${what} ?` : 'Aucune opération n’utilise cette catégorie.'}</p>
    ${what ? `<div class="cats pick" style="padding-bottom:12px">${others.map(x => `<button class="in" data-to="${esc(x.id)}" aria-pressed="${x.id === dest}"><i class="dot" style="background:${x.color}"></i><span class="ell">${esc(x.name)}</span>${icon('check')}</button>`).join('')}</div>` : ''}
    <div class="sheet-actions"><button class="cta" data-ok>Supprimer</button><button class="sub" data-no>Annuler</button></div>`, el => {
    $$('[data-to]', el).forEach(b => b.onclick = () => { dest = b.dataset.to; $$('[data-to]', el).forEach(x => x.setAttribute('aria-pressed', x === b)); });
    $('[data-ok]', el).onclick = () => { S.removeCat(c.id, dest); commit('Catégorie supprimée'); closeSheet(); render(true); };
    $('[data-no]', el).onclick = () => editCat(c, draft);
  });
}

/* ---------- historique ---------- */
const byDate = (a, b) => b.date.localeCompare(a.date) || (b.t || 0) - (a.t || 0);
function opRow(o, dec = true) {
  const c = o.cat ? S.cat(o.cat) : null;
  return `<button class="item" data-o="${esc(o.id)}"><i class="dot" style="background:${c ? c.color : 'var(--green)'}"></i><span class="grow"><span class="t ell" style="display:block">${esc(o.name)}</span><span class="muted">${c ? esc(c.name) : 'Revenu'}</span></span><span class="a ${o.type === 'exp' ? 'pink' : 'green'}">${money(o.type === 'exp' ? -o.amount : o.amount, { dec, sign: true })}</span></button>`;
}
function renderHistory() {
  view.dataset.screen = 'history';
  view.innerHTML = `<header class="in"><h1>Historique</h1></header>
    <label class="search in">${icon('search')}<input type="search" placeholder="Chercher un nom ou un montant" value="${esc(ui.q)}" aria-label="Chercher"></label>
    <div class="tabs pad in">${[['all', 'Tout'], ['exp', 'Dépenses'], ['inc', 'Revenus']].map(([k, l]) => `<button data-f="${k}" aria-pressed="${ui.filter === k}">${l}</button>`).join('')}</div>
    <div class="scroll" id="ops"></div>`;
  const list = animate => {
    const q = ui.q.trim().toLowerCase().replace(',', '.');
    const ops = S.s.ops.filter(o => (ui.filter === 'all' || o.type === ui.filter) && (!q || o.name.toLowerCase().replace(',', '.').includes(q) || (o.amount / 100).toFixed(2).includes(q) || (o.cat && S.cat(o.cat).name.toLowerCase().includes(q))))
      .sort(byDate);
    let day = '', html = '';
    ops.slice(0, ui.limit).forEach(o => {
      if (o.date !== day) { day = o.date; html += `<p class="day in">${dayLabel(day)}</p>`; }
      html += opRow(o).replace('class="item"', 'class="item in"');
    });
    if (ops.length > ui.limit) html += '<button class="sub" data-more style="width:100%">Voir plus</button>';
    const box = $('#ops', view);
    box.innerHTML = html || `<p class="note" style="padding-top:40px;text-align:center">${q ? 'Rien ne correspond.' : 'Aucune opération pour le moment.'}</p>`;
    if (animate) stagger(box); else $$('.in', box).forEach(e => e.style.animation = 'none');
  };
  list(true);
  $('input', view).oninput = e => { ui.q = e.target.value; list(false); };
  $$('[data-f]', view).forEach(b => b.onclick = () => { ui.filter = b.dataset.f; $$('[data-f]', view).forEach(x => x.setAttribute('aria-pressed', x === b)); list(true); });
  $('#ops', view).onclick = e => {
    if (e.target.closest('[data-more]')) { ui.limit += 80; return list(false); }
    const b = e.target.closest('[data-o]'); if (b) openEntry(S.s.ops.find(o => o.id === b.dataset.o));
  };
}

/* ---------- plein écran ---------- */
let overlayTimer;
function openOverlay(name, arg) {
  clearTimeout(overlayTimer); closeSheet();
  const fresh = overlay.hidden || ui.overlay !== name;
  ui.overlay = name; app.classList.add('has-overlay');
  if (fresh) { overlay.hidden = false; overlay.classList.add('enter'); }
  ({ entry: renderEntry, fixes: renderFixes, bilan: renderBilan, cat: renderCat, settings: renderSettings, welcome: renderWelcome })[name](arg);
  stagger(overlay); if (name !== 'entry') glowFor(name);
  if (fresh) { void overlay.offsetHeight; overlay.classList.remove('enter', 'leave'); Glow.bump(); }
}
function closeOverlay() {
  // après « Modifier » depuis une catégorie, on revient à sa liste
  if (ui.back && ui.overlay === 'entry') { ui.back = false; ui.e = null; render(); return openOverlay('cat'); }
  ui.back = false;
  ui.overlay = null; ui.e = null; closeSheet();
  overlay.classList.add('leave'); app.classList.remove('has-overlay');
  render(); Glow.bump(.6);
  overlayTimer = setTimeout(() => { overlay.hidden = true; overlay.innerHTML = ''; overlay.classList.remove('leave'); }, 420);
}
const closeBtn = `<button class="icon" data-close aria-label="Fermer">${icon('x')}</button>`;

/* ---------- saisie ---------- */
const KINDS = { salaire: 'Salaire', mission: 'Mission freelance', remb: 'Remboursement', autre: 'Autre revenu' };
function openEntry(op) {
  const lastExp = S.s.ops.filter(o => o.type === 'exp' && !o.fixed).sort((a, b) => b.date.localeCompare(a.date) || (b.t || 0) - (a.t || 0))[0];
  ui.e = op ? { id: op.id, type: op.type, expr: asInput(op.amount), cat: S.cat(op.cat || lastExp?.cat || 'courses').id, name: op.name, date: op.date, kind: op.kind === 'remb' ? 'remb' : 'revenu', fixed: op.fixed }
    : { type: 'exp', expr: '', cat: S.cat(lastExp?.cat || 'courses').id, name: '', date: S.today(), kind: 'revenu' };
  document.activeElement?.blur(); openOverlay('entry');
}
const total = expr => expr.split('+').reduce((s, p) => s + (parseEuros(p || '0') || 0), 0);
function renderEntry() {
  const e = ui.e;
  overlay.innerHTML = `<header>${closeBtn}<div class="tabs"><button data-type="exp">Dépense</button><button data-type="inc">Revenu</button></div><span style="width:24px"></span></header>
    <div class="entry-amount"><div class="amount" aria-live="polite"></div><div class="expr"><span id="expr"></span><button class="plus" data-plus aria-label="Additionner un autre montant">+ additionner</button></div></div>
    <div class="chips in"></div>
    <div class="pad-keys in">${['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'del'].map(k => `<button data-k="${k}" aria-label="${k === 'del' ? 'Effacer' : k}">${k === 'del' ? icon('back') : k}</button>`).join('')}</div>
    ${e.id ? '' : '<p class="desk hint">Entrée pour ajouter, Maj + Entrée pour enchaîner</p>'}<button class="cta in" data-save></button>${e.id ? '<button class="sub" data-delete>Supprimer</button>' : ''}`;
  $('[data-close]', overlay).onclick = closeOverlay;
  $$('[data-type]', overlay).forEach(b => b.onclick = () => { if (e.type === b.dataset.type) return; e.type = b.dataset.type; e.name = ''; e.fixed = undefined; paintEntry(); Glow.bump(); });
  $$('[data-k]', overlay).forEach(b => {
    b.onpointerdown = () => flash(b);
    b.onclick = () => press(b.dataset.k);
  });
  let hold; const del = $('[data-k=del]', overlay);
  del.addEventListener('pointerdown', () => hold = setTimeout(() => { e.expr = ''; paintAmount(); }, 550));
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => del.addEventListener(t, () => clearTimeout(hold)));
  $('[data-plus]', overlay).onclick = () => press('+');
  $('[data-save]', overlay).onclick = () => saveEntry();
  $('[data-delete]', overlay)?.addEventListener('click', () => confirmSheet('Supprimer ?', `${e.name} sera retiré de ton historique.`, 'Supprimer', () => { S.s.ops = S.s.ops.filter(o => o.id !== e.id); S.forget(e.id); commit('Supprimé'); closeOverlay(); }));
  $('.chips', overlay).onclick = ev => { const b = ev.target.closest('[data-chip]'); if (b) ({ cat: pickCat, name: pickName, date: pickDate, kind: pickKind })[b.dataset.chip](); };
  paintEntry(true);
}
function flash(b) { b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 130); }
function press(k) {
  const e = ui.e; if (!e) return;
  const parts = e.expr.split('+'), cur = parts[parts.length - 1];
  if (k === 'del') e.expr = e.expr.slice(0, -1);
  else if (k === '+') { if (!cur || !total(cur)) return toast('Tape d’abord un montant'); if (parts.length >= 8) return; e.expr = e.expr.replace(/,$/, '') + '+'; }
  else if (k === ',') { if (cur.includes(',')) return; e.expr += cur ? ',' : '0,'; }
  else { if (/,\d\d$/.test(cur) || (!cur.includes(',') && cur.length >= 6)) return; e.expr = cur === '0' ? e.expr.slice(0, -1) + k : e.expr + k; }
  Glow.bump(.35); paintAmount();
}
function paintAmount() {
  const e = ui.e, el = $('.amount', overlay), sum = total(e.expr), multi = e.expr.includes('+');
  let text;
  if (multi) text = money(sum).replace(NB + '€', '');
  else { const [i, d] = (e.expr || '0').split(','); text = group(i) + (d !== undefined ? ',' + d : ''); }
  if (e.type === 'inc') text = '+' + text;
  text += NB + '€';
  const old = el.dataset.text || '';
  let same = 0; while (same < text.length && old[same] === text[same]) same++;
  el.innerHTML = [...text].map((ch, i) => `<span class="${old && i >= same && /[\d,]/.test(ch) ? 'new' : ''}">${ch}</span>`).join('');
  el.dataset.text = text;
  el.classList.toggle('empty', !e.expr); el.classList.toggle('long', text.length > 8);
  $('#expr', overlay).textContent = multi ? e.expr.split('+').join(' + ') : e.type === 'inc' && e.kind === 'remb' && sum ? `${S.cat(e.cat).name} passera à ${money(refundPreview())}` : '';
  $('[data-save]', overlay).disabled = !sum;
}
function refundPreview() {
  const e = ui.e, m = e.date.slice(0, 7), old = e.id && S.s.ops.find(o => o.id === e.id);
  let v = S.byCat([m])[e.cat] || 0;
  if (old && old.date.startsWith(m) && old.cat === e.cat) v += old.type === 'exp' ? -old.amount : S.refund(old) ? old.amount : 0;
  return v - total(e.expr);
}
function paintEntry(first) {
  const e = ui.e, inc = e.type === 'inc';
  $$('[data-type]', overlay).forEach(b => b.setAttribute('aria-pressed', b.dataset.type === e.type));
  const chip = (k, label, dot) => `<button data-chip="${k}">${dot ? `<i class="dot" style="background:${dot}"></i>` : ''}<span class="ell">${esc(label)}</span>${icon('down')}</button>`;
  const c = S.cat(e.cat);
  $('.chips', overlay).classList.toggle('tight', inc && e.kind === 'remb');
  $('.chips', overlay).innerHTML = !inc ? chip('cat', c.name, c.color) + chip('name', e.name || 'Où ?') + chip('date', dayLabel(e.date))
    : e.kind === 'remb' ? chip('kind', 'Remboursement') + chip('cat', c.name, c.color) + chip('date', e.date === S.today() ? 'Auj.' : dayLabel(e.date))
    : chip('kind', 'Revenu') + chip('name', e.name || 'De qui ?') + chip('date', dayLabel(e.date));
  $('[data-save]', overlay).textContent = e.id ? 'Enregistrer' : !inc ? 'Ajouter la dépense' : e.kind === 'remb' ? 'Ajouter le remboursement' : 'Ajouter le revenu';
  glowFor(e.type);
  paintAmount();
}
function saveEntry(again) {
  const e = ui.e, amount = total(e.expr); if (!amount) return;
  const inc = e.type === 'inc', remb = inc && e.kind === 'remb';
  const op = { id: e.id || S.uid(), type: e.type, amount, date: e.date, cat: !inc || remb ? e.cat : null,
    name: e.name || (remb ? 'Remboursement' : inc ? 'Revenu' : S.cat(e.cat).name), t: Date.now(), u: Date.now() };
  if (inc) op.kind = remb ? 'remb' : 'revenu';
  if (e.fixed && !inc) op.fixed = e.fixed;
  const i = S.s.ops.findIndex(o => o.id === op.id);
  if (i >= 0) { op.t = S.s.ops[i].t; S.s.ops[i] = op; } else S.s.ops.push(op);
  commit(e.id ? 'Modifié' : `${money(inc ? amount : -amount, { sign: true })} ajouté`);
  if (ui.tab === 'home' || ui.tab === 'budgets') ui.month = op.date.slice(0, 7);
  if (again === true && !e.id) { ui.e = { type: e.type, expr: '', cat: e.cat, name: '', date: e.date, kind: e.kind }; paintEntry(); Glow.bump(1.4); return; }
  closeOverlay(); Glow.bump(1.4);
}
function catSheet(selected, onPick, back) {
  openSheet(`<h3>Catégorie</h3><div class="cats">${S.s.cats.map(c => `<button class="in" data-c="${esc(c.id)}" aria-pressed="${c.id === selected}"><i class="dot" style="background:${c.color}"></i><span class="ell">${esc(c.name)}</span>${c.id === selected ? icon('check') : ''}</button>`).join('')}<button class="in soft" data-new>${icon('plus').replace('class="ic"', 'class="ic" style="margin:0 -6px"')} Nouvelle</button></div>`, el => {
    $$('[data-c]', el).forEach(b => b.onclick = () => onPick(b.dataset.c));
    $('[data-new]', el).onclick = () => newCategory(onPick, back);
  });
}
function newCategory(onPick, back) {
  const colors = ['#ff9f1c', '#2ec4b6', '#f15bb5', '#9bdeac', '#ffd6a5', '#4cc9f0', '#c77dff', '#ef476f'];
  openSheet(`<h3>Nouvelle catégorie</h3><form><label class="field"><span>Nom</span><input name="n" maxlength="24" autocomplete="off" required></label><div class="swatches">${colors.map((c, i) => `<button type="button" data-col="${c}" aria-pressed="${!i}" aria-label="Couleur ${i + 1}"><i style="background:${c}"></i></button>`).join('')}</div><button class="cta">Créer</button></form><button class="sub" data-back style="width:100%">Retour</button>`, el => {
    let color = colors[0];
    $$('[data-col]', el).forEach(b => b.onclick = () => { color = b.dataset.col; $$('[data-col]', el).forEach(x => x.setAttribute('aria-pressed', x === b)); });
    $('form', el).onsubmit = ev => { ev.preventDefault(); const name = ev.target.n.value.trim(); if (!name) return; const c = { id: S.uid(), name, color, budget: 0, u: Date.now() }; S.s.cats.push(c); commit(); onPick(c.id); };
    $('[data-back]', el).onclick = back;
  });
}
function pickCat() { catSheet(ui.e.cat, id => { ui.e.cat = id; closeSheet(); paintEntry(); }, pickCat); }
function pickName() {
  const e = ui.e, seen = new Map();
  [...S.s.ops].reverse().filter(o => o.type === e.type && !S.refund(o)).forEach(o => { const s = seen.get(o.name) || { n: 0, cat: o.cat }; s.n++; seen.set(o.name, s); });
  const sug = [...seen].sort((a, b) => (b[1].cat === e.cat) - (a[1].cat === e.cat) || b[1].n - a[1].n).slice(0, 8);
  openSheet(`<h3>${e.type === 'exp' ? 'Où ?' : 'De qui ?'}</h3><form><label class="field"><span>Nom</span><input name="n" maxlength="40" autocomplete="off" value="${esc(e.name)}" placeholder="${e.type === 'exp' ? 'Magasin, café…' : 'Client, employeur…'}"></label><button class="cta">Valider</button></form>${sug.length ? `<div class="choices" style="padding-top:12px">${sug.map(([n]) => `<button class="in" data-n="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : ''}`, el => {
    const set = (n, cat) => { e.name = n; if (cat && e.type === 'exp') e.cat = cat; closeSheet(); paintEntry(); };
    $('form', el).onsubmit = ev => { ev.preventDefault(); const n = ev.target.n.value.trim(); set(n, seen.get(n)?.cat); };
    $$('[data-n]', el).forEach(b => b.onclick = () => set(b.dataset.n, seen.get(b.dataset.n)?.cat));
  });
}
function pickDate() {
  const e = ui.e, y = new Date(); y.setDate(y.getDate() - 1);
  openSheet(`<h3>Date</h3><div class="choices"><button data-d="${S.today()}">Aujourd’hui</button><button data-d="${S.iso(y)}">Hier</button></div><label class="field"><span>Autre jour</span><input type="date" value="${e.date}" max="${S.today()}"></label><button class="cta" data-ok>Valider</button>`, el => {
    const set = d => { if (d) e.date = d; closeSheet(); paintEntry(); };
    $$('[data-d]', el).forEach(b => b.onclick = () => set(b.dataset.d));
    $('[data-ok]', el).onclick = () => set($('input', el).value);
  });
}
function pickKind() {
  openSheet(`<h3>Type</h3>${[['revenu', 'Revenu', 'Salaire, mission, vente…'], ['remb', 'Remboursement', 'Réduit les dépenses d’une catégorie']].map(([k, l, d]) => `<button class="item in" data-k="${k}"><span class="grow"><span class="t" style="display:block">${l}</span><span class="muted">${d}</span></span>${ui.e.kind === k ? icon('check') : ''}</button>`).join('')}`, el => {
    $$('[data-k]', el).forEach(b => b.onclick = () => { ui.e.kind = b.dataset.k; ui.e.name = ''; closeSheet(); paintEntry(); });
  });
}

/* ---------- dépenses fixes ---------- */
const skip = new Set();
function renderFixes() {
  const m = S.thisMonth(), pend = S.pendingFixed(m), pick = pend.filter(f => !skip.has(f.id)), sum = pick.reduce((s, f) => s + f.amount, 0);
  overlay.innerHTML = `<header>${closeBtn}</header>
    <div class="pad in" style="padding-top:8px;padding-bottom:20px">${pend.length ? `<h1 style="font-size:clamp(32px,5.4dvh,44px)">${mName(m)}<br>${+S.today().slice(8) <= 10 ? 'commence.' : 'en cours.'}</h1><p class="soft" style="font-size:18px;margin-top:10px">On valide les fixes ?</p>` : `<h1 style="font-size:clamp(32px,5.4dvh,44px)">${S.s.fixed.length ? 'Tout est<br>à jour.' : 'Dépenses<br>fixes.'}</h1><p class="soft" style="font-size:18px;margin-top:10px">${S.s.fixed.length ? `Les fixes ${deM(m)} sont ajoutés.` : 'Loyer, abonnements : ajoute-les une fois.'}</p>`}</div>
    <div class="scroll" style="flex:0 1 auto">${[...S.s.fixed].sort((a, b) => a.day - b.day).map(f => { const done = !pend.includes(f), off = skip.has(f.id), c = S.cat(f.cat);
      return `<div class="row in" style="padding:0 28px;min-height:60px;opacity:${off ? .38 : 1}">
        <button data-toggle="${esc(f.id)}" ${done ? 'disabled' : ''} aria-pressed="${!off}" aria-label="${done ? 'Déjà ajoutée' : 'Inclure ' + esc(f.name)}" style="width:26px;height:44px;margin-right:2px;display:grid;place-items:center">${done ? `<span class="green">${icon('check')}</span>` : `<i class="dot" style="background:${off ? 'transparent' : c.color};box-shadow:0 0 0 2px ${c.color}"></i>`}</button>
        <button class="grow" data-edit="${esc(f.id)}" style="text-align:left"><span class="t ell" style="display:block;font-size:18px;font-weight:700">${esc(f.name)}</span><span class="muted">Le ${f.day} · ${esc(c.name)}</span></button>
        <button data-edit="${esc(f.id)}" style="font-size:24px;font-weight:700;min-height:44px">${money(f.amount)}</button></div>`; }).join('')}
      ${pend.length ? '<p class="muted center in" style="padding-top:14px">Touche une ligne pour la modifier, le point pour l’ignorer.</p>' : ''}</div>
    ${S.s.fixed.length ? `<div class="row between pad in" style="flex:none;padding-top:12px;padding-bottom:16px"><span class="soft" style="font-size:16px">Total par mois</span><strong style="font-size:34px;font-weight:750;white-space:nowrap">${money(S.s.fixed.reduce((s, f) => s + f.amount, 0))}</strong></div>` : ''}
    <div style="flex:1"></div>
    ${pick.length ? `<button class="cta in" data-add>Ajouter ${pick.length > 1 ? 'les ' + pick.length : 'la dépense'} · ${money(sum)}</button>` : ''}
    <button class="sub in" data-new>Nouvelle dépense fixe</button>`;
  $('[data-close]', overlay).onclick = closeOverlay;
  $$('[data-toggle]', overlay).forEach(b => b.onclick = () => { const id = b.dataset.toggle; skip.has(id) ? skip.delete(id) : skip.add(id); renderFixes(); still(); });
  $$('[data-edit]', overlay).forEach(b => b.onclick = () => editFixed(S.s.fixed.find(f => f.id === b.dataset.edit)));
  $('[data-new]', overlay).onclick = () => editFixed();
  $('[data-add]', overlay)?.addEventListener('click', () => {
    pick.forEach(f => S.s.ops.push({ id: S.uid(), type: 'exp', amount: f.amount, cat: f.cat, name: f.name, fixed: f.id, t: Date.now(), u: Date.now(), date: `${m}-${S.pad(Math.min(f.day, +S.today().slice(8)))}` }));
    commit(`${money(sum)} ajoutés`); ui.month = m; closeOverlay(); Glow.bump(1.4);
  });
}
const still = () => $$('.in,h1', overlay).forEach(e => e.style.animation = 'none');
function editFixed(f, draft) {
  const d = draft || (f ? { name: f.name, amount: asInput(f.amount), day: f.day, cat: f.cat } : { name: '', amount: '', day: 5, cat: 'abonnements' });
  openSheet(`<h3>${f ? 'Modifier' : 'Dépense fixe'}</h3><form><label class="field"><span>Nom</span><input name="n" maxlength="40" autocomplete="off" required value="${esc(d.name)}"></label>
    <label class="field"><span>Montant, en euros</span><input name="a" inputmode="decimal" autocomplete="off" required value="${esc(d.amount)}"></label>
    <label class="field"><span>Jour du mois</span><input name="d" type="number" inputmode="numeric" min="1" max="28" required value="${d.day}"></label>
    <label class="field"><span>Catégorie</span><select name="c">${S.s.cats.map(c => `<option value="${esc(c.id)}"${c.id === d.cat ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
    <button class="cta">Enregistrer</button></form>${f ? '<button class="sub" data-del style="width:100%">Supprimer</button>' : ''}`, el => {
    $('form', el).onsubmit = e => {
      e.preventDefault(); const t = e.target, amount = parseEuros(t.a.value), name = t.n.value.trim(), day = Math.min(28, Math.max(1, Math.round(+t.d.value) || 1));
      if (!name || !(amount > 0)) return toast('Vérifie le nom et le montant');
      const v = { name, amount, day, cat: t.c.value, u: Date.now() };
      f ? Object.assign(f, v) : S.s.fixed.push({ id: S.uid(), ...v }); commit(); closeSheet(); renderFixes(); still();
    };
    $('[data-del]', el)?.addEventListener('click', () => confirmSheet('Supprimer ?', `${f.name} ne sera plus proposé. L’historique est conservé.`, 'Supprimer', () => { S.s.fixed = S.s.fixed.filter(x => x !== f); S.forget(f.id); commit(); renderFixes(); still(); }));
  });
}

/* ---------- bilan ---------- */
function renderBilan() {
  const m = ui.month, p = S.addMonths(m, -1), l = S.left(m), s = S.spent(m), sp = S.spent(p), diff = s - sp, hasPrev = p >= S.firstMonth();
  const t = S.byCat([m]), budgets = S.s.cats.filter(c => c.budget > 0).map(c => ({ c, d: c.budget - (t[c.id] || 0) }));
  const over = budgets.filter(x => x.d < 0).sort((a, b) => a.d - b.d), best = budgets.filter(x => x.d > 0 && t[x.c.id] > 0).sort((a, b) => b.d - a.d)[0];
  const choice = S.s.bilan[m], next = S.addMonths(m, 1), running_ = m === S.thisMonth();
  overlay.innerHTML = `<header>${closeBtn}<span style="font-size:16px;font-weight:600">${mName(m)} en bref</span><span style="width:24px"></span></header>
    <div class="scroll"><div class="center in" style="padding:clamp(14px,5dvh,50px) 0 clamp(26px,6dvh,56px)"><p class="big" style="font-size:clamp(64px,11dvh,96px)${Math.abs(l) >= 1000000 ? ';font-size:64px' : ''}" data-key="bilan" data-sign="1" data-count="${l}"></p><p class="soft" style="margin-top:10px">${l < 0 ? 'de plus que tes revenus' : running_ ? 'de côté pour l’instant' : 'de côté ce mois-ci'}</p></div>
    ${hasPrev ? `<div class="pad in" style="margin-bottom:30px"><h2 style="font-size:20px">${diff === 0 ? 'Autant dépensé' : `${money(Math.abs(diff), { dec: false })} dépensés en ${diff < 0 ? 'moins' : 'plus'}`}</h2><div class="row between" style="margin-top:12px"><div><p class="muted">${mName(p)}</p><p style="font-size:30px;font-weight:700;opacity:.45">${money(sp, { dec: false })}</p></div><span style="opacity:.6">${icon('right')}</span><div style="text-align:right"><p class="muted">${mName(m)}</p><p style="font-size:30px;font-weight:700">${money(s, { dec: false })}</p></div></div></div>` : ''}
    ${budgets.length ? `<div class="pad in" style="margin-bottom:28px"><h2 style="font-size:20px;margin-bottom:8px">${over.length ? `${over.length} budget${over.length > 1 ? 's' : ''} dépassé${over.length > 1 ? 's' : ''}` : 'Tous les budgets tenus'}</h2>${over.map(x => `<div class="row between" style="min-height:30px"><span class="soft">${esc(x.c.name)}</span><span class="pink" style="font-weight:700;font-size:17px">+${money(-x.d)}</span></div>`).join('')}${best ? `<div class="row between" style="min-height:30px"><span class="soft">Le mieux tenu : ${esc(best.c.name)}</span><span class="green" style="font-weight:700;font-size:17px">${money(best.d)} de marge</span></div>` : ''}</div>` : ''}
    ${l > 0 ? `<div class="pad in"><p class="muted">Les ${money(l)}, tu en fais quoi ?</p><div class="tabs"><button data-b="report" aria-pressed="${choice === 'report'}">Reporter en ${mName(next).toLowerCase()}</button><button data-b="save" aria-pressed="${choice === 'save'}">Mettre de côté</button></div></div>` : ''}</div>
    <button class="cta in" data-end>${next <= S.thisMonth() ? `Voir ${mName(next).toLowerCase()}` : 'Terminé'}</button>`;
  counts(overlay);
  $('[data-close]', overlay).onclick = closeOverlay;
  $$('[data-b]', overlay).forEach(b => b.onclick = () => { S.s.bilan[m] = b.dataset.b; commit(); $$('[data-b]', overlay).forEach(x => x.setAttribute('aria-pressed', x === b)); Glow.bump(); });
  $('[data-end]', overlay).onclick = () => { if (next <= S.thisMonth()) ui.month = next; closeOverlay(); };
}

/* ---------- réglages ---------- */
function renderSettings() {
  const row = (k, t, d) => `<button class="item in" data-a="${k}" style="min-height:64px"><span class="grow"><span class="t" style="display:block">${t}</span><span class="muted">${d}</span></span>${icon('right')}</button>`;
  overlay.innerHTML = `<header>${closeBtn}</header><div class="pad in" style="padding-bottom:18px"><h1>Réglages</h1><p class="soft" style="margin-top:8px;line-height:1.45">Tes données restent sur cet appareil. Rien n’est envoyé, aucune banque n’est connectée.</p></div>
    <div class="scroll">${row('export', 'Sauvegarder', 'Télécharger un fichier de tes données')}${row('import', 'Importer', 'Fusionner ou restaurer une sauvegarde')}
    ${S.s.demo ? row('reset', 'Commencer pour de vrai', 'Effacer les exemples') : row('reset', 'Tout effacer', 'Repartir de zéro')}</div><input type="file" accept="application/json,.json" hidden>`;
  $('[data-close]', overlay).onclick = closeOverlay;
  const file = $('input[type=file]', overlay);
  $('[data-a=export]', overlay).onclick = exportData;
  $('[data-a=import]', overlay).onclick = () => file.click();
  file.onchange = () => readBackup(file, data => {
    openSheet(`<h3>Importer</h3><p class="note">Fusionner réunit les opérations de cet appareil et celles du fichier. Remplacer efface ce qui est ici.</p><div class="sheet-actions"><button class="cta" data-merge>Fusionner</button><button class="sub" data-replace>Remplacer</button></div>`, el => {
      const done = msg => { ui.month = S.thisMonth(); resetMemo(); closeOverlay(); toast(msg); };
      $('[data-merge]', el).onclick = () => { const r = S.merge(data); if (r === 'demo') return toast('Ce fichier contient des exemples'); if (!r) return toast(BAD); done(r.added === undefined ? 'Données importées' : r.added ? `${r.added} opération${r.added > 1 ? 's' : ''} ajoutée${r.added > 1 ? 's' : ''}` : 'Tout est à jour'); };
      $('[data-replace]', el).onclick = () => confirmSheet('Remplacer ?', 'Les données de cet appareil seront effacées et remplacées par celles du fichier.', 'Remplacer', () => S.load(data) ? done('Données restaurées') : toast(BAD));
    });
  });
  $('[data-a=reset]', overlay).onclick = () => confirmSheet('Tout effacer ?', S.s.demo ? 'Les exemples seront supprimés.' : 'Toutes tes opérations seront supprimées de cet appareil. Pense à sauvegarder avant.', 'Effacer', () => { S.startEmpty(); resetMemo(); ui.month = S.thisMonth(); closeOverlay(); });
}
const BAD = 'Ce n’est pas une sauvegarde de l’app';
async function readBackup(input, then) {
  const f = input.files[0]; if (!f) return; let data;
  try { data = JSON.parse(await f.text()); } catch { return toast('Fichier illisible'); } finally { input.value = ''; }
  then(data);
}
async function exportData() {
  const filename = `depenses-${S.today()}.json`, data = JSON.stringify(S.s, null, 1);
  try {
    const dl = window.claude?.use && await window.claude.use('downloads');
    if (dl) { await dl.save({ filename, data }); return; }
    const file = new File([data], filename, { type: 'application/json' });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  } catch (e) { if (e?.name !== 'AbortError') toast('Sauvegarde annulée'); }
}
const resetMemo = () => Object.keys(memo).forEach(k => delete memo[k]);

/* ---------- premier lancement ---------- */
function renderWelcome() {
  overlay.innerHTML = `<div style="flex:1;display:flex;flex-direction:column;justify-content:center" class="pad"><h1 class="in" style="font-size:clamp(40px,7dvh,56px);line-height:1.05">Tes sous,<br>en clair.</h1><p class="soft in" style="font-size:18px;margin-top:16px;line-height:1.45">Note chaque dépense en quelques secondes. Tout reste sur ton appareil.</p></div>
    <button class="cta in" data-empty>Commencer</button><button class="sub in" data-demo>Voir avec des exemples</button><button class="sub in" data-restore>J’ai déjà une sauvegarde</button><input type="file" accept="application/json,.json" hidden>`;
  const input = $('input', overlay);
  $('[data-restore]', overlay).onclick = () => input.click();
  input.onchange = () => readBackup(input, data => { if (!S.load(data)) return toast(BAD); resetMemo(); ui.month = S.thisMonth(); renderNav(); closeOverlay(); });
  const start = demo => { demo ? S.startDemo() : S.startEmpty(); resetMemo(); ui.month = S.thisMonth(); renderNav(); closeOverlay(); };
  $('[data-empty]', overlay).onclick = () => start(false);
  $('[data-demo]', overlay).onclick = () => start(true);
}

/* ---------- démarrage ---------- */
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (!sheet.hidden) closeSheet(); else if (ui.overlay && ui.overlay !== 'welcome') closeOverlay(); return; }
  if (e.key.toLowerCase() === 'n' && !ui.overlay && sheet.hidden && S.s.started && !e.metaKey && !e.ctrlKey && !e.altKey && !e.target.closest('input,select')) { e.preventDefault(); return openEntry(); }
  if (ui.overlay !== 'entry' || !sheet.hidden || e.metaKey || e.ctrlKey) return;
  const k = e.key === 'Backspace' ? 'del' : e.key === '.' ? ',' : e.key;
  if (/^(\d|,|\+|del)$/.test(k)) { e.preventDefault(); const b = $(`[data-k="${k}"]`, overlay); b && flash(b); press(k); }
  else if (e.key === 'Enter' && (!e.target.closest('button') || e.target.closest('[data-k],[data-save]'))) { e.preventDefault(); saveEntry(e.shiftKey); }
});
if (navigator.standalone) document.documentElement.classList.add('ios-app');
window.visualViewport?.addEventListener('resize', () => {
  const kb = innerHeight - visualViewport.height - visualViewport.offsetTop;
  app.style.setProperty('--kb', (kb > 80 ? kb + Math.max(0, app.clientHeight - innerHeight) : 0) + 'px');
});
let lastDay = S.today();
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.today() !== lastDay) { lastDay = S.today(); ui.month = S.thisMonth(); skip.clear(); if (!ui.overlay) render(); } });
dragToClose();
renderNav();
document.fonts.ready.then(() => { if (S.s.started) { render(); glowFor('home'); } else { openOverlay('welcome'); glowFor('welcome'); } });
if ('serviceWorker' in navigator && location.protocol === 'https:' && window.top === window) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
