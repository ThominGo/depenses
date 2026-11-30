// Modèle de données, calculs et stockage. Montants en centimes.
window.Store = (() => {
  const KEY = 'depenses.v1';
  const CATS = [
    ['loyer', 'Loyer', '#5b6cff', 700], ['courses', 'Courses', '#ffc233', 300], ['essentiels', 'Essentiels', '#22d3ee', 300],
    ['restaurant', 'Restaurant', '#b65cff', 100], ['transport', 'Transport', '#ff7a45', 200], ['abonnements', 'Abonnements', '#f4f4f6', 50],
    ['activites', 'Activités', '#d6f24a', 200], ['shopping', 'Shopping', '#7c9bff', 150], ['sante', 'Santé', '#ff6b6b', 0],
    ['cadeaux', 'Cadeaux', '#e0a3ff', 0], ['inconnu', 'Je sais pas', '#5c6070', 0],
  ];
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => iso(new Date());
  const thisMonth = () => today().slice(0, 7);
  const addMonths = (m, n) => { const [y, mo] = m.split('-').map(Number); return iso(new Date(y, mo - 1 + n, 1)).slice(0, 7); };
  const daysIn = m => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo, 0).getDate(); };

  const empty = () => ({ v: 1, started: false, demo: false, del: {}, moved: {}, cats: CATS.map(([id, name, color, b]) => ({ id, name, color, budget: b * 100 })), ops: [], fixed: [], bilan: {} });

  function demo() {
    const s = empty(); s.started = true; s.demo = true;
    const now = thisMonth(), last = new Date().getDate();
    s.fixed = [['Loyer', 'loyer', 650, 5], ['Électricité', 'essentiels', 30, 8], ['Téléphone', 'essentiels', 15, 10], ['Sport', 'abonnements', 25, 12]]
      .map(([name, cat, a, day]) => ({ id: uid(), name, cat, amount: a * 100, day }));
    const add = (m, back, type, name, cat, euros, extra = {}) => {
      const max = m === now ? last : daysIn(m);
      s.ops.push({ id: uid(), type, name, cat, amount: Math.round(euros * 100), date: `${m}-${pad(Math.max(1, max - back))}`, t: s.ops.length, ...extra });
    };
    const fixedOps = m => s.fixed.forEach(f => add(m, (m === now ? last : daysIn(m)) - f.day, 'exp', f.name, f.cat, f.amount / 100, { fixed: f.id }));
    [[-5, 1700, 1850], [-4, 1620, 2400], [-3, 1890, 1500], [-2, 1535, 2100], [-1, 1552, 1730]].forEach(([k, spent, earned]) => {
      const m = addMonths(now, k); fixedOps(m); let rest = spent - 720;
      [['Supermarché', 'courses', .31], ['Boulangerie', 'restaurant', .17], ['Pharmacie', 'essentiels', .16], ['Bus', 'transport', .1], ['Cinéma', 'activites', .09], ['Friperie', 'shopping', .08], ['Librairie', 'cadeaux', .05]]
        .forEach(([n, c, r], i) => { const v = Math.round((spent - 720) * r); rest -= v; add(m, 2 + i * 3, 'exp', n, c, v); });
      add(m, 25, 'exp', 'Divers', 'inconnu', rest);
      add(m, 27, 'inc', 'Mission freelance', null, earned, { kind: 'revenu' });
    });
    fixedOps(now);
    add(now, 0, 'exp', 'Supermarché', 'courses', 12.8); add(now, 0, 'exp', 'Boulangerie', 'restaurant', 3.3);
    add(now, 1, 'exp', 'Bus', 'transport', 1.8); add(now, 1, 'inc', 'Remboursement', 'courses', 18, { kind: 'remb' });
    add(now, 2, 'exp', 'Laverie', 'essentiels', 3.5);
    add(now, 4, 'exp', 'Marché', 'courses', 253.2); add(now, 6, 'exp', 'Burger', 'restaurant', 128.7); add(now, 8, 'exp', 'Bricolage', 'essentiels', 152.5);
    add(now, 9, 'exp', 'Train', 'transport', 62.2); add(now, 11, 'exp', 'Musique', 'abonnements', 30);
    add(now, 12, 'exp', 'Concert', 'activites', 48); add(now, 14, 'exp', 'Friperie', 'shopping', 45);
    add(now, 15, 'exp', 'Pharmacie', 'sante', 30); add(now, 18, 'exp', 'Cadeau', 'cadeaux', 25); add(now, 20, 'exp', 'Divers', 'inconnu', 12);
    add(now, 26, 'inc', 'Mission studio', null, 1750, { kind: 'revenu' }); add(now, 12, 'inc', 'Mission freelance', null, 210, { kind: 'revenu' });
    return s;
  }

  const valid = s => s && s.v === 1 && Array.isArray(s.ops) && Array.isArray(s.cats) && Array.isArray(s.fixed)
    && s.cats.every(c => c && typeof c.id === 'string' && typeof c.name === 'string' && /^#[0-9a-f]{6}$/i.test(c.color) && Number.isFinite(c.budget))
    && s.ops.every(o => o && /^[a-z0-9]+$/i.test(o.id) && (o.type === 'exp' || o.type === 'inc') && Number.isFinite(o.amount) && /^\d{4}-\d{2}-\d{2}$/.test(o.date) && typeof o.name === 'string')
    && s.fixed.every(f => f && /^[a-z0-9]+$/i.test(f.id) && typeof f.name === 'string' && Number.isFinite(f.amount) && Number.isFinite(f.day));

  let state, persisted = true;
  try { const raw = JSON.parse(localStorage.getItem(KEY)); state = valid(raw) ? raw : empty(); } catch { state = empty(); persisted = false; }
  state.bilan = state.bilan || {}; state.del = state.del || {}; state.moved = state.moved || {};
  // suppression mémorisée, pour qu'une fusion ne fasse pas réapparaître l'élément
  const forget = id => { state.del[id] = Date.now(); };

  // une dépense ne doit jamais pointer vers une catégorie disparue : elle suit le déplacement choisi
  function repair() {
    const has = new Set(state.cats.map(c => c.id));
    [...state.ops, ...state.fixed].forEach(x => {
      if (!x.cat || has.has(x.cat)) return;
      let id = x.cat; for (let i = 0; i < 50 && !has.has(id) && state.moved[id]; i++) id = state.moved[id];
      x.cat = has.has(id) ? id : cat(id).id;
    });
  }
  function removeCat(id, dest) {
    if (id === dest || !state.cats.some(c => c.id === dest)) return false;
    const now = Date.now();
    [...state.ops, ...state.fixed].forEach(x => { if (x.cat === id) { x.cat = dest; x.u = now; } });
    state.cats = state.cats.filter(c => c.id !== id); state.moved[id] = dest; forget(id); save(); return true;
  }

  // fusion de deux appareils : la version la plus récente de chaque élément l'emporte
  function merge(other) {
    if (!valid(other)) return false;
    if (state.demo || !state.started) return load(other);
    if (other.demo) return 'demo';
    const del = { ...(other.del || {}) };
    Object.entries(state.del).forEach(([id, t]) => del[id] = Math.max(t, del[id] || 0));
    const join = (mine, theirs) => {
      const m = new Map(mine.map(x => [x.id, x]));
      theirs.forEach(x => { const a = m.get(x.id); if (!a || (x.u || 0) > (a.u || 0)) m.set(x.id, x); });
      return [...m.values()].filter(x => !(x.id in del) || del[x.id] < (x.u || 0));
    };
    const before = new Set(state.ops.map(o => o.id));
    const ops = join(state.ops, other.ops), seen = new Map();
    // un même fixe validé sur les deux appareils ne compte qu'une fois par mois
    state.ops = ops.sort((a, b) => (b.u || 0) - (a.u || 0)).filter(o => { if (!o.fixed) return true; const k = o.fixed + o.date.slice(0, 7); if (seen.has(k)) return false; seen.set(k, 1); return true; });
    state.fixed = join(state.fixed, other.fixed);
    const cats = join(state.cats, other.cats); if (cats.length) state.cats = cats;
    state.bilan = { ...(other.bilan || {}), ...state.bilan };
    state.moved = { ...(other.moved || {}), ...state.moved };
    state.del = del; repair(); save();
    return { added: state.ops.filter(o => !before.has(o.id)).length };
  }
  function load(obj) { if (!valid(obj)) return false; state = obj; state.started = true; state.bilan = state.bilan || {}; state.del = state.del || {}; state.moved = state.moved || {}; repair(); save(); return true; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); persisted = true; } catch { persisted = false; } };

  // calculs
  const inMonth = m => state.ops.filter(o => o.date.startsWith(m));
  const refund = o => o.type === 'inc' && o.kind === 'remb';
  const spent = m => inMonth(m).reduce((s, o) => s + (o.type === 'exp' ? o.amount : refund(o) ? -o.amount : 0), 0);
  const earned = m => inMonth(m).reduce((s, o) => s + (o.type === 'inc' && !refund(o) ? o.amount : 0), 0);
  const firstMonth = () => state.ops.reduce((a, o) => o.date.slice(0, 7) < a ? o.date.slice(0, 7) : a, thisMonth());
  const carry = m => { const p = addMonths(m, -1); return state.bilan[p] === 'report' && p >= firstMonth() ? Math.max(0, left(p)) : 0; };
  const left = m => carry(m) + earned(m) - spent(m);
  function byCat(months) {
    const t = {};
    months.forEach(m => inMonth(m).forEach(o => {
      if (o.type === 'exp') t[o.cat] = (t[o.cat] || 0) + o.amount;
      else if (refund(o)) t[o.cat] = (t[o.cat] || 0) - o.amount;
    }));
    return t;
  }
  const cat = id => state.cats.find(c => c.id === id) || state.cats.find(c => c.id === 'inconnu') || state.cats[state.cats.length - 1] || { id: 'inconnu', name: 'Je sais pas', color: '#5c6070', budget: 0 };
  const pendingFixed = m => state.fixed.filter(f => !state.ops.some(o => o.fixed === f.id && o.date.startsWith(m)));

  return {
    get s() { return state; }, get persisted() { return persisted; },
    save, uid, today, thisMonth, addMonths, daysIn, pad, iso, spent, earned, left, carry, byCat, cat, inMonth, pendingFixed, firstMonth, refund, forget, merge, load, removeCat,
    startEmpty() { state = empty(); state.started = true; save(); },
    startDemo() { state = demo(); save(); },
    reset() { state = empty(); save(); },
  };
})();
