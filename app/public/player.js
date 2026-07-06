// CROSSING STEEL — player view
'use strict';
if (!TOKEN || ROLE !== 'player') location.href = '/';
let VIEW = null, formKey = null, declFormNode = null, deferred = false;

(async () => {
  await loadContent();
  connect(v => { VIEW = v; safeRender(); });
  document.addEventListener('focusout', () => { if (deferred) { deferred = false; setTimeout(render, 60); } });
})();
// don't repaint under the player's fingers — wait for them to leave the field
function safeRender() {
  const ae = document.activeElement;
  if (ae && ['INPUT', 'TEXTAREA', 'SELECT'].includes(ae.tagName) && document.getElementById('main').contains(ae)) { deferred = true; return; }
  render();
}

function render() {
  const v = VIEW; if (!v) return;
  document.getElementById('who').textContent = v.name + (v.ownCharacter ? ` — playing ${v.ownCharacter.name}` : '');
  const enc = v.encounter;
  document.getElementById('phase').innerHTML = '';
  if (enc) document.getElementById('phase').append(h('span', { class: 'phase' }, `ROUND ${enc.round} — ${enc.phase === 'declare' ? 'DECLARE' : enc.phase === 'review' ? 'THE GM WEIGHS THE EXCHANGE' : enc.phase.toUpperCase()}`));

  const main = clear(document.getElementById('main'));
  if (!enc || !enc.me) {
    main.append(h('div', { class: 'card' },
      h('h2', {}, enc ? 'The fight rages — you are not in it' : 'No fight at the table'),
      h('p', { class: 'small' }, enc ? 'Watch the chronicle below.' : 'The Game Master sets the field. Review or edit your fighter while you wait.')));
    if (v.ownCharacter) main.append(sheetCard(v.ownCharacter), h('button', { onclick: () => openEditor(v.ownCharacter) }, 'Edit my fighter'));
    if (enc) main.append(fieldCard(enc), chronicleCard(enc));
    return;
  }
  const me = enc.me;
  me.sheetWeapons = (me.sheet.weapons && me.sheet.weapons.length ? me.sheet.weapons : [me.weaponId]);
  main.append(h('div', { class: 'cols' },
    h('div', {}, myCard(me, enc), actionsCard(me, enc)),
    h('div', {}, fieldCard(enc), declareCard(me, enc), chronicleCard(enc))));
}

function myCard(me, enc) {
  const d = me.derived;
  const stressMax = me.derived.blackAt + 2;
  return h('div', { class: 'card' },
    h('h2', {}, me.name),
    h('div', { class: 'flexrow' },
      h('span', { class: 'chip gold' }, me.sheet.school ? CONTENT.SCHOOLS[me.sheet.school].name : 'no school'),
      h('span', { class: 'chip' }, me.sheet.schooling), h('span', { class: 'chip' }, `ER ${me.sheet.er} (${d.erGrade})`),
      h('span', { class: 'chip ' + (me.stressState === 'Gray' || me.stressState === 'Black' ? 'red' : '') }, ['Composure: ', h('b', { class: 'state-' + me.stressState }, me.stressState)])),
    meter('sp', me.sp, me.spMax, `Stamina — ${me.fatigue}`),
    meter('stress', me.stress, stressMax, `Stress (Gray at ${d.grayAt}, Black at ${d.blackAt})`),
    h('div', { class: 'flexrow', style: 'margin:.3rem 0' },
      h('span', {}, 'Blood: ', h('b', { class: me.blood >= 4 ? 'warn' : '' }, me.blood)),
      h('span', {}, 'Daze: ', h('b', {}, me.daze)),
      h('span', {}, 'Grit: ', gritPips(me.grit)),
      h('span', {}, 'Pool now: ', h('b', {}, me.cpNow))),
    me.grayCapActive ? h('p', { class: 'warn small' }, `CONDITION ${me.stressState.toUpperCase()}: your skills are capped at ${d.grayCap} — your training is worth what your experience left of it.`) : null,
    me.wounds.length ? h('div', {}, h('h3', {}, 'Wounds'), me.wounds.map(w => h('div', { class: 'small' }, `• ${w.level}, ${w.loc} (${w.pen} all rolls, Blood ${w.blood})`))) : null,
    h('details', {}, h('summary', {}, 'Sheet'),
      h('div', { class: 'grid2', style: 'margin-top:.3rem' }, CONTENT.ATTRS.map(a =>
        h('div', { class: 'attr' }, h('span', {}, a.name), h('b', {}, `${me.sheet.attrs[a.id]} (+${bonus(me.sheet.attrs[a.id])})`)))),
      h('h3', {}, 'Skills'),
      h('div', { class: 'grid2' }, Object.entries(me.sheet.skills || {}).map(([id, s]) =>
        h('div', { class: 'attr' }, h('span', {}, CONTENT.SKILLS[id].name), h('b', {}, s)))),
      h('h3', {}, 'Techniques'),
      h('div', {}, (me.sheet.techniques || []).map(id => { const t = techOf(id); return t ? h('span', { class: 'chip gold', title: t.desc }, t.name) : null; })),
      h('p', { class: 'small' }, `Armor: ${CONTENT.ARMOR[me.sheet.armor || 'none'].name} · Shield: ${CONTENT.SHIELDS[me.sheet.shield || 'none'].name}`)));
}
function techOf(id) { for (const s of Object.values(CONTENT.SCHOOLS)) for (const t of s.techniques) if (t.id === id) return t; return null; }

function actionsCard(me, enc) {
  const foes = enc.combatants.filter(c => c.side !== me.side && !c.downed && !c.fled && !c.yielded);
  let readTarget = foes[0] ? foes[0].id : null;
  return h('div', { class: 'card tight' },
    h('h3', {}, 'Between the blows'),
    h('div', { class: 'flexrow' },
      sel(foes.map(f => f.id), readTarget, v => readTarget = v, id => (foes.find(f => f.id === id) || {}).name),
      h('button', { class: 'mini', onclick: () => api('/api/reading', { targetId: readTarget }).then(r => toast(r.text)) }, 'Read their style (free, 1/Round)')),
    h('div', { class: 'flexrow', style: 'margin-top:.3rem' },
      h('button', { class: 'mini', disabled: me.grit <= 0, onclick: () => api('/api/grit', { use: 'stress' }) }, 'Grit: steady yourself (−3 Stress)'),
      h('button', { class: 'mini', disabled: me.grit <= 0 || !me.wounds.length, onclick: () => api('/api/grit', { use: 'wound' }) }, 'Grit: shrug the last wound'),
      h('button', { class: 'mini', disabled: me.grit <= 0 || !readTarget, onclick: () => api('/api/grit', { use: 'vor', targetId: readTarget }) }, 'Grit: SEIZE THE VOR')),
    h('p', { class: 'small' }, 'Familiarity you hold: ' + Object.entries(me.tempFam || {}).map(([s, r]) => `${CONTENT.SCHOOLS[s].name}: ${CONTENT.FAMILIARITY[r]}`).join(' · ') || '—'));
}

function fieldCard(enc) {
  const meId = enc.me ? enc.me.id : null;
  const sides = [...new Set(enc.combatants.map(c => c.side))];
  return h('div', { class: 'card' },
    h('h2', {}, 'The field'),
    h('p', { class: 'small' }, `${enc.terrain.space} ground, ${enc.terrain.footing.toLowerCase()} footing, ${enc.terrain.light.toLowerCase()}${enc.terrain.note ? ' — ' + enc.terrain.note : ''}. ` +
      (enc.customLines || []).map(l => `${l.label} (${l.val > 0 ? '+' : ''}${l.val})`).join(', ')),
    sides.map((side, si) => h('div', {},
      h('h3', {}, side),
      enc.combatants.filter(c => c.side === side).map(c => {
        const isMe = c.id === meId;
        const band = meId && !isMe ? pairBand(enc, meId, c.id) : null;
        const vor = meId && !isMe ? enc.vor[[meId, c.id].sort().join('|')] : null;
        return h('div', { class: 'combatant side-' + String.fromCharCode(65 + si % 4) + (c.downed || c.fled || c.yielded ? ' down' : '') },
          h('div', { class: 'flexrow' },
            h('span', { class: 'nm' }, (isMe ? '➤ ' : '') + c.name),
            h('small', {}, c.status),
            c.declared && enc.phase === 'declare' ? h('span', { class: 'declared small' }, '✓ declared') : null,
            vor ? h('span', { class: 'vor small' }, vor === meId ? 'you hold the VOR' : 'THEY hold the Vor') : null),
          band ? bandStrip(band) : null);
      }))));
}
function pairBand(enc, a, b) { return enc.bands[[a, b].sort().join('|')] || enc.startingBand || 'Sword'; }

function declareCard(me, enc) {
  const key = `${enc.round}|${enc.phase}|${me.id}`;
  const holder = h('div', { class: 'card' });
  if (enc.phase !== 'declare') {
    formKey = null; declFormNode = null;
    holder.append(h('h2', {}, 'Declaration'), h('p', { class: 'small' }, enc.phase === 'review' ? 'The Exchange is thrown. The GM weighs the outcome…' : '—'));
    return holder;
  }
  if (me.downed || me.fled || me.yielded) { holder.append(h('h2', {}, 'Declaration'), h('p', { class: 'warn' }, 'Your fight is over — ' + (me.downed ? 'you are down.' : me.fled ? 'you fled.' : 'you yielded.'))); return holder; }
  // preserve the live form node (and any half-made choices) across SSE refreshes within the same phase
  if (formKey === key && declFormNode) return declFormNode;
  formKey = key;
  holder.append(h('h2', {}, ['Declare — Round ' + enc.round, enc.myDeclaration ? h('span', { class: 'declared small' }, '  ✓ submitted (you may revise)') : null]),
    declForm(VIEW, me, enc.combatants, enc.myDeclaration, async d => {
      await api('/api/declare', { combatantId: me.id, decl: d });
      toast('Declared. The split stays secret until the steel answers.');
    }));
  declFormNode = holder;
  return holder;
}

function chronicleCard(enc) {
  return h('div', { class: 'card' },
    h('h2', {}, 'The chronicle'),
    (enc.published || []).slice(-6).reverse().map(p => h('div', { class: 'summary' }, h('div', { class: 'rd' }, `Round ${p.round}`), '\n' + p.text)),
    enc.me && (enc.myReceipts || []).length ? h('details', {}, h('summary', { class: 'small' }, 'My dice, last Round (the Ledger receipts)'),
      (enc.myReceipts || []).map(r => h('div', { class: 'receipt' }, r))) : null);
}

function sheetCard(ch) {
  return h('div', { class: 'card' },
    h('h2', {}, ch.name),
    h('div', { class: 'grid4' }, CONTENT.ATTRS.map(a => h('div', { class: 'attr' }, h('span', {}, a.name), h('b', {}, ch.attrs[a.id])))),
    h('p', { class: 'small' }, `School: ${ch.school ? CONTENT.SCHOOLS[ch.school].name : '—'} · ${ch.schooling} · ER ${ch.er}`));
}
function openEditor(ch) {
  const ed = clear(document.getElementById('editor'));
  ed.append(builder(ch, async c => { await api('/api/character', { character: c }); clear(ed); toast('Saved.'); }, { oncancel: () => clear(ed) }));
  ed.scrollIntoView({ behavior: 'smooth' });
}
