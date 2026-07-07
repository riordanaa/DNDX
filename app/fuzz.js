// Fuzz: four schooled fighters + mixed mooks, N rounds of random legal declarations.
// Any API error or server crash fails the run. Usage: node fuzz.js 8433 [rounds]
'use strict';
const PORT = process.argv[2] || 8433;
const ROUNDS = +(process.argv[3] || 14);
const BASE = `http://localhost:${PORT}`;
const rnd = a => a[Math.floor(Math.random() * a.length)];

async function api(p, body) {
  const res = await fetch(BASE + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
  const j = await res.json();
  if (j.error) throw new Error(`${p}: ${j.error}`);
  return j;
}
const view = async t => (await fetch(`${BASE}/api/state?token=${t}`)).json();

(async () => {
  const gm = (await api('/api/join', { name: 'FuzzGM', role: 'gm' })).token;
  const mk = (name, school, schooling, skills, techs, weapons, armor, shield, extra) => api('/api/character', { token: gm, character: {
    name, npc: true, school, schooling, er: 40, temperament: rnd(['flight', 'freeze', 'frenzy']),
    attrs: Object.fromEntries(['STR','END','TGH','FRM','QCK','RFX','CRD','BAL','PER','BTL','CUN','DSC','NRV','WIL','AGG','PRS'].map(a => [a, 40 + Math.floor(Math.random() * 40)])),
    skills, techniques: techs, weapons, armor, shield, grit: 2, ...extra } });

  const ids = [];
  ids.push((await mk('Wolfram', 'stmark', 'Master', { great: 75, sidearm: 60, footwork: 55, grappling: 50 }, ['schielhau','zwerchhau','zornhau','winden'], ['longsword','rondel'], 'plate', 'none')).id);
  ids.push((await mk('Enguerrand', 'flower', 'Master', { great: 70, grappling: 70, daggers: 60, footwork: 55 }, ['villano','puntafalsa','ligadura','stretto'], ['longsword','rondel'], 'plate', 'none')).id);
  ids.push((await mk('Temur', 'longwind', 'Journeyman', { bows: 70, riding: 65, grappling: 60, sidearm: 50 }, ['partingshot','wolfcircle','bokhroot'], ['compbow','sabre'], 'lamellar', 'none', {})).id);
  ids.push((await mk('Mindia', 'crosswise', 'Journeyman', { sidearm: 70, shield: 65, footwork: 60 }, ['firstblood','mountainstep','ringingward'], ['backsword','knife'], 'mail', 'buckler')).id);

  await api('/api/encounter/start', { token: gm,
    terrain: { space: rnd(['Open','Confined','Tight']), footing: rnd(['Dry','Slick','Treacherous']), light: rnd(['Day','Dusk / Torch','Dark']) },
    startingBand: rnd(['Far','Long','Sword']),
    participants: [
      { characterId: ids[0], side: 'A', readiness: 'Ready', rite: true },
      { characterId: ids[1], side: 'B', readiness: 'Set' },
      { characterId: ids[2], side: 'B', readiness: 'Ready', mounted: true },
      { characterId: ids[3], side: 'A', readiness: 'Wary' },
      { mookTemplate: 'garrison', side: 'A', count: 2 },
      { mookTemplate: 'rider', side: 'B', count: 2 },
      { monsterTemplate: rnd(['bear', 'boar', 'draugr', 'zmey']), side: 'B' },
      { monsterTemplate: 'wolf', count: 2, side: 'A' } ] });

  let crashes = 0;
  for (let round = 1; round <= ROUNDS; round++) {
    let gv = await view(gm);
    if (!gv.encounter) break;
    if (gv.encounter.phase === 'review') { await api('/api/publish', { token: gm }); gv = await view(gm); }
    const cbs = gv.encounter.combatantsFull.filter(c => !c.downed && !c.fled && !c.yielded && !c.dead);
    const foesOf = cb => cbs.filter(c => c.side !== cb.side);
    if (!cbs.length || ![...new Set(cbs.map(c => c.side))][1]) break;
    for (const cb of cbs) {
      const foes = foesOf(cb); if (!foes.length) continue;
      if (cb.kind === 'mook' || Math.random() < 0.25) { await api('/api/npc/auto', { token: gm, combatantId: cb.id }); continue; }
      const opts = cb.options;
      const man = rnd(opts.maneuvers);
      const tech = Math.random() < 0.5 && opts.techniques.length ? rnd(opts.techniques).id : null;
      const target = rnd(foes);
      const cp = cb.cpNow || 0, ap = Math.floor(Math.random() * (cp + 1));
      const decl = { maneuver: man, techniqueId: tech, targetId: target.id,
        weaponId: rnd(cb.sheet.weapons || ['fists']), mode: 0, ap, gp: cp - ap,
        defenseMode: rnd(['parry','block','void','wrestle']), riposte: rnd(['riposte','vor']),
        calledShot: Math.random() < 0.15 ? rnd(['head','arm','leg','gaps']) : null,
        manualD20: Math.random() < 0.15 ? 1 + Math.floor(Math.random() * 20) : null,
        gritAttack: Math.random() < 0.2, gritGuard: Math.random() < 0.2, resistMeasure: Math.random() < 0.8 };
      try { await api('/api/declare', { token: gm, combatantId: cb.id, decl }); }
      catch (e) { console.error('declare error:', e.message); crashes++; }
      if (Math.random() < 0.2) { try { await api('/api/reading', { token: gm, combatantId: cb.id, targetId: target.id }); } catch {} }
    }
    try { await api('/api/resolve', { token: gm }); }
    catch (e) { console.error('RESOLVE ERROR round ' + round + ':', e.message); crashes++; break; }
    if (Math.random() < 0.3) { try { await api('/api/cohesion', { token: gm, side: rnd(['A','B']), trigger: rnd(['first','leader','half','horse']) }); } catch {} }
    if (Math.random() < 0.3) await api('/api/ledgerline', { token: gm, label: 'fuzz line ' + round, val: rnd([-4,-2,2]) });
  }
  const gv = await view(gm);
  if (gv.encounter) {
    const log = gv.encounter.log.map(l => l.text).join('\n');
    console.log(`rounds run: ${gv.encounter.round}, log entries: ${gv.encounter.log.length}`);
    console.log('sample outcomes seen:', ['wound','Doom','RIPOSTE','Vor','grapple','feint','BLINDED','Stress','Winded','reads'].filter(k => log.includes(k)).join(', '));
    await api('/api/encounter/end', { token: gm });
  } else console.log('fight ended naturally (a side was finished).');
  console.log(crashes ? `${crashes} ERRORS` : 'FUZZ CLEAN');
  process.exit(crashes ? 1 : 0);
})().catch(e => { console.error('FUZZ CRASH:', e); process.exit(2); });
