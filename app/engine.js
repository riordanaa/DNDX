// CROSSING STEEL — pure rules engine. No I/O; server owns state and RNG seed.
'use strict';
const C = require('./content');

const bonus = s => Math.floor((s || 0) / 10);
const adj = s => bonus(s) - 5;
const d20 = rng => Math.floor(rng() * 20) + 1;

function erGrade(er) {
  let g = C.ER_GRADES[0];
  for (const e of C.ER_GRADES) if ((er || 0) >= e.min) g = e;
  return g;
}

// ---------- character derivation ----------
function derive(sheet) {
  const a = sheet.attrs, sk = sheet.skills || {};
  const cp = Math.floor(((a.QCK||0) + (a.RFX||0) + (a.BTL||0)) / 30);
  const grade = erGrade(sheet.er);
  const crafts = {};
  for (const [id, def] of Object.entries(C.SKILLS))
    crafts[id] = bonus(a[def.gov]) + bonus(sk[id] || 15);
  return {
    cp, spMax: 5 + bonus(a.END),
    move: 3 + adj(a.QCK),
    grayAt: bonus(a.NRV), blackAt: bonus(a.NRV) + bonus(a.WIL),
    erGrade: grade.name, erSoak: grade.soak, grayCap: grade.grayCap,
    strAdj: adj(a.STR), tghAdj: adj(a.TGH), frmAdj: adj(a.FRM), endAdj: adj(a.END),
    crafts,
    guard: {
      parry: null, // computed per weapon
      block: bonus(a.RFX) + bonus(sk.shield || 15),
      void: bonus(a.QCK) + bonus(sk.footwork || 15),
      wrestle: bonus(a.STR) + bonus(sk.grappling || 15),
    },
  };
}

function hasTech(cb, id) { return cb.sheet && (cb.sheet.techniques || []).includes(id); }
function hasTrait(cb, id) { return (cb.traits || []).includes(id); }
function techDef(id) {
  for (const s of Object.values(C.SCHOOLS)) for (const t of s.techniques) if (t.id === id) return t;
  return null;
}

// Effective skill under Gray (ch2 §2.5); Drawn Face treats ER one grade higher for the cap.
function effSkillScore(cb, raw) {
  if (cb.stressState !== 'Gray' && cb.stressState !== 'Black') return raw;
  let cap = cb.derived.grayCap;
  if (hasTech(cb, 'drawnface')) {
    const idx = C.ER_GRADES.findIndex(g => g.name === cb.derived.erGrade);
    cap = (C.ER_GRADES[Math.min(idx + 1, C.ER_GRADES.length - 1)]).grayCap;
  }
  return Math.min(raw, cap);
}

function attackCraft(cb, weaponId) {
  if (cb.kind === 'mook') return cb.mook.threat;
  const w = C.WEAPONS[weaponId]; if (!w) return 0;
  const def = C.SKILLS[w.skill];
  const raw = (cb.sheet.skills || {})[w.skill] || 15;
  return bonus(cb.sheet.attrs[def.gov]) + bonus(effSkillScore(cb, raw));
}
function guardCraft(cb, mode, weaponId) {
  if (cb.kind === 'mook') return null;
  const a = cb.sheet.attrs, sk = cb.sheet.skills || {};
  const eff = id => bonus(effSkillScore(cb, sk[id] || 15));
  if (mode === 'block') return bonus(a.RFX) + eff('shield');
  if (mode === 'void') return bonus(a.QCK) + eff('footwork');
  if (mode === 'wrestle') return bonus(a.STR) + eff('grappling');
  const w = C.WEAPONS[weaponId || cb.weaponId];
  return bonus(a.RFX) + eff(w ? w.skill : 'sidearm'); // parry
}

// ---------- condition lines (auto Ledger) ----------
function fatigueBand(cb) {
  if (cb.kind === 'mook') return 'Fresh';
  if (cb.sp <= 0) return 'Spent';
  if (cb.sp <= Math.floor(cb.spMax / 3)) return 'Laboring';
  if (cb.sp <= Math.floor(cb.spMax * 2 / 3)) return 'Winded';
  return 'Fresh';
}
function fatiguePen(band) { return { Fresh: 0, Winded: -1, Laboring: -2, Spent: -4 }[band] || 0; }
function woundPen(cb) { return (cb.wounds || []).reduce((s, w) => s + w.pen, 0); }
function cpNow(cb) {
  if (cb.kind === 'mook') return 0;
  let cp = cb.derived.cp;
  const fb = fatigueBand(cb);
  if (fb === 'Winded') cp -= 1;
  if (fb === 'Laboring') cp -= 2;
  if (fb === 'Spent') cp = Math.floor(cb.derived.cp / 2) - 2;
  if (cb.stressState === 'Gray') cp -= 2;
  if (cb.stressState === 'Black') cp = hasTech(cb, 'tamedberserk') ? cb.derived.cp : 0;
  return Math.max(0, cp);
}
function conditionLines(cb) {
  const L = [];
  const wp = woundPen(cb); if (wp) L.push({ cat: 'Condition', label: 'wounds', val: wp });
  const fb = fatigueBand(cb); const fp = fatiguePen(fb);
  if (fp) L.push({ cat: 'Condition', label: fb, val: fp });
  if (cb.flags.staggered) L.push({ cat: 'Condition', label: 'staggered', val: -2 });
  if (cb.flags.poisoned) L.push({ cat: 'Condition', label: 'poisoned', val: -2 });
  return L;
}
function bandMismatch(weaponId, band) {
  const w = C.WEAPONS[weaponId]; if (!w || !band) return 0;
  if (w.bands.includes(band)) return 0;
  if (w.reachAt && w.reachAt[band] != null) return w.reachAt[band];
  const wi = w.bands.map(b => C.BANDS.indexOf(b));
  const bi = C.BANDS.indexOf(band);
  const dist = Math.min(...wi.map(i => Math.abs(i - bi)));
  return -2 * dist;
}
function spaceLine(weaponId, space) {
  const cap = C.TERRAIN.space[space]; const w = C.WEAPONS[weaponId];
  if (cap == null || !w) return null;
  if (w.bulk <= cap) return null;
  if (w.bulk === cap + 1) return { cat: 'Space', label: `${space}: bulk ${w.bulk}`, val: -4 };
  return { cat: 'Space', label: `${space}: weapon useless`, val: -99 };
}

// ---------- stress ----------
function applyStress(enc, cb, amount, label, events, min1) {
  if (cb.kind === 'mook' || hasTrait(cb, 'deathless')) return;
  let n = amount - cb.derived.erSoak;
  if (min1) n = Math.max(1, n);
  n = Math.max(0, n);
  if (hasTech(cb, 'drawnface') && !cb.flags.drawnFaceUsed && n > 0) {
    cb.flags.drawnFaceUsed = true;
    events.push({ t: 'note', text: `${cb.name} — The Drawn Face: ignores the Stress of "${label}".` });
    return;
  }
  if (n <= 0) return;
  cb.stress += n;
  events.push({ t: 'stress', who: cb.id, text: `${cb.name} +${n} Stress (${label}) → ${cb.stress}` });
  updateStressState(enc, cb, events);
}
function updateStressState(enc, cb, events) {
  if (cb.kind === 'mook') return;
  const prev = cb.stressState;
  let s = 'Yellow';
  if (cb.stress >= cb.derived.blackAt) s = 'Black';
  else if (cb.stress >= cb.derived.grayAt) s = 'Gray';
  else if (enc && enc.round >= 1) s = cb.stressState === 'White' ? 'White' : 'Red';
  if (cb.readiness === 'Unready') s = 'White';
  cb.stressState = s;
  if (s !== prev && (s === 'Gray' || s === 'Black'))
    events.push({ t: 'state', who: cb.id, text: `${cb.name} slips into Condition ${s.toUpperCase()}${s === 'Black' ? ` — ${cb.temperament || 'flight'}!` : ' — tunnel vision, skill capped by experience.'}` });
}

// ---------- wounds & damage ----------
function woundLevelFor(net) {
  let lvl = null;
  for (const w of C.WOUND_LEVELS) if (net >= w.min) lvl = w;
  return lvl;
}
function locationFor(roll) { for (const l of C.HIT_LOCATIONS) if (roll <= l.max) return l; return C.HIT_LOCATIONS[3]; }

function applyDamage(enc, atk, def, decl, bracket, events, rng, opts = {}) {
  const w = C.WEAPONS[decl.weaponId] || C.WEAPONS.fists;
  let mode = w.modes[decl.mode || 0] || w.modes[0];
  const man = C.MANEUVERS[decl.maneuver] || {};
  if (man.override) mode = man.override;
  // mooks as attackers use template damage (melee sidearm if they drew it)
  if (atk.kind === 'mook') mode = (atk.mook.melee && decl.weaponId === atk.mook.melee.weapon)
    ? { type: atk.mook.melee.dtype, dmg: atk.mook.melee.dmg }
    : { type: atk.mook.dtype, dmg: atk.mook.dmg };

  // location
  let loc, called = null;
  if (decl.calledShot) {
    called = decl.calledShot;
    loc = called === 'head' ? C.HIT_LOCATIONS[5] : called === 'leg' ? C.HIT_LOCATIONS[0] :
          called === 'arm' ? C.HIT_LOCATIONS[1] : C.HIT_LOCATIONS[3];
  } else loc = locationFor(d20(rng));

  let dmg = mode.dmg + bracket.dmg;
  if (!w.ranged && !(w.thrown && decl.maneuver === 'loose')) dmg += atk.kind === 'mook' ? 0 : atk.derived.strAdj;
  if (loc.dmgMod) dmg += loc.dmgMod;
  if (man.dmgMod) dmg += man.dmgMod;
  if (decl.techniqueId === 'firstblood') { bracket = { name: 'Graze (declared)', dmg: 0 }; dmg = mode.dmg + (loc.dmgMod || 0); }
  const crit = decl.techniqueId === 'firstblood' ? null : (opts.crit || null);
  if (crit && crit.tier.name === 'Telling blow') dmg += 3;
  if (decl.maneuver === 'charge' && (C.WEAPONS[decl.weaponId] || {}).name === 'Gore (horns)') dmg += 2;

  // armor
  let soak = 0, soakNote = '';
  if (def.kind === 'mook') { soak = 0; } else {
    let armor = C.ARMOR[def.sheet.armor || 'none'];
    let soakSet = armor.soak;
    if (armor.gaps) { // plate special cases
      if (decl.maneuver === 'halfsword' && mode.type === 'T') { soakSet = C.ARMOR.brigandine.soak; soakNote = ' (half-sword: as brigandine)'; }
      if (called === 'gaps') { soakSet = C.ARMOR.mail.soak; soakNote = ' (gap: as mail)'; }
      if (w.tags.includes('gapseek') && (enc.pairBand(atk.id, def.id) === 'Bound')) { soakSet = C.ARMOR.mail.soak; soakNote = ' (rondel at Bound: as mail)'; }
    }
    soak = soakSet[mode.type] || 0;
    if (mode.ap) soak = Math.max(0, soak - mode.ap);
    // §4.3b — battering: every 4 Wear knocks 1 off all soak; hard blows and crits add Wear
    const batter = Math.floor((def.wear || 0) / 4);
    if (batter && soak > 0) { soak = Math.max(0, soak - batter); soakNote += ' (battered)'; }
    if (soak > 0 && dmg >= soak) { def.wear = (def.wear || 0) + (crit ? 2 : 1); soakNote += ' [+wear]'; }
  }
  const tgh = def.kind === 'mook' ? 0 : def.derived.tghAdj;
  const net = Math.max(0, dmg - soak - tgh);

  const dazeTrack = w.tags.includes('daze') || decl.toDaze;
  let text = `${atk.name} hits ${def.name} — ${bracket.name}, ${loc.name.toLowerCase()}: ${mode.dmg}+${bracket.dmg || 0} dmg vs soak ${soak}${soakNote} → net ${net}.`;

  if (def.kind === 'mook') {
    let boxes = bracket.name.startsWith('Perfect') ? 3 : bracket.name.startsWith('Deep') ? 2 : bracket.name.startsWith('Bite') ? 1 : 0;
    if (crit) boxes += /Terrible|Legendary/.test(crit.tier.name) ? 2 : /Cruel|Maiming/.test(crit.tier.name) ? 1 : 0;
    def.doomLeft -= boxes;
    text += ` Doom −${boxes} (${Math.max(0, def.doomLeft)} left).`;
    if (def.doomLeft <= 0) { def.downed = true; text += ` ${def.name} is down!`; }
    events.push({ t: 'hit', text });
    return { net, downed: def.downed };
  }

  if (net <= 0) {
    if (mode.type === 'B') { def.daze += 1; text += ' The armor rings (1 Daze).'; }
    else text += ' Turned by armor and toughness.';
    events.push({ t: 'hit', text });
    return { net: 0 };
  }

  if (dazeTrack) {
    def.daze += net;
    if (hasTrait(atk, 'skullringer')) { def.daze += 2; text += ' (skull-ringer +2 Daze)'; }
    text += ` Daze +${net} → ${def.daze}.`;
    events.push({ t: 'hit', text });
    dazeCheck(def, events, rng);
    return { net, daze: true };
  }

  let lvl = woundLevelFor(net);
  // §1.8b — criticals shift the wound level after the pipeline
  if (lvl && crit) {
    const shift = /Terrible|Legendary/.test(crit.tier.name) ? 2 : /Cruel|Maiming/.test(crit.tier.name) ? 1 : 0;
    if (shift) lvl = C.WOUND_LEVELS[Math.min(C.WOUND_LEVELS.length - 1, C.WOUND_LEVELS.indexOf(lvl) + shift)];
    if (crit.tier.name === 'Legendary blow') {
      lvl = ['Head', 'Neck & shoulder', 'Torso'].includes(loc.name) ? C.WOUND_LEVELS[4]
        : C.WOUND_LEVELS[Math.max(3, C.WOUND_LEVELS.indexOf(lvl))];
      if (atk.kind !== 'mook') atk.grit = Math.min(5, (atk.grit || 0) + 1);
      text += ' A BLOW FOR THE SAGAS.';
    }
  }
  if (lvl) {
    const deathless = hasTrait(def, 'deathless');
    const wound = { loc: loc.name, level: lvl.name,
      pen: (deathless && ['Scratch', 'Light'].includes(lvl.name)) ? 0 : lvl.pen,
      blood: deathless ? 0 : ((lvl.bloodEdgedOnly && mode.type === 'B') ? 0 : lvl.blood) };
    def.wounds.push(wound);
    def.blood += wound.blood;
    text += ` ${lvl.name.toUpperCase()} wound (${wound.pen} all rolls, Blood +${wound.blood}).`;
    if (deathless && wound.pen === 0) text += ' It does not appear to notice.';
    if (loc.daze && net >= 4) { def.daze += 2; text += ' Head: +2 Daze.'; }
    // localized effects (ch1, "Where the steel went")
    const serious = ['Serious', 'Grievous', 'Mortal'].includes(lvl.name);
    if (loc.name === 'Neck & shoulder' && !deathless) { def.blood += 1; wound.blood += 1; text += ' The neck weeps: +1 extra Blood.'; }
    if (loc.name === 'Head' && serious) { def.flags.blinded = Math.max(def.flags.blinded || 0, 1); text += ' Blood sheets the eyes (Blinded, 1 Round).'; }
    if (loc.name === 'Torso' && lvl.name === 'Serious') { def.sp = Math.max(0, def.sp - 2); text += ' The wind is driven out (−2 Stamina).'; }
    if (loc.name === 'Torso' && ['Grievous', 'Mortal'].includes(lvl.name)) { def.flags.brokenRibs = true; text += ' Ribs crack: Breathe recovers only 1 hereafter.'; }
    if (loc.name === 'Leg' && serious) { def.flags.legWound = true; text += ' The leg fails: Move −1, Void −2.'; }
    if (loc.name === 'Off arm / hand' && serious && def.sheet.shield && def.sheet.shield !== 'none') {
      const r0 = d20(rng) + bonus(def.sheet.attrs.RFX);
      if (r0 < 15) { def.sheet.shield = 'none'; text += ` The shield falls (${r0} vs 15).`; }
    }
    // crit maims and their terror
    if (crit && /Maiming|Terrible|Legendary/.test(crit.tier.name)) {
      text += ' ' + applyMaim(def, loc, rng);
      applyStress(enc, def, /Maiming/.test(crit.tier.name) ? 1 : 2, 'the maiming blow', events, true);
      if (/Terrible|Legendary/.test(crit.tier.name))
        for (const ally of enc.combatants.filter(c => c.side === def.side && c.id !== def.id && active(c) && c.kind !== 'mook'))
          applyStress(enc, ally, 1, `seeing ${def.name} maimed`, events, true);
    }
    // stress
    if (!def.flags.firstWoundTaken) { def.flags.firstWoundTaken = true; applyStress(enc, def, 1, 'first wound', events); }
    if (lvl.name === 'Serious') applyStress(enc, def, 2, 'serious wound', events);
    if (lvl.name === 'Grievous') applyStress(enc, def, 3, 'grievous wound', events);
    // pain / drop / knockdown
    if (lvl.pain && !deathless) {
      const tn = lvl.pain + (loc.name === 'Neck & shoulder' && lvl.name === 'Grievous' ? 5 : 0);
      const r = d20(rng), tot = r + bonus(def.sheet.attrs.WIL);
      if (tot < tn) { def.flags.loseNext = true; text += ` Pain check failed (${tot} vs ${tn}): loses next action.`; }
      else text += ` Pain check held (${tot} vs ${tn}).`;
    }
    if (loc.name === 'Weapon arm' && serious) {
      const r = d20(rng) + bonus(def.sheet.attrs.CRD);
      if (r < 15) { def.flags.disarmed = true; text += ` Drop check failed (${r} vs 15): weapon falls!`; }
    }
    if ((loc.name === 'Leg' && serious) || lvl.knockdown) {
      const r = d20(rng) + bonus(def.sheet.attrs.BAL) + (hasTrait(def, 'massive') ? 4 : 0);
      if (r < 15) { def.prone = true; text += ` Knockdown (${r} vs 15): ${def.name} goes down.`; }
    }
    if (lvl.mortal) { def.downed = true; def.dying = true; text += ` ${def.name.toUpperCase()} IS DOWN AND DYING (death clock: ${Math.ceil(bonus(def.sheet.attrs.TGH) / 2)} min).`; }
    // venom rides the wound
    const venomous = hasTrait(atk, 'venom') || (w.tags || []).includes('venom');
    if (venomous && !def.flags.poisoned && def.kind !== 'mook' && !deathless) {
      const rv = d20(rng) + bonus(def.sheet.attrs.TGH);
      if (rv < 14) { def.flags.poisoned = true; text += ` VENOM takes hold (${rv} vs 14): −2 all rolls, strength drains.`; }
      else text += ` The venom fails (${rv} vs 14).`;
    }
  }
  events.push({ t: 'hit', text });
  // bite-and-hold
  if (hasTrait(atk, 'holdfast') && net > 0 && (C.WEAPONS[decl.weaponId] || {}).name === 'Bite' && enc.pairBand(atk.id, def.id) !== 'Bound') {
    enc.setPairBand(atk.id, def.id, 'Bound'); enc.setRung(atk.id, def.id, 0);
    events.push({ t: 'note', text: `${atk.name} BITES AND HOLDS — dragged to Bound.` });
  }
  return { net };
}
// crit maim riders by location (§1.8b)
function applyMaim(def, loc, rng) {
  switch (loc.name) {
    case 'Head': def.daze += 4; def.flags.blinded = Math.max(def.flags.blinded || 0, 1); return 'MAIM: helm rings, eyes sheet red (+4 Daze, Blinded).';
    case 'Neck & shoulder': if (!hasTrait(def, 'deathless')) def.blood += 2; return 'MAIM: the neck opens (+2 Blood).';
    case 'Weapon arm': def.flags.disarmed = true; def.flags.armUseless = true; return 'MAIM: the arm is ruined — the weapon falls.';
    case 'Off arm / hand': if (def.sheet && def.sheet.shield !== 'none') def.sheet.shield = 'none'; return 'MAIM: grip and shield are ruined.';
    case 'Leg': def.prone = true; def.flags.legWound = true; def.flags.legMaimed = true; return 'MAIM: down, and the leg will not answer (Move halved).';
    default: def.flags.loseNext = true; def.sp = Math.max(0, def.sp - 2); return 'MAIM: the body folds (action lost, −2 Stamina).';
  }
}
function dazeCheck(def, events, rng) {
  if (def.kind === 'mook') return;
  if (def.daze >= 12) { def.downed = true; events.push({ t: 'note', text: `${def.name} is out cold (Daze ${def.daze}).` }); }
  else if (def.daze >= 8) {
    def.prone = true;
    const r = d20(rng) + bonus(def.sheet.attrs.TGH);
    if (r < 15) { def.downed = true; events.push({ t: 'note', text: `${def.name} — knocked down and out (${r} vs 15).` }); }
    else events.push({ t: 'note', text: `${def.name} is knocked down but clings to sense (${r} vs 15).` });
  } else if (def.daze >= 4) { def.flags.staggered = true; events.push({ t: 'note', text: `${def.name} is Staggered (−2, one Round).` }); }
}

// ---------- ledger assembly ----------
function attackLedger(enc, atk, def, decl) {
  const L = [];
  const man = C.MANEUVERS[decl.maneuver] || {};
  const band = enc.pairBand(atk.id, def.id);
  const t = decl.techniqueId ? techDef(decl.techniqueId) : null;

  if (man.atkMod) L.push({ cat: 'Maneuver', label: man.name, val: man.atkMod });
  if (t && t.atkMod) L.push({ cat: 'Technique', label: t.name, val: t.atkMod });
  if (decl.techniqueId === 'secondknife' && !atk.flags.secondKnifeUsed) L.push({ cat: 'Technique', label: 'Second Knife', val: 2 });
  const bm = bandMismatch(decl.weaponId, band);
  if (bm) L.push({ cat: 'Measure', label: `${band} band`, val: bm });
  const sp = spaceLine(decl.weaponId, enc.terrain.space);
  if (sp) L.push(sp);
  const lightVal = C.TERRAIN.light[enc.terrain.light] || 0;
  if (lightVal) L.push({ cat: 'Environment', label: enc.terrain.light, val: lightVal });
  L.push(...conditionLines(atk));
  if (atk.prone) L.push({ cat: 'Situation', label: 'prone', val: -4 });
  if (atk.mounted && !def.mounted) L.push({ cat: 'Situation', label: 'mounted vs foot', val: 2 });
  if (atk.readiness === 'Set' && enc.round === 1) L.push({ cat: 'Preparation', label: 'Set', val: 2 });
  if (decl.calledShot) {
    let v = decl.calledShot === 'head' ? -6 : decl.calledShot === 'gaps' ? -6 : -4;
    if (decl.calledShot === 'head' && hasTrait(atk, 'eyeseeker')) v = -2;
    if (decl.calledShot === 'gaps') { if (band === 'Close') v = -4; if (band === 'Bound') v = -2; if (def.rung === 4) v = 0; }
    if (decl.maneuver === 'halfsword' && decl.calledShot === 'gaps') v = -4;
    if (hasTech(atk, 'guestknife') && v < 0) v = Math.min(0, v + 2);
    L.push({ cat: 'Called', label: `called: ${decl.calledShot}`, val: v });
  }
  // stress state: Red gross-motor bonus / fine penalty
  if (atk.stressState === 'Red' && atk.kind !== 'mook') {
    if (['strike','allout','charge'].includes(decl.maneuver)) L.push({ cat: 'Condition', label: 'Red: blood up', val: 1 });
    if ((decl.calledShot || (t && t.grade === 'Master')) && (atk.sheet.attrs.DSC || 0) < 60)
      L.push({ cat: 'Condition', label: 'Red: fine motor', val: -2 });
  }
  // auto techniques
  if (hasTech(atk, 'truetime') && def.flags.movedThisRound) L.push({ cat: 'Technique', label: 'The True Time', val: 2 });
  if (hasTech(atk, 'stichslac') && enc.pairFlag(atk.id, def.id, 'defended')) L.push({ cat: 'Technique', label: 'Stichslac', val: 2 });
  if (hasTech(atk, 'owedblow') && atk.flags.fullGuardLast && atk.flags.blockedLast) L.push({ cat: 'Technique', label: 'The Owed Blow', val: 4 });
  if (hasTech(atk, 'wolfcircle') && atk.mounted && (C.WEAPONS[decl.weaponId] || {}).ranged && def.flags.rushedThisRound) L.push({ cat: 'Technique', label: 'Wolf’s Circle', val: 2 });
  if (hasTech(atk, 'namedtarget') && atk.flags.namedTarget) L.push({ cat: 'Technique', label: 'Named Target', val: def.id === atk.flags.namedTarget ? 2 : -2 });
  if (atk.flags.tornaTurn === def.id) { L.push({ cat: 'Technique', label: 'Torna-Fuye: the turn', val: 4 }); }
  // familiarity: attacker Intimate with defender's style
  if (def.kind !== 'mook' && def.sheet.school && famRung(atk, def.sheet.school) === 3) L.push({ cat: 'Familiarity', label: 'Intimate with their school', val: 1 });
  // creature traits (ch10)
  if (hasTrait(atk, 'pack')) {
    const mates = enc.combatants.filter(c => c.id !== atk.id && c.side === atk.side && hasTrait(c, 'pack') && active(c) && (enc.declarations[c.id] || {}).targetId === def.id).length;
    if (mates) L.push({ cat: 'Trait', label: 'the pack', val: Math.min(2, mates) });
  }
  if (hasTrait(def, 'small')) L.push({ cat: 'Situation', label: 'small target', val: -4 });
  if (hasTrait(atk, 'frenzied') && (atk.wounds || []).length) L.push({ cat: 'Trait', label: 'frenzied', val: 2 });
  if (decl.ward) L.push({ cat: 'Ward', label: decl.ward.split(' (')[0], val: 1 });
  if (decl.gmLines) for (const l of decl.gmLines) L.push(l);
  for (const l of (enc.customLines || []).filter(x => !x.side || x.side === atk.side)) L.push({ cat: l.cat || 'GM', label: l.label, val: l.val });
  return L;
}

function guardLedger(enc, def, atk, decl, atkDecl) {
  const L = [];
  const mode = decl.mode; // parry|block|void|wrestle
  const man = C.MANEUVERS[decl.maneuver] || {};
  if (man.grdMod) L.push({ cat: 'Maneuver', label: man.name, val: man.grdMod });
  if (mode === 'block' && def.sheet) {
    const sh = C.SHIELDS[def.sheet.shield || 'none'];
    if (sh.block) L.push({ cat: 'Shield', label: sh.name, val: sh.block });
    if (hasTech(def, 'halpschilt')) L.push({ cat: 'Technique', label: 'Halpschilt', val: 2 });
    if (hasTech(def, 'ringingward') && enc.pairBand(def.id, atk.id) === 'Sword') L.push({ cat: 'Technique', label: 'Ringing Ward', val: 2 });
    if (hasTech(def, 'skjaldborg') && def.flags.wallBrothers) L.push({ cat: 'Technique', label: `Skjaldborg (${def.flags.wallBrothers})`, val: Math.min(3, def.flags.wallBrothers) });
  }
  if (mode === 'void') {
    if (hasTech(def, 'slipstrike')) L.push({ cat: 'Technique', label: 'Slip and Strike', val: 2 });
    if (def.flags.legWound) L.push({ cat: 'Condition', label: 'leg wound', val: -2 });
    const foot = C.TERRAIN.footing[enc.terrain.footing] || 0;
    if (foot) {
      let v = foot;
      if (hasTech(def, 'mountainstep')) v = foot === -2 ? 0 : -2;
      if (v) L.push({ cat: 'Ground', label: enc.terrain.footing, val: v });
    }
  }
  if (mode === 'parry') {
    const w = C.WEAPONS[def.weaponId];
    if (w && w.tags.includes('parry1')) L.push({ cat: 'Weapon', label: 'staff parry', val: 1 });
    const atkW = C.WEAPONS[atkDecl.weaponId] || {};
    const atkMode = (atkW.modes || [])[atkDecl.mode || 0] || {};
    if (hasTech(def, 'schielhau') && atkMode.type === 'T') L.push({ cat: 'Technique', label: 'Schielhau', val: 2 });
    if (hasTech(def, 'villano') && def.sheet && atk.sheet && (atk.sheet.attrs.STR > def.sheet.attrs.STR) && ['strike','allout'].includes(atkDecl.maneuver))
      L.push({ cat: 'Technique', label: 'Colpo di Villano', val: 2 });
    if (enc.pairFlag(def.id, atk.id, 'defended') && hasTech(atk, 'stichslac') && mode === 'parry') L.push({ cat: 'Technique', label: 'vs Stichslac', val: -2 });
  }
  if (hasTrait(def, 'frenzied') && (def.wounds || []).length) L.push({ cat: 'Trait', label: 'frenzied', val: -2 });
  L.push(...conditionLines(def));
  if (def.prone) L.push({ cat: 'Situation', label: 'prone', val: -4 });
  const extra = def.flags.guardsThisRound || 0;
  if (extra > 0) L.push({ cat: 'Situation', label: `guard #${extra + 1}`, val: -4 * extra });
  if (def.readiness === 'Set' && enc.round === 1) L.push({ cat: 'Preparation', label: 'Set', val: 2 });
  // familiarity vs attacker's style / signature
  if (atk.kind !== 'mook' && atk.sheet && atk.sheet.school) {
    const rung = famRung(def, atk.sheet.school);
    if (rung >= 2) L.push({ cat: 'Familiarity', label: C.FAMILIARITY[rung], val: rung - 1 });
    if (rung === 0 && atkDecl.techniqueId) L.push({ cat: 'Familiarity', label: 'Ignorant of their school', val: -2 });
  }
  if (atkDecl.techniqueId === 'secondknife' && !atk.flags.secondKnifeUsed) L.push({ cat: 'Surprise', label: 'the second knife!', val: -4 });
  if (decl.ward && def.kind !== 'mook') L.push({ cat: 'Ward', label: decl.ward.split(' (')[0], val: 1 });
  for (const l of (enc.customLines || []).filter(x => !x.side || x.side === def.side)) L.push({ cat: l.cat || 'GM', label: l.label, val: l.val });
  return L;
}
function famRung(cb, schoolId) {
  if (cb.kind === 'mook') return 1;
  const perm = (cb.sheet.familiarity || {})[schoolId];
  const temp = (cb.tempFam || {})[schoolId];
  let r = 0;
  if (cb.sheet.school === schoolId) r = 3;
  else if (perm != null) r = perm;
  else if ((C.SCHOOLS[cb.sheet.school || ''] || {}).siblings?.includes(schoolId)) r = 1;
  return Math.max(r, temp || 0);
}
const sumL = L => L.reduce((s, l) => s + (l.val === -99 ? 0 : l.val), 0);

// ---------- the round ----------
function resolveRound(enc, rng) {
  const events = [];
  events.push({ t: 'round', text: `— ROUND ${enc.round} —` });
  const order = [...enc.combatants].filter(c => active(c)).sort((a, b) => b.init - a.init);
  const done = new Set();

  // reset round flags
  for (const c of enc.combatants) {
    c.flags.guardsThisRound = 0; c.flags.movedThisRound = false; c.flags.rushedThisRound = false;
    c.flags.attackedThisRound = false; c.flags.spoiled = false;
    if (c.flags.staggered) c.flags.clearStagger = true;
  }

  const act = (cb) => {
    if (done.has(cb.id) || !active(cb)) return;
    done.add(cb.id);
    const decl = enc.declarations[cb.id];
    if (!decl || !decl.maneuver) { events.push({ t: 'note', text: `${cb.name} hesitates (no declaration).` }); return; }
    if (cb.flags.loseNext) { cb.flags.loseNext = false; events.push({ t: 'note', text: `${cb.name} is reeling — action lost to pain.` }); return; }
    if (cb.readiness === 'Unready' && enc.round === 1) { events.push({ t: 'note', text: `${cb.name} is UNREADY — no action, guarding on instinct alone.` }); return; }
    if (cb.stressState === 'Black' && !hasTech(cb, 'tamedberserk')) {
      events.push({ t: 'note', text: `${cb.name} is BROKEN (${cb.temperament || 'flight'}) — ${cb.temperament === 'freeze' ? 'frozen in place' : cb.temperament === 'frenzy' ? 'frenzied attack, no guard' : 'in full flight'}.` });
      if ((cb.temperament || 'flight') === 'flight') { cb.fled = true; return; }
      if (cb.temperament === 'freeze') return;
      decl.maneuver = 'allout'; // frenzy
    }
    // technique defs with their own contest/kind take dispatch precedence over the base maneuver
    const tman = techAsManeuver(decl);
    const man = (tman && (tman.contest || tman.kind === 'move' || tman.doubleThrow || tman.simul)) ? tman
      : (C.MANEUVERS[decl.maneuver] || C.MANEUVERS.strike);
    const target = enc.combatants.find(c => c.id === decl.targetId);

    // Gray gate: only Basic maneuvers unless Discipline TN 15 (ch3 §3.4)
    if (cb.stressState === 'Gray' && cb.kind !== 'mook') {
      const grade = (tman && tman.grade) || (C.MANEUVERS[decl.maneuver] || {}).grade || 'Basic';
      if (grade !== 'Basic') {
        const r = d20(rng) + bonus(cb.sheet.attrs.DSC);
        if (r < 15) {
          events.push({ t: 'note', text: `${cb.name}, deep in the Gray, cannot find the technique (Discipline ${r} vs 15) — a plain blow instead.` });
          decl.maneuver = 'strike'; decl.techniqueId = null;
        }
      }
    }
    if (man.doubleThrow && target) { // Javelin Rain
      events.push({ t: 'note', text: `${cb.name} — the Javelin Rain.` });
      const jd = { ...decl, maneuver: 'loose', techniqueId: null, gmLines: [{ cat: 'Technique', label: 'Javelin Rain', val: -2 }] };
      doAttack(enc, cb, target, jd, events, rng);
      doAttack(enc, cb, target, { ...jd }, events, rng);
      return;
    }

    // Vor priority: mutual pair, target holds Vor and hasn't acted → target first
    if (target && !done.has(target.id) && enc.declarations[target.id] &&
        enc.declarations[target.id].targetId === cb.id && enc.vorHolder(cb.id, target.id) === target.id &&
        isAttack(enc.declarations[target.id])) {
      act(target);
      if (!active(cb) || cb.flags.spoiled) { if (cb.flags.spoiled) events.push({ t: 'note', text: `${cb.name}'s attack was spoiled by the blow.` }); return; }
    }

    if (man.kind === 'move') return doMove(enc, cb, decl, target, events, rng, man);
    if (man.kind === 'defense' || decl.maneuver === 'fullguard') {
      cb.flags.fullGuard = true;
      events.push({ t: 'note', text: `${cb.name} takes the Full Guard${C.MANEUVERS[decl.maneuver].breathe ? ' and breathes' : ''}.` });
      return;
    }
    if (decl.maneuver === 'aim') { cb.flags.aimed = true; events.push({ t: 'note', text: `${cb.name} takes aim.` }); return; }
    if (decl.maneuver === 'reload') { cb.reloadLeft = Math.max(0, (cb.reloadLeft || 0) - 1); events.push({ t: 'note', text: `${cb.name} reloads (${cb.reloadLeft} Rounds left).` }); return; }
    if (decl.maneuver === 'rally') return doRally(enc, cb, decl, events, rng);
    if (decl.maneuver === 'intimidate' || decl.techniqueId === 'gatemercy') return doIntimidate(enc, cb, target, decl, events, rng);
    if (!target) { events.push({ t: 'note', text: `${cb.name} has no target.` }); return; }
    if (man.contest && ['trick','grapple','hook','beat','feint','disarm','zornhau','obsessio'].includes(man.contest))
      return doContest(enc, cb, target, decl, man, events, rng);
    return doAttack(enc, cb, target, decl, events, rng);
  };
  for (const cb of order) act(cb);

  upkeep(enc, events, rng);
  return events;
}
function techAsManeuver(decl) { const t = decl.techniqueId && techDef(decl.techniqueId); return t && t.kind ? t : null; }
function isAttack(decl) { const m = C.MANEUVERS[decl.maneuver]; return m && m.kind === 'attack'; }
function active(c) { return c && !c.downed && !c.fled && !c.yielded && !c.dead; }

function doMove(enc, cb, decl, target, events, rng, manIn) {
  cb.flags.movedThisRound = true;
  const man = manIn || C.MANEUVERS[decl.maneuver] || techDef(decl.techniqueId) || {};
  if (man.rushed) cb.flags.rushedThisRound = true;
  if (!target) { events.push({ t: 'note', text: `${cb.name} moves.` }); return; }
  const cur = enc.pairBand(cb.id, target.id);
  const idx = C.BANDS.indexOf(cur);
  const dir = man.dir || (decl.maneuver === 'close' ? -1 : 1) * -1; // BANDS: Far..Bound; closing = +1 index
  const wantIdx = Math.max(0, Math.min(C.BANDS.length - 1, idx + (man.dir === 1 ? -1 : 1)));
  const tDecl = enc.declarations[target.id] || {};
  const resisted = tDecl.resistMeasure !== false && active(target) && !target.flags.fullGuard;
  if (resisted) {
    let mine = d20(rng) + fwCraft(cb) + (hasTech(cb, 'governors') ? 2 : 0) + (cb.mounted && hasTech(cb, 'wolfcircle') && man.dir === 1 ? 2 : 0);
    let theirs = d20(rng) + fwCraft(target);
    events.push({ t: 'contest', text: `${cb.name} ${man.dir === 1 ? 'breaks' : 'closes'} measure vs ${target.name}: ${mine} vs ${theirs} — ${mine > theirs ? 'succeeds' : 'held'}.` });
    if (mine <= theirs) return;
  }
  enc.setPairBand(cb.id, target.id, C.BANDS[wantIdx]);
  events.push({ t: 'note', text: `${cb.name} → ${C.BANDS[wantIdx]} band vs ${target.name}.` });
  if (decl.techniqueId === 'tornafuye') { cb.flags.tornaTurn = target.id; events.push({ t: 'note', text: `${cb.name} flees — or seems to. (Torna-Fuye set: +4 on the turn.)` }); }
  if (hasTech(cb, 'partingshot') && decl.partingShot && C.WEAPONS[cb.weaponId]?.ranged) {
    events.push({ t: 'note', text: `${cb.name} looses over the tail — the Parting Shot.` });
    doAttack(enc, cb, target, { ...decl, maneuver: 'loose', weaponId: cb.weaponId }, events, rng);
  }
}
function fwCraft(cb) {
  if (cb.kind === 'mook') return Math.max(0, cb.mook.threat - 2);
  return bonus(cb.sheet.attrs.BAL) + bonus((cb.sheet.skills || {}).footwork || 15);
}

function doRally(enc, cb, decl, events, rng) {
  const craft = cb.kind === 'mook' ? 2 : bonus(cb.sheet.attrs.PRS) + bonus((cb.sheet.skills || {}).command || 15);
  const r = d20(rng) + craft;
  if (r >= 15) {
    const n = r >= 25 ? 3 : r >= 20 ? 2 : 1;
    for (const ally of enc.combatants.filter(c => c.side === cb.side && c.id !== cb.id && active(c) && c.kind !== 'mook')) {
      ally.stress = Math.max(0, ally.stress - n); updateStressState(enc, ally, events);
    }
    events.push({ t: 'note', text: `${cb.name} rallies the line (${r} vs 15): allies shed ${r >= 25 ? 3 : r >= 20 ? 2 : 1} Stress.` });
  } else events.push({ t: 'note', text: `${cb.name}'s rally falls flat (${r} vs 15).` });
}
function doIntimidate(enc, cb, target, decl, events, rng) {
  if (!target || target.kind === 'mook') { // vs mooks → cohesion pressure, GM handles squads
    events.push({ t: 'note', text: `${cb.name} roars a challenge — check squad Cohesion (contested).` }); return;
  }
  const mercy = decl.techniqueId === 'gatemercy' || decl.techniqueId === 'graciouspin';
  const prsAdj = cb.kind === 'mook' ? 0 : adj(cb.sheet.attrs.PRS);
  const r = d20(rng) + bonus(target.sheet.attrs.NRV);
  const tn = 10 + prsAdj;
  let stress = r < tn ? 2 : 1;
  if (hasTech(cb, 'brotherjudgment')) stress += 1;
  if (hasTech(cb, 'namedtarget') && cb.flags.namedTarget === target.id) stress += 1;
  events.push({ t: 'note', text: `${cb.name} ${mercy ? 'offers quarter to' : 'bears down on'} ${target.name}: Nerve ${r} vs ${tn} — ${stress} Stress.` });
  applyStress(enc, target, stress, mercy ? 'the offer of mercy' : 'intimidation', events, true);
  if (mercy && ['Gray','Black'].includes(target.stressState)) {
    target.yielded = true;
    events.push({ t: 'note', text: `${target.name} YIELDS. ${cb.name}: +1 Grit if the mercy is honored.` });
  }
}

function doContest(enc, atk, def, decl, man, events, rng) {
  atk.flags.attackedThisRound = true;
  const band = enc.pairBand(atk.id, def.id);
  let mine, theirs, label = man.name || decl.maneuver;
  const t = decl.techniqueId ? techDef(decl.techniqueId) : null;
  const kind = man.contest;
  if (kind === 'feint') {
    mine = d20(rng) + (atk.kind === 'mook' ? atk.mook.threat : bonus(atk.sheet.attrs.CUN) + bonus(effSkillScore(atk, (atk.sheet.skills || {})[(C.WEAPONS[decl.weaponId] || C.WEAPONS.fists).skill] || 15)));
    if (t && t.feintMod && enc.pairFlag(def.id, atk.id, 'defended')) mine += t.feintMod;
    if (def.kind !== 'mook' && atk.sheet && famRung(def, atk.sheet.school) === 0) mine += 2;
    theirs = d20(rng) + (def.kind === 'mook' ? def.mook.threat : bonus(def.sheet.attrs.BTL) + bonus(effSkillScore(def, (def.sheet.skills || {})[C.WEAPONS[def.weaponId]?.skill || 'sidearm'] || 15)));
    events.push({ t: 'contest', text: `${atk.name} feints: ${mine} vs ${theirs}.` });
    if (mine > theirs) { events.push({ t: 'note', text: `${def.name} bites — GP wasted.` }); return doAttack(enc, atk, def, decl, events, rng, { noGP: true }); }
    events.push({ t: 'note', text: `${def.name} reads the feint — Riposte!` });
    return riposte(enc, def, atk, events, rng);
  }
  if (kind === 'grapple') {
    mine = d20(rng) + grapCraft(atk) + (hasTech(atk, 'koshtientry') && decl.maneuver === 'grapentry' ? 2 : 0) + (hasTech(atk, 'bokhroot') ? 2 : 0);
    theirs = d20(rng) + (decl.maneuver === 'grapentry' ? guardTotalSimple(enc, def, atk, rng).craft : grapCraft(def)) + (hasTech(def, 'bokhroot') ? 2 : 0);
    const win = mine > theirs, m = mine - theirs;
    events.push({ t: 'contest', text: `${atk.name} ${man.name}: ${mine} vs ${theirs} — ${win ? 'wins' : 'loses'}.` });
    if (decl.maneuver === 'grapentry') {
      if (win) {
        enc.setPairBand(atk.id, def.id, 'Bound');
        enc.setRung(atk.id, def.id, hasTech(atk, 'koshtientry') && m >= 5 ? 1 : 0);
        events.push({ t: 'note', text: `${atk.name} closes to BOUND (${C.GRAPPLE_RUNGS[enc.getRung(atk.id, def.id)]}).` });
      } else if (hasTech(def, 'bokhroot') && m > -3) { atk.prone = true; events.push({ t: 'note', text: `Bokh Root: ${atk.name} is counter-thrown — prone.` }); }
      return;
    }
    if (decl.maneuver === 'trip' || decl.techniqueId === 'pahlavanlift') {
      if (win) {
        def.prone = true;
        const dmg = (hasTech(atk, 'pahlavanlift') ? 5 : 3) + (atk.kind === 'mook' ? 0 : atk.derived.strAdj);
        events.push({ t: 'note', text: `${def.name} is thrown (${dmg}B, prone).` });
        applyDamage(enc, atk, def, { ...decl, maneuver: 'strike', weaponId: 'fists', toDaze: true }, { name: 'Throw', dmg: 0 }, events, rng);
      }
      return;
    }
    // climb
    if (win) {
      const cur = enc.getRung(atk.id, def.id) ?? 0;
      const next = Math.min(4, cur + 1);
      enc.setRung(atk.id, def.id, next);
      events.push({ t: 'note', text: `${atk.name} climbs the grapple: ${C.GRAPPLE_RUNGS[next]}.` });
      if (next === 4 && hasTech(atk, 'graciouspin')) events.push({ t: 'note', text: `The Gracious Pin: mercy is available (Nerve TN 10+PRS Adj or yield).` });
    }
    return;
  }
  if (kind === 'beat' || kind === 'disarm' || kind === 'hook' || kind === 'zornhau' || kind === 'obsessio') {
    mine = d20(rng) + attackCraft(atk, decl.weaponId) + (man.atkMod || 0)
      + (kind === 'beat' && hasTech(atk, 'meelswing') && C.WEAPONS[decl.weaponId].skill === 'hafted' ? 2 : 0)
      + (kind === 'hook' && hasTech(atk, 'axewarden') ? 2 : 0);
    theirs = d20(rng) + (kind === 'hook' ? fwCraft(def) + (hasTrait(def, 'massive') ? 4 : 0) : (def.kind === 'mook' ? def.mook.threat : attackCraft(def, def.weaponId)));
    const m = mine - theirs;
    events.push({ t: 'contest', text: `${atk.name} ${label}: ${mine} vs ${theirs} (margin ${m}).` });
    if (kind === 'zornhau') {
      if (m > 0) { enc.setVor(atk.id, def.id, atk.id); return doAttack(enc, atk, def, { ...decl, maneuver: 'strike' }, events, rng, { noGP: true, note: 'Zornhau-Ort' }); }
      events.push({ t: 'note', text: `Zornhau fails — his blow arrives against bare Craft.` });
      return doAttack(enc, def, atk, enc.declarations[def.id] || { maneuver: 'strike', weaponId: def.weaponId, targetId: atk.id }, events, rng, { defNoGP: true });
    }
    if (kind === 'obsessio') {
      if (m > 0) { enc.pairFlagSet(atk.id, def.id, 'obsessio'); events.push({ t: 'note', text: `${def.name}'s ward is besieged: −2 on their declared maneuver.` }); }
      else events.push({ t: 'note', text: `${atk.name} exposes themselves: −2 Guard this Exchange.` });
      return;
    }
    if (m >= (kind === 'disarm' ? 5 : kind === 'beat' ? 5 : 1)) {
      if (kind === 'beat') {
        def.flags.gpLost = 2;
        if (hasTech(atk, 'meelswing') && m >= 5) { def.daze += 1; dazeCheck(def, events, rng); }
        const sh = def.sheet && C.SHIELDS[def.sheet.shield || 'none'];
        if (sh && sh.block && ((hasTech(atk, 'axewarden') && m >= 3) || (C.WEAPONS[decl.weaponId].tags.includes('cleave') && m >= 5))) {
          def.sheet.shield = 'none'; events.push({ t: 'note', text: `${def.name}'s shield is CLOVEN.` });
          applyStress(enc, def, 1, 'shield ruined', events);
        } else events.push({ t: 'note', text: `${def.name}'s blade is beaten offline (−2 GP); ${atk.name} may take the Vor.` });
        enc.setVor(atk.id, def.id, atk.id);
      }
      if (kind === 'disarm') { def.flags.disarmed = true; events.push({ t: 'note', text: `${def.name} is DISARMED!` }); }
      if (kind === 'hook') { def.prone = true; events.push({ t: 'note', text: `${def.name} is hooked down — prone.` }); }
    }
    return;
  }
  if (kind === 'trick') {
    const tr = man.trick;
    let mine2 = d20(rng) + (atk.kind === 'mook' ? atk.mook.threat : bonus(atk.sheet.attrs.CUN) + bonus((atk.sheet.skills || {}).brawling || 15)) + (hasTech(atk, 'sash') && tr === 'cloak' ? 2 : 0) + (def.stressState === 'Red' && tr === 'sand' ? 2 : 0);
    let theirs2 = d20(rng) + (def.kind === 'mook' ? def.mook.threat : bonus(def.sheet.attrs.BTL) + bonus(def.sheet.attrs.DSC));
    events.push({ t: 'contest', text: `${atk.name} — dirty trick (${tr}): ${mine2} vs ${theirs2}.` });
    if (mine2 <= theirs2) { events.push({ t: 'note', text: 'Seen coming. The crowd notes the attempt.' }); return; }
    if (tr === 'sand') { def.flags.blinded = 2; events.push({ t: 'note', text: `${def.name} is BLINDED (−4, 2 Rounds).` }); }
    if (tr === 'cloak') { def.flags.gpLost = 99; events.push({ t: 'note', text: `${def.name} is entangled — next attack loses its AP.` }); }
    if (tr === 'low') {
      def.daze += 1;
      const r = d20(rng) + bonus(def.sheet ? def.sheet.attrs.WIL : 50);
      if (r < 15) { def.flags.loseNext = true; events.push({ t: 'note', text: `${def.name} folds around the blow — loses next action.` }); }
      else events.push({ t: 'note', text: `${def.name} grunts and holds.` });
    }
    return;
  }
}
function grapCraft(cb) {
  if (cb.kind === 'mook') return cb.mook.threat;
  return bonus(cb.sheet.attrs.STR) + bonus(effSkillScore(cb, (cb.sheet.skills || {}).grappling || 15)) + adj(cb.sheet.attrs.FRM);
}
function guardTotalSimple(enc, def, atk, rng) {
  const mode = bestGuardMode(def);
  return { craft: def.kind === 'mook' ? def.mook.guard - 10 : guardCraft(def, mode, def.weaponId), mode };
}
function bestGuardMode(def) {
  if (def.kind === 'mook') return 'parry';
  const opts = { parry: guardCraft(def, 'parry', def.weaponId), block: def.sheet.shield && def.sheet.shield !== 'none' ? guardCraft(def, 'block') : -99, void: guardCraft(def, 'void'), wrestle: guardCraft(def, 'wrestle') };
  return Object.entries(opts).sort((a, b) => b[1] - a[1])[0][0];
}

function doAttack(enc, atk, def, decl, events, rng, opt = {}) {
  atk.flags.attackedThisRound = true;
  if (atk.flags.disarmed && !C.WEAPONS[decl.weaponId]?.tags?.includes('daze')) { decl = { ...decl, weaponId: 'fists', maneuver: 'strike' }; }
  const w = C.WEAPONS[decl.weaponId] || C.WEAPONS.fists;
  const man = C.MANEUVERS[decl.maneuver] || {};
  if (w.reload && (atk.reloadLeft || 0) > 0) { events.push({ t: 'note', text: `${atk.name}'s crossbow is not spanned.` }); return; }

  const missile = w.ranged || (w.thrown && decl.maneuver === 'loose');
  const L = attackLedger(enc, atk, def, decl);
  if (L.some(l => l.val === -99)) { events.push({ t: 'note', text: `${atk.name} cannot swing ${w.name} here (space).` }); return; }
  if (atk.flags.aimed) { L.push({ cat: 'Aim', label: 'aimed', val: 2 }); atk.flags.aimed = false; }
  if (atk.flags.blinded) L.push({ cat: 'Condition', label: 'blinded', val: -4 });
  if (enc.pairFlags(atk.id, def.id).obsessio) L.push({ cat: 'Technique', label: 'besieged (Obsessio)', val: -2 });

  const ap = opt.riposte ? 0 : Math.min(decl.ap || 0, cpNow(atk));
  const manual = !opt.riposte && decl.manualD20 >= 1 && decl.manualD20 <= 20;
  const die = manual ? Math.floor(decl.manualD20) : d20(rng);
  const tableNote = manual ? ' [d20 rolled at the table]' : '';
  const atkTotal = die + attackCraft(atk, decl.weaponId) + ap + sumL(L) + (opt.riposte ? opt.riposte : 0);

  // defender guard
  const dDecl = enc.declarations[def.id] || {};
  const mode = dDecl.defenseMode || bestGuardMode(def);
  const gL = guardLedger(enc, def, atk, { mode, maneuver: dDecl.maneuver, ward: dDecl.ward }, decl);
  if (def.flags.blinded) gL.push({ cat: 'Condition', label: 'blinded', val: -4 });
  let gp = (opt.noGP || (C.MANEUVERS[dDecl.maneuver] || {}).noGP) ? 0 : Math.min(dDecl.gp || 0, cpNow(def));
  if (def.flags.gpLost) { gp = Math.max(0, gp - def.flags.gpLost); def.flags.gpLost = 0; }
  def.flags.guardsThisRound = (def.flags.guardsThisRound || 0) + 1;

  let defTotal, gDie = null;
  if (def.kind === 'mook') defTotal = def.mook.guard + sumL(gL);
  else if (!active(def) || def.readiness === 'Unready') { gDie = d20(rng); defTotal = gDie + guardCraft(def, mode, def.weaponId) + sumL(gL); }
  else { gDie = d20(rng); defTotal = gDie + guardCraft(def, mode, def.weaponId) + gp + sumL(gL); }

  if (missile) {
    const band = enc.pairBand(atk.id, def.id);
    const tn = (band === 'Long' ? 12 : 15) + (def.flags.movedThisRound ? 2 : 0) + (def.kind !== 'mook' ? gp : 0)
      + ((C.SHIELDS[(def.sheet || {}).shield || 'none'].missiles && band === 'Far') ? 2 : 0);
    const total = die + attackCraft(atk, decl.weaponId) + ap + sumL(L);
    let margin = total - tn;
    if (die === 20 && margin < 1) margin = 1; // a natural 20 always touches
    events.push({ t: 'roll', text: `${atk.name} looses at ${def.name}: d20 ${die}${tableNote} + craft → ${total} vs TN ${tn}${receipt(L, ap)}` });
    if (w.reload) atk.reloadLeft = w.reload;
    if (margin < 1) { events.push({ t: 'note', text: 'The shot goes wide.' }); return; }
    const bracket = C.MARGIN_BRACKETS.find(b => margin >= b.min);
    return applyDamage(enc, atk, def, decl, bracket, events, rng, { crit: rollCrit(atk, w, die, events, rng) });
  }

  let margin = atkTotal - defTotal;
  // grit auto-spend (declared): turn a near miss
  if (margin <= 0 && margin > -5 && decl.gritAttack && atk.grit > 0) {
    atk.grit -= 1; margin += 4;
    events.push({ t: 'note', text: `${atk.name} spends GRIT — the blow finds another inch (+4).` });
  }
  if (margin > 0 && margin < 5 && dDecl.gritGuard && def.grit > 0 && def.kind !== 'mook') {
    def.grit -= 1; margin -= 4;
    events.push({ t: 'note', text: `${def.name} spends GRIT — steel turns on steel (+4 Guard).` });
  }
  if (die === 20 && margin < 1) margin = 1; // a natural 20 always touches (§1.8b)
  events.push({ t: 'roll', text: `${atk.name}${opt.note ? ` (${opt.note})` : ''} attacks ${def.name} [${decl.maneuver}${decl.techniqueId ? '/' + decl.techniqueId : ''}]: d20 ${die}${tableNote} → ${atkTotal} vs ${defTotal} (${mode}${gp ? ` +${gp}GP` : ''}) — margin ${margin}.${receipt(L, ap)}` });
  if (decl.techniqueId === 'secondknife') atk.flags.secondKnifeUsed = true;
  if (atk.flags.tornaTurn === def.id) atk.flags.tornaTurn = null;

  if (die === 1) { atk.flags.faltered = true; events.push({ t: 'note', text: `${atk.name} FALTERS (natural 1): −2 to their next Guard.` }); return; }
  if (margin <= 0) {
    enc.pairFlagSet(def.id, atk.id, 'defended'); enc.pairFlagSet(atk.id, def.id, 'defended');
    const defMargin = -margin;
    if (decl.maneuver === 'allout') { enc.setVor(atk.id, def.id, def.id); events.push({ t: 'note', text: `The All-Out misses — ${def.name} takes the Vor.` }); }
    if (defMargin >= (hasTech(def, 'priestcounter') && famRung(def, atk.sheet?.school) >= 2 ? 3 : hasTech(def, 'crosswise_r') ? 3 : 5) && def.kind !== 'mook' && !opt.riposte) {
      const pref = dDecl.riposte || 'riposte';
      if (pref === 'vor') { enc.setVor(def.id, atk.id, def.id); events.push({ t: 'note', text: `${def.name} seizes the VOR.` }); }
      else {
        let rMod = 2;
        if (hasTech(def, 'schielhau') && (C.WEAPONS[decl.weaponId].modes[decl.mode || 0] || {}).type === 'T') rMod = 4;
        if (hasTech(def, 'slipstrike') && mode === 'void') rMod = 4;
        events.push({ t: 'note', text: `${def.name} RIPOSTES (+${rMod}).` });
        riposte(enc, def, atk, events, rng, rMod);
        if (hasTech(def, 'villano') && defMargin >= 5) events.push({ t: 'note', text: '(Colpo di Villano: riposte damage +2 applied above if it landed.)' });
      }
    } else if ((hasTech(def, 'halpschilt') || hasTech(def, 'ringingward')) && mode === 'block' && defMargin >= 5) {
      events.push({ t: 'note', text: `${def.name}'s buckler answers — rim strike.` });
      applyDamage(enc, def, atk, { maneuver: 'strike', weaponId: 'fists', toDaze: true }, { name: 'Bite', dmg: 2 }, events, rng);
    } else events.push({ t: 'note', text: `Defended.` });
    return;
  }
  const bracket = decl.techniqueId === 'firstblood' ? { name: 'Graze (declared)', dmg: 0 } : C.MARGIN_BRACKETS.find(b => margin >= b.min);
  const res = applyDamage(enc, atk, def, decl, bracket, events, rng, { crit: rollCrit(atk, w, die, events, rng) });
  // spoil the counter-blow
  const bite = margin >= 3;
  if (bite && enc.declarations[def.id] && enc.declarations[def.id].targetId === atk.id && !((C.MANEUVERS[decl.maneuver] || {}).simul || (C.MANEUVERS[(enc.declarations[def.id] || {}).maneuver] || {}).simul))
    def.flags.spoiled = true;
  if (decl.techniqueId === 'zwerchhau' && margin >= 1) enc.setVor(atk.id, def.id, atk.id);
  if (hasTech(atk, 'bloodprice') && decl.techniqueId === 'firstblood' && res.net > 0) applyStress(enc, def, 1, 'priced like a bullock', events, true);
  if (decl.techniqueId === 'winden' || decl.maneuver === 'bind') enc.setVor(atk.id, def.id, atk.id);
  if (res.net > 0) enc.setVor(atk.id, def.id, atk.id);
}
// §1.8b — Might Adj = STR Adj (+1 two-handed); threat 20 always, 19 at Might +1, 18 at Might +3.
// Call only on a landed blow (margin ≥ 1); a natural 20 was already forced to touch.
function rollCrit(atk, w, die, events, rng) {
  const might = (atk.kind === 'mook' ? 0 : atk.derived.strAdj) + (w.hands === 2 ? 1 : 0);
  if (!(die === 20 || (die === 19 && might >= 1) || (die === 18 && might >= 3))) return null;
  const cr = d20(rng) + might;
  const tier = C.CRIT_TIERS.find(t => cr <= t.max);
  events.push({ t: 'note', text: `CRITICAL — the blow is a ${tier.name.toUpperCase()} (crit roll ${cr}: d20 + Might ${might >= 0 ? '+' : ''}${might}).` });
  return { roll: cr, tier };
}
function riposte(enc, def, atk, events, rng, mod = 2) {
  const decl = { maneuver: 'strike', weaponId: def.weaponId, targetId: atk.id, mode: 0 };
  doAttack(enc, def, atk, decl, events, rng, { riposte: mod });
}
function receipt(L, ap) {
  const parts = L.filter(l => l.val).map(l => `${l.label} ${l.val > 0 ? '+' : ''}${l.val}`);
  if (ap) parts.unshift(`AP +${ap}`);
  return parts.length ? `  ⟨${parts.join(', ')}⟩` : '';
}

// ---------- upkeep ----------
function upkeep(enc, events, rng) {
  for (const cb of enc.combatants) {
    if (!active(cb) && !cb.downed) continue;
    if (cb.kind === 'mook') continue;
    const decl = enc.declarations[cb.id] || {};
    let cost = 0;
    if (cb.flags.attackedThisRound || cb.flags.rushedThisRound) cost += 1;
    else { cb.flags.halfSp = !cb.flags.halfSp; if (!cb.flags.halfSp) cost += 1; }
    const man = C.MANEUVERS[decl.maneuver] || {};
    if (man.sp) cost += man.sp;
    const burden = C.ARMOR[cb.sheet.armor || 'none'].burden;
    if (burden === 2 && enc.round % 4 === 0) cost += 1;
    if (burden === 3 && enc.round % 2 === 0) cost += 1;
    if (cb.blood >= 4) { cost += 1; }
    if (cb.flags.poisoned) { cost += 1; }
    if (cb.flags.fullGuard && (C.MANEUVERS[decl.maneuver] || {}).breathe) {
      let back = Math.max(1, 1 + cb.derived.endAdj);
      if (cb.flags.brokenRibs) back = 1;
      cb.sp = Math.min(cb.spMax, cb.sp + back);
      events.push({ t: 'note', text: `${cb.name} breathes: +${back} Stamina.` });
      cost = 0;
    }
    if (cost) cb.sp = Math.max(0, cb.sp - cost);
    if (cb.blood >= 8 && active(cb)) {
      const r = d20(rng) + bonus(cb.sheet.attrs.TGH), tn = 10 + cb.blood;
      if (r < tn) { cb.downed = true; events.push({ t: 'note', text: `${cb.name} collapses from blood loss (${r} vs ${tn}).` }); }
      else events.push({ t: 'note', text: `${cb.name} sways, white-lipped, and stays up (${r} vs ${tn}).` });
    }
    const fb = fatigueBand(cb);
    if (fb !== (cb.flags.lastFb || 'Fresh')) { events.push({ t: 'note', text: `${cb.name} is ${fb.toUpperCase()}.` }); cb.flags.lastFb = fb; }
    cb.flags.fullGuardLast = !!cb.flags.fullGuard;
    cb.flags.blockedLast = cb.flags.fullGuard && (decl.defenseMode || 'block') === 'block';
    cb.flags.fullGuard = false;
    if (cb.flags.clearStagger) { cb.flags.staggered = false; cb.flags.clearStagger = false; }
    if (cb.flags.blinded) cb.flags.blinded -= 1;
    if (cb.readiness === 'Unready') cb.readiness = 'Ready';
    if (cb.stressState === 'White') { cb.stressState = 'Yellow'; updateStressState(enc, cb, events); }
  }
}

// entry checks at fight start (ch3 §3.4)
function entryChecks(enc, rng) {
  const events = [];
  // Dread (ch10): the uncanny charges the Composure clock before a blow lands
  for (const d of enc.combatants.filter(c => hasTrait(c, 'dread')))
    for (const foe of enc.combatants.filter(c => c.side !== d.side && c.kind !== 'mook'))
      applyStress(enc, foe, 2, `facing the ${d.name}`, events, true);
  for (const cb of enc.combatants) {
    if (cb.kind === 'mook') continue;
    if (cb.readiness === 'Unready') { cb.stressState = 'White'; applyStress(enc, cb, 2, 'ambushed!', events); continue; }
    const firstFight = (cb.sheet.er || 0) < 10;
    const tn = firstFight ? 15 : 12;
    const r = d20(rng) + bonus(cb.sheet.attrs.NRV);
    cb.stressState = 'Red';
    if (r < tn) { applyStress(enc, cb, firstFight ? 2 : 1, 'the fear on entry', events); events.push({ t: 'note', text: `${cb.name} enters shaking (Nerve ${r} vs ${tn}).` }); }
    else events.push({ t: 'note', text: `${cb.name} enters cold and controlled (Nerve ${r} vs ${tn}).` });
    if (cb.flags.rite) { events.push({ t: 'note', text: `${cb.name}'s rite steadies the hand (+1 Stress soak this fight).` }); cb.derived.erSoak += 1; }
  }
  return events;
}

function readingCheck(enc, cb, target, rng) {
  if (cb.kind === 'mook' || !target.sheet || !target.sheet.school) return { ok: false, text: 'Nothing to read.' };
  const school = C.SCHOOLS[target.sheet.school];
  const cur = famRung(cb, target.sheet.school);
  if (cur >= 3) return { ok: false, text: 'Already Intimate.' };
  const tn = 12 + school.obscurity + (adj(target.sheet.attrs.CUN));
  let mod = bonus(cb.sheet.attrs.BTL);
  if (hasTech(cb, 'longwatch') && !cb.flags.longWatchUsed) { mod += 4; cb.flags.longWatchUsed = true; }
  if (hasTech(cb, 'namedtarget') && cb.flags.namedTarget === target.id) mod += 2;
  if (hasTech(cb, 'bloodprice') && enc.formalDuel) mod += 2;
  const r = d20(rng) + mod;
  if (r >= tn) {
    cb.tempFam = cb.tempFam || {};
    cb.tempFam[target.sheet.school] = cur + 1;
    return { ok: true, text: `${cb.name} reads ${target.name}'s style (${r} vs ${tn}): now ${C.FAMILIARITY[cur + 1]} with ${school.name}.` };
  }
  return { ok: false, text: `${cb.name} fails to read ${target.name} (${r} vs ${tn}).` };
}

function cohesionCheck(enc, squadSide, trigger, rng) {
  const mooks = enc.combatants.filter(c => c.kind === 'mook' && c.side === squadSide && active(c));
  if (!mooks.length) return { text: 'No squad standing.' };
  const cohesion = Math.max(...mooks.map(m => m.mook.nerve)) + (enc.combatants.some(c => c.side === squadSide && c.kind !== 'mook' && active(c)) ? 10 : -10);
  const tns = { first: 12, leader: 15, half: 18, horse: 15 };
  const tn = tns[trigger] || 15;
  const r = d20(rng) + Math.floor(cohesion / 10);
  if (r >= tn) return { text: `Squad (${squadSide}) holds — Cohesion ${r} vs ${tn}.` };
  if (r <= tn - 5) { mooks.forEach(m => { m.fled = true; }); return { text: `Squad (${squadSide}) BREAKS — Cohesion ${r} vs ${tn}. They run.` }; }
  mooks.forEach(m => { m.flags.waver = true; m.mook.threat -= 2; });
  return { text: `Squad (${squadSide}) WAVERS (−2) — Cohesion ${r} vs ${tn}.` };
}

// ---------- NPC auto-declaration ----------
function autoDeclare(enc, cb) {
  const foes = enc.combatants.filter(c => c.side !== cb.side && active(c));
  if (!foes.length) return { combatantId: cb.id, maneuver: 'fullguard' };
  const target = foes.sort((a, b) => C.BANDS.indexOf(enc.pairBand(cb.id, b.id)) - C.BANDS.indexOf(enc.pairBand(cb.id, a.id)))[0];
  const band = enc.pairBand(cb.id, target.id);
  const w = C.WEAPONS[cb.weaponId] || C.WEAPONS.fists;
  const d = { combatantId: cb.id, targetId: target.id, weaponId: cb.weaponId, mode: 0, defenseMode: undefined, riposte: 'riposte', resistMeasure: true };
  const cp = cpNow(cb);
  if (cb.kind === 'mook') {
    if (w.ranged && ['Far', 'Long'].includes(band)) return { ...d, maneuver: 'loose' };
    if (w.ranged && cb.mook.melee) return { ...d, maneuver: 'strike', weaponId: cb.mook.melee.weapon };
    if (!w.ranged && ['Far', 'Long'].includes(band) && !w.bands.includes(band)) return { ...d, maneuver: 'rush' };
    return { ...d, maneuver: 'strike' };
  }
  const fb = fatigueBand(cb);
  if (fb === 'Spent' || (fb === 'Laboring' && cb.sp <= 2)) return { ...d, maneuver: 'fullguard', gp: cp };
  if (w.reload && (cb.reloadLeft || 0) > 0) return { ...d, maneuver: 'reload', gp: cp };
  if (w.ranged && ['Far', 'Long'].includes(band)) return { ...d, maneuver: 'loose', ap: Math.ceil(cp / 2), gp: Math.floor(cp / 2) };
  const mismatch = bandMismatch(cb.weaponId, band);
  if (mismatch < 0) {
    const wantCloser = C.BANDS.indexOf(w.bands[0]) > C.BANDS.indexOf(band);
    return { ...d, maneuver: wantCloser ? 'close' : 'brk', gp: cp };
  }
  const wounded = (target.wounds || []).length > 0 || (target.kind === 'mook' && target.doomLeft < target.mook.doom);
  if (wounded && cb.sheet && (cb.sheet.attrs.AGG || 50) >= 60 && fb === 'Fresh')
    return { ...d, maneuver: 'allout', ap: cp, gp: 0 };
  return { ...d, maneuver: 'strike', ap: Math.ceil(cp * 0.6), gp: cp - Math.ceil(cp * 0.6) };
}

// ---------- summary ----------
function draftSummary(enc, events) {
  const lines = [`ROUND ${enc.round} — the situation:`];
  for (const e of events) if (e.t !== 'roll') lines.push('• ' + e.text.replace(/—? ?ROUND \d+ ?—?/, '').trim());
  lines.push('');
  for (const side of [...new Set(enc.combatants.map(c => c.side))]) {
    const members = enc.combatants.filter(c => c.side === side);
    lines.push(`${side}: ` + members.map(c => `${c.name} — ${statusLine(c)}`).join('; '));
  }
  return lines.filter(l => l !== '• ').join('\n');
}
function statusLine(c) {
  if (c.dead) return 'dead';
  if (c.downed) return c.dying ? 'DOWN AND DYING' : 'down';
  if (c.fled) return 'fled';
  if (c.yielded) return 'yielded';
  const bits = [];
  if (c.kind === 'mook') { // player-safe: no numbers — the GM table shows exact Doom
    if (c.doomLeft < c.mook.doom) bits.push('hard pressed');
    if (c.flags.waver) bits.push('wavering');
  }
  else {
    const fb = fatigueBand(c); if (fb !== 'Fresh') bits.push(fb);
    if (c.wounds.length) bits.push(c.wounds.map(w => `${w.level} (${w.loc})`).join(', '));
    if (c.blood >= 4) bits.push(`bleeding badly (${c.blood})`);
    if (['Gray', 'Black'].includes(c.stressState)) bits.push(c.stressState.toUpperCase());
    if (c.prone) bits.push('prone');
    if (c.flags.disarmed) bits.push('disarmed');
    if (c.daze >= 4) bits.push(`dazed ${c.daze}`);
    if ((c.wear || 0) >= 4) bits.push('harness battered');
    if (c.flags.poisoned) bits.push('poisoned');
    if (c.flags.legWound) bits.push('limping');
  }
  return bits.length ? bits.join(', ') : 'unhurt and steady';
}

module.exports = { bonus, adj, d20, erGrade, derive, attackCraft, guardCraft, cpNow, fatigueBand, woundPen,
  resolveRound, entryChecks, readingCheck, cohesionCheck, autoDeclare, draftSummary, statusLine, famRung,
  bandMismatch, applyStress, updateStressState, hasTech, hasTrait, techDef, bestGuardMode, active };
