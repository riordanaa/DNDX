// CROSSING STEEL — GM console
'use strict';
if (!TOKEN || ROLE !== 'gm') location.href = '/';
let VIEW = null, TAB = 'encounter', deferred = false;
let setupNode = null, declHolderKey = null, declHolderNode = null, summaryKey = null, summaryNode = null, openDecl = null, openOverride = null;

(async () => {
  await loadContent();
  connect(v => { VIEW = v; safeRender(); });
  document.addEventListener('focusout', () => { if (deferred) { deferred = false; setTimeout(render, 60); } });
})();
function safeRender() {
  const ae = document.activeElement;
  if (ae && ['INPUT', 'TEXTAREA', 'SELECT'].includes(ae.tagName) && document.getElementById('main').contains(ae)) { deferred = true; return; }
  render();
}

function render() {
  const v = VIEW; if (!v) return;
  document.getElementById('who').textContent = v.name || '';
  const enc = v.encounter;
  const ph = document.getElementById('phase'); ph.innerHTML = '';
  if (enc) ph.append(h('span', { class: 'phase' }, `ROUND ${enc.round} — ${enc.phase.toUpperCase()}`));
  const tabs = clear(document.getElementById('tabs'));
  for (const [id, label] of [['encounter', enc ? 'The Fight' : 'Set the Field'], ['roster', 'Roster'], ['chronicle', 'Chronicle'], ['reference', 'Reference']])
    tabs.append(h('button', { class: TAB === id ? 'active' : '', onclick: () => { TAB = id; render(); } }, label));
  const main = clear(document.getElementById('main'));
  if (TAB === 'roster') return renderRoster(main, v);
  if (TAB === 'chronicle') return renderChronicle(main, v);
  if (TAB === 'reference') return renderReference(main);
  return enc ? renderFight(main, v) : renderSetup(main, v);
}

// ---------- roster ----------
function renderRoster(main, v) {
  main.append(h('div', { class: 'card' },
    h('div', { class: 'flexrow' },
      h('h2', {}, 'Fighters'),
      h('button', { class: 'primary', onclick: () => openBuilder(null, false) }, '+ Player fighter'),
      h('button', { onclick: () => openBuilder(null, true) }, '+ NPC')),
    h('table', {},
      h('tr', {}, h('th', {}, 'Name'), h('th', {}, 'Kind'), h('th', {}, 'School'), h('th', {}, 'Player'), h('th', {}, '')),
      Object.values(v.charactersFull || {}).map(ch => h('tr', {},
        h('td', {}, ch.name), h('td', {}, ch.npc ? 'NPC' : 'PC'),
        h('td', {}, ch.school ? CONTENT.SCHOOLS[ch.school].name : '—'),
        h('td', {}, ch.player || '—'),
        h('td', {},
          h('button', { class: 'mini', onclick: () => openBuilder(ch, ch.npc) }, 'Edit'),
          ' ', h('button', { class: 'mini', onclick: () => { const c = JSON.parse(JSON.stringify(ch)); delete c.id; c.name += ' (copy)'; openBuilder(c, ch.npc); } }, 'Copy'),
          ' ', h('button', { class: 'mini danger', onclick: () => { if (confirm('Delete ' + ch.name + '?')) api('/api/character/delete', { id: ch.id }); } }, '✕')))))));
  main.append(h('p', { class: 'small' }, 'Mooks (tavern toughs, footpads, levy spears…) are not built here — add them by template when you set the field.'));
}
function openBuilder(ch, npc) {
  const ed = clear(document.getElementById('editor'));
  ed.append(builder(ch, async c => { c.npc = npc; await api('/api/character', { character: c }); clear(ed); toast('Saved.'); },
    { gm: true, npc, oncancel: () => clear(ed) }));
  ed.scrollIntoView({ behavior: 'smooth' });
}

// ---------- setup ----------
function renderSetup(main, v) {
  if (setupNode) { main.append(setupNode); return; }
  const S = { participants: {}, mooks: [], monsters: [], terrain: { space: 'Open', footing: 'Dry', light: 'Day', note: '' }, startingBand: 'Long', formalDuel: false };
  const node = h('div', {});
  function paint() {
    clear(node);
    node.append(h('div', { class: 'card' },
      h('h2', {}, 'Set the field'),
      h('h3', {}, '1 · Who fights'),
      h('table', {},
        h('tr', {}, h('th', {}, 'In?'), h('th', {}, 'Fighter'), h('th', {}, 'Side'), h('th', {}, 'Readiness'), h('th', {}, 'Mounted'), h('th', {}, 'Rite said')),
        Object.values(VIEW.charactersFull || {}).map(ch => {
          const p = S.participants[ch.id] || (S.participants[ch.id] = { in: false, side: ch.npc ? 'B' : 'A', readiness: 'Ready', mounted: false, rite: false });
          return h('tr', {},
            h('td', {}, h('input', { type: 'checkbox', checked: p.in, onchange: e => p.in = e.target.checked })),
            h('td', {}, `${ch.name} ${ch.npc ? '(NPC)' : ''}`),
            h('td', {}, sel(['A', 'B', 'C', 'D'], p.side, x => p.side = x)),
            h('td', {}, sel(CONTENT.READINESS, p.readiness, x => p.readiness = x)),
            h('td', {}, h('input', { type: 'checkbox', checked: p.mounted, onchange: e => p.mounted = e.target.checked })),
            h('td', {}, h('input', { type: 'checkbox', checked: p.rite, onchange: e => p.rite = e.target.checked })));
        })),
      h('div', { class: 'flexrow', style: 'margin-top:.4rem' },
        h('b', {}, 'Mooks: '),
        S.mooks.map((m, i) => h('span', { class: 'chip' }, `${m.count}× ${CONTENT.MOOK_TEMPLATES[m.mookTemplate].name} (side ${m.side}) `,
          h('a', { href: '#', onclick: e => { e.preventDefault(); S.mooks.splice(i, 1); paint(); } }, '✕'))),
        sel(Object.keys(CONTENT.MOOK_TEMPLATES), 'tough', x => node._mt = x, k => CONTENT.MOOK_TEMPLATES[k].name),
        h('input', { type: 'number', value: 2, min: 1, max: 8, id: 'mookN' }),
        sel(['A', 'B', 'C', 'D'], 'B', x => node._ms = x),
        h('button', { class: 'mini', onclick: () => { S.mooks.push({ mookTemplate: node._mt || 'tough', count: +document.getElementById('mookN').value || 1, side: node._ms || 'B' }); paint(); } }, '+ add')),
      h('div', { class: 'flexrow', style: 'margin-top:.4rem' },
        h('b', {}, 'Beasts & monsters: '),
        S.monsters.map((m, i) => h('span', { class: 'chip' }, `${m.count}× ${CONTENT.MONSTERS[m.monsterTemplate].name} (side ${m.side}) `,
          h('a', { href: '#', onclick: e => { e.preventDefault(); S.monsters.splice(i, 1); paint(); } }, '✕'))),
        sel(Object.keys(CONTENT.MONSTERS), 'wolf', x => node._mo = x, k => CONTENT.MONSTERS[k].name),
        h('input', { type: 'number', value: 1, min: 1, max: 6, id: 'monN' }),
        sel(['A', 'B', 'C', 'D'], 'B', x => node._mos = x),
        h('button', { class: 'mini', onclick: () => { S.monsters.push({ monsterTemplate: node._mo || 'wolf', count: +document.getElementById('monN').value || 1, side: node._mos || 'B' }); paint(); } }, '+ add')),
      h('h3', {}, '2 · Where and how'),
      h('div', { class: 'flexrow' },
        h('label', {}, 'Preset '), sel(['', ...Object.keys(CONTENT.TERRAIN.presets)], '', k => { if (k) { Object.assign(S.terrain, CONTENT.TERRAIN.presets[k]); paint(); } }),
        h('label', {}, 'Space '), sel(Object.keys(CONTENT.TERRAIN.space), S.terrain.space, x => S.terrain.space = x),
        h('label', {}, 'Footing '), sel(Object.keys(CONTENT.TERRAIN.footing), S.terrain.footing, x => S.terrain.footing = x),
        h('label', {}, 'Light '), sel(Object.keys(CONTENT.TERRAIN.light), S.terrain.light, x => S.terrain.light = x),
        h('label', {}, 'Note '), h('input', { value: S.terrain.note || '', oninput: e => S.terrain.note = e.target.value, style: 'width:12rem' })),
      h('div', { class: 'flexrow', style: 'margin-top:.3rem' },
        h('label', {}, 'Starting band '), sel(CONTENT.BANDS, S.startingBand, x => S.startingBand = x),
        h('label', {}, h('input', { type: 'checkbox', checked: S.formalDuel, onchange: e => S.formalDuel = e.target.checked }), ' formal duel (etiquette in force)')),
      h('hr'),
      h('button', { class: 'primary', onclick: async () => {
        const participants = Object.entries(S.participants).filter(([, p]) => p.in).map(([characterId, p]) => ({ characterId, ...p }));
        for (const m of S.mooks) participants.push(m);
        for (const m of S.monsters) participants.push(m);
        if (!participants.length) return toast('Nobody is fighting.');
        await api('/api/encounter/start', { participants, terrain: S.terrain, startingBand: S.startingBand, formalDuel: S.formalDuel });
        setupNode = null; TAB = 'encounter';
      } }, '⚔  BEGIN THE FIGHT')));
  }
  paint();
  setupNode = node; main.append(node);
}

// ---------- the fight ----------
function renderFight(main, v) {
  const enc = v.encounter;
  const combatants = enc.combatantsFull;
  const activeOnes = combatants.filter(c => !c.downed && !c.fled && !c.yielded && !c.dead);
  const declared = activeOnes.filter(c => enc.declarations[c.id] && enc.declarations[c.id].maneuver);

  // control card
  main.append(h('div', { class: 'card tight' }, h('div', { class: 'flexrow' },
    enc.phase === 'declare' ? [
      h('span', {}, `${declared.length}/${activeOnes.length} declared`),
      h('button', { onclick: () => api('/api/npc/auto', {}) }, 'Auto-declare all NPCs & mooks'),
      h('button', { class: 'primary', onclick: () => api('/api/resolve', {}) }, '⚔ RESOLVE THE EXCHANGE')] :
      h('button', { class: 'primary', onclick: async () => {
        const ta = document.getElementById('summaryTA');
        if (ta) await api('/api/summary', { text: ta.value });
        await api('/api/publish', {}); summaryNode = null;
      } }, '📜 PUBLISH TO THE PLAYERS'),
    h('span', { class: 'spacer', style: 'flex:1' }),
    h('button', { class: 'mini', onclick: () => { const m = prompt('Secret roll: modifier?', '0'); if (m !== null) api('/api/roll', { mod: +m, label: prompt('label?') || '' }).then(r => toast(`d20 ${r.die} → total ${r.total}`)); } }, '🎲 secret roll'),
    h('button', { class: 'mini danger', onclick: () => { if (confirm('End the encounter?')) { api('/api/encounter/end', {}); setupNode = null; } } }, 'End fight'))));

  // combatant table
  const rows = [h('tr', {}, ['Side', 'Fighter', 'Init', 'Pool', 'Stamina', 'Blood', 'Stress', 'Daze', 'Grit', 'Wounds / Doom', 'State', 'Declared', ''].map(x => h('th', {}, x)))];
  for (const c of combatants) {
    const d = enc.declarations[c.id];
    rows.push(h('tr', { style: c.downed || c.fled || c.yielded ? 'opacity:.5' : '' },
      h('td', {}, c.side), h('td', {}, h('b', {}, c.name), h('div', { class: 'small' }, c.kind === 'mook' ? `${c.mook.wname} · Threat +${c.mook.threat} · Guard ${c.mook.guard}` : `${CONTENT.WEAPONS[c.weaponId] ? CONTENT.WEAPONS[c.weaponId].name : c.weaponId}${c.sheet.school ? ' · ' + CONTENT.SCHOOLS[c.sheet.school].name : ''}`)),
      h('td', {}, c.init), h('td', {}, c.kind === 'mook' ? '—' : c.cpNow),
      h('td', {}, c.kind === 'mook' ? '—' : `${c.sp}/${c.spMax} ${c.fatigue !== 'Fresh' ? c.fatigue : ''}`),
      h('td', { class: c.blood >= 4 ? 'warn' : '' }, c.kind === 'mook' ? '—' : c.blood),
      h('td', {}, c.kind === 'mook' ? '—' : [c.stress + ' ', h('b', { class: 'state-' + c.stressState }, c.stressState)]),
      h('td', {}, c.kind === 'mook' ? '—' : c.daze), h('td', {}, c.kind === 'mook' ? '—' : c.grit),
      h('td', { class: 'small' }, c.kind === 'mook' ? `Doom ${Math.max(0, c.doomLeft)}/${c.mook.doom}` : (c.wounds || []).map(w => `${w.level} (${w.loc})`).join(', ') || '—'),
      h('td', { class: 'small' }, c.downed ? (c.dying ? 'DYING' : 'down') : c.fled ? 'fled' : c.yielded ? 'yielded' : (c.prone ? 'prone ' : '') + (c.readiness !== 'Ready' ? c.readiness : '')),
      h('td', {}, d && d.maneuver ? h('span', { class: 'declared small' }, `${d.maneuver}${d.techniqueId ? '/' + d.techniqueId : ''}${d.targetId ? ' → ' + (combatants.find(x => x.id === d.targetId) || {}).name : ''} [${d.ap || 0}/${d.gp || 0}]`) : h('small', {}, '—')),
      h('td', {},
        enc.phase === 'declare' && !c.downed && !c.fled ? h('button', { class: 'mini', onclick: () => { openDecl = openDecl === c.id ? null : c.id; declHolderKey = null; render(); } }, 'declare') : null, ' ',
        enc.phase === 'declare' && c.kind !== 'pc' ? h('button', { class: 'mini', onclick: () => api('/api/npc/auto', { combatantId: c.id }) }, 'auto') : null, ' ',
        h('button', { class: 'mini', onclick: () => { openOverride = openOverride === c.id ? null : c.id; render(); } }, '±'))));
    if (openOverride === c.id) rows.push(h('tr', {}, h('td', { colspan: 13 }, overridePanel(c, enc))));
  }
  main.append(h('div', { class: 'card' }, h('h2', {}, 'The fighters'), h('div', { style: 'overflow-x:auto' }, h('table', {}, rows))));

  // GM declaration form for a combatant
  if (openDecl && enc.phase === 'declare') {
    const c = combatants.find(x => x.id === openDecl);
    if (c) {
      const key = `${enc.round}|${openDecl}`;
      if (declHolderKey !== key || !declHolderNode) {
        declHolderKey = key;
        c.sheetWeapons = c.kind === 'mook' ? [c.weaponId] : (c.sheet.weapons && c.sheet.weapons.length ? c.sheet.weapons : [c.weaponId]);
        declHolderNode = h('div', { class: 'card' }, h('h2', {}, `Declare for ${c.name}`),
          declForm(v, c, enc.combatants.map(x => ({ id: x.id, name: x.name, side: x.side, downed: x.downed, fled: x.fled, yielded: x.yielded })), enc.declarations[c.id], async d => {
            await api('/api/declare', { combatantId: c.id, decl: d }); openDecl = null; declHolderNode = null; render();
          }));
      }
      main.append(declHolderNode);
    }
  }

  // world panel: ledger lines, bands, cohesion, stress triggers
  main.append(worldPanel(enc, combatants));

  // review: summary + last round log
  if (enc.phase === 'review') {
    const key = `${enc.round}|review`;
    if (summaryKey !== key || !summaryNode) {
      summaryKey = key;
      const ta = h('textarea', { id: 'summaryTA', style: 'min-height:12rem' }); ta.value = enc.draftSummary || '';
      ta.onblur = () => api('/api/summary', { text: ta.value });
      summaryNode = h('div', { class: 'card' },
        h('h2', {}, '📜 The round summary — edit, then publish'),
        h('p', { class: 'small' }, 'This text is what the players receive. The raw dice are below; the tale is yours.'),
        ta,
        h('div', { class: 'flexrow', style: 'margin-top:.4rem' },
          h('button', { class: 'primary', onclick: async () => { await api('/api/summary', { text: ta.value }); await api('/api/publish', {}); summaryNode = null; } }, 'PUBLISH TO THE PLAYERS')));
    }
    main.append(summaryNode);
  }
  main.append(h('div', { class: 'card' }, h('h2', {}, 'The dice, unvarnished'), logView(enc.log.slice(-60))));
}

function overridePanel(c, enc) {
  const p = {};
  const num = (label, field, val) => h('label', {}, ` ${label} `, h('input', { type: 'number', value: val, oninput: e => p[field] = +e.target.value }));
  const others = enc.combatantsFull.filter(x => x.id !== c.id);
  let bandWith = others[0] ? others[0].id : null, bandVal = 'Sword', vorWith = others[0] ? others[0].id : null;
  return h('div', { class: 'card tight', style: 'background:var(--panel2)' },
    h('div', { class: 'flexrow' },
      h('b', {}, `Override ${c.name}: `),
      c.kind === 'mook' ? num('Doom', 'doomLeft', c.doomLeft) : [num('SP', 'sp', c.sp), num('Blood', 'blood', c.blood), num('Stress', 'stress', c.stress), num('Daze', 'daze', c.daze), num('Grit', 'grit', c.grit), num('Wear', 'wear', c.wear || 0)],
      h('label', {}, ' state '), sel(['', ...['White','Yellow','Red','Gray','Black']], '', x => { if (x) p.stressState = x; }),
      ['downed', 'prone', 'fled', 'yielded', 'dead'].map(f => h('label', {}, h('input', { type: 'checkbox', checked: !!c[f], onchange: e => p[f] = e.target.checked }), ' ' + f)),
      c.kind !== 'mook' ? [h('label', {}, ' weapon '), sel(c.sheet.weapons || [c.weaponId], c.weaponId, x => p.weaponId = x, k => CONTENT.WEAPONS[k] ? CONTENT.WEAPONS[k].name : k)] : null,
      h('button', { class: 'mini primary', onclick: () => { api('/api/override', { combatantId: c.id, patch: p }); openOverride = null; } }, 'Apply')),
    c.kind !== 'mook' && (c.wounds || []).length ? h('div', { class: 'flexrow small' }, 'Wounds: ', c.wounds.map((w, i) => h('span', { class: 'chip' }, `${w.level} ${w.loc} `, h('a', { href: '#', onclick: e => { e.preventDefault(); api('/api/override', { combatantId: c.id, patch: { removeWound: i } }); } }, '✕')))) : null,
    h('div', { class: 'flexrow', style: 'margin-top:.3rem' },
      h('small', {}, 'Band vs '), sel(others.map(o => o.id), bandWith, x => bandWith = x, id => (others.find(o => o.id === id) || {}).name),
      sel(CONTENT.BANDS, bandVal, x => bandVal = x),
      h('button', { class: 'mini', onclick: () => api('/api/override', { combatantId: c.id, band: { withId: bandWith, band: bandVal } }) }, 'set band'),
      h('button', { class: 'mini', onclick: () => api('/api/override', { combatantId: c.id, vor: { withId: vorWith = bandWith, holder: c.id } }) }, `give ${c.name} the Vor`),
      h('small', {}, ' Stress trigger: '), sel(CONTENT.STRESS_TRIGGERS.map(t => t.id), 'gore', x => p._trig = x, id => CONTENT.STRESS_TRIGGERS.find(t => t.id === id).label),
      h('button', { class: 'mini', onclick: () => api('/api/stress', { combatantId: c.id, triggerId: p._trig || 'gore' }) }, 'apply')));
}

function worldPanel(enc, combatants) {
  let lineLabel = '', lineVal = -2, lineSide = '';
  const sides = [...new Set(combatants.map(c => c.side))];
  let cohSide = sides.find(s => combatants.some(c => c.side === s && c.kind === 'mook')) || sides[0], cohTrig = 'first';
  return h('div', { class: 'card tight' },
    h('h3', {}, `The world: ${enc.terrain.space}, ${enc.terrain.footing}, ${enc.terrain.light}${enc.terrain.note ? ' — ' + enc.terrain.note : ''} · start band ${enc.startingBand}${enc.formalDuel ? ' · formal duel' : ''}`),
    h('div', { class: 'flexrow' },
      h('b', { class: 'small' }, 'Ledger lines:'),
      (enc.customLines || []).map((l, i) => h('span', { class: 'chip' }, `${l.label} ${l.val > 0 ? '+' : ''}${l.val}${l.side ? ' (side ' + l.side + ')' : ''} `,
        h('a', { href: '#', onclick: e => { e.preventDefault(); api('/api/ledgerline', { remove: i }); } }, '✕'))),
      h('input', { placeholder: 'e.g. rain begins', style: 'width:10rem', oninput: e => lineLabel = e.target.value }),
      h('input', { type: 'number', value: -2, oninput: e => lineVal = +e.target.value }),
      sel(['', ...sides], '', x => lineSide = x, s => s ? 'side ' + s : 'everyone'),
      h('button', { class: 'mini', onclick: () => { if (lineLabel) api('/api/ledgerline', { label: lineLabel, val: lineVal, side: lineSide || null }); } }, '+ line')),
    h('div', { class: 'flexrow', style: 'margin-top:.3rem' },
      h('b', { class: 'small' }, 'Squad cohesion:'),
      sel(sides, cohSide, x => cohSide = x, s => 'side ' + s),
      sel(['first', 'leader', 'half', 'horse'], cohTrig, x => cohTrig = x, k => ({ first: 'first man down (TN 12)', leader: 'leader down (TN 15)', half: 'half down (TN 18)', horse: 'horse/fire (TN 15)' })[k]),
      h('button', { class: 'mini', onclick: () => api('/api/cohesion', { side: cohSide, trigger: cohTrig }).then(r => toast(r.text)) }, 'check')));
}

// ---------- chronicle & reference ----------
function renderChronicle(main, v) {
  const enc = v.encounter;
  main.append(h('div', { class: 'card' }, h('h2', {}, 'Published summaries'),
    enc && enc.published.length ? enc.published.map(p => h('div', { class: 'summary' }, h('div', { class: 'rd' }, `Round ${p.round}`), '\n' + p.text)) : h('small', {}, 'Nothing published yet.')));
  if (enc) main.append(h('div', { class: 'card' }, h('h2', {}, 'Full log'), logView(enc.log)));
}
function renderReference(main) {
  const C = CONTENT;
  main.append(
    h('div', { class: 'card' }, h('h2', {}, 'Weapons'), h('div', { style: 'overflow-x:auto' }, h('table', {},
      h('tr', {}, ['Weapon', 'Dmg', 'Spd', 'Bands', 'Bulk', 'Hands', 'Notes'].map(x => h('th', {}, x)),),
      Object.values(C.WEAPONS).map(w => h('tr', {},
        h('td', {}, w.name), h('td', {}, w.modes.map(m => `${m.dmg}${m.type}${m.ap ? ' AP' + m.ap : ''}`).join(' / ')),
        h('td', {}, w.spd), h('td', {}, w.bands.join(', ')), h('td', {}, w.bulk), h('td', {}, w.hands),
        h('td', { class: 'small' }, [(w.tags || []).join(', '), w.note].filter(Boolean).join(' — '))))))),
    h('div', { class: 'card' }, h('h2', {}, 'Armor & shields'), h('table', {},
      h('tr', {}, ['Armor', 'Cut/Thrust/Blunt', 'Burden'].map(x => h('th', {}, x))),
      Object.values(C.ARMOR).map(a => h('tr', {}, h('td', {}, a.name), h('td', {}, `${a.soak.C}/${a.soak.T}/${a.soak.B}`), h('td', {}, a.burden))),
      Object.values(C.SHIELDS).filter(s => s.block).map(s => h('tr', {}, h('td', {}, s.name), h('td', {}, `Block +${s.block}`), h('td', { class: 'small' }, s.note || ''))))),
    h('div', { class: 'card' }, h('h2', {}, 'Maneuvers'), h('table', {},
      h('tr', {}, ['Maneuver', 'Grade', 'Effect'].map(x => h('th', {}, x))),
      Object.values(C.MANEUVERS).map(m => h('tr', {}, h('td', {}, m.name), h('td', {}, m.grade), h('td', { class: 'small' }, m.desc))))),
    h('div', { class: 'card' }, h('h2', {}, 'Criticals (§1.8b)'),
      h('p', { class: 'small' }, 'Natural 20 always (and always at least touches); 19 at Might +1; 18 at Might +3. Might = STR Adj, +1 two-handed. Crit roll: d20 + Might.'),
      h('table', {}, C.CRIT_TIERS.map(t => h('tr', {}, h('td', {}, `≤ ${t.max === 99 ? '∞' : t.max}`), h('td', {}, t.name), h('td', { class: 'small' }, t.effect))))),
    h('div', { class: 'card' }, h('h2', {}, 'The Bestiary'),
      Object.entries(C.MONSTERS).map(([id, m]) => h('details', {},
        h('summary', {}, h('b', {}, m.name), ' — ', m.epithet),
        h('p', { class: 'small' }, C.ATTRS.map(a => `${a.id} ${m.attrs[a.id]}`).join(' · ')),
        h('p', { class: 'small' }, `Arms: ${m.weapons.map(w => C.WEAPONS[w].name).join(', ')} · Hide: ${C.ARMOR[m.armor].name} (${C.ARMOR[m.armor].soak.C}/${C.ARMOR[m.armor].soak.T}/${C.ARMOR[m.armor].soak.B}) · Traits: ${m.traits.join(', ') || '—'} · ER ${m.er}`),
        h('p', { class: 'small' }, m.notes)))),
    h('div', { class: 'card' }, h('h2', {}, 'The Twelve Schools'),
      Object.entries(C.SCHOOLS).map(([id, s]) => h('details', {},
        h('summary', {}, h('b', {}, s.name), ` — ${s.region} · Obscurity ${s.obscurity}`),
        h('p', { class: 'small' }, `Core: ${s.core.map(k => C.SKILLS[k].name).join(', ')} · Siblings: ${(s.siblings || []).map(x => C.SCHOOLS[x].name).join(', ') || '—'}`),
        h('p', { class: 'small' }, 'Code: ' + s.code),
        h('p', { class: 'small' }, 'Wards: ' + s.wards.join(' · ')),
        h('table', {}, s.techniques.map(t => h('tr', {}, h('td', {}, t.name), h('td', {}, t.grade), h('td', { class: 'small' }, t.desc))))))));
}
