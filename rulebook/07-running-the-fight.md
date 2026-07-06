# Chapter 7 — Running the Fight

*"The outcome of the battle was decided in the hearts of men before the first arrow." — the lesson, endlessly relearned, of every chronicle in Chapter 8*

This is the Game Master's chapter: how to run the engine fast, how to build opposition at three costs, how crowds and formations break, and four fully worked fights — an alley, a taproom, a judicial duel, and a melee at a ford — showing every input the system takes and the arithmetic it returns.

---

## 7.1 Running it fast

- **Contest only what matters.** Named fighters contest Guards (d20 each side). Everyone else uses **Quick Guard** (10 + Craft + GP + Ledger, no roll). One roll per attack keeps a six-body brawl under two minutes a Round.
- **Speak the Ledger aloud, cap it at four lines.** "Dark −4, his flank +2, you're Winded −1, band's wrong −2." Players who can hear the Ledger start *playing* the Ledger, which is the point of the system.
- **Declare in reverse initiative, resolve forward, never re-litigate.** The Declare phase is where the game's tactics live; keep it crisp — one sentence per combatant.
- **Secrecy has a price; pay it only for duels.** Hidden CP allocation is the heart of a duel's mind-game. Against mooks, let players allocate openly and move on.
- **Most fights are 4–10 Rounds.** If the clocks are working, someone is Winded, bleeding, or Gray by Round 6, and the fight ends the way real ones did: collapse, flight, surrender, or a blade finding its moment. If a fight drags past ten, the Ledger is missing lines — add weather, add the crowd, add the second knifeman.

**Lethality dials:** Grit at start (0 = chronicle-realistic, 2 = default, 4 = romance); mook Doom sizes (below); whether NPC champions spend Grit to *survive* (default: yes, that is what it is for).

## 7.2 Opposition at three costs

### Mooks (a line of stats, no bookkeeping)

```
SORT — Threat +X (weapon dmg/type) · Guard NN · Doom N · Nerve NN · note
```

- **Threat** — total attack bonus: roll d20 + Threat + Ledger.
- **Guard** — Quick Guard total, already includes their habits.
- **Doom** — hits absorbed: a Bite fills 1 box, a Deep 2, a Perfect 3, Grazes nothing. Boxes full → down, out, or running (GM's flavor). No wounds, no clocks.
- **Nerve** — their score for Cohesion checks (§7.3).

| Sort | Line |
|---|---|
| Tavern Tough | Threat +6 (club 4B) · Guard 12 · Doom 2 · Nerve 40 |
| Footpad | Threat +8 (knife 3T) · Guard 13 · Doom 2 · Nerve 35 · flees at first Doom box |
| Levy Spearman | Threat +7 (spear 5T) · Guard 13 (15 w/ shield) · Doom 2 · Nerve 40 · Brace if led |
| Garrison Soldier | Threat +9 (sword 5C) · Guard 15 · Doom 3 · Nerve 50 · gambeson counted in Doom |
| Steppe Rider | Threat +9 (bow 5T / sabre 6C) · Guard 14 · Doom 2 · Nerve 55 · mounted, Parting Shot |
| Guild Bravo | Threat +10 (sabre 6C) · Guard 15 · Doom 2 · Nerve 50 · one Journeyman trick |

### Soldiers (named, mortal, brief)

Track Crafts, CP, SP, real wounds — but one Stress note instead of the full clock ("breaks at second wound"), and no Grit. Kesra and Osric below are Soldiers.

### Champions

Full sheets, full clocks, **Grit**. Build them with Chapter 2 or take a school Champion from Chapter 6. One champion among mooks changes everything, exactly as one knight among levies did.

## 7.3 Squads, Cohesion, and the rout

Groups of mooks fight as **squads** (up to 8): one declaration, one **Cohesion** score (typically best Nerve + 10 if led, − 10 if leaderless rabble).

**Geometry:** at most **3** attackers on one target (the defender's cumulative −4 per extra Guard already punishes this plenty). A shield-wall squad grants its members +1 Guard per adjacent brother (max +2) but moves at the slowest man's pace.

**Cohesion checks** — d20 + Cohesion Bonus vs. TN — when:

| Trigger | TN |
|---|---|
| First of their number down | 12 |
| Leader down | 15 |
| Half their number down | 18 |
| Charged by horse, fire, or the uncanny | +3 to the TN |
| A champion's Intimidate | contested (Presence + Command vs. Cohesion) |

**Fail:** the squad **Wavers** — −2 all rolls, no Press, backing steps. **Fail by 5+:** it **Breaks** — mooks flee individually (Nerve 60+ individuals may stand). A Break forces every allied squad in sight to check at +2 TN: this cascade is the **rout**, and it is how nearly all field battles actually ended — the killing came after, in the pursuit. **Rally:** a leader's Command check TN 15 (once per squad per fight) returns Wavering to steady.

## 7.4 Building the scenario

Fill the **Terrain Profile** (Ch. 4), set every combatant's **readiness state** (Ch. 3), write the opening **Ledger**, pick opposition from §7.2, and answer three questions out loud to yourself: *What does each side want? What ends this short of death? What changes at Round 5* (the watch arrives, the fire spreads, the tide comes in)? A fight with an arrival-clock is a story; a fight without one is an actuarial table.

Recipes: **the robbery** (mooks, Tight, Dark, they want the purse not the murder — first Doom box and they reconsider); **the point of honor** (champions, witnesses, formal Set start, yields honored — Composure decides it); **the assassination** (one brilliant Soldier, your Perception, and the Preparation rules doing all the work); **the skirmish** (squads, a champion each, ground worth holding).

---

## 7.5 Worked example one — the alley (every input, every number)

**Kesra**, Nine Alleys cutpurse (Soldier): QCK 65 · RFX 60 · BTL 55 → **CP 6**; Daggers 65 → **Attack +12**; Footwork 55/BAL 55 → **Void +11, Footwork Craft +10**; CUN 65; Stealth 60 (+12); END 50 → SP 10; STR 45; TGH 45; NRV 55 (Gray ≥5), WIL 50; **ER 45 Blooded** (soak 1, Gray cap 60). Knife 3T, Spd +2, Bulk 0. No armor. Grit 1.

**Bran Cattle-Eye**, caravan guard: STR 60 · END 60 (SP 11) · TGH 55 · QCK 50 · RFX 50 · CRD 55 · BAL 50 · PER 45 · BTL 45 → **CP 4**; Sidearm Blades 55 → **Attack +10**; **Parry +10**; Footwork 40 → **Void +9, Footwork Craft +9**; Grappling 50 → **Wrestle +11**; NRV 50 (Gray ≥5), WIL 55; **ER 30 Tested** (soak 1, Gray cap 45). Arming sword 5C/4T Bulk 1, gambeson 2/1/1. Drilled. Grit 2.

**Terrain Profile:** Tight · Slick · **Dark (−4)** · barrels and refuse · no crowd. Kesra's ground, Kesra's hour.

**The stalk.** Stealth contest: Kesra d20(11)+12 = 23 vs. Bran Perception d20(13)+4 = 17. **Bran starts Unready:** Round 1 no CP, no attack, +2 Stress (soak 1 → **Stress 1**).

**Round 1.** Kesra has the Vor, knife at Close. Allocation: AP 5/GP 1. Attack d20(12)+12+5 **−4 dark** = 25. Bran guards on Craft alone: Parry d20(9)+10 −4 = 15. **Margin 10 — Deep.** Damage: 3 (knife) +5 (Deep) −1 (Kesra's STR Adj) = 7, minus gambeson thrust soak 1, minus Bran's TGH Adj 0 → **6: Light wound**, torso (location d20: 12). Bran: −1 all rolls, Blood 1. *A deep punch through quilting that should have been his liver.* Wound Stress 1, soaked → 0.

**Round 2.** Bran, now Ready, declares **Break Measure** and draws (Tight space: Bulk 1 clears). Kesra pursues. Footwork contest: Bran d20(14)+9−1(wound) = 22 vs. Kesra d20(9)+10 = 19. Bran opens to **Sword band** — Kesra's knife is now a band off: **−2** to his attacks. The whole fight just changed shape; that contest was the real Exchange.

**Round 3.** Kesra tries the alley's oldest question: **Feint** (CUN 6 + Daggers 6 = +12, −2 band) vs. Bran's read (BTL 4 + skill 5 = +9, −1 wound). Kesra d20(8)+10 = 18; Bran d20(13)+8 = 21. **Read.** The Feint rule turns the tables: Bran ripostes as a Guard won by 5 — immediate attack at +2: d20(16)+10+2−4(dark)−1(wound) = 23. Kesra, Void +11 + GP 2 − 4 = d20(7)+9 = 16. **Margin 7 — Bite**... with the natural 16, no rider. Damage: 5 (sword) +2 (Bite) +1 (STR Adj) = 8, no armor, TGH Adj −1 → **9: Serious**, weapon arm (d20: 6): −2 all, **drop check** Coordination TN 15 — Kesra d20(4)+4 = 8: the knife rings off the cobbles. Stress: Serious 2, soak 1 → Stress 2.

**Round 4.** Disarmed, bleeding, Blooded enough to know the ledger's bottom line, Kesra spends his Grit not on heroics but on the only sane maneuver: Break Measure and the dark. Bran, Winded (SP down to 7 after the sprint of it), lets the night have him. **Time: twelve seconds. Blood on both. Nobody died, which is the usual truth of alleys — and Bran will hear that knife skid off stone for a month.** *(ER award: Bran +2. Kesra learned nothing he didn't know.)*

## 7.6 Worked example two — the taproom (Daze, furniture, Cohesion)

**Aldith** (House of Strength training: Grappling 65, STR 65 → **Wrestle/grapple +12**, FRM 60) and **Piers** (City Rat: Brawling 60, QCK 60 → **+12**) against three **Tavern Toughs** (mook line, §7.2) and **Osric** (Soldier: Brawling +11, TGH 65, Daze like an ox, SP 12). **Profile:** Confined · Dry · torchlight (−2) · furniture everywhere · dense crowd (Pressed pockets). Nobody has drawn steel; this fight runs on the **Daze track**.

- **Round 1.** Two Toughs pile on Piers: first attack d20(15)+6−2 = 19 vs. his contested Guard d20(11)+12−2 = 21 — turned; second attacker catches his **−4 extra-Guard line**: d20(12)+6−2 = 16 vs. d20(9)+12−2−4 = 15. Club, 4B +2 (Bite) = 6 Daze — **Staggered** (−2, one Round). The crowd howls.
- **Round 1, Aldith.** Grapple Entry on Osric: +12+FRM Adj +1 vs. his Wrestle +11: 26 vs. 19 — **Bound, Even Clinch.**
- **Round 2.** Piers, Staggered, goes to the furniture: **Dirty Trick, stool** (CUN+Brawling vs. Battle-Reading+Discipline; Toughs have neither): won easily — stool 3B +2 trick bonus, d20(17)+12−2−2(Staggered) = 25 vs. Guard 12: **margin 13, Deep** — 3+5+1 = 9 Daze: Tough One is under a table. **Doom irrelevant; Daze 8+ is a KO check they don't have the line to resist.**
- **Rounds 2–3, the clinch.** Aldith climbs the ladder: Dominant Tie (contest won 23–17), then **Throw onto the hearth-stones**: 3B + STR Adj 1 + hearth's edge +2 = 6 Daze to Osric, who is prone with Aldith on **Top Control**. She doesn't punch; she pins (contest won again) and the room watches their bruiser tap the boards. **The Pahlavan's way: victory without a wound, and it counts.**
- **Cohesion.** Leader down: Toughs check TN 15, d20+4 → 11. **Fail by 4 — Waver;** one look between them — then Tough One groans under his table and the other two carry him out. **Total damage to the room: one stool, one reputation.**

## 7.7 Worked example three — the judicial duel (harness, and why wrestling wins it)

**Ritter Wolfram** (Brotherhood of Saint Mark, Master, ER Blooded): Great Blades 80/CRD 65 → **Attack +14**, Parry +14, CP 6, SP 11, plate 8/6/3 Burden 3, longsword, rondel. **Sir Enguerrand** (Order of the Flower, Master, ER Seasoned): Attack +13, **Wrestle +13** (Grappling 70/STR 65, FRM 65), CP 6, SP 12 (END 70), same harness. Both **Set**, both rite-blessed (+1 Stress soak), both Intimate with each other's sibling tradition. The lists, dry, noon, witnesses. Ledger: nearly empty — this is the one fight in the book the world stays out of.

- **Rounds 1–2, the lesson in soak.** Wolfram lands a clean Zornhau — margin 6, a Bite: 6+2+1 = 9 against **cut soak 8** and TGH Adj 1 → **0. Nothing.** The steel rings; the crowd gasps; the fighters already knew. *Plate is not hit points; it is a rule that says "change your art."*
- **Round 3.** Wolfram shortens to the **Half-Sword** (plate counts as brigandine vs. the thrust: soak 4): margin 5 → 5+2+1 = 8 − 4 − 1 = **3, a Scratch** through the aventail's edge. Blood 1. It is working, barely, and Burden 3 is charging both men +1 SP every 2 Rounds: both are at 7 of 11–12 already.
- **Round 4.** Enguerrand, from the bind, does what his school is *for*: **Bind & Wind into Grapple Entry** — Wrestle +13+1 (FRM) vs. Wolfram's +11: 27–20. **Bound.** Round 5: Dominant Tie, then the throw — 3B +1, blunt soak 3 → 1, but **down**, and prone under a Seasoned wrestler is a Ledger (−4 Guard) no Craft escapes.
- **Round 6.** **Top Control.** Rondel out. Called Shot to the visor slits at Bound: **−2**, gap soaks as mail (3): d20(13)+12−2 = 23 vs. prone Parry 14−4 → d20(6)+10 = 16. Margin 7, Bite: 3+2+1 = 6 − 3 − 1 = **2... the point grates across the slit.** Wolfram, Laboring now (SP 3), a knife at his eye and the sky very bright, makes the Master's last technique: **"Ich ergebe mich."** He yields. The court records it; both men live; the Brotherhood buys the wine, because a yield to armizare's ground game is no shame the Zettel doesn't warn about.
- **The design note the whole book has been building to:** cuts bounced, thrusts scratched, and the duel was decided by measure, Stamina, and wrestling — which is a one-paragraph summary of every armored Fechtbuch in Chapter 8.

## 7.8 Worked example four — the ford (squads, arrows, the rout)

**Six Winter Guard mercenaries** (squad: Guard 15, shield wall +1 adjacent → effectively 16–17, Threat +8 spear/Dane axe, Doom 2, **Cohesion 60**) and their champion **Halfdan** (full sheet, Command 60, Presence 65) hold a ford — **Confined, Treacherous footing, knee-deep** — against **eight steppe riders** in two squads (Threat +9 bows, Doom 2, **Cohesion 55**) under a noyan (Soldier).

- **Phase one, the arrow rain (Rounds 1–3).** Volleys vs. Quick Guard 16 +2 (shields vs. missiles at Far): riders need 9+ on the die; each Round roughly two arrows bite. Two Doom boxes fill; first man down → **Cohesion TN 12: d20+6 = 19, holds.** The wall closes over the gap, exactly as the Strategikon says it should.
- **Phase two, the old trick (Round 4).** The riders break and flee — **feigned retreat**. The wall's blood is up: to stand still, **Cohesion TN 15** (the pursuit-lust is a real trigger): d20+6 = 14 — *failing* — and Halfdan spends his Round on **Rally** (Command TN 15, rolls 21): the wall holds at the water's edge, cursing. Riders circle back. *(Had it broken: six men strung out on open ground against horse archers — the other worked example, the one nobody survives.)*
- **Phase three, the ford's argument (Rounds 5–7).** Arrows are doing too little; the noyan leads four riders into the water. **Treacherous −4 to riders' Voids, Confined caps the swirl, Brace: spears resolve first at +2, and horses check Nerve TN 20 against a formed wall:** two refuse and swerve. The noyan's lance takes a merc off his feet (10T through Doom in one) — **Cohesion TN 12+3 (cavalry): 16, holds** — but the wall's answering spears and a halberd **Hook** drag the noyan down into the water, where three Doom boxes' worth of Dane axe are waiting.
- **Phase four, arithmetic becomes flight.** **Leader down: both rider squads check TN 15:** d20+5 = 12 — **fail by 3, Waver;** next Round, second rider down, **half-strength TN 18: fail by 7 — Break.** The steppe does not die at fords for a dead noyan; the survivors are half a mile east before the water clears. **The wall stood because the ground was Tight, the footing was theirs, and one Command check held the line at the moment the system — like history — put the whole battle on a single die.**

---

## 7.9 Aftermath

- **Experience Rating:** award 1–5 per genuine peril (alley +2; duel of champions +3; the ford, for a Green mercenary, +4). Bouts, prizes, and training award none. This is the slowest number on the sheet and the most valuable.
- **Healing:** Scratch, days; Light, a week; Serious, a month and a Chirurgy roll; Grievous, a season, and on a failed Chirurgy TN 15 it leaves a **lasting mark** (−5 to one governing attribute, a stiff hand, a short step — write it on the sheet; the Ledger of a life). Mortal, see the death clock — and Chapter 8's chronicles for how rarely it was beaten.
- **Infection (optional, honest):** each untended Serious+ wound: Toughness TN 12 + Blood, checked after a day. Failure: fever — all scores −10 for a week and check again. Chirurgy TN 15 before the first check removes the risk. Medieval surgery's true miracle was drainage and clean linen; reward players who treat it with terror.
- **Stress that stays:** after any fight with a Black state, a dead friend, or a first kill, the GM may convert 1 Stress into a permanent quirk — a hate, a tremor, a name they flinch at. This is where ER comes from; it is not free.
- **Reputation:** witnesses talk. Tricks before a crowd, yields honored or refused, mercy shown — move the fighter's standing with every Code in Chapter 6 that heard about it. In a world without police, reputation *is* the second combat system.
- **Yields and ransom:** a yielded fighter is property of his word — the pas d'armes ran on it, and half the knights in Froissart died solvent because of it. Killing the yielded is the one act every Code in this book prices the same.

## 7.10 GM screen

```
QUICK GUARD (mooks)   10 + Craft + GP + Ledger        MOOK DOOM   Bite 1 · Deep 2 · Perfect 3
COHESION TNs          first down 12 · leader 15 · half 18 · +3 horse/fire · Break at fail-by-5 → cascade +2
MAX ATTACKERS         3 per target (defender −4 per extra Guard)   SHIELD WALL  +1 Guard/adjacent (max +2)
READINESS             Unready: no CP, no attack, +2 Stress · Wary: half CP · Ready — · Set +2 (Rd 1)
THE FOUR QUESTIONS    What do they want? · What ends it early? · What changes at Round 5? · Who's watching?
ER AWARDS             1–5 per real peril · never for training      INFECTION   TGH TN 12+Blood, daily
```

*Next: Chapter 8 — Sources: every book this book is standing on.*
