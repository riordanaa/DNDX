// CROSSING STEEL — shared client helpers
'use strict';
const TOKEN = localStorage.getItem('cs_token');
const ROLE = localStorage.getItem('cs_role');
let CONTENT = null;

function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'onclick' || k.startsWith('on')) el[k] = v;
    else if (k === 'class') el.className = v;
    else if (k === 'checked' || k === 'disabled' || k === 'selected' || k === 'value') el[k] = v;
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat(9)) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(kid));
  }
  return el;
}
function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

async function api(path, body) {
  const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...(body || {}), token: TOKEN }) });
  const j = await res.json();
  if (j.error) { toast(j.error); throw new Error(j.error); }
  return j;
}
async function loadContent() {
  if (!CONTENT) CONTENT = await (await fetch('/api/content')).json();
  return CONTENT;
}
function connect(onView) {
  const es = new EventSource('/api/events?token=' + encodeURIComponent(TOKEN || ''));
  es.onmessage = ev => { try { onView(JSON.parse(ev.data)); } catch (e) { console.error(e); } };
  es.onerror = () => setTimeout(() => location.reload(), 4000);
}
function toast(msg) {
  const t = h('div', { style: 'position:fixed;bottom:1rem;left:50%;transform:translateX(-50%);background:#2a2118;border:1px solid var(--accent);color:var(--ink);padding:.5rem 1rem;border-radius:8px;z-index:99;max-width:80%;' }, msg);
  document.body.append(t); setTimeout(() => t.remove(), 3500);
}
const bonus = s => Math.floor((s || 0) / 10);

// ---- meters & status ----
function meter(cls, val, max, label) {
  const pct = max ? Math.max(0, Math.min(100, 100 * val / max)) : 0;
  return h('div', {},
    h('div', { class: 'flexrow', style: 'justify-content:space-between' }, h('label', {}, label), h('small', {}, `${val}/${max}`)),
    h('div', { class: 'meter ' + cls }, h('div', { style: `width:${pct}%` })));
}
function gritPips(n) { return h('span', { class: 'pips' }, '●'.repeat(n) + '○'.repeat(Math.max(0, 5 - n))); }
function bandStrip(current) {
  return h('div', { class: 'bandstrip' }, CONTENT.BANDS.map(b => h('span', { class: b === current ? 'here' : '' }, b)));
}
function logView(entries, filter) {
  const box = h('div', { class: 'log' });
  for (const e of entries || []) {
    if (filter && !filter(e)) continue;
    box.append(h('div', { class: e.t }, e.text));
  }
  setTimeout(() => { box.scrollTop = box.scrollHeight; }, 0);
  return box;
}

// ---- character builder (shared: GM any, player own) ----
function builder(existing, onSave, opts = {}) {
  const C = CONTENT;
  const ch = JSON.parse(JSON.stringify(existing || { name: '', npc: !!opts.npc, background: 'levy', school: '', schooling: 'Drilled',
    er: 10, temperament: 'flight', grit: 2, attrs: Object.fromEntries(C.ATTRS.map(a => [a.id, 50])),
    skills: {}, techniques: [], weapons: ['arming'], armor: 'padded', shield: 'none' }));
  const root = h('div', { class: 'card' });

  const attrBudget = () => 800 - C.ATTRS.reduce((s, a) => s + (ch.attrs[a.id] || 0), 0);
  const skillBudget = () => 300 - Object.values(ch.skills).reduce((s, v) => s + (v || 0), 0);
  const slots = () => C.TECH_SLOTS[ch.schooling] || 0;

  function render() {
    clear(root);
    const school = C.SCHOOLS[ch.school];
    root.append(
      h('h2', {}, existing && existing.id ? 'Edit fighter' : 'New fighter'),
      h('div', { class: 'flexrow' },
        h('label', {}, 'Name '), h('input', { value: ch.name, oninput: e => ch.name = e.target.value, style: 'width:14rem' }),
        opts.gm ? h('label', {}, h('input', { type: 'checkbox', checked: ch.npc, onchange: e => { ch.npc = e.target.checked; } }), ' NPC') : null,
        h('label', {}, 'Background '), sel(Object.keys(C.BACKGROUNDS), ch.background, v => { ch.background = v; render(); }, k => C.BACKGROUNDS[k].name),
        h('label', {}, 'School '), sel(['', ...Object.keys(C.SCHOOLS)], ch.school, v => { ch.school = v; render(); }, k => k ? C.SCHOOLS[k].name : '— none —'),
        h('label', {}, 'Schooling '), sel(C.SCHOOLING, ch.schooling, v => { ch.schooling = v; render(); }),
        h('label', {}, 'ER '), h('input', { type: 'number', value: ch.er, oninput: e => ch.er = +e.target.value }),
        h('label', {}, 'In Black: '), sel(['flight', 'freeze', 'frenzy'], ch.temperament, v => ch.temperament = v)),
      school ? h('p', { class: 'small' }, `${school.name}: core skills ${school.core.map(s => C.SKILLS[s].name).join(', ')} (+10 free at creation is YOUR bookkeeping — set scores accordingly). Code: ${school.code}`) : null,
      h('h3', {}, ['Attributes ', h('small', { class: attrBudget() < 0 ? 'warn' : '' }, `(budget left: ${attrBudget()} of 800; creation cap 80)`)]),
      h('div', { class: 'grid4' }, C.ATTRS.map(a =>
        h('div', { class: 'attr' }, h('span', {}, `${a.name}`), h('span', {},
          h('input', { type: 'number', min: 0, max: 100, value: ch.attrs[a.id], oninput: e => { ch.attrs[a.id] = +e.target.value; } }))))),
      h('h3', {}, ['Skills ', h('small', { class: skillBudget() < 0 ? 'warn' : '' }, `(budget left: ${skillBudget()} of 300; cap 70; blank = default 15)`)]),
      h('div', { class: 'grid4' }, Object.entries(C.SKILLS).map(([id, s]) =>
        h('div', { class: 'attr' }, h('span', {}, `${s.name} `, h('small', {}, s.gov)), h('span', {},
          h('input', { type: 'number', min: 0, max: 100, value: ch.skills[id] || '', placeholder: '15', oninput: e => { if (e.target.value === '') delete ch.skills[id]; else ch.skills[id] = +e.target.value; } }))))),
      h('h3', {}, ['Techniques ', h('small', {}, `(${(ch.techniques || []).length}/${slots()} slots by Schooling; Signatures need your School)`)]),
      h('div', {}, ch.school ? C.SCHOOLS[ch.school].techniques.map(t => techBox(t, true)) : h('small', {}, 'Pick a school to see its Signatures. '),
        h('details', {}, h('summary', { class: 'small' }, 'Universal Journeyman/Master maneuvers are always available in play (no slot needed) — Feint, Beat, Bind & Wind, Stop Hit… gated by Schooling grade.'))),
      h('h3', {}, 'Arms'),
      h('div', { class: 'flexrow' },
        h('label', {}, 'Weapons '), multiSel(Object.keys(C.WEAPONS), ch.weapons || [], v => ch.weapons = v, k => C.WEAPONS[k].name),
        h('label', {}, 'Armor '), sel(Object.keys(C.ARMOR), ch.armor, v => ch.armor = v, k => C.ARMOR[k].name),
        h('label', {}, 'Shield '), sel(Object.keys(C.SHIELDS), ch.shield, v => ch.shield = v, k => C.SHIELDS[k].name),
        h('label', {}, 'Grit '), h('input', { type: 'number', min: 0, max: 5, value: ch.grit, oninput: e => ch.grit = +e.target.value })),
      h('hr'),
      h('div', { class: 'flexrow' },
        h('button', { class: 'primary', onclick: async () => { await onSave(ch); } }, 'Save fighter'),
        opts.oncancel ? h('button', { onclick: opts.oncancel }, 'Cancel') : null,
        h('small', {}, 'Soft budgets — the GM may bless exceptions.')));
  }
  function techBox(t, sig) {
    const has = (ch.techniques || []).includes(t.id);
    return h('label', { class: 'chip ' + (has ? 'gold' : ''), title: t.desc },
      h('input', { type: 'checkbox', checked: has, onchange: e => {
        ch.techniques = ch.techniques || [];
        if (e.target.checked) ch.techniques.push(t.id); else ch.techniques = ch.techniques.filter(x => x !== t.id);
        render();
      } }), ` ${t.name} (${t.grade})`);
  }
  render();
  return root;
}
function sel(optionsArr, val, onch, labelFn) {
  const s = h('select', { onchange: e => onch(e.target.value) },
    optionsArr.map(o => h('option', { value: o, selected: o === val }, labelFn ? labelFn(o) : (o || '—'))));
  return s;
}
function multiSel(optionsArr, vals, onch, labelFn) {
  const d = h('details', { style: 'display:inline-block' }, h('summary', { class: 'btn mini' }, `${vals.length} chosen`));
  const box = h('div', { style: 'columns:2; max-width:34rem; background:var(--panel2); padding:.4rem; border:1px solid var(--line); border-radius:6px' });
  for (const o of optionsArr) {
    box.append(h('label', { style: 'display:block; font-size:.83rem' },
      h('input', { type: 'checkbox', checked: vals.includes(o), onchange: e => {
        const nv = e.target.checked ? [...vals, o] : vals.filter(x => x !== o);
        onch(nv); vals = nv; d.querySelector('summary').textContent = `${nv.length} chosen`;
      } }), ' ', labelFn ? labelFn(o) : o));
  }
  d.append(box); return d;
}

// ---- declaration form (player + GM-for-NPC share it) ----
function declForm(view, me, allCombatants, existing, onSubmit) {
  const C = CONTENT;
  const d = Object.assign({ maneuver: 'strike', targetId: null, weaponId: me.weaponId, mode: 0, ap: Math.min(2, me.cpNow || 0), gp: Math.max(0, (me.cpNow || 0) - 2), defenseMode: 'parry', riposte: 'riposte', resistMeasure: true, gritAttack: false, gritGuard: false }, existing || {});
  const foes = allCombatants.filter(c => c.side !== me.side && !c.downed && !c.fled && !c.yielded);
  if (!d.targetId && foes[0]) d.targetId = foes[0].id;
  const root = h('div', {});
  const opts = me.options || { maneuvers: ['strike'], techniques: [] };
  const cp = me.cpNow || 0;

  function render() {
    clear(root);
    const w = C.WEAPONS[d.weaponId] || C.WEAPONS.fists;
    const man = C.MANEUVERS[d.maneuver] || {};
    d.ap = Math.min(d.ap, cp); d.gp = Math.min(d.gp, cp - d.ap);
    root.append(
      h('div', { class: 'grid2' },
        h('div', {},
          h('label', {}, 'Maneuver'), h('br'),
          sel(opts.maneuvers, d.maneuver, v => { d.maneuver = v; render(); }, k => `${C.MANEUVERS[k].name} ${C.MANEUVERS[k].grade !== 'Basic' ? '(' + C.MANEUVERS[k].grade[0] + ')' : ''}`),
          h('p', { class: 'small' }, man.desc || ''),
          h('label', {}, 'Signature technique (optional)'), h('br'),
          sel(['', ...opts.techniques.map(t => t.id)], d.techniqueId || '', v => { d.techniqueId = v || null; render(); },
            k => k ? (opts.techniques.find(t => t.id === k) || {}).name + ' (' + (opts.techniques.find(t => t.id === k) || {}).grade + ')' : '— none —'),
          d.techniqueId ? h('p', { class: 'small' }, (opts.techniques.find(t => t.id === d.techniqueId) || {}).desc) : null,
          h('label', {}, 'Target'), h('br'),
          sel(foes.map(f => f.id), d.targetId, v => d.targetId = v, id => (foes.find(f => f.id === id) || {}).name),
          h('br'), h('label', {}, 'Weapon'), h('br'),
          sel(me.sheetWeapons || [d.weaponId], d.weaponId, v => { d.weaponId = v; d.mode = 0; render(); }, k => C.WEAPONS[k] ? C.WEAPONS[k].name : k),
          w.modes && w.modes.length > 1 ? [h('br'), h('label', {}, 'Mode '), sel(w.modes.map((m, i) => '' + i), '' + (d.mode || 0), v => d.mode = +v, i => { const m = w.modes[+i]; return `${m.type === 'C' ? 'Cut' : m.type === 'T' ? 'Thrust' : 'Blunt'} ${m.dmg}${m.note ? ' — ' + m.note : ''}`; })] : null,
          h('br'), h('label', {}, 'Called shot '), sel(['', 'head', 'arm', 'leg', 'gaps'], d.calledShot || '', v => d.calledShot = v || null, k => k || '— none —')),
        h('div', {},
          h('label', {}, `Combat Pool: ${cp} (secret split)`),
          h('div', { class: 'flexrow' }, h('label', {}, 'Attack '), h('input', { type: 'number', min: 0, max: cp, value: d.ap, oninput: e => { d.ap = Math.max(0, Math.min(cp, +e.target.value)); d.gp = Math.min(d.gp, cp - d.ap); render(); } }),
            h('label', {}, 'Guard '), h('input', { type: 'number', min: 0, max: cp - d.ap, value: d.gp, oninput: e => { d.gp = Math.max(0, Math.min(cp - d.ap, +e.target.value)); } }),
            h('small', {}, `${cp - d.ap - d.gp} held back`)),
          man.noGP ? h('p', { class: 'small warn' }, 'All-Out: your Guard points will not count.') : null,
          h('br'), h('label', {}, 'If attacked, defend by '), h('br'),
          sel(['parry', 'block', 'void', 'wrestle'], d.defenseMode, v => d.defenseMode = v),
          h('br'), h('label', {}, 'If your Guard wins big '), h('br'),
          sel(['riposte', 'vor'], d.riposte, v => d.riposte = v, k => k === 'riposte' ? 'Riposte (+2 counter-blow)' : 'Seize the Vor'),
          h('br'),
          me.sheet && me.sheet.school && CONTENT.SCHOOLS[me.sheet.school] ? [h('label', {}, 'Ward '), h('br'), sel(['', ...CONTENT.SCHOOLS[me.sheet.school].wards], d.ward || '', v => d.ward = v || null), h('br')] : null,
          h('label', {}, h('input', { type: 'checkbox', checked: d.resistMeasure !== false, onchange: e => d.resistMeasure = e.target.checked }), ' Resist measure changes'),
          h('br'), h('label', {}, h('input', { type: 'checkbox', checked: !!d.gritAttack, onchange: e => d.gritAttack = e.target.checked }), ' Spend Grit to save a near-miss attack (+4)'),
          h('br'), h('label', {}, h('input', { type: 'checkbox', checked: !!d.gritGuard, onchange: e => d.gritGuard = e.target.checked }), ' Spend Grit to save a near-miss Guard (+4)'),
          h('br'), h('label', {}, h('input', { type: 'checkbox', checked: !!d.useOwnDie, onchange: e => { d.useOwnDie = e.target.checked; if (!e.target.checked) d.manualD20 = null; render(); } }), ' 🎲 I’ll roll my own d20 to hit'),
          d.useOwnDie ? h('span', {}, ' → ', h('input', { type: 'number', min: 1, max: 20, value: d.manualD20 || '', placeholder: '1–20', oninput: e => d.manualD20 = +e.target.value }), h('small', {}, ' (roll the real die, type it here)')) : null)),
      h('div', { class: 'flexrow', style: 'margin-top:.5rem' },
        h('button', { class: 'primary', onclick: () => onSubmit(d) }, existing ? 'Update declaration' : 'Declare'),
        h('small', {}, 'You may change it until the GM resolves.')));
  }
  render();
  return root;
}
