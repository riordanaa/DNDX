// Smoke test: drives the full API against a running server. Usage:
//   set PORT=8433 && node server.js   (in one shell)
//   node smoketest.js 8433            (in another)
'use strict';
const PORT = process.argv[2] || 8433;
const BASE = `http://localhost:${PORT}`;
let failures = 0;

async function api(p, body) {
  const res = await fetch(BASE + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
  const j = await res.json();
  if (j.error) throw new Error(`${p}: ${j.error}`);
  return j;
}
async function view(token) { return (await fetch(`${BASE}/api/state?token=${token}`)).json(); }
function ok(name, cond) { console.log((cond ? '  ok ' : 'FAIL ') + name); if (!cond) failures++; }

(async () => {
  const content = await (await fetch(BASE + '/api/content')).json();
  ok('content pack served', content.WEAPONS && content.SCHOOLS && Object.keys(content.SCHOOLS).length === 12);

  const gm = (await api('/api/join', { name: 'GM', role: 'gm' })).token;

  const bran = (await api('/api/character', { token: gm, character: {
    name: 'Bran Cattle-Eye', npc: false, background: 'levy', school: 'masters', schooling: 'Drilled', er: 30, temperament: 'flight',
    attrs: { STR:60,END:60,TGH:55,FRM:55,QCK:50,RFX:50,CRD:55,BAL:50,PER:45,BTL:45,CUN:40,DSC:50,NRV:50,WIL:55,AGG:50,PRS:45 },
    skills: { sidearm:55, footwork:40, grappling:50, brawling:45 }, techniques: ['truetime'],
    weapons: ['arming','knife'], armor: 'padded', shield: 'none', grit: 2 } })).id;
  const kesra = (await api('/api/character', { token: gm, character: {
    name: 'Kesra of the Nine Alleys', npc: true, background: 'cityrat', school: 'ninealleys', schooling: 'Journeyman', er: 45, temperament: 'flight',
    attrs: { STR:45,END:50,TGH:45,FRM:45,QCK:65,RFX:60,CRD:50,BAL:55,PER:55,BTL:55,CUN:65,DSC:45,NRV:55,WIL:50,AGG:55,PRS:50 },
    skills: { daggers:65, footwork:55, brawling:55, stealth:60 }, techniques: ['sash','crowdcraft','secondknife'],
    weapons: ['knife'], armor: 'none', shield: 'none', grit: 1 } })).id;
  ok('characters created', bran && kesra);

  const player = (await api('/api/join', { name: 'Aidan', role: 'player', characterId: bran })).token;
  const pv0 = await view(player);
  ok('player sees own sheet', pv0.ownCharacter && pv0.ownCharacter.name.startsWith('Bran'));
  ok('player denied other sheets', !pv0.charactersFull);

  await api('/api/encounter/start', { token: gm, terrain: { space: 'Tight', footing: 'Slick', light: 'Dark', note: 'the alley' },
    startingBand: 'Close', participants: [
      { characterId: bran, side: 'Guards', readiness: 'Unready' },
      { characterId: kesra, side: 'Alley', readiness: 'Set' },
      { mookTemplate: 'footpad', side: 'Alley', count: 2 },
      { monsterTemplate: 'wolf', side: 'Alley' } ] });
  let gv = await view(gm);
  ok('encounter running, 5 combatants', gv.encounter && gv.encounter.combatantsFull.length === 5);
  ok('wolf on the field with natural arms', gv.encounter.combatantsFull.some(c => c.name.includes('Wolf') && c.weaponId === 'bite'));
  const cbBran = gv.encounter.combatantsFull.find(c => c.characterId === bran);
  const cbKesra = gv.encounter.combatantsFull.find(c => c.characterId === kesra);
  ok('derivation: Bran CP 4', cbBran.derived.cp === 4);
  ok('derivation: Kesra CP 6', cbKesra.derived.cp === 6);
  ok('entry checks logged', gv.encounter.log.length >= 2);

  // ROUND 1: ambush — Bran unready, Kesra strikes with the second knife
  await api('/api/declare', { token: gm, combatantId: cbKesra.id, decl: { maneuver: 'strike', techniqueId: 'secondknife', targetId: cbBran.id, weaponId: 'knife', mode: 0, ap: 5, gp: 1, riposte: 'riposte', manualD20: 20 } });
  await api('/api/npc/auto', { token: gm }); // mooks pile in (won't overwrite Kesra? it will — re-declare Kesra after)
  await api('/api/declare', { token: gm, combatantId: cbKesra.id, decl: { maneuver: 'strike', techniqueId: 'secondknife', targetId: cbBran.id, weaponId: 'knife', mode: 0, ap: 5, gp: 1, riposte: 'riposte', manualD20: 20 } });
  await api('/api/declare', { token: player, combatantId: cbBran.id, decl: { maneuver: 'strike', targetId: cbKesra.id, weaponId: 'arming', ap: 2, gp: 2, defenseMode: 'parry', riposte: 'riposte' } });
  await api('/api/resolve', { token: gm });
  gv = await view(gm);
  ok('phase review after resolve', gv.encounter.phase === 'review');
  ok('draft summary exists', gv.encounter.draftSummary.includes('ROUND 1'));
  const r1log = gv.encounter.log.map(l => l.text).join('\n');
  ok('manual d20 honored', r1log.includes('[d20 rolled at the table]'));
  ok('critical fired on the manual 20', /CRITICAL/.test(r1log));
  await api('/api/summary', { token: gm, text: gv.encounter.draftSummary + '\n[GM note: the alley smells of fish.]' });
  await api('/api/publish', { token: gm });
  let pv = await view(player);
  ok('player got published summary', pv.encounter.published.length === 1 && pv.encounter.published[0].text.includes('fish'));
  ok('round advanced', pv.encounter.round === 2);
  ok('player does not see mook doom', JSON.stringify(pv.encounter.combatants).indexOf('doomLeft') === -1);

  // ROUND 2: Bran breaks measure; Kesra feints; a reading check; grit
  await api('/api/reading', { token: player, targetId: cbKesra.id });
  await api('/api/declare', { token: player, combatantId: cbBran.id, decl: { maneuver: 'brk', targetId: cbKesra.id, weaponId: 'arming', ap: 0, gp: 4, defenseMode: 'parry', riposte: 'riposte', gritGuard: true } });
  await api('/api/declare', { token: gm, combatantId: cbKesra.id, decl: { maneuver: 'feint', targetId: cbBran.id, weaponId: 'knife', ap: 4, gp: 2 } });
  await api('/api/npc/auto', { token: gm, combatantId: gv.encounter.combatantsFull.find(c => c.kind === 'mook').id });
  await api('/api/resolve', { token: gm });
  await api('/api/publish', { token: gm });

  // GM tools: stress trigger, cohesion, override, secret roll, ledger line
  gv = await view(gm);
  const mook = gv.encounter.combatantsFull.find(c => c.kind === 'mook' && !c.downed && !c.fled);
  await api('/api/stress', { token: gm, combatantId: cbBran.id, triggerId: 'gore' });
  if (mook) await api('/api/cohesion', { token: gm, side: 'Alley', trigger: 'first' });
  await api('/api/override', { token: gm, combatantId: cbBran.id, patch: { sp: 3 } });
  const roll = await api('/api/roll', { token: gm, mod: 4, label: 'perception behind the barrels' });
  ok('secret roll returns', roll.die >= 1 && roll.die <= 20);
  await api('/api/ledgerline', { token: gm, label: 'rain begins', val: -2, cat: 'Environment' });
  gv = await view(gm);
  ok('override applied (sp=3)', gv.encounter.combatantsFull.find(c => c.characterId === bran).sp === 3);
  ok('custom line present', gv.encounter.customLines.some(l => l.label === 'rain begins'));

  // grit spends
  const brErr = await api('/api/grit', { token: player, use: 'stress' }).then(() => null).catch(e => e);
  ok('grit stress spend works or reports cleanly', !brErr || /Grit/.test(String(brErr)));

  // ROUND 3: force some wounds to test the pipeline — Kesra all-out vs Bran
  for (let i = 0; i < 4; i++) {
    gv = await view(gm);
    if (gv.encounter.phase !== 'declare') { await api('/api/publish', { token: gm }); gv = await view(gm); }
    const alive = c => !c.downed && !c.fled && !c.yielded;
    const k = gv.encounter.combatantsFull.find(c => c.characterId === kesra);
    const b2 = gv.encounter.combatantsFull.find(c => c.characterId === bran);
    if (!alive(k) || !alive(b2)) break;
    await api('/api/declare', { token: gm, combatantId: k.id, decl: { maneuver: 'allout', targetId: b2.id, weaponId: 'knife', ap: k.cpNow, gp: 0 } });
    await api('/api/declare', { token: player, combatantId: b2.id, decl: { maneuver: 'strike', targetId: k.id, weaponId: 'arming', ap: 2, gp: Math.max(0, b2.cpNow - 2), defenseMode: 'parry', riposte: 'riposte' } });
    await api('/api/npc/auto', { token: gm });
    await api('/api/declare', { token: gm, combatantId: k.id, decl: { maneuver: 'allout', targetId: b2.id, weaponId: 'knife', ap: k.cpNow, gp: 0 } });
    await api('/api/resolve', { token: gm });
    await api('/api/publish', { token: gm });
  }
  gv = await view(gm);
  const logText = gv.encounter.log.map(l => l.text).join('\n');
  ok('attacks resolved with receipts', /attacks .*margin/.test(logText));
  ok('stamina clock ran', gv.encounter.combatantsFull.some(c => c.kind !== 'mook' && c.sp < c.spMax));
  ok('some damage or defense occurred', /(wound|Doom|Defended|RIPOSTE|Turned|Daze)/i.test(logText));

  await api('/api/encounter/end', { token: gm });
  gv = await view(gm);
  ok('encounter ended', !gv.encounter);

  console.log(failures ? `\n${failures} FAILURES` : '\nALL OK');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error('SMOKETEST CRASH:', e); process.exit(2); });
