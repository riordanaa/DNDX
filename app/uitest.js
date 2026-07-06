// UI logic test: run the real client scripts (common/player/gm) in jsdom against the live server,
// push real views through the EventSource stub, click real buttons. Usage: node uitest.js 8433
'use strict';
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const path = require('path');
const PORT = process.argv[2] || 8433;
const BASE = `http://localhost:${PORT}`;
const PUB = 'C:\\Users\\aidan\\desktop\\dndx\\app\\public';
let failures = 0;
const ok = (n, c) => { console.log((c ? '  ok ' : 'FAIL ') + n); if (!c) failures++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function api(p, body) {
  const res = await fetch(BASE + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
  const j = await res.json(); if (j.error) throw new Error(p + ': ' + j.error); return j;
}
const state = async t => (await fetch(`${BASE}/api/state?token=${t}`)).json();

async function makePage(htmlFile, token, role) {
  const vc = new VirtualConsole();
  const errors = [];
  vc.on('jsdomError', e => { if (!/navigation|Not implemented/.test(String(e))) errors.push(String(e)); });
  vc.on('error', m => errors.push(String(m)));
  const dom = new JSDOM(fs.readFileSync(path.join(PUB, htmlFile), 'utf8'),
    { url: `${BASE}/${htmlFile}`, runScripts: 'dangerously', resources: 'usable', virtualConsole: vc, pretendToBeVisual: true,
      beforeParse(w) {
        w.localStorage.setItem('cs_token', token);
        w.localStorage.setItem('cs_role', role);
        w.fetch = (p, opts) => fetch(p.startsWith('http') ? p : BASE + p, opts);
        w.confirm = () => true; w.prompt = () => '0'; w.alert = () => {};
        w.__es = null;
        w.EventSource = class { constructor() { w.__es = this; } };
        w.addEventListener('error', e => errors.push(String(e.message || e.error)));
      } });
  const w = dom.window;
  for (let i = 0; i < 60 && !w.__es; i++) await sleep(50); // scripts load + loadContent + connect
  if (!w.__es) errors.push(htmlFile + ': EventSource never connected (script failure?)');
  return { dom, w, errors, push: async () => {
    const v = await state(token);
    try { w.__es.onmessage({ data: JSON.stringify(v) }); } catch (e) { errors.push('render: ' + (e.stack || e.message)); }
    await sleep(30);
    return v;
  } };
}
const text = w => w.document.getElementById('main').textContent;
const clickByText = (w, t) => {
  const b = [...w.document.querySelectorAll('button')].find(x => x.textContent.includes(t));
  if (!b) throw new Error('no button: ' + t);
  b.click(); return b;
};

(async () => {
  // --- seed the table via API ---
  const gmTok = (await api('/api/join', { name: 'UIGM', role: 'gm' })).token;
  const heroId = (await api('/api/character', { token: gmTok, character: {
    name: 'Mindia', npc: false, school: 'crosswise', schooling: 'Journeyman', er: 40, temperament: 'flight',
    attrs: { STR:55,END:70,TGH:55,FRM:50,QCK:75,RFX:80,CRD:80,BAL:80,PER:65,BTL:70,CUN:55,DSC:75,NRV:70,WIL:65,AGG:40,PRS:55 },
    skills: { sidearm:70, shield:65, footwork:60 }, techniques: ['firstblood','mountainstep','ringingward'],
    weapons: ['backsword','knife'], armor: 'mail', shield: 'buckler', grit: 3 } })).id;
  const foeId = (await api('/api/character', { token: gmTok, character: {
    name: 'Halfdan', npc: true, school: 'winter', schooling: 'Master', er: 80, temperament: 'frenzy',
    attrs: { STR:85,END:75,TGH:75,FRM:80,QCK:55,RFX:65,CRD:60,BAL:65,PER:55,BTL:65,CUN:45,DSC:60,NRV:80,WIL:70,AGG:75,PRS:65 },
    skills: { polearms:75, shield:65, grappling:60 }, techniques: ['skjaldborg','owedblow','axewarden','tamedberserk'],
    weapons: ['daneaxe','arming'], armor: 'mail', shield: 'round', grit: 3 } })).id;
  const plTok = (await api('/api/join', { name: 'UIPlayer', role: 'player', characterId: heroId })).token;

  // --- GM console: lobby, roster, setup ---
  const gm = await makePage('gm.html', gmTok, 'gm');
  await gm.push();
  ok('gm: setup screen renders', /Set the field|BEGIN THE FIGHT/.test(text(gm.w)));
  clickByText(gm.w, 'Roster');
  ok('gm: roster renders both fighters', /Mindia/.test(text(gm.w)) && /Halfdan/.test(text(gm.w)));
  clickByText(gm.w, 'Reference');
  ok('gm: reference shows weapons & schools', /Longsword/.test(text(gm.w)) && /Crosswise Blades/.test(text(gm.w)));
  ok('gm: no script errors so far', gm.errors.length === 0);
  if (gm.errors.length) console.log(gm.errors.slice(0, 4));

  // --- start a fight (via API for determinism) ---
  await api('/api/encounter/start', { token: gmTok, terrain: { space: 'Open', footing: 'Dry', light: 'Day', note: 'the holmgang isle' },
    startingBand: 'Sword', formalDuel: true, participants: [
      { characterId: heroId, side: 'A', readiness: 'Ready' },
      { characterId: foeId, side: 'B', readiness: 'Ready' },
      { mookTemplate: 'rider', side: 'B', count: 1 } ] });
  let gv = await gm.push();
  clickByText(gm.w, 'The Fight');
  await sleep(30);
  ok('gm: fight table renders all three', /Mindia/.test(text(gm.w)) && /Halfdan/.test(text(gm.w)) && /Steppe Rider/.test(text(gm.w)));
  ok('gm: world panel shows terrain', /holmgang isle/.test(text(gm.w)));

  // --- player view ---
  const pl = await makePage('player.html', plTok, 'player');
  await pl.push();
  ok('player: dashboard renders clocks', /Stamina/.test(text(pl.w)) && /Stress/.test(text(pl.w)) && /Grit/.test(text(pl.w)));
  ok('player: declaration form present', /Declare — Round 1|Maneuver/.test(text(pl.w)));
  ok('player: sees foes but not their numbers', /Halfdan/.test(text(pl.w)) && !/Doom \d/.test(text(pl.w)));
  // click Declare with defaults (strike vs first foe)
  clickByText(pl.w, 'Declare');
  await sleep(150);
  gv = await state(gmTok);
  const mine = gv.encounter.combatantsFull.find(c => c.characterId === heroId);
  ok('player: click Declare stored a declaration', !!gv.encounter.declarations[mine.id]);
  ok('player: no script errors', pl.errors.length === 0);
  if (pl.errors.length) console.log(pl.errors.slice(0, 4));

  // --- GM: auto-declare NPCs, resolve, edit summary, publish — all through the UI ---
  await gm.push();
  clickByText(gm.w, 'Auto-declare'); await sleep(150);
  await gm.push();
  clickByText(gm.w, 'RESOLVE'); await sleep(250);
  gv = await gm.push();
  ok('gm: review phase reached via buttons', gv.encounter.phase === 'review');
  ok('gm: summary editor renders with draft', /round summary/i.test(text(gm.w)) && gm.w.document.querySelector('textarea').value.includes('ROUND 1'));
  gm.w.document.querySelector('textarea').value += '\nThe gulls watch, unimpressed.';
  clickByText(gm.w, 'PUBLISH'); await sleep(250);
  gv = await gm.push();
  ok('gm: published, round advanced', gv.encounter.round === 2 && gv.encounter.phase === 'declare');
  let pv = await pl.push();
  ok('player: received edited summary', pv.encounter.published.length === 1 && /gulls/.test(pv.encounter.published[0].text));
  ok('player: chronicle renders it', /gulls/.test(text(pl.w)));
  ok('gm: still no script errors', gm.errors.length === 0);
  if (gm.errors.length) console.log(gm.errors.slice(0, 6));

  // --- override panel opens ---
  clickByText(gm.w, '±'); await sleep(50);
  ok('gm: override panel renders', /Override/.test(text(gm.w)));
  ok('player: still no script errors', pl.errors.length === 0);
  if (pl.errors.length) console.log(pl.errors.slice(0, 6));

  await api('/api/encounter/end', { token: gmTok });
  console.log(failures ? `\n${failures} FAILURES` : '\nUI ALL OK');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error('UITEST CRASH:', e); process.exit(2); });
