// CROSSING STEEL — content pack. All game data as tables (rulebook chapters 1-7).
// Single source of truth: served to clients via /api/content, consumed by engine.js.
'use strict';

const ATTRS = [
  { id: 'STR', name: 'Strength', domain: 'Body' }, { id: 'END', name: 'Endurance', domain: 'Body' },
  { id: 'TGH', name: 'Toughness', domain: 'Body' }, { id: 'FRM', name: 'Frame', domain: 'Body' },
  { id: 'QCK', name: 'Quickness', domain: 'Motion' }, { id: 'RFX', name: 'Reflexes', domain: 'Motion' },
  { id: 'CRD', name: 'Coordination', domain: 'Motion' }, { id: 'BAL', name: 'Balance', domain: 'Motion' },
  { id: 'PER', name: 'Perception', domain: 'Mind' }, { id: 'BTL', name: 'Battle-Reading', domain: 'Mind' },
  { id: 'CUN', name: 'Cunning', domain: 'Mind' }, { id: 'DSC', name: 'Discipline', domain: 'Mind' },
  { id: 'NRV', name: 'Nerve', domain: 'Spirit' }, { id: 'WIL', name: 'Willpower', domain: 'Spirit' },
  { id: 'AGG', name: 'Aggression', domain: 'Spirit' }, { id: 'PRS', name: 'Presence', domain: 'Spirit' },
];

const SKILLS = {
  sidearm: { name: 'Sidearm Blades', gov: 'CRD' }, great: { name: 'Great Blades', gov: 'CRD' },
  daggers: { name: 'Daggers', gov: 'QCK' }, hafted: { name: 'Hafted', gov: 'STR' },
  polearms: { name: 'Polearms', gov: 'STR' }, spear: { name: 'Spear & Lance', gov: 'CRD' },
  staff: { name: 'Staff', gov: 'CRD' }, shield: { name: 'Shield & Buckler', gov: 'RFX' },
  brawling: { name: 'Brawling', gov: 'QCK' }, grappling: { name: 'Grappling', gov: 'STR' },
  bows: { name: 'Bows', gov: 'CRD' }, crossbows: { name: 'Crossbows', gov: 'PER' },
  thrown: { name: 'Thrown', gov: 'CRD' }, footwork: { name: 'Footwork', gov: 'BAL' },
  riding: { name: 'Riding', gov: 'BAL' }, stealth: { name: 'Stealth', gov: 'QCK' },
  command: { name: 'Command', gov: 'PRS' }, chirurgy: { name: 'Chirurgy', gov: 'PER' },
};

const BANDS = ['Far', 'Long', 'Sword', 'Close', 'Bound'];
const GRAPPLE_RUNGS = ['Even Clinch', 'Dominant Tie', 'Down', 'Top Control', 'Pinned'];

// dmg modes: attacker picks one when declaring. ap = armor pierce (reduces soak).
const WEAPONS = {
  knife:      { name: 'Knife / jambiya / kindjal', skill: 'daggers', spd: 2, bands: ['Close','Bound'], bulk: 0, hands: 1, modes: [{ type:'T', dmg:3 },{ type:'C', dmg:3 }], tags: ['conceal','drawcut'] },
  rondel:     { name: 'Rondel dagger', skill: 'daggers', spd: 2, bands: ['Close','Bound'], bulk: 0, hands: 1, modes: [{ type:'T', dmg:3 }], tags: ['gapseek'] , note: 'At Bound treats plate as mail' },
  seax:       { name: 'Seax / long knife', skill: 'daggers', spd: 2, bands: ['Close'], reachAt: { Sword: -2 }, bulk: 0, hands: 1, modes: [{ type:'C', dmg:4 }], tags: [] },
  arming:     { name: 'Arming sword', skill: 'sidearm', spd: 1, bands: ['Sword'], reachAt: { Close: -2 }, bulk: 1, hands: 1, modes: [{ type:'C', dmg:5 },{ type:'T', dmg:4 }], tags: [] },
  sabre:      { name: 'Sabre (kilij / shamshir / szabla)', skill: 'sidearm', spd: 1, bands: ['Sword'], bulk: 1, hands: 1, modes: [{ type:'C', dmg:6 }], tags: ['drawcut','mounted'] },
  messer:     { name: 'Messer / falchion', skill: 'sidearm', spd: 1, bands: ['Sword'], bulk: 1, hands: 1, modes: [{ type:'C', dmg:6 }], tags: ['drawcut'] },
  backsword:  { name: 'Backsword', skill: 'sidearm', spd: 1, bands: ['Sword'], bulk: 1, hands: 1, modes: [{ type:'C', dmg:5 },{ type:'T', dmg:4 }], tags: [] },
  longsword:  { name: 'Longsword', skill: 'great', spd: 1, bands: ['Sword','Close'], bulk: 2, hands: 2, modes: [{ type:'C', dmg:6 },{ type:'T', dmg:5 }], tags: ['halfsword','murderstroke'], note: 'Close band assumes half-sword grip' },
  greatsword: { name: 'Greatsword / kriegsmesser', skill: 'great', spd: 0, bands: ['Sword','Long'], bulk: 3, hands: 2, modes: [{ type:'C', dmg:7 }], tags: ['sweep'] },
  axe:        { name: 'Axe (one-hand)', skill: 'hafted', spd: 0, bands: ['Sword'], bulk: 1, hands: 1, modes: [{ type:'C', dmg:6 }], tags: ['hook'] },
  mace:       { name: 'Mace', skill: 'hafted', spd: 0, bands: ['Sword'], bulk: 1, hands: 1, modes: [{ type:'B', dmg:5 }], tags: [] },
  warhammer:  { name: 'Warhammer / pick', skill: 'hafted', spd: 0, bands: ['Sword'], bulk: 1, hands: 1, modes: [{ type:'B', dmg:5 },{ type:'T', dmg:5, note:'pick: plate counts as lamellar' }], tags: ['pick'] },
  daneaxe:    { name: 'Dane axe', skill: 'polearms', spd: -1, bands: ['Long','Sword'], bulk: 3, hands: 2, modes: [{ type:'C', dmg:8 }], tags: ['cleave','fearsome'] },
  spear:      { name: 'Spear', skill: 'spear', spd: 1, bands: ['Long'], reachAt: { Sword: -2 }, bulk: 2, hands: 1, modes: [{ type:'T', dmg:5 }], tags: ['brace'] },
  lance:      { name: 'Lance (couched)', skill: 'spear', spd: 0, bands: ['Long'], bulk: 3, hands: 1, modes: [{ type:'T', dmg:10, ap: 2, note:'mounted Charge only; else spear −1' }], tags: ['brace','chargeonly'] },
  poleaxe:    { name: 'Poleaxe', skill: 'polearms', spd: 0, bands: ['Long'], bulk: 3, hands: 2, modes: [{ type:'B', dmg:7 },{ type:'T', dmg:6, note:'spike: plate counts as brigandine' }], tags: ['hook','brace'] },
  halberd:    { name: 'Halberd / bill', skill: 'polearms', spd: -1, bands: ['Long'], bulk: 3, hands: 2, modes: [{ type:'C', dmg:7 },{ type:'T', dmg:6 }], tags: ['hook','dismount'] },
  qstaff:     { name: 'Quarterstaff', skill: 'staff', spd: 2, bands: ['Long','Sword'], bulk: 2, hands: 2, modes: [{ type:'B', dmg:4 }], tags: ['parry1'] },
  compbow:    { name: 'Composite bow', skill: 'bows', spd: 0, bands: ['Far','Long'], bulk: 2, hands: 2, ranged: true, modes: [{ type:'T', dmg:5, ap:0, note:'AP 1 vs mail at Long' }], tags: ['mounted'] },
  longbow:    { name: 'Longbow / self bow', skill: 'bows', spd: 0, bands: ['Far'], bulk: 3, hands: 2, ranged: true, modes: [{ type:'T', dmg:6, note:'AP 1 at Long' }], tags: [] },
  crossbow:   { name: 'Crossbow (belt hook)', skill: 'crossbows', spd: 0, bands: ['Far','Long'], bulk: 2, hands: 2, ranged: true, reload: 3, modes: [{ type:'T', dmg:7, ap:2 }], tags: [] },
  arbalest:   { name: 'Crossbow (windlass)', skill: 'crossbows', spd: 0, bands: ['Far'], bulk: 3, hands: 2, ranged: true, reload: 5, modes: [{ type:'T', dmg:8, ap:3 }], tags: [] },
  javelin:    { name: 'Javelin', skill: 'thrown', spd: 1, bands: ['Long'], bulk: 1, hands: 1, thrown: true, modes: [{ type:'T', dmg:5 }], tags: [] },
  sling:      { name: 'Sling', skill: 'thrown', spd: 0, bands: ['Far'], bulk: 0, hands: 1, ranged: true, modes: [{ type:'B', dmg:4 }], tags: ['daze'] },
  fists:      { name: 'Fists / elbows / knees', skill: 'brawling', spd: 2, bands: ['Close','Bound'], bulk: 0, hands: 0, modes: [{ type:'B', dmg:1 }], tags: ['daze'] },
  tankard:    { name: 'Tankard / stone in fist', skill: 'brawling', spd: 1, bands: ['Close'], bulk: 0, hands: 1, modes: [{ type:'B', dmg:2 }], tags: ['daze','improvised'] },
  stool:      { name: 'Stool / bench-end', skill: 'brawling', spd: -1, bands: ['Sword','Close'], bulk: 2, hands: 1, modes: [{ type:'B', dmg:3 }], tags: ['daze','improvised'] },
  torch:      { name: 'Torch', skill: 'brawling', spd: 0, bands: ['Sword','Close'], bulk: 1, hands: 1, modes: [{ type:'B', dmg:2 }], tags: ['daze','fear'], note: 'Bite+ forces Nerve TN 12' },
  // natural arms (ch10)
  bite:       { name: 'Bite', skill: 'brawling', spd: 1, bands: ['Close','Bound'], bulk: 0, hands: 0, natural: true, modes: [{ type:'C', dmg:4 }], tags: [] },
  light_claws:{ name: 'Light claws', skill: 'brawling', spd: 2, bands: ['Close'], bulk: 0, hands: 0, natural: true, modes: [{ type:'C', dmg:4 }], tags: [] },
  heavy_claws:{ name: 'Heavy claws', skill: 'brawling', spd: 0, bands: ['Close','Bound'], bulk: 0, hands: 0, natural: true, modes: [{ type:'C', dmg:6 }], tags: [] },
  tusks:      { name: 'Tusks', skill: 'brawling', spd: 1, bands: ['Close'], bulk: 0, hands: 0, natural: true, modes: [{ type:'T', dmg:5 }], tags: [] },
  gore:       { name: 'Gore (horns)', skill: 'brawling', spd: 0, bands: ['Close'], bulk: 0, hands: 0, natural: true, modes: [{ type:'T', dmg:7 }], tags: [], note: '+2 on a Charge' },
  trample:    { name: 'Trample', skill: 'brawling', spd: -1, bands: ['Close','Bound'], bulk: 0, hands: 0, natural: true, modes: [{ type:'B', dmg:6 }], tags: ['daze'], note: 'best vs the prone' },
  venom_fangs:{ name: 'Venom fangs', skill: 'brawling', spd: 2, bands: ['Close','Bound'], bulk: 0, hands: 0, natural: true, modes: [{ type:'T', dmg:1 }], tags: ['venom'] },
  talons:     { name: 'Talons', skill: 'brawling', spd: 2, bands: ['Close'], bulk: 0, hands: 0, natural: true, modes: [{ type:'C', dmg:3 }], tags: [] },
  corpse_fist:{ name: 'Corpse-fist', skill: 'brawling', spd: 0, bands: ['Close','Bound'], bulk: 0, hands: 0, natural: true, modes: [{ type:'B', dmg:5 }], tags: ['daze'] },
  rend_claws: { name: 'Rending claws', skill: 'brawling', spd: 1, bands: ['Close','Bound'], bulk: 0, hands: 0, natural: true, modes: [{ type:'C', dmg:5 }], tags: [] },
  giant_fist: { name: "Giant's fist", skill: 'brawling', spd: -1, bands: ['Sword','Close'], bulk: 0, hands: 0, natural: true, modes: [{ type:'B', dmg:7 }], tags: ['daze'] },
  fanged_maw: { name: 'Fanged maw', skill: 'brawling', spd: 1, bands: ['Close','Bound'], bulk: 0, hands: 0, natural: true, modes: [{ type:'T', dmg:6 }], tags: [] },
  tail_sweep: { name: 'Tail sweep', skill: 'brawling', spd: -1, bands: ['Sword','Close'], bulk: 0, hands: 0, natural: true, modes: [{ type:'B', dmg:6 }], tags: ['sweep'] },
};

const ARMOR = {
  none:      { name: 'None', soak: { C:0, T:0, B:0 }, burden: 0 },
  padded:    { name: 'Padded jack / gambeson', soak: { C:2, T:1, B:1 }, burden: 1 },
  leather:   { name: 'Hardened leather / hide', soak: { C:3, T:2, B:1 }, burden: 1 },
  mail:      { name: 'Mail + padding', soak: { C:5, T:3, B:1 }, burden: 2 },
  lamellar:  { name: 'Lamellar (iron)', soak: { C:5, T:4, B:2 }, burden: 2 },
  brigandine:{ name: 'Brigandine / coat of plates', soak: { C:6, T:4, B:2 }, burden: 2 },
  plate:     { name: 'Full plate harness', soak: { C:8, T:6, B:3 }, burden: 3, gaps: true },
  // natural hides (ch10)
  fur:        { name: 'Fur & hide', soak: { C:1, T:1, B:1 }, burden: 0, natural: true },
  bristle:    { name: 'Bristle & fat', soak: { C:2, T:2, B:1 }, burden: 0, natural: true },
  thick_hide: { name: 'Thick hide', soak: { C:3, T:2, B:2 }, burden: 0, natural: true },
  grave_flesh:{ name: 'Grave-flesh', soak: { C:3, T:3, B:1 }, burden: 0, natural: true },
  div_hide:   { name: 'Div-hide', soak: { C:4, T:3, B:3 }, burden: 0, natural: true },
  scales:     { name: 'Wyrm scales', soak: { C:5, T:4, B:2 }, burden: 0, natural: true },
};

const SHIELDS = {
  none:    { name: 'None', block: 0, bulk: 0 },
  buckler: { name: 'Buckler', block: 2, bulk: 0, note: 'punch 3B; hides the sword hand' },
  round:   { name: 'Round / kite / heater', block: 3, bulk: 2, missiles: 2, note: '+2 passive vs missiles at Far' },
  adarga:  { name: 'Adarga', block: 2, bulk: 1, missiles: 2, note: '+2 vs thrown and javelin' },
};

// Universal maneuvers (ch1 §1.10). kind: attack|defense|move|other. atkMod/grdMod auto-applied.
const MANEUVERS = {
  strike:   { name: 'Strike / Thrust', grade: 'Basic', kind: 'attack', desc: 'The standard attack.' },
  allout:   { name: 'All-Out Attack', grade: 'Basic', kind: 'attack', atkMod: 4, noGP: true, sp: 1, desc: '+4 attack; no GP; +1 Stamina; miss hands over the Vor.' },
  guarded:  { name: 'Guarded Attack', grade: 'Basic', kind: 'attack', atkMod: -2, grdMod: 2, desc: '−2 attack, +2 Guards this Exchange.' },
  fullguard:{ name: 'Full Guard / Breathe', grade: 'Basic', kind: 'defense', grdMod: 4, breathe: true, desc: 'No attack; +4 Guards; recover 1+END Adj Stamina at Upkeep.' },
  close:    { name: 'Close Measure', grade: 'Basic', kind: 'move', dir: -1, desc: 'Move one band inward; Footwork Contest if resisted.' },
  brk:      { name: 'Break Measure', grade: 'Basic', kind: 'move', dir: 1, desc: 'Move one band outward; Footwork Contest if resisted.' },
  rush:     { name: 'Rush', grade: 'Basic', kind: 'move', grdMod: -2, sp: 1, dir: -1, rushed: true, desc: 'Double move inward; −2 Guard; +1 Stamina.' },
  charge:   { name: 'Charge', grade: 'Basic', kind: 'attack', atkMod: 2, grdMod: -2, sp: 1, dir: -1, rushed: true, desc: 'Rush ending in an attack: +2 attack, −2 Guard, +1 Stamina.' },
  feint:    { name: 'Feint', grade: 'Journeyman', kind: 'attack', contest: 'feint', desc: 'CUN+skill vs their BTL+skill; win: their GP don’t count; lose: they may Riposte.' },
  beat:     { name: 'Beat', grade: 'Journeyman', kind: 'attack', contest: 'beat', desc: 'Attack-Craft Contest; win by 5+: they lose 2 GP, you may seize the Vor.' },
  bind:     { name: 'Bind & Wind', grade: 'Journeyman', kind: 'attack', desc: 'On a Defended while engaged: leverage Contest; winner Grazes or takes the Vor.' },
  stophit:  { name: 'Stop Hit', grade: 'Master', kind: 'attack', simul: true, grdMod: -2, desc: 'Vs a committed attack: both attacks resolve simultaneously, both −2 Guard.' },
  drawcut:  { name: 'Draw Cut', grade: 'Journeyman', kind: 'attack', needTag: 'drawcut', dmgMod: 2, desc: '+2 damage vs Soak ≤2 targets; follows a Bite+.' },
  halfsword:{ name: 'Half-Sword', grade: 'Journeyman', kind: 'attack', needTag: 'halfsword', halfsword: true, desc: 'At Close: thrusts treat plate as brigandine; gap shots −4.' },
  murder:   { name: 'Murder Stroke', grade: 'Journeyman', kind: 'attack', needTag: 'murderstroke', override: { type:'B', dmg:6 }, desc: 'Reversed longsword: blunt 6; Dazes through helms.' },
  pommel:   { name: 'Pommel / Butt Strike', grade: 'Basic', kind: 'attack', override: { type:'B', dmg:3 }, desc: 'Blunt 3 at Close; +2 Speed.' },
  hook:     { name: 'Hook', grade: 'Journeyman', kind: 'attack', needTag: 'hook', contest: 'hook', desc: 'Vs BAL+Footwork; win: knockdown or drag one band.' },
  disarm:   { name: 'Disarm', grade: 'Master', kind: 'attack', contest: 'disarm', atkMod: -4, desc: 'Attack-Craft Contest at −4; win 5+: weapon flies d6 paces.' },
  trip:     { name: 'Trip / Throw', grade: 'Journeyman', kind: 'attack', contest: 'grapple', needBands: ['Close','Bound'], desc: 'Grappling Contest; win: opponent prone (throw 3B+STR Adj at Bound).' },
  grapentry:{ name: 'Grapple Entry', grade: 'Basic', kind: 'attack', contest: 'grapple', needBands: ['Close'], desc: 'Close→Bound: your Grappling vs their chosen Guard.' },
  grapclimb:{ name: 'Grapple: climb a rung', grade: 'Basic', kind: 'attack', contest: 'grapple', needBands: ['Bound'], desc: 'Grappling Contest (+FRM Adj); winner climbs the ladder.' },
  brace:    { name: 'Brace', grade: 'Basic', kind: 'defense', needTag: 'brace', desc: 'Vs a Charge: your attack resolves first at +2.' },
  aim:      { name: 'Aim', grade: 'Basic', kind: 'other', desc: '+2 to next Loose.' },
  loose:    { name: 'Loose (missile)', grade: 'Basic', kind: 'attack', missile: true, desc: 'Ranged attack vs TN 12 (Long) / 15 (Far), +GP of aware target.' },
  reload:   { name: 'Reload', grade: 'Basic', kind: 'other', desc: 'Crossbows: spend the listed Rounds.' },
  intimidate:{ name: 'Intimidate', grade: 'Basic', kind: 'other', contest: 'intimidate', desc: 'PRS attack on their Composure: 1–2 Stress instead of harm.' },
  rally:    { name: 'Rally', grade: 'Journeyman', kind: 'other', contest: 'rally', desc: 'Command TN 15: remove 1–3 Stress from allies / steady a squad.' },
  trick_sand:{ name: 'Dirty Trick: sand / ale in the eyes', grade: 'Basic', kind: 'attack', contest: 'trick', trick: 'sand', desc: 'Win: target −4 all rolls, 2 Rounds.' },
  trick_cloak:{ name: 'Dirty Trick: cloak play', grade: 'Basic', kind: 'attack', contest: 'trick', trick: 'cloak', desc: 'Win: their next attack loses AP; by 5+: Disarm Contest at +4.' },
  trick_low: { name: 'Dirty Trick: the low blow', grade: 'Basic', kind: 'attack', contest: 'trick', trick: 'low', needBands: ['Close','Bound'], desc: 'Win: Pain check TN 15 or lose next action; 1 Daze.' },
  trick_blood:{ name: 'Dirty Trick: handful of blood', grade: 'Basic', kind: 'attack', contest: 'trick', trick: 'sand', needBlood: 2, desc: 'Your own blood as sand. Filthy. Attested.' },
};

// Signature techniques. impl: 'auto' = engine applies mods; 'declare' = selectable maneuver; 'note' = GM adjudicates (shows reminder + optional one-click ledger line).
const SCHOOLS = {
  stmark: { name: 'Brotherhood of Saint Mark', region: 'Holy Roman Empire', obscurity: 2, core: ['great','sidearm'], siblings: ['flower'],
    wards: ['Vom Tag (+1 attack from high)', 'Pflug (+1 vs thrust)', 'Ochs (+1 thrust attacks)', 'Alber (+1 to invite-counters)'],
    code: 'Guild loyalty; defend the art’s honor; stand as champion when hired; the secrets stay inside. Grit for upholding a prize or the guild’s name.',
    techniques: [
      { id: 'schielhau', name: 'Schielhau', grade: 'Basic', impl: 'auto', desc: '+2 Parry vs thrusts; earned Riposte vs a thrust at +4.' },
      { id: 'zwerchhau', name: 'Zwerchhau', grade: 'Journeyman', impl: 'declare', kind: 'attack', atkMod: 2, vorOnGraze: true, desc: '+2 attack vs a foe in/from a high ward; lands Graze+: seize the Vor.' },
      { id: 'zornhau', name: 'Zornhau-Ort', grade: 'Journeyman', impl: 'declare', kind: 'attack', contest: 'zornhau', desc: 'From the Nach vs a committed attack: Attack-Craft Contest. Win: thrust lands + Vor. Lose: his blow meets your Guard with no GP.' },
      { id: 'winden', name: 'Winden am Schwert', grade: 'Master', impl: 'auto', desc: 'Bind & Wind at +2; a win lands a Bite-bracket thrust, or a Graze plus the Vor.' } ] },
  flower: { name: 'Order of the Flower', region: 'Northern Italy', obscurity: 2, core: ['great','grappling'], siblings: ['stmark'],
    wards: ['Posta Longa (+1 probes/feints)', 'Dente di Zenghiaro (+1 rising counters)', 'Posta di Donna (+1 first strike)', 'Porta di Ferro (+1 low-line guard)'],
    code: 'Serve the patron faithfully; keep the art from the unworthy; all weapons one art; courage in the lists. Grit for fighting on after a wound for the contract’s sake.',
    techniques: [
      { id: 'villano', name: 'Colpo di Villano', grade: 'Basic', impl: 'auto', desc: 'Parry vs stronger foe’s Strike/All-Out: +2 Guard; win 5+: Riposte +2 damage.' },
      { id: 'puntafalsa', name: 'Punta Falsa', grade: 'Journeyman', impl: 'declare', kind: 'attack', contest: 'feint', feintMod: 2, desc: 'Feint at +2 if this foe has already Defended you once this fight.' },
      { id: 'ligadura', name: 'Ligadura Mezana', grade: 'Journeyman', impl: 'note', desc: 'Close/Bound, after winning a Wrestle/grapple by 3+: arm locked — CRD TN 15 or he drops the weapon; you climb a rung.' },
      { id: 'stretto', name: 'Entrare in Stretto', grade: 'Master', impl: 'note', desc: 'On any Defended at Sword band: free Grapple Entry Contest at +2 — the crossing is the door.' } ] },
  walpurgis: { name: 'Walpurgis Cloister', region: 'Franconia', obscurity: 3, core: ['sidearm','shield'], siblings: ['stmark'],
    wards: ['Halpschilt (+1 Block)', 'Underarm (+1 invite plays)', 'Priest’s Second Ward (+1 thrusts)', 'Krucke (+1 vs high cuts)'],
    code: 'Defend pilgrims and the weak; discretion — the art under the habit; no dueling for coin; mercy where it can be afforded. Grit for protecting the defenseless.',
    techniques: [
      { id: 'halpschilt', name: 'Halpschilt Entry', grade: 'Basic', impl: 'auto', desc: '+2 Block; win Guard by 5+: free buckler strike (3B, Daze).' },
      { id: 'obsessio', name: 'Obsessio', grade: 'Journeyman', impl: 'declare', kind: 'attack', contest: 'obsessio', desc: 'Vs a foe in a named ward: Attack-Craft Contest. Win: he downgrades to Guarded Attack or −2. Lose: −2 your Guard.' },
      { id: 'stichslac', name: 'Stichslac', grade: 'Journeyman', impl: 'auto', desc: 'After a Defended between you: attack +2 and his Parry −2 (Block/Void unaffected).' },
      { id: 'priestcounter', name: 'The Priest’s Counter', grade: 'Master', impl: 'auto', desc: 'Vs a style you have Read (Practiced+): +2 Guard vs named ward; Riposte on win by 3+.' } ] },
  masters: { name: 'Company of Masters', region: 'London', obscurity: 1, core: ['sidearm','staff'], siblings: ['walpurgis'],
    wards: ['Open Fight (+1 attack)', 'Guardant (+1 Guard)', 'Variable (+1 Feints)', 'Close Fight (+1 at Close)'],
    code: 'The honest blow; play the prize in public; defend the realm; scorn imported flourish. Grit for winning openly before witnesses.',
    techniques: [
      { id: 'truetime', name: 'The True Time', grade: 'Basic', impl: 'auto', desc: '+2 attack vs any foe who changed measure, Rushed, or Charged this Exchange.' },
      { id: 'governors', name: 'The Governors’ Ward', grade: 'Journeyman', impl: 'auto', desc: '+2 to measure Contests; a Press never costs you Guard while ground remains.' },
      { id: 'slipstrike', name: 'Slip and Strike', grade: 'Journeyman', impl: 'auto', desc: '+2 Void; Void win by 5+: Riposte at +4.' },
      { id: 'crossblow', name: 'Cross the Blow', grade: 'Master', impl: 'declare', kind: 'attack', simul: true, desc: 'Stop Hit; vs All-Out or Charge you take no −2 Guard.' } ] },
  citadel: { name: 'Furusiyya of the Citadel', region: 'Mamluk Cairo', obscurity: 2, core: ['spear','bows'], siblings: ['granada','longwind'],
    wards: ['Lance Couched (+1 Charge)', 'Sabre High (+1 mounted cuts)', 'Bow Drawn (+1 Aim)', 'Maydan Seat (+1 Riding checks)'],
    code: 'Loyalty to sultan and ustadh; perfection of practice; protect your barracks brothers; disdain nothing but sloppiness. Grit for flawless execution under the eyes of peers.',
    techniques: [
      { id: 'maydan', name: 'The Maydan Rotation', grade: 'Basic', impl: 'auto', desc: 'Weapon swaps are free; regain the +1 Speed onset line after a swap.' },
      { id: 'tibaq', name: 'Tibaq Lance Play', grade: 'Journeyman', impl: 'auto', desc: 'Mounted Charge: break through automatically after the attack; −2 to hit you as you pass.' },
      { id: 'qighaj', name: 'The Qighaj Shot', grade: 'Journeyman', impl: 'auto', desc: 'Mounted Loose penalties reduced by 2; Riding gate TN 12.' },
      { id: 'sabrerein', name: 'Sabre and Rein', grade: 'Master', impl: 'auto', desc: 'Mounted: once per Round, Riposte on Guard win by 3+; horse +2 Nerve.' } ] },
  ninealleys: { name: 'Futuwwa of the Nine Alleys', region: 'Baghdad / Damascus', obscurity: 4, core: ['daggers','brawling'], siblings: ['alamut'],
    wards: ['Sash Loose (+1 tricks)', 'Knife Low (+1 first strike at Close)', 'Wall-Back (+1 Guard, flank denied)', 'Open Palm (+1 Feints — where is the knife?)'],
    code: 'Protect the quarter’s weak; hospitality is absolute; never betray a brother; tricks against the honorless are lawful. Grit for shielding the quarter at your own cost.',
    techniques: [
      { id: 'sash', name: 'The Sash', grade: 'Basic', impl: 'auto', desc: 'Cloak-play tricks at +2 with the sash; it is always on you.' },
      { id: 'crowdcraft', name: 'Crowd-Craft', grade: 'Journeyman', impl: 'auto', desc: 'Crowd penalties don’t apply; +2 stacking Contests and crowd Stealth.' },
      { id: 'secondknife', name: 'The Second Knife', grade: 'Journeyman', impl: 'declare', kind: 'attack', secondknife: true, desc: 'Concealed blade’s first appearance: foe −4 Guard, your attack +2.' },
      { id: 'brotherjudgment', name: 'The Brother’s Judgment', grade: 'Master', impl: 'auto', desc: 'Intimidate deals 2 Stress (3 on win by 5+); may ride on a Bite+ hit.' } ] },
  alamut: { name: 'Shadow of Alamut', region: 'Nizari fortresses', obscurity: 5, core: ['daggers','stealth'], siblings: ['ninealleys'],
    wards: ['The Pilgrim (+1 Stealth)', 'The Servant (+1 Preparation plays)', 'The Drawn Blade (+1 first attack)', 'The Stone Face (+1 vs Intimidate)'],
    code: 'The mission above life; no flight once committed; the dagger only for the named; restraint toward all others. Grit for holding restraint when provoked.',
    techniques: [
      { id: 'longwatch', name: 'The Long Watch', grade: 'Basic', impl: 'auto', desc: 'After observing a scene: first Reading +4; first ambush attack +2.' },
      { id: 'guestknife', name: 'The Guest’s Knife', grade: 'Journeyman', impl: 'auto', desc: '+2 Stealth concealed; opening blow vs Unready +4; Called Shot penalty eased 2.' },
      { id: 'drawnface', name: 'The Drawn Face', grade: 'Journeyman', impl: 'auto', desc: 'ER one grade higher for Gray caps; once per fight ignore one Stress trigger.' },
      { id: 'namedtarget', name: 'The Named Target', grade: 'Master', impl: 'declare', kind: 'other', named: true, desc: 'Vs the named foe: +2 attack, +2 Reading, +1 Stress on Intimidate; −2 attack vs all others.' } ] },
  granada: { name: 'Riders of Granada', region: 'al-Andalus', obscurity: 3, core: ['thrown','riding'], siblings: ['citadel','longwind'],
    wards: ['Jineta Seat (+1 mounted Balance)', 'Adarga Up (+1 vs missiles)', 'Javelin Poised (+1 thrown)', 'The Salute (+1 first Exchange, duels)'],
    code: 'Gallantry to worthy foes; protect the raid’s weakest; the yielded are sacred; make the deed worth a poem. Grit for mercy accepted and honor kept.',
    techniques: [
      { id: 'jinetaseat', name: 'Jineta Seat', grade: 'Basic', impl: 'auto', desc: 'Throw from the saddle at any pace, no gate check; +2 Balance when the horse fails.' },
      { id: 'tornafuye', name: 'Torna-Fuye', grade: 'Journeyman', impl: 'declare', kind: 'move', dir: 1, tornafuye: true, desc: 'Feigned flight, no Reputation price; pursuer reads at −4; on the turn: +4 attack, pursuer counts Rushed.' },
      { id: 'javelinrain', name: 'The Javelin Rain', grade: 'Journeyman', impl: 'declare', kind: 'attack', doubleThrow: true, desc: 'Two javelins in one Exchange at −2 each, at Long.' },
      { id: 'gatemercy', name: 'The Gate of Mercy', grade: 'Master', impl: 'declare', kind: 'other', contest: 'intimidate', mercy: true, desc: 'Offer of quarter to the Winded/bleeding: 2 Stress; drives to Gray/Black → they yield. +1 Grit if accepted.' } ] },
  longwind: { name: 'Banner of the Long Wind', region: 'Mongol steppe', obscurity: 3, core: ['bows','riding'], siblings: ['citadel','strength'],
    wards: ['Bow Bench (+1 mounted Loose)', 'Wolf Watch (+1 Battle-Reading)', 'Herd Spacing (+1 Break Measure)', 'Bokh Stance (+1 grapple)'],
    code: 'Obedience to the banner; all spoils shared; never abandon the fallen’s body; endure without complaint. Grit for endurance that saves the troop.',
    techniques: [
      { id: 'partingshot', name: 'Parting Shot', grade: 'Basic', impl: 'auto', desc: 'Loose while Breaking Measure at no maneuver penalty (pace lines still apply).' },
      { id: 'wolfcircle', name: 'The Wolf’s Circle', grade: 'Journeyman', impl: 'auto', desc: '+2 mounted Break Measure; +2 bow attacks vs foes who Rushed/Charged this Round.' },
      { id: 'feignedsteppe', name: 'The Feigned Steppe', grade: 'Journeyman', impl: 'note', desc: 'Formation feint: Command+CUN Adj vs leader’s BTL+DSC Adj; win: pursuers lose adjacency 3 Rounds, count Rushed on the turn.' },
      { id: 'bokhroot', name: 'Bokh Root', grade: 'Master', impl: 'auto', desc: '+2 grapple Contests and knockdown checks; sloppy Grapple Entry (win <3) is counter-thrown.' } ] },
  strength: { name: 'House of Strength', region: 'Persia', obscurity: 3, core: ['grappling','hafted'], siblings: ['longwind','ninealleys'],
    wards: ['The Root (+1 vs knockdown)', 'Meel Guard (+1 Beats)', 'Low Grip (+1 grapple entries)', 'The Bow of Prayer (+1 Stress recovery)'],
    code: 'Javanmardi: humility; protect the weak; forgive the defeated; strength in service. Grit for victory without a wound dealt.',
    techniques: [
      { id: 'meelswing', name: 'The Meel Swing', grade: 'Basic', impl: 'auto', desc: '+2 Beat with hafted weapons; Beat win by 5+ adds 1 Daze.' },
      { id: 'koshtientry', name: 'Koshti Entry', grade: 'Journeyman', impl: 'auto', desc: '+2 Grapple Entry; win by 5+: start at Dominant Tie.' },
      { id: 'pahlavanlift', name: 'The Pahlavan’s Lift', grade: 'Journeyman', impl: 'auto', desc: 'Throws deal 5B+STR Adj; +2 vs knockdown, Hook, Trip.' },
      { id: 'graciouspin', name: 'The Gracious Pin', grade: 'Master', impl: 'auto', desc: '+2 to reach Pinned; Pinned foe offered mercy: Nerve TN 10+PRS Adj or yield. +1 Grit if accepted.' } ] },
  winter: { name: 'The Winter Guard', region: 'Byzantium (Norse-Rus)', obscurity: 2, core: ['polearms','shield'], siblings: ['masters'],
    wards: ['Shield Forward (+1 Block)', 'Axe High (+1 first blow)', 'Wall Brother (+1 adjacency)', 'Oath Stance (+1 vs Intimidate)'],
    code: 'Oath to the ring-giver unto death; never step back in holmgang; avenge shield-brothers; swear aloud. Grit for holding the oath at cost.',
    techniques: [
      { id: 'skjaldborg', name: 'Skjaldborg', grade: 'Basic', impl: 'auto', desc: '+1 Guard per adjacent sworn brother in the wall (max +3).' },
      { id: 'owedblow', name: 'The Owed Blow', grade: 'Journeyman', impl: 'auto', desc: 'Full Guard last Exchange + Block held: first attack this Exchange +4.' },
      { id: 'axewarden', name: 'Axe-Warden', grade: 'Journeyman', impl: 'auto', desc: 'Hook +2; Beat Cleaves a shield on win by 3+.' },
      { id: 'tamedberserk', name: 'The Tamed Berserk', grade: 'Master', impl: 'auto', desc: 'In Black: always Frenzy, and keep full CP (all to Attack).' } ] },
  crosswise: { name: 'The Crosswise Blades', region: 'Khevsureti, Georgia', obscurity: 5, core: ['sidearm','shield'], siblings: ['winter'],
    wards: ['Crossed Arms (+1 Parry)', 'Rim Forward (+1 buckler answers)', 'Scree Stance (+1 footing)', 'Kin’s Measure (+1 vs known foes)'],
    code: 'Dueling etiquette is law; never kill in the kin-ring; hospitality absolute; first blood where first blood serves. Grit for winning without killing.',
    techniques: [
      { id: 'firstblood', name: 'The First-Blood Touch', grade: 'Basic', impl: 'declare', kind: 'attack', atkMod: 2, capGraze: true, desc: 'Declare: the blow counts as a Graze however well it lands; +2 attack.' },
      { id: 'mountainstep', name: 'Mountain Step', grade: 'Journeyman', impl: 'auto', desc: 'Ignore Slick; Treacherous counts −2; +2 Balance on slopes and stone.' },
      { id: 'ringingward', name: 'The Ringing Ward', grade: 'Journeyman', impl: 'auto', desc: '+2 Block vs cuts at Sword; Block win 5+: free rim strike (3B, Daze).' },
      { id: 'bloodprice', name: 'The Blood-Price Reckoning', grade: 'Master', impl: 'auto', desc: 'Formal duel: +2 Reading; each declared Graze inflicts 1 Stress; foe breaks etiquette: +2 attack thereafter.' } ] },
};

const BACKGROUNDS = {
  levy:     { name: 'Farm Levy', attrs: { END:5, STR:5 }, skills: { spear:10, staff:10 }, er: 10, schooling: 'Drilled' },
  guild:    { name: 'Guild Apprentice', attrs: { CRD:5, DSC:5 }, skills: {}, coreBonus: 10, er: 5, schooling: 'Schooled' },
  noble:    { name: 'Noble Page', attrs: { PRS:5, BAL:5 }, skills: { riding:15, sidearm:10 }, er: 10, schooling: 'Schooled' },
  cityrat:  { name: 'City Rat', attrs: { QCK:5, CUN:5 }, skills: { daggers:10, brawling:10, stealth:10 }, er: 25, schooling: 'Untrained' },
  steppe:   { name: 'Steppe-Born', attrs: { END:5, BAL:5 }, skills: { bows:15, riding:15 }, er: 15, schooling: 'Drilled' },
  follower: { name: 'Camp Follower', attrs: { PER:5, WIL:5 }, skills: { chirurgy:15, brawling:5 }, er: 20, schooling: 'Untrained' },
  temple:   { name: 'Temple Ward', attrs: { DSC:5, BTL:5 }, skills: { staff:10 }, coreBonus: 10, er: 0, schooling: 'Schooled' },
  outlaw:   { name: 'Outlaw', attrs: { NRV:5, CUN:5 }, skills: { stealth:10 }, anyWeapon: 10, er: 30, schooling: 'Drilled' },
};

const SCHOOLING = ['Untrained','Drilled','Schooled','Journeyman','Master','Grandmaster'];
const TECH_SLOTS = { Untrained:0, Drilled:0, Schooled:2, Journeyman:6, Master:9, Grandmaster:12 };
const ER_GRADES = [
  { min: 0,  name: 'Green',    soak: 0, grayCap: 30 },
  { min: 20, name: 'Tested',   soak: 1, grayCap: 45 },
  { min: 40, name: 'Blooded',  soak: 1, grayCap: 60 },
  { min: 60, name: 'Seasoned', soak: 2, grayCap: 75 },
  { min: 80, name: 'Iron',     soak: 3, grayCap: 999 },
];

const MOOK_TEMPLATES = {
  tough:    { name: 'Tavern Tough', threat: 6, guard: 12, doom: 2, nerve: 40, weapon: 'stool', wname: 'club (4B)', dmg: 4, dtype: 'B' },
  footpad:  { name: 'Footpad', threat: 8, guard: 13, doom: 2, nerve: 35, weapon: 'knife', wname: 'knife (3T)', dmg: 3, dtype: 'T', note: 'flees at first Doom box' },
  levyman:  { name: 'Levy Spearman', threat: 7, guard: 13, guardShield: 15, doom: 2, nerve: 40, weapon: 'spear', wname: 'spear (5T)', dmg: 5, dtype: 'T' },
  garrison: { name: 'Garrison Soldier', threat: 9, guard: 15, doom: 3, nerve: 50, weapon: 'arming', wname: 'sword (5C)', dmg: 5, dtype: 'C' },
  rider:    { name: 'Steppe Rider', threat: 9, guard: 14, doom: 2, nerve: 55, weapon: 'compbow', wname: 'bow (5T) / sabre (6C)', dmg: 5, dtype: 'T', mounted: true, melee: { weapon: 'sabre', dmg: 6, dtype: 'C' } },
  bravo:    { name: 'Guild Bravo', threat: 10, guard: 15, doom: 2, nerve: 50, weapon: 'sabre', wname: 'sabre (6C)', dmg: 6, dtype: 'C' },
};

// Chapter 10 — creatures that fight with natural weapons. Full combatants (16 attrs), plus traits.
const MONSTERS = {
  wolf: { name: 'Wolf', epithet: 'the grey judge of winters',
    attrs: { STR:50,END:70,TGH:50,FRM:30,QCK:75,RFX:75,CRD:40,BAL:70,PER:80,BTL:50,CUN:55,DSC:30,NRV:40,WIL:40,AGG:60,PRS:40 },
    skills: { brawling:55, footwork:60, grappling:45, stealth:55 }, weapons: ['bite'], armor: 'fur',
    traits: ['pack'], er: 50, temperament: 'flight', notes: 'Circles to flanks; presses the Winded; leaves after two wounds.' },
  boar: { name: 'Boar', epithet: 'the reason the spear has a crossbar',
    attrs: { STR:70,END:75,TGH:75,FRM:55,QCK:60,RFX:55,CRD:30,BAL:55,PER:60,BTL:35,CUN:30,DSC:25,NRV:65,WIL:70,AGG:80,PRS:55 },
    skills: { brawling:55, footwork:40 }, weapons: ['tusks'], armor: 'bristle',
    traits: ['frenzied','massive'], er: 55, temperament: 'frenzy', notes: 'Charges in straight lines. Brace or be opened.' },
  bear: { name: 'Brown Bear', epithet: 'the argument you lose',
    attrs: { STR:90,END:80,TGH:85,FRM:90,QCK:55,RFX:55,CRD:35,BAL:60,PER:65,BTL:40,CUN:35,DSC:30,NRV:70,WIL:65,AGG:55,PRS:80 },
    skills: { brawling:65, grappling:70, footwork:35 }, weapons: ['heavy_claws'], armor: 'thick_hide',
    traits: ['massive'], er: 60, temperament: 'flight', notes: 'Swats to knock down, then the Hug (+16 grapple with Frame).' },
  aurochs: { name: 'Aurochs Bull', epithet: 'a wall, moving',
    attrs: { STR:95,END:85,TGH:80,FRM:95,QCK:60,RFX:45,CRD:25,BAL:55,PER:55,BTL:30,CUN:20,DSC:20,NRV:55,WIL:60,AGG:70,PRS:75 },
    skills: { brawling:45, footwork:35 }, weapons: ['gore','trample'], armor: 'thick_hide',
    traits: ['massive'], er: 50, temperament: 'frenzy', notes: 'Charge, the ground, the Trample — in that order.' },
  mastiff: { name: 'War Mastiff', epithet: 'loyalty, ninety pounds of it',
    attrs: { STR:55,END:65,TGH:55,FRM:35,QCK:70,RFX:70,CRD:35,BAL:60,PER:75,BTL:45,CUN:40,DSC:55,NRV:60,WIL:60,AGG:70,PRS:50 },
    skills: { brawling:55, grappling:50, footwork:55 }, weapons: ['bite'], armor: 'padded',
    traits: ['holdfast'], er: 55, temperament: 'flight', notes: 'Bites and HOLDS the weapon arm while the handler works.' },
  leopard: { name: 'Leopard', epithet: 'the argument you never hear',
    attrs: { STR:60,END:60,TGH:50,FRM:40,QCK:90,RFX:85,CRD:45,BAL:85,PER:85,BTL:45,CUN:60,DSC:25,NRV:50,WIL:45,AGG:65,PRS:55 },
    skills: { brawling:60, footwork:70, stealth:80, grappling:50 }, weapons: ['light_claws','bite'], armor: 'fur',
    traits: [], er: 55, temperament: 'flight', notes: 'The whole fight is Round 1, from ambush. One wound and it vanishes.' },
  viper: { name: 'Steppe Viper', epithet: 'small print, sudden terms',
    attrs: { STR:15,END:40,TGH:25,FRM:5,QCK:80,RFX:85,CRD:30,BAL:50,PER:60,BTL:20,CUN:30,DSC:10,NRV:30,WIL:30,AGG:50,PRS:30 },
    skills: { brawling:55, stealth:70 }, weapons: ['venom_fangs'], armor: 'none',
    traits: ['venom','small'], er: 40, temperament: 'flight', notes: 'Wants to leave. Dangerous once, at the ankle.' },
  eagle: { name: 'Golden Eagle', epithet: "the sky's opinion of your face",
    attrs: { STR:30,END:55,TGH:30,FRM:10,QCK:85,RFX:90,CRD:50,BAL:75,PER:95,BTL:40,CUN:40,DSC:45,NRV:45,WIL:40,AGG:60,PRS:50 },
    skills: { brawling:50, footwork:75 }, weapons: ['talons'], armor: 'none',
    traits: ['eyeseeker','small'], er: 50, temperament: 'flight', notes: 'Winged (GM): swoops Far→Close as a Charge; unpursuable between passes.' },
  draugr: { name: 'Draugr', epithet: 'the tenant who will not leave the mound',
    attrs: { STR:85,END:90,TGH:85,FRM:70,QCK:40,RFX:45,CRD:45,BAL:50,PER:50,BTL:45,CUN:40,DSC:60,NRV:100,WIL:95,AGG:75,PRS:85 },
    skills: { brawling:45, grappling:65, sidearm:50 }, weapons: ['corpse_fist','arming'], armor: 'grave_flesh',
    traits: ['deathless','dread','massive'], er: 90, temperament: 'frenzy', notes: 'Grave-cold (GM): +1 Stress per Round it grapples you. Take the head.' },
  ghul: { name: 'Ghul', epithet: 'the friend you buried, smiling on the road',
    attrs: { STR:65,END:70,TGH:60,FRM:50,QCK:70,RFX:65,CRD:50,BAL:60,PER:70,BTL:50,CUN:85,DSC:40,NRV:75,WIL:60,AGG:70,PRS:70 },
    skills: { brawling:65, stealth:65, footwork:55, grappling:50 }, weapons: ['rend_claws'], armor: 'bristle',
    traits: ['dread'], er: 65, temperament: 'flight', notes: 'Shape-stolen (GM): foes start Unready unless Perception TN 18. Wounds infect at +3 TN.' },
  div: { name: 'Div', epithet: 'what Rostam fought, and you are not Rostam',
    attrs: { STR:100,END:85,TGH:90,FRM:100,QCK:45,RFX:50,CRD:35,BAL:55,PER:55,BTL:45,CUN:55,DSC:35,NRV:85,WIL:80,AGG:85,PRS:95 },
    skills: { brawling:55, grappling:60, thrown:45 }, weapons: ['giant_fist'], armor: 'div_hide',
    traits: ['dread','massive','skullringer'], er: 75, temperament: 'frenzy', notes: 'CP 4 is the seam: it cannot read a fight. Feint, void, and run its clock.' },
  zmey: { name: 'Zmey Wyrm (young)', epithet: "the river's toll-keeper",
    attrs: { STR:80,END:80,TGH:80,FRM:85,QCK:65,RFX:60,CRD:40,BAL:60,PER:70,BTL:45,CUN:60,DSC:40,NRV:80,WIL:70,AGG:75,PRS:90 },
    skills: { brawling:60, grappling:70, footwork:45 }, weapons: ['fanged_maw','tail_sweep'], armor: 'scales',
    traits: ['dread','massive'], er: 70, temperament: 'frenzy', notes: 'Coil-crush (GM): 4B/Round at Dominant Tie+. Fears fire: torch Intimidate +4.' },
};

// §1.8b — the Critical Roll (d20 + Might Adj; Might = STR Adj, +1 two-handed)
const CRIT_TIERS = [
  { max: 5,  name: 'Telling blow',   effect: '+3 damage' },
  { max: 10, name: 'Cruel blow',     effect: 'wound one level worse; +1 Blood' },
  { max: 14, name: 'Maiming blow',   effect: 'one level worse + location maim; 1 Stress' },
  { max: 18, name: 'Terrible blow',  effect: 'two levels worse + maim; 2 Stress (+1 to watching allies)' },
  { max: 99, name: 'Legendary blow', effect: 'as Terrible; head/neck/torso → Mortal, limb shattered; +1 Grit to the dealer' },
];

const TERRAIN = {
  space:   { Open: null, Confined: 2, Tight: 1, Pressed: 0 }, // value = max free Bulk (null = no cap); Bulk+1 → −4, +2 → unusable
  footing: { Dry: 0, Slick: -2, Treacherous: -4 },
  light:   { Day: 0, 'Dusk / Torch': -2, Dark: -4, Black: -8 },
  presets: {
    'Tourney list':    { space:'Open', footing:'Dry', light:'Day', note:'witnesses' },
    'Alley at night':  { space:'Tight', footing:'Slick', light:'Dark', note:'barrels, refuse' },
    'Common room':     { space:'Confined', footing:'Dry', light:'Dusk / Torch', note:'furniture, crowd' },
    'The ford':        { space:'Confined', footing:'Treacherous', light:'Day', note:'knee-deep water: Move halved' },
    'Open field':      { space:'Open', footing:'Dry', light:'Day' },
    'Stairwell':       { space:'Pressed', footing:'Dry', light:'Dusk / Torch' },
  },
};

const HIT_LOCATIONS = [
  { max: 4, name: 'Leg', note: 'Serious+: knockdown check' },
  { max: 7, name: 'Weapon arm', note: 'Serious+: drop check CRD TN 15' },
  { max: 9, name: 'Off arm / hand' },
  { max: 15, name: 'Torso' },
  { max: 17, name: 'Neck & shoulder', dmgMod: 1 },
  { max: 20, name: 'Head', dmgMod: 2, daze: true },
];

const WOUND_LEVELS = [
  { min: 1,  name: 'Scratch',  pen: 0,  blood: 1, bloodEdgedOnly: true },
  { min: 4,  name: 'Light',    pen: -1, blood: 1 },
  { min: 8,  name: 'Serious',  pen: -2, blood: 2, pain: 15 },
  { min: 12, name: 'Grievous', pen: -4, blood: 3, pain: 20, knockdown: true },
  { min: 16, name: 'Mortal',   pen: -8, blood: 4, mortal: true },
];

const MARGIN_BRACKETS = [
  { min: 15, name: 'Perfect', dmg: 8 }, { min: 8, name: 'Deep', dmg: 5 },
  { min: 3, name: 'Bite', dmg: 2 }, { min: 1, name: 'Graze', dmg: 0 },
];

const STRESS_TRIGGERS = [
  { id: 'steel', label: 'Steel drawn in earnest (first real fight: double)', stress: 1 },
  { id: 'firstwound', label: 'First wound of the fight', stress: 1 },
  { id: 'serious', label: 'Serious wound', stress: 2 },
  { id: 'grievous', label: 'Grievous wound', stress: 3 },
  { id: 'allydown', label: 'Ally down / screaming / dead beside you', stress: 2 },
  { id: 'cornered', label: 'Outnumbered and cornered', stress: 2 },
  { id: 'famed', label: 'Facing a famed killer / Presence attack', stress: 2 },
  { id: 'gore', label: 'Blood in the eyes, viscera, the smell', stress: 1 },
  { id: 'overwhelming', label: 'Overwhelming (massacre, fire, heavy horse arriving)', stress: 4, min1: true },
];

const FAMILIARITY = ['Ignorant','Acquainted','Practiced','Intimate'];
const STRESS_STATES = ['White','Yellow','Red','Gray','Black'];
const READINESS = ['Unready','Wary','Ready','Set'];

module.exports = { ATTRS, SKILLS, BANDS, GRAPPLE_RUNGS, WEAPONS, ARMOR, SHIELDS, MANEUVERS, SCHOOLS,
  BACKGROUNDS, SCHOOLING, TECH_SLOTS, ER_GRADES, MOOK_TEMPLATES, MONSTERS, CRIT_TIERS, TERRAIN,
  HIT_LOCATIONS, WOUND_LEVELS, MARGIN_BRACKETS, STRESS_TRIGGERS, FAMILIARITY, STRESS_STATES, READINESS };
