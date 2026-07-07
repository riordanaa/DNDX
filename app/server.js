// CROSSING STEEL — local table server. Zero dependencies: node server.js
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');
const C = require('./content');
const E = require('./engine');

const PORT = process.env.PORT || 8420;
const DATA = path.join(__dirname, 'data');
const STATE_FILE = path.join(DATA, 'state.json');
if (!fs.existsSync(DATA)) fs.mkdirSync(DATA, { recursive: true });

// ---------- state ----------
let state = { characters: {}, encounter: null, tokens: {}, history: [] };
try { if (fs.existsSync(STATE_FILE)) state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch (e) { console.error('state load failed:', e.message); }
let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { try { fs.writeFileSync(STATE_FILE, JSON.stringify(state)); } catch (e) { console.error('save failed', e.message); } }, 250);
}

// seeded rng (mulberry32), counter persisted so replays don't repeat rolls
function rng() {
  const enc = state.encounter;
  let s = ((enc ? enc.seed : 12345) + (enc ? ++enc.rngN : Math.floor(Math.random() * 1e9))) >>> 0;
  return function () { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------- encounter helpers (attached to plain data) ----------
function attach(enc) {
  if (!enc || enc.pairBand) return enc;
  const key = (a, b) => [a, b].sort().join('|');
  Object.defineProperties(enc, {
    pairBand: { value: (a, b) => enc.bands[key(a, b)] || enc.startingBand || 'Sword' },
    setPairBand: { value: (a, b, band) => { enc.bands[key(a, b)] = band; if (band !== 'Bound') { delete enc.rungs[key(a, b)]; for (const c of enc.combatants) if (c.id === a || c.id === b) c.rung = null; } } },
    vorHolder: { value: (a, b) => enc.vor[key(a, b)] || null },
    setVor: { value: (a, b, who) => { enc.vor[key(a, b)] = who; } },
    getRung: { value: (a, b) => (enc.rungs[key(a, b)] || {}).rung },
    setRung: { value: (a, b, r) => { enc.rungs[key(a, b)] = { dominant: a, rung: r }; const loser = enc.combatants.find(c => c.id === b); const dom = enc.combatants.find(c => c.id === a); if (loser) loser.rung = r; if (dom) dom.rung = null; } },
    pairFlags: { value: (a, b) => enc.pflags[key(a, b)] || {} },
    pairFlag: { value: (a, b, f) => !!(enc.pflags[key(a, b)] || {})[f] },
    pairFlagSet: { value: (a, b, f) => { enc.pflags[key(a, b)] = enc.pflags[key(a, b)] || {}; enc.pflags[key(a, b)][f] = true; } },
  });
  return enc;
}
function enc() { return state.encounter ? attach(state.encounter) : null; }

// ---------- combatant factory ----------
function makeCombatant(p, i, r) {
  const id = 'cb' + i + '_' + crypto.randomBytes(2).toString('hex');
  if (p.mookTemplate) {
    const t = C.MOOK_TEMPLATES[p.mookTemplate];
    return { id, kind: 'mook', name: p.name || t.name + ' ' + (i + 1), side: p.side, mook: { ...t }, doomLeft: t.doom,
      weaponId: t.weapon, init: E.d20(r) + 2, sp: 99, spMax: 99, blood: 0, stress: 0, stressState: 'Yellow', daze: 0,
      grit: 0, wounds: [], flags: {}, readiness: p.readiness || 'Ready', mounted: !!t.mounted, bandsNote: null };
  }
  if (p.monsterTemplate) {
    const m = C.MONSTERS[p.monsterTemplate];
    const sheet = { name: m.name, attrs: { ...m.attrs }, skills: { ...m.skills }, schooling: 'Drilled', er: m.er,
      temperament: m.temperament, weapons: [...m.weapons], armor: m.armor, shield: 'none', techniques: [], grit: 0 };
    const derived = E.derive(sheet);
    const weaponId = m.weapons[0];
    const w = C.WEAPONS[weaponId] || C.WEAPONS.fists;
    return { id, kind: 'npc', characterId: null, name: p.name || ((p.count || 1) > 1 ? `${m.name} ${i + 1}` : m.name),
      side: p.side, sheet, derived, traits: [...(m.traits || [])], monster: p.monsterTemplate, monsterNotes: m.notes,
      weaponId, init: E.d20(r) + Math.floor(sheet.attrs.RFX / 10) + (w.spd || 0),
      sp: derived.spMax, spMax: derived.spMax, blood: 0, stress: 0, stressState: 'Yellow', daze: 0, grit: 0,
      wounds: [], flags: {}, readiness: p.readiness || 'Ready', mounted: false, reloadLeft: 0, tempFam: {},
      temperament: m.temperament, rung: null, wear: 0 };
  }
  const ch = state.characters[p.characterId];
  const sheet = JSON.parse(JSON.stringify(ch));
  const derived = E.derive(sheet);
  const weaponId = p.weaponId || (sheet.weapons && sheet.weapons[0]) || 'arming';
  const w = C.WEAPONS[weaponId] || C.WEAPONS.fists;
  return { id, kind: ch.npc ? 'npc' : 'pc', characterId: ch.id, name: ch.name, side: p.side, sheet, derived, traits: [],
    weaponId, init: E.d20(r) + Math.floor((sheet.attrs.RFX || 0) / 10) + (w.spd || 0),
    sp: derived.spMax, spMax: derived.spMax, blood: 0, stress: 0, stressState: 'Yellow', daze: 0,
    grit: sheet.grit != null ? sheet.grit : 2, wounds: [], flags: { rite: !!p.rite }, readiness: p.readiness || 'Ready',
    mounted: !!p.mounted, reloadLeft: 0, tempFam: {}, temperament: sheet.temperament || 'flight', rung: null, wear: 0 };
}

// ---------- legality: what can this combatant declare? ----------
function options(cb) {
  if (!cb || cb.kind === 'mook') return { maneuvers: ['strike', 'rush', 'loose', 'fullguard', 'close', 'brk'], techniques: [] };
  const grade = cb.sheet.schooling || 'Untrained';
  const gi = C.SCHOOLING.indexOf(grade);
  const list = [];
  for (const [id, m] of Object.entries(C.MANEUVERS)) {
    if (grade === 'Untrained' && !['strike', 'fullguard', 'rush', 'close', 'brk', 'loose', 'grapentry', 'grapclimb', 'trick_sand', 'trick_cloak', 'trick_low', 'trick_blood'].includes(id)) continue;
    if (m.grade === 'Journeyman' && gi < 2) continue;
    if (m.grade === 'Master' && gi < 4) continue;
    if (m.needTag && !(C.WEAPONS[cb.weaponId] || {}).tags?.includes(m.needTag)) continue;
    if (m.needBlood && cb.blood < m.needBlood) continue;
    list.push(id);
  }
  const techs = (cb.sheet.techniques || []).map(id => ({ id, ...E.techDef(id) })).filter(t => t.name);
  return { maneuvers: list, techniques: techs, cpNow: E.cpNow(cb) };
}

// ---------- views ----------
function publicCombatant(cb, e) {
  return { id: cb.id, name: cb.name, side: cb.side, kind: cb.kind === 'mook' ? 'mook' : 'fighter',
    status: E.statusLine(cb), downed: !!cb.downed, fled: !!cb.fled, yielded: !!cb.yielded, prone: !!cb.prone,
    mounted: !!cb.mounted, declared: !!(e && e.declarations[cb.id] && e.declarations[cb.id].maneuver) };
}
function fullCombatant(cb, e) {
  return { ...cb, cpNow: E.cpNow(cb), fatigue: E.fatigueBand(cb), options: options(cb),
    grayCapActive: ['Gray', 'Black'].includes(cb.stressState) };
}
function buildView(token) {
  const auth = state.tokens[token] || null;
  const e = enc();
  const view = { role: auth ? auth.role : null, name: auth ? auth.name : null,
    characters: Object.values(state.characters).map(c => ({ id: c.id, name: c.name, npc: !!c.npc, player: c.player || null, school: c.school })),
    encounter: null };
  if (auth && auth.role === 'gm') view.charactersFull = state.characters;
  if (auth && auth.role === 'player') {
    const own = Object.values(state.characters).find(c => c.id === auth.characterId);
    if (own) view.ownCharacter = own;
  }
  if (e) {
    const base = { round: e.round, phase: e.phase, terrain: e.terrain, startingBand: e.startingBand,
      customLines: (e.customLines || []).filter(l => !l.gmOnly),
      combatants: e.combatants.map(c => publicCombatant(c, e)),
      bands: e.bands, vor: e.vor, published: e.published, formalDuel: !!e.formalDuel };
    if (auth && auth.role === 'gm') {
      view.encounter = { ...base, gm: true, combatantsFull: e.combatants.map(c => fullCombatant(c, e)),
        declarations: e.declarations, log: e.log, draftSummary: e.draftSummary, customLines: e.customLines || [], seed: e.seed };
    } else if (auth && auth.role === 'player') {
      const mine = e.combatants.find(c => c.characterId === auth.characterId);
      view.encounter = { ...base,
        me: mine ? fullCombatant(mine, e) : null,
        myDeclaration: mine ? (e.declarations[mine.id] || null) : null,
        myReceipts: mine ? (e.publishedReceipts || {})[mine.id] || [] : [] };
    } else view.encounter = base;
  }
  return view;
}

// ---------- SSE ----------
const clients = [];
function broadcast() {
  save();
  for (const c of clients.slice()) {
    try { c.res.write(`data: ${JSON.stringify(buildView(c.token))}\n\n`); }
    catch { const i = clients.indexOf(c); if (i >= 0) clients.splice(i, 1); }
  }
}
setInterval(() => { for (const c of clients.slice()) { try { c.res.write(': ping\n\n'); } catch {} } }, 25000);

// ---------- routes ----------
const routes = {};
function route(method, p, fn) { routes[method + ' ' + p] = fn; }

route('GET', '/api/content', () => ({ ATTRS: C.ATTRS, SKILLS: C.SKILLS, BANDS: C.BANDS, GRAPPLE_RUNGS: C.GRAPPLE_RUNGS,
  WEAPONS: C.WEAPONS, ARMOR: C.ARMOR, SHIELDS: C.SHIELDS, MANEUVERS: C.MANEUVERS, SCHOOLS: C.SCHOOLS,
  BACKGROUNDS: C.BACKGROUNDS, SCHOOLING: C.SCHOOLING, TECH_SLOTS: C.TECH_SLOTS, ER_GRADES: C.ER_GRADES,
  MOOK_TEMPLATES: C.MOOK_TEMPLATES, MONSTERS: C.MONSTERS, CRIT_TIERS: C.CRIT_TIERS, TERRAIN: C.TERRAIN,
  STRESS_TRIGGERS: C.STRESS_TRIGGERS, FAMILIARITY: C.FAMILIARITY, READINESS: C.READINESS, WOUND_LEVELS: C.WOUND_LEVELS }));

route('POST', '/api/join', (b) => {
  if (!b.name) throw 'A name, at least.';
  const token = crypto.randomBytes(12).toString('hex');
  if (b.role === 'gm') { state.tokens[token] = { role: 'gm', name: b.name }; }
  else {
    if (!b.characterId || !state.characters[b.characterId]) throw 'Pick a character to claim.';
    const ch = state.characters[b.characterId];
    if (ch.npc) throw 'That one belongs to the GM.';
    ch.player = b.name;
    state.tokens[token] = { role: 'player', name: b.name, characterId: b.characterId };
  }
  save();
  return { token };
});

function gm(auth) { if (!auth || auth.role !== 'gm') throw 'GM only.'; }

route('POST', '/api/character', (b, auth) => {
  if (!auth) throw 'Join first.';
  const ch = b.character;
  if (!ch || !ch.name) throw 'Character needs a name.';
  if (auth.role !== 'gm') { ch.npc = false; if (ch.id && state.characters[ch.id] && state.characters[ch.id].player && state.characters[ch.id].player !== auth.name) throw 'Not yours to edit.'; }
  ch.id = ch.id || 'ch_' + crypto.randomBytes(4).toString('hex');
  ch.attrs = ch.attrs || {}; for (const a of C.ATTRS) ch.attrs[a.id] = Math.max(0, Math.min(100, ch.attrs[a.id] || 50));
  ch.skills = ch.skills || {};
  state.characters[ch.id] = ch;
  save(); broadcast();
  return { id: ch.id, derived: E.derive(ch) };
});
route('POST', '/api/character/delete', (b, auth) => { gm(auth); delete state.characters[b.id]; save(); broadcast(); return { ok: 1 }; });
route('POST', '/api/derive', (b) => ({ derived: E.derive(b.character) }));

route('POST', '/api/encounter/start', (b, auth) => {
  gm(auth);
  const r = rng();
  const e = { seed: Math.floor(Math.random() * 1e9), rngN: 0, round: 1, phase: 'declare',
    terrain: b.terrain || { space: 'Open', footing: 'Dry', light: 'Day' },
    startingBand: b.startingBand || 'Long', formalDuel: !!b.formalDuel,
    customLines: b.customLines || [], bands: {}, vor: {}, rungs: {}, pflags: {},
    combatants: [], declarations: {}, log: [], published: [], publishedReceipts: {}, draftSummary: '' };
  let i = 0;
  for (const p of b.participants) {
    const count = p.count || 1;
    for (let k = 0; k < count; k++) e.combatants.push(makeCombatant({ ...p, name: count > 1 ? null : p.name }, i++, r));
  }
  state.encounter = e; attach(e);
  const events = E.entryChecks(e, r);
  e.log.push({ t: 'round', text: `THE FIGHT BEGINS — ${e.terrain.space}, ${e.terrain.footing}, ${e.terrain.light}${e.terrain.note ? ' (' + e.terrain.note + ')' : ''}. Starting band: ${e.startingBand}.` }, ...events);
  broadcast();
  return { ok: 1 };
});

route('POST', '/api/declare', (b, auth) => {
  if (!auth) throw 'Join first.';
  const e = enc(); if (!e || e.phase !== 'declare') throw 'Not the declare phase.';
  const cb = e.combatants.find(c => c.id === b.combatantId); if (!cb) throw 'No such combatant.';
  if (auth.role !== 'gm' && cb.characterId !== auth.characterId) throw 'Not your fighter.';
  const d = b.decl || {};
  const cp = E.cpNow(cb);
  d.ap = Math.max(0, Math.min(cp, d.ap || 0));
  d.gp = Math.max(0, Math.min(cp - d.ap, d.gp || 0));
  if (d.manualD20 != null) { const n = Math.floor(+d.manualD20); d.manualD20 = (n >= 1 && n <= 20) ? n : null; }
  d.combatantId = cb.id;
  if (d.weaponId) cb.weaponId = d.weaponId;
  e.declarations[cb.id] = d;
  broadcast();
  return { ok: 1 };
});
route('POST', '/api/npc/auto', (b, auth) => {
  gm(auth); const e = enc();
  const targets = b.combatantId ? e.combatants.filter(c => c.id === b.combatantId)
    : e.combatants.filter(c => (c.kind !== 'pc') && E.active(c));
  for (const cb of targets) e.declarations[cb.id] = E.autoDeclare(e, cb);
  broadcast(); return { ok: targets.length };
});

route('POST', '/api/resolve', (b, auth) => {
  gm(auth); const e = enc(); if (!e || e.phase !== 'declare') throw 'Nothing to resolve.';
  const r = rng();
  const events = E.resolveRound(e, r);
  e.log.push(...events);
  e.lastEvents = events;
  e.draftSummary = E.draftSummary(e, events);
  e.phase = 'review';
  broadcast(); return { ok: 1 };
});
route('POST', '/api/summary', (b, auth) => { gm(auth); enc().draftSummary = b.text || ''; broadcast(); return { ok: 1 }; });
route('POST', '/api/publish', (b, auth) => {
  gm(auth); const e = enc(); if (!e || e.phase !== 'review') throw 'Nothing to publish.';
  e.published.push({ round: e.round, text: e.draftSummary });
  for (const cb of e.combatants) {
    if (cb.kind === 'mook') continue;
    const mine = (e.lastEvents || []).filter(ev => ev.t === 'roll' && ev.text.includes(cb.name)).map(ev => ev.text);
    e.publishedReceipts[cb.id] = mine;
  }
  e.round += 1; e.declarations = {}; e.phase = 'declare'; e.draftSummary = '';
  for (const cb of e.combatants) { if (cb.flags) cb.flags.readUsed = false; }
  broadcast(); return { ok: 1 };
});

route('POST', '/api/override', (b, auth) => {
  gm(auth); const e = enc();
  const cb = e.combatants.find(c => c.id === b.combatantId); if (!cb) throw 'No such combatant.';
  const allowed = ['sp', 'blood', 'stress', 'daze', 'grit', 'downed', 'dead', 'prone', 'fled', 'yielded', 'readiness', 'mounted', 'weaponId', 'init', 'stressState', 'doomLeft', 'wear'];
  for (const [k, v] of Object.entries(b.patch || {})) if (allowed.includes(k)) cb[k] = v;
  if (b.patch && b.patch.wounds) cb.wounds = b.patch.wounds;
  if (b.patch && b.patch.removeWound != null) cb.wounds.splice(b.patch.removeWound, 1);
  if (b.band) e.setPairBand(b.combatantId, b.band.withId, b.band.band);
  if (b.vor) e.setVor(b.combatantId, b.vor.withId, b.vor.holder);
  E.updateStressState(e, cb, []);
  e.log.push({ t: 'note', text: `[GM] adjusted ${cb.name}.` });
  broadcast(); return { ok: 1 };
});
route('POST', '/api/ledgerline', (b, auth) => {
  gm(auth); const e = enc();
  e.customLines = e.customLines || [];
  if (b.remove != null) e.customLines.splice(b.remove, 1);
  else e.customLines.push({ cat: b.cat || 'GM', label: b.label, val: b.val | 0, side: b.side || null });
  broadcast(); return { ok: 1 };
});
route('POST', '/api/stress', (b, auth) => {
  gm(auth); const e = enc(); const r = rng();
  const cb = e.combatants.find(c => c.id === b.combatantId);
  const trig = C.STRESS_TRIGGERS.find(t => t.id === b.triggerId);
  const events = [];
  E.applyStress(e, cb, trig.stress, trig.label, events, trig.min1);
  e.log.push(...events); broadcast(); return { ok: 1 };
});
route('POST', '/api/cohesion', (b, auth) => {
  gm(auth); const e = enc(); const r = rng();
  const res = E.cohesionCheck(e, b.side, b.trigger, r);
  e.log.push({ t: 'note', text: res.text });
  broadcast(); return res;
});
route('POST', '/api/reading', (b, auth) => {
  const e = enc(); if (!e) throw 'No fight.';
  const cb = auth.role === 'gm' ? e.combatants.find(c => c.id === b.combatantId)
    : e.combatants.find(c => c.characterId === auth.characterId);
  if (!cb) throw 'No fighter.';
  if (cb.flags.readUsed) throw 'Already read this Round.';
  const target = e.combatants.find(c => c.id === b.targetId); if (!target) throw 'No target.';
  cb.flags.readUsed = true;
  const res = E.readingCheck(e, cb, target, rng());
  e.log.push({ t: 'note', text: res.text });
  broadcast(); return res;
});
route('POST', '/api/grit', (b, auth) => {
  const e = enc(); if (!e) throw 'No fight.';
  const cb = auth.role === 'gm' ? e.combatants.find(c => c.id === b.combatantId)
    : e.combatants.find(c => c.characterId === auth.characterId);
  if (!cb || cb.grit <= 0) throw 'No Grit left.';
  if (b.use === 'wound') {
    if (cb.flags.gritWoundUsed) throw 'Once per fight.';
    const w = cb.wounds[cb.wounds.length - 1]; if (!w) throw 'No wound to shrug.';
    const order = ['Scratch', 'Light', 'Serious', 'Grievous', 'Mortal'];
    const i = order.indexOf(w.level);
    if (i <= 0) cb.wounds.pop();
    else { const lvl = C.WOUND_LEVELS[i - 1]; cb.blood -= (w.blood - lvl.blood); Object.assign(w, { level: lvl.name, pen: lvl.pen, blood: lvl.blood }); }
    if (w && w.level !== 'Mortal') { cb.downed = false; cb.dying = false; }
    cb.flags.gritWoundUsed = true;
    e.log.push({ t: 'note', text: `${cb.name} spends GRIT: the wound is less than it looked.` });
  } else if (b.use === 'stress') {
    cb.stress = Math.max(0, cb.stress - 3); E.updateStressState(e, cb, []);
    e.log.push({ t: 'note', text: `${cb.name} spends GRIT and steadies.` });
  } else if (b.use === 'vor') {
    if (!b.targetId) throw 'Against whom?';
    e.setVor(cb.id, b.targetId, cb.id);
    e.log.push({ t: 'note', text: `${cb.name} spends GRIT and SEIZES THE VOR.` });
  } else throw 'Unknown use.';
  cb.grit -= 1;
  broadcast(); return { ok: 1 };
});
route('POST', '/api/roll', (b, auth) => {
  gm(auth);
  const r = rng(); const die = E.d20(r);
  const total = die + (b.mod | 0);
  enc() && enc().log.push({ t: 'note', text: `[GM secret roll] d20 ${die}${b.mod ? (b.mod > 0 ? '+' : '') + b.mod : ''} = ${total}${b.label ? ' — ' + b.label : ''}`, gmOnly: true });
  broadcast();
  return { die, total };
});
route('POST', '/api/encounter/end', (b, auth) => {
  gm(auth);
  if (state.encounter) {
    state.history.push({ ended: Date.now(), published: state.encounter.published, log: state.encounter.log.slice(-200) });
    if (state.history.length > 10) state.history.shift();
  }
  state.encounter = null;
  broadcast(); return { ok: 1 };
});

// ---------- http ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;
  if (p === '/api/events') {
    const token = url.searchParams.get('token');
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    const client = { res, token };
    clients.push(client);
    res.write(`data: ${JSON.stringify(buildView(token))}\n\n`);
    req.on('close', () => { const i = clients.indexOf(client); if (i >= 0) clients.splice(i, 1); });
    return;
  }
  if (p.startsWith('/api/')) {
    if (req.method === 'GET') {
      if (p === '/api/state') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify(buildView(url.searchParams.get('token')))); }
      const fn = routes['GET ' + p];
      if (!fn) { res.writeHead(404); return res.end('{}'); }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify(fn()));
    }
    let body = '';
    req.on('data', d => { body += d; if (body.length > 1e6) req.destroy(); });
    req.on('end', () => {
      try {
        const b = body ? JSON.parse(body) : {};
        const auth = state.tokens[b.token || url.searchParams.get('token')] || null;
        const fn = routes['POST ' + p];
        if (!fn) { res.writeHead(404, { 'Content-Type': 'application/json' }); return res.end('{"error":"no such endpoint"}'); }
        const out = fn(b, auth);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(out || { ok: 1 }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: String(err && err.message ? err.message : err) }));
      }
    });
    return;
  }
  if (p === '/api/state') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify(buildView(url.searchParams.get('token')))); }
  // static
  let file = p === '/' ? '/index.html' : p;
  file = path.normalize(file).replace(/^([.][.][/\\])+/, '');
  const full = path.join(__dirname, 'public', file);
  if (!full.startsWith(path.join(__dirname, 'public'))) { res.writeHead(403); return res.end(); }
  fs.readFile(full, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream' });
    res.end(data);
  });
});

server.listen(PORT, () => {
  console.log('');
  console.log('  CROSSING STEEL - the digital table');
  console.log('  ----------------------------------');
  console.log(`  GM & players:  http://localhost:${PORT}`);
  for (const [name, addrs] of Object.entries(os.networkInterfaces()))
    for (const a of addrs || []) if (a.family === 'IPv4' && !a.internal) console.log(`  On your LAN:   http://${a.address}:${PORT}   (${name})`);
  console.log('');
});
