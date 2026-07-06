# Chapter 9 — Web Application Specification

*"The Ledger does not care; the world does. The server is the world." — engineering motto for this chapter*

This chapter is a build specification, not literature. It defines a digital table for Crossing Steel: one GM, N players, real-time Exchange resolution, and honest hidden information. Everything here encodes the rules of Chapters 1–4 exactly; where a rule needed an implementation decision, the decision is stated inline and marked **[DECISION]**. Cited section numbers refer to this rulebook.

---

## 9.1 Product goals and non-goals

**Goals**

- G1. A digital table for **one GM + N players** running Crossing Steel encounters end to end: setup, Rounds, aftermath.
- G2. **Automate the arithmetic**: Crafts, the Ledger, margins, damage, wound application, and the three clocks. Every d20 comes with an itemized, inspectable receipt.
- G3. **Automate hidden information**: secret CP splits (commit-reveal), GM secret rolls, concealed weapons, NPC sheets, Familiarity-gated knowledge of enemy styles. The machine keeps secrets better than a screen does.
- G4. **Never remove GM authority.** Every roll, Ledger line, clock value, and state flag is GM-overridable post-hoc, with the override logged. The engine proposes; the GM disposes.
- G5. Deterministic, replayable encounters from an event log.

**Non-goals**

- N1. **Not a VTT battlemap.** Positioning in Crossing Steel is measure bands per opponent pair (§1.3), not coordinates. The positional UI is a **band strip** (Far–Long–Sword–Close–Bound, plus the grapple rungs hanging off Bound), never tokens on squares.
- N2. Not a character-optimization or campaign-management suite. Sheets are supported; downtime bookkeeping (Advances, teachers, Reputation drama) is recorded as data, not automated.
- N3. Not rules-lawyer-proof against the GM. The GM client is trusted by design.
- N4. No voice/video. Assume the table talks elsewhere.

---

## 9.2 Architecture

TypeScript monorepo (pnpm workspaces):

```
crossing-steel/
  packages/engine/     pure, deterministic rules engine; zero I/O; RNG injected
  packages/content/    all game data as versioned JSON + JSON Schema
  packages/protocol/   shared message & DTO types, zod schemas, payload filters
  apps/server/         Node 20+, Fastify + @fastify/websocket; authoritative state
  apps/web/            React + Vite; player client and GM client (one app, two roles)
```

**packages/engine.** Pure functions over immutable state. No `Date`, no `Math.random`, no network, no content imports — content is passed in as a resolved `ContentIndex`. All randomness flows through an injected `SeededRng` (PCG32 or xoshiro; seed + draw counter serialized in state so a suspended resolution resumes deterministically).

**packages/content.** All game data as versioned JSON, one file per family:

```
packages/content/data/
  weapons.json     armor.json      shields.json    mounts.json
  maneuvers.json   (universal list, §1.10)
  schools/<school-id>.json          (SchoolSpec + its TechniqueSpecs, Ch. 6)
  backgrounds.json dirty-tricks.json terrain-presets.json
  tables.json      (TNs, margin rows, wound rows, hit locations, stress triggers)
```

**Content-as-data** is a hard requirement: a new school ships as JSON conforming to `SchoolSpec` + `TechniqueSpec` — no engine release. Even the core tables (margins, wound levels, TN ladder) live in `tables.json` so house rules are data edits. Every pack carries `{ packId, version, rulesetVersion }`; encounters pin the versions they started with, so a balance patch never rewrites a fight already in the log.

**apps/server.** Authoritative game state per **room**. Fastify for REST (room create/join, content fetch, exports); WebSocket for the live protocol (§9.8). The server is the only component that rolls dice, hashes commits, and filters payloads by role.

**apps/web.** React + Vite. State via a thin store (Zustand) hydrated from server snapshots + event stream; no client-side rules math except optimistic display of the player's *own* precomputed Crafts. The client renders receipts; it never computes outcomes.

**State & persistence.** SQLite via Prisma. Two write models:

1. **Documents** — rooms, users, characters, content-pack pins (CRUD).
2. **Encounter event log** — append-only `EventLog` rows `(encounterId, seq, type, payload, visibility, ts)`. `EncounterState` is a pure fold over the log; snapshots every 50 events for fast resume. Any fight can be replayed step by step (§9.10 replay viewer, M6).

**Auth-lite.** A room has a 6-character **room code**; joining issues a signed **role token** `{ roomId, role: 'GM'|'PLAYER', combatantIds[] }` stored client-side. No accounts in M1–M3. Reconnection = present token, receive snapshot + log tail (§9.8).

---

## 9.3 Domain model

Interfaces below are the load-bearing subset (full set in `packages/protocol`). They are faithful to the chapters: sixteen attribute keys (§2.2), five bands + grapple rungs (§1.3, §4.6), five Composure states (§3.4), four Stamina bands (§3.2), six Schooling grades (§2.4), five ER grades (§2.5).

```ts
// ---- enums -----------------------------------------------------------
export type AttributeKey =
  | 'STR' | 'END' | 'TGH' | 'FRM'          // BODY
  | 'QCK' | 'RFX' | 'CRD' | 'BAL'          // MOTION
  | 'PER' | 'BTL' | 'CUN' | 'DSC'          // MIND
  | 'NRV' | 'WIL' | 'AGG' | 'PRS';         // SPIRIT

export type Band = 'FAR' | 'LONG' | 'SWORD' | 'CLOSE' | 'BOUND';
export type GrappleRung =                   // only meaningful at BOUND (§4.6)
  'EVEN_CLINCH' | 'DOMINANT_TIE' | 'DOWN' | 'TOP_CONTROL' | 'PINNED';

export type StaminaBand  = 'FRESH' | 'WINDED' | 'LABORING' | 'SPENT';
export type StressState  = 'WHITE' | 'YELLOW' | 'RED' | 'GRAY' | 'BLACK';
export type ERGrade      = 'GREEN' | 'TESTED' | 'BLOODED' | 'SEASONED' | 'IRON';
export type SchoolingGrade =
  'UNTRAINED' | 'DRILLED' | 'SCHOOLED' | 'JOURNEYMAN' | 'MASTER' | 'GRANDMASTER';
export type FamiliarityRung = 'IGNORANT' | 'ACQUAINTED' | 'PRACTICED' | 'INTIMATE';
export type WoundLevel   = 'SCRATCH' | 'LIGHT' | 'SERIOUS' | 'GRIEVOUS' | 'MORTAL';
export type DamageType   = 'CUT' | 'THRUST' | 'BLUNT';
export type GuardMode    = 'PARRY' | 'BLOCK' | 'VOID' | 'WRESTLE';
export type HitLocation  = 'LEG' | 'WEAPON_ARM' | 'OFF_ARM' | 'TORSO' | 'NECK' | 'HEAD';
```

```ts
// ---- LedgerLine: the atom of the whole system (§1.6) -----------------
export type LedgerCategory =
  | 'MEASURE' | 'GROUND' | 'ENVIRONMENT' | 'SPACE' | 'CONDITION'
  | 'SITUATION' | 'FAMILIARITY' | 'PREPARATION' | 'FORTUNE'
  // engine-generated receipt lines, so a receipt always sums to the total:
  | 'DIE' | 'CRAFT' | 'POOL' | 'MANEUVER' | 'WOUND' | 'GM';

export interface LedgerLine {
  category: LedgerCategory;
  label: string;              // "band mismatch: spear at Close", "Winded", "Grit"
  value: number;              // signed; table lines are ±2 / ±4 / ±8 (§1.6)
  source: string;             // 'engine:measure' | 'content:allOutAttack' | 'gm:<id>'
  visibility: 'public' | 'owner' | 'gm';   // see §9.9 filtering rules
}
```

```ts
// ---- Character (persistent, out-of-fight) ----------------------------
export interface Character {
  id: string;
  name: string;
  attributes: Record<AttributeKey, number>;   // scores 0..100; Bonus = floor(s/10)
  skills: Record<string, number>;             // SkillKey from content; default 15
  schoolId: string | null;
  schooling: SchoolingGrade;
  techniques: string[];                       // ManeuverSpec/TechniqueSpec ids
  er: number;                                 // 0..100 -> ERGrade, soak, GrayCap (§2.5)
  grit: number;                               // 0..5, start 2 (§1.12)
  familiarities: Record<string /*styleId*/, FamiliarityRung>;  // permanent rungs
  blackTemperament: 'FLIGHT' | 'FREEZE' | 'FRENZY';            // §3.4, set at creation
  weapons: string[]; armor: string | null; shield: string | null;
  concealedGear: string[];                    // hidden until used/discovered (§3.6)
  background: string; code: string; reputation: string; notes: string;
}
// Derived (computed by engine, never stored): bonus(k)=floor(score/10),
// adj(k)=bonus(k)-5, CP=floor((QCK+RFX+BTL)/30) cap 10, SP_max=5+bonus(END),
// move=3+adj(QCK), grayAt=bonus(NRV), blackAt=bonus(NRV)+bonus(WIL),
// grayCap = {GREEN:30, TESTED:45, BLOODED:60, SEASONED:75, IRON:Infinity}[grade].
```

```ts
// ---- WeaponSpec / ArmorSpec / SchoolSpec (content pack, Ch. 4 & 6) ----
export interface WeaponSpec {
  id: string; name: string;
  skill: string;                              // e.g. 'greatBlades' (Table 2.3)
  damage: Array<{ value: number; type: DamageType }>;   // "6 C / 5 T"
  speed: number;                              // Initiative add; +1 onset line (§4.1)
  bands: Array<{ band: Band; penalty?: number }>;       // "S, C(-2 choked)"
  bulk: 0 | 1 | 2 | 3;                        // vs. Space caps (§1.6)
  hands: 1 | 2;                               // 2H in one hand: -2, STR 60+ (§4.1)
  armorPiercing?: number;                     // lance AP 2, crossbow AP 2-3
  drawRating?: number;                        // bows: replaces STR Adj in damage
  reloadRounds?: number;                      // crossbows: 3 or 5
  nativeManeuvers?: string[];                 // Brace for spear, Draw Cut for sabre
  concealable?: boolean;                      // knives: Stealth at arming (§3.6)
  tags: string[];                             // 'longsword', 'blunt', 'mounted-ok'
  notes: string;
}

export interface ArmorSpec {
  id: string; name: string;
  soak: { cut: number; thrust: number; blunt: number }; // subtracted by type (§4.3)
  burden: 0 | 1 | 2 | 3;                      // feeds Stamina costs (§3.2)
  coverage: HitLocation[];                    // partial kits soak only where they cover
  special?: string[];                         // 'LAMELLAR_LACES', 'VISOR_PER_MINUS_2'
  donningMinutes: { helped: number; alone: number };    // §3.1 arm-in-time
}

export interface SchoolSpec {
  id: string; name: string; tradition: string;
  coreSkills: [string, string];               // +10 free at creation (§2.7)
  obscurity: number;                          // 0..6, feeds Reading TN (§1.9)
  siblingStyles: string[];                    // start Acquainted (§2.7)
  techniques: string[];                       // TechniqueSpec ids incl. Signatures
  code: { tenets: string[]; gritTriggers: string[] };   // Grit is earned by Code (§1.12)
  rulesText: string;
}
```

```ts
// ---- ManeuverSpec / TechniqueSpec: the declarative effect DSL ---------
export interface ManeuverSpec {
  id: string; name: string;
  grade: 'BASIC' | 'JOURNEYMAN' | 'MASTER' | 'SIGNATURE';
  source: 'universal' | string;              // school id for Techniques
  kind: 'ATTACK' | 'DEFENSE' | 'MOVEMENT' | 'MISSILE' | 'SOCIAL' | 'GRAPPLE';
  legalBands: Band[];                        // wizard filters on these (§9.6)
  weaponTags?: string[];                     // e.g. ['longsword'] for Half-Sword
  staminaSurcharge?: number;                 // All-Out/Rush/Charge +1 (§3.2)
  modifiers?: Array<{                        // static Ledger lines it contributes
    appliesTo: 'ATTACK' | 'GUARD' | 'OPPONENT_GUARD' | 'DAMAGE';
    line: Omit<LedgerLine, 'source' | 'visibility'>;
  }>;
  forbids?: Array<'GP_ALLOCATION' | 'ATTACK'>;   // All-Out: no GP; Full Guard: no attack
  contest?: {                                // Feint, Beat, Hook, Disarm, Trip...
    attacker: { attribute: AttributeKey; skill: string };
    defender: { attribute: AttributeKey; skill: string };
    fixedLines?: LedgerLine[];               // e.g. Disarm's -4
  };
  riders?: Array<{                           // conditional effects, data not code
    when: 'ON_WIN' | 'ON_LOSE' | 'ON_WIN_BY_5' | 'ON_HIT_BITE_PLUS' | 'ON_MISS';
    effect: RiderEffect;                     // closed union, interpreted by engine
  }>;
  rulesText: string;                         // verbatim, for tooltips
}
export type RiderEffect =
  | { op: 'SEIZE_VOR' } | { op: 'OPPONENT_MAY_SEIZE_VOR' }
  | { op: 'NEGATE_OPPONENT_GP' } | { op: 'STRIP_GP'; n: number }
  | { op: 'GRANT_RIPOSTE'; bonus: number }
  | { op: 'SHIFT_BAND'; delta: 1 | -1 } | { op: 'KNOCKDOWN' } | { op: 'PRONE' }
  | { op: 'DAZE'; n: number } | { op: 'STRESS'; n: number }
  | { op: 'DISARM'; flyDice: 'd6' } | { op: 'GRAPPLE_CLIMB'; rungs: 1 }
  | { op: 'CHECK'; attribute: AttributeKey; skill?: string; tn: number;
      onFail: RiderEffect };
// New schools = new TechniqueSpec JSON using these ops. An op the engine
// doesn't know is a content validation error, not a runtime surprise.
```

```ts
// ---- EncounterState & CombatantState (the fold of the event log) ------
export interface EncounterState {
  id: string; round: number;
  phase: 'LOBBY' | 'SETUP' | 'DECLARE' | 'ALLOCATE' | 'RESOLVE' | 'UPKEEP' | 'END';
  terrain: {                                  // §4.4 Terrain Profile
    space: 'OPEN' | 'CONFINED' | 'TIGHT' | 'PRESSED';
    footing: 'DRY' | 'SLICK' | 'TREACHEROUS';
    light: 'DAY' | 'DUSK' | 'DARK' | 'BLACK';
    ground: string; crowd: 'NONE' | 'THIN' | 'DENSE';
    extraLines: LedgerLine[];                 // GM-authored lines (§9.7)
  };
  combatants: Record<string, CombatantState>;
  initiativeOrder: string[];                  // d20+RFX Bonus+Wpn Spd (§1.2)
  pairs: EngagedPair[];                       // tempo lives per pair, not global
  rng: { seed: string; draws: number };       // serialized RNG cursor
  pendingInterrupts: InterruptRequest[];      // §9.4 suspension points
  contentPins: Record<string, string>;        // packId -> version
}

export interface EngagedPair {
  a: string; b: string;
  vorHolder: string | null;                   // §1.4; null = not yet established
  consecutiveVorWins: number;                 // Press at 2 (§1.4)
  pressActive: boolean;
}

export interface CombatantState {
  characterId: string; kind: 'NAMED' | 'MOOK'; side: string;
  // clocks (§1.11, Ch. 3)
  sp: number; spMax: number; staminaBand: StaminaBand;
  blood: number; daze: number;
  stress: number; stressState: StressState;
  readiness: 'UNREADY' | 'WARY' | 'READY' | 'SET';   // §3.1, Round 1 only
  wounds: Array<{ location: HitLocation; level: WoundLevel;
                  penalty: number; blood: number; disabled?: boolean }>;
  grit: number; faltered: boolean;            // nat-1: next Guard -2 (§1.8)
  cpMax: number; cpCurrent: number;           // after Condition reductions
  allocation: { ap: number; gp: number } | null;      // this Exchange, post-reveal
  guardsUsedThisRound: number;                // -4 cumulative after first (§1.7)
  bands: Record<string /*opponentId*/, Band>; // measure is per-pair (§1.3)
  grapple: Record<string, { rung: GrappleRung; dominant: string }>;
  tempFamiliarity: Record<string /*opponentId*/, FamiliarityRung>; // Reading (§1.9)
  readingUsedThisRound: boolean;
  conditions: string[];                       // 'PRONE','SAND_IN_EYES(2)','MOUNTED',...
}
```

```ts
// ---- declarations, commit-reveal, results -----------------------------
export interface ActionDeclaration {
  combatantId: string; round: number;
  maneuverId: string; targetId?: string;
  guardMode: GuardMode;                       // declared default; §1.7 step 4
  calledShot?: HitLocation;                   // -4 / head -6 / plate gaps -6 (§1.8)
  movement?: { toward?: string; paces: number };
  notes?: string;                             // free text, GM-visible
}

export interface AllocationCommit {           // §1.5 secret split, §9.9 fairness
  combatantId: string; round: number;
  hash: string;        // SHA-256(canonicalJSON({ap,gp,round,combatantId}) + nonce)
}
export interface AllocationReveal {
  combatantId: string; round: number;
  ap: number; gp: number; nonce: string;      // server verifies hash + ap+gp<=cp
}

export interface RollBreakdown {              // the receipt for one d20
  rollId: string; actorId: string;
  kind: 'ATTACK' | 'GUARD' | 'CONTEST' | 'CHECK' | 'INITIATIVE' | 'LOCATION' | 'DAMAGE';
  die: number; lines: LedgerLine[]; total: number;   // total === die + sum(lines)
  natural: 'NAT1' | 'NAT20' | null; tn?: number;
}

export interface ResolutionResult {           // one engine step's outcome
  pair: [string, string];
  rolls: RollBreakdown[];
  margin: number;
  outcome: 'DEFENDED' | 'GRAZE' | 'BITE' | 'DEEP' | 'PERFECT';
  damage?: { location: HitLocation; net: number; wound: WoundLevel | null;
             daze: number; blood: number };
  tempoEvents: Array<'VOR_SEIZED' | 'RIPOSTE' | 'PRESS_DECLARED' | 'SPOILED'>;
}

export type EngineEvent =                     // append-only log entries (abridged)
  | { type: 'ROLL'; data: RollBreakdown; visibility: LedgerLine['visibility'] }
  | { type: 'RESOLUTION'; data: ResolutionResult }
  | { type: 'CLOCK'; combatantId: string; clock: 'SP'|'BLOOD'|'STRESS'|'DAZE';
      delta: number; cause: string }
  | { type: 'STATE'; combatantId: string; field: string; from: unknown; to: unknown }
  | { type: 'INTERRUPT_REQUIRED'; data: InterruptRequest }
  | { type: 'GM_OVERRIDE'; patch: unknown; reason: string; prior: unknown }
  | { type: 'PHASE'; from: EncounterState['phase']; to: EncounterState['phase'] };
```

---

## 9.4 The resolution engine

One entry point, pure and resumable:

```ts
export function resolveStep(
  state: EncounterState,
  declarations: ActionDeclaration[],
  reveals: AllocationReveal[],
  responses: InterruptResponse[],     // answers to previously raised interrupts
  rng: SeededRng,                     // cursor restored from state.rng
  content: ContentIndex,
): { events: EngineEvent[]; next: EncounterState }
```

The server calls `resolveStep` repeatedly. When the engine reaches a human decision point it emits `INTERRUPT_REQUIRED`, records it in `next.pendingInterrupts`, and **returns early**; the server gathers `InterruptResponse`s and calls again. Because the RNG cursor is serialized, a suspended resolution resumes bit-identically. Interrupt kinds:

- `GRIT_PLUS4` — a fighter with Grit > 0 just saw one of their rolls; they may spend 1 Grit for +4 *after seeing it* (§1.12). **[DECISION]** The window opens only when +4 could change the result row (engine computes the counterfactual); otherwise it auto-declines, to keep play moving.
- `RIPOSTE_OR_VOR` — defender won by 5+ (§1.8): choose the immediate +2 free attack *or* seize the Vor. **[DECISION]** A Riposte defended by 5+ grants the original attacker the Vor choice but never a nested Riposte — no infinite chains.
- `WOUND_DOWNGRADE` — Grit to downgrade a wound just taken, once per fight (§1.12).
- `PAIN_CHECK_GRIT`, `GUARD_MODE_SWITCH` (defender may change declared GuardMode when actually attacked), `DIRTY_TRICK_RESPONSE`.
- Mooks never receive interrupts; the GM answers for named NPCs.

```ts
export interface InterruptRequest {
  id: string; kind: 'GRIT_PLUS4' | 'RIPOSTE_OR_VOR' | 'WOUND_DOWNGRADE'
                  | 'PAIN_CHECK_GRIT' | 'GUARD_MODE_SWITCH' | 'DIRTY_TRICK_RESPONSE';
  combatantId: string;                  // whose choice it is
  context: { rollId?: string; counterfactual?: string };  // "Bite -> Defended"
  options: string[]; deadlineMs: number;
}
export interface InterruptResponse { interruptId: string; choice: string; }
```

**Modifier pipeline.** Every roll total is assembled as `LedgerLine[]` by ordered collectors — *the Ledger is data, so the UI shows a receipt for every d20*:

```
DIE -> CRAFT (attr bonus + skill bonus, Gray-capped skill if applicable)
    -> POOL (AP or GP from reveal)
    -> MANEUVER lines (from ManeuverSpec.modifiers)
    -> MEASURE (-2/band mismatch)  -> GROUND/ENVIRONMENT/SPACE (terrain profile)
    -> CONDITION (auto from clocks: wound penalties, Winded/Laboring/Spent,
       Red/Gray lines, Daze Staggered, Falter -2)
    -> SITUATION (extra guards -4 cumulative, flank +2/back +4, prone, mounted,
       weapon-speed onset +1, Press)
    -> FAMILIARITY (rung lines, max(temp, permanent) per opponent)
    -> PREPARATION (Set +2 R1, chosen-ground lines)
    -> FORTUNE (Grit +4)  -> GM (manual lines)
```

Collectors are pure `(ctx) => LedgerLine[]`; each is unit-testable alone (the test seams). Invariant enforced in CI: `total === die + Σ lines` for every emitted `RollBreakdown`.

**Exchange flow per engaged pair** (§1.7): Vor-holder attack roll vs. defender Guard — contested for `NAMED`, static `10 + Guard Craft + GP + Ledger` for `MOOK` (Quick Guard, no die). Margin → outcome row; nat 20 promotes one row *after* margin; nat 1 sets `faltered`. Damage pipeline: `weaponDmg(type) + bracket + STR Adj (bows: Draw; crossbows: neither) − armor soak(type, location) − TGH Adj`; net ≤ 0 = no wound, blunt still deals 1 Daze. Wound level → immediate penalties, location riders (drop check, knockdown), Blood, Daze (head/blunt), Pain checks. Then the Nach attack resolves unless spoiled (Bite+ received) or defensive; then tempo assessment applies `SEIZE_VOR` events and Press bookkeeping. Clock deltas are emitted as `CLOCK` events; band totals and Composure state transitions (Gray at `stress >= bonus(NRV)`, Black at `>= bonus(NRV)+bonus(WIL)`) are recomputed in the same step so a Serious wound's +2 Stress can flip a fighter to Gray *before* his own attack resolves.

**[DECISION] CP reduction order:** `cpCurrent = max(0, floor(spentHalving(cpMax − winded1 − laboring2 − gray2)))` — flat reductions first, Spent's halving last, floor at 0.

**Contests** (Feint, Beat, Hook, Disarm, Trip, Bind & Wind, Dirty Tricks, resisted band changes, ambush Stealth-vs-Perception) run through the same pipeline: two `RollBreakdown`s from the `ContestDef`'s attribute+skill pairs plus applicable Ledger collectors, margin computed, `riders` interpreted by `when` clause (`ON_WIN`, `ON_WIN_BY_5`, ...). Ties favor the defender/status quo (§1.1).

**Missiles** (§4.2): Aim/Loose/Reload tracked as conditions; Loose is a check vs. band TN (12 Long / 15 Far / 18 Far-moving) + target's GP if aware + cover/weather lines; a miss by 4+ into a melee redirects to a random participant via the seeded RNG. **Grapple** (§4.6): at Bound the pair carries a `GrappleRung`; each Round's Grappling Contest (+FRM Adj, +2 dominant) climbs/drops rungs; rung gates Bulk-0-only weapons, Called-Shot gap easing (−2 at Bound, −0 at Pinned), and escape Contests (Footwork vs. Grappling). **Reading** (§1.9): once per Round, free, `BTL vs TN 12 + style Obscurity + opponent CUN Adj`, rolled server-side; success climbs `tempFamiliarity[opponentId]` one rung and upgrades that player's fog-of-knowledge fidelity (§9.7).

**Determinism & replay.** `fold(initialState, eventLog) === finalState` and `replay(seed, inputs) === eventLog`. Any encounter can be re-run from its inputs; the replay viewer (M6) is a scrubber over this fold. GM overrides are events too — replays show them, flagged.

**Unit-test seams.** Each of these is an exported pure function, testable without an encounter:

- `bonus(score)`, `adj(score)`, `craft(char, weapon|guardMode)`, `combatPool(char)`
- each Ledger collector `(ctx) => LedgerLine[]` (measure, condition, situation, ...)
- `marginToOutcome(margin, nat)` — including the nat-20 row promotion ordering
- `netDamage(weapon, bracket, attacker, armor, location)` and `damageToWound(net)`
- `clockReducers`: `applySpCost`, `applyBlood`, `applyStress` (with ER soak and the
  Overwhelming min-1 rule), `staminaBand(sp, spMax)`, `stressState(stress, char)`
- `legalManeuvers(combatant, opponent, content)` — the wizard's filter is engine
  code, so UI legality and server validation can never disagree

---

## 9.5 Turn and phase state machine (server-enforced)

```
 LOBBY ---> SETUP ---> +==================== ROUND n =====================+ ---> END
 (join,     (GM:       |                                                  |  (aftermath:
  roles)    terrain    |  [INITIATIVE: round 1, or when GM declares       |   ER awards,
            profile,   |   the fight broken & re-formed]                  |   wound record,
            roster)    |                 |                                |   log export)
                       |                 v                                |
                       |   DECLARE  (reverse initiative, strictly         |
                       |   |         sequential; server rejects           |
                       |   |         out-of-order declarations)           |
                       |   v                                              |
                       |   ALLOCATE (all engaged combatants in            |
                       |   |         parallel: commit hash, then          |
                       |   |         server calls for simultaneous        |
                       |   |         reveal once all hashes are in)       |
                       |   v                                              |
                       |   RESOLVE  (engine steps pair by pair in         |
                       |   |         initiative order; suspends for       |
                       |   |         GRIT_PLUS4 / RIPOSTE_OR_VOR /        |
                       |   |         WOUND_DOWNGRADE interrupts)          |
                       |   v                                              |
                       |   UPKEEP   (auto: SP costs, Blood drain,         |
                       |             collapse & Pain checks, Breathe      |
                       |             recovery, Daze fade, Stress          |
                       |             state transitions, Reading           |
                       |             prompts, Rally prompts)              |
                       +===================== loop ======================+
```

Phase completion obligations (what the server waits for before advancing):

| Phase | Complete when |
|---|---|
| DECLARE | every conscious, non-Black combatant has a declaration (mooks: GM/squad default) |
| ALLOCATE | every engaged `NAMED` combatant's hash received, then every reveal verified |
| RESOLVE | engine reports no pairs left and `pendingInterrupts` is empty |
| UPKEEP | all auto effects applied and every `upkeep-prompt` answered or timed out |

Rules of the machine:

- Transitions are server-initiated only. Clients *request*; the server advances when the phase's obligations are met **or the GM force-advances** (§9.7) — a missing player never deadlocks the table.
- DECLARE enforces reverse initiative (§1.2): the server prompts combatants one at a time, slowest first, and broadcasts each public declaration as it lands — fast fighters see the slow ones' intent, exactly as the rule intends. CP allocation is *not* part of the declaration.
- ALLOCATE is the commit-reveal barrier (§9.9). Mooks skip it: the GM sets a standing split per mook squad. **[DECISION]** Only `NAMED` combatants commit-reveal.
- UPKEEP is fully automatic except where a rule requires a choice or a roll the GM may want secret (collapse checks for hidden NPCs); those surface as `upkeep-prompt`s.
- END writes the aftermath record: per-combatant wounds with locations, Blood, death clocks (`TGH Bonus ÷ 2` minutes, §3.3), GM ER-award worksheet (1–5 per genuine peril), Grit changes, and log export.

---

## 9.6 Player view

Single-page layout, three columns: **sheet | fight | receipts**.

- **Sheet panel.** Attributes with Bonus/Adj precomputed; Crafts precomputed per weapon and per Guard mode (Parry/Block/Void/Wrestle); Techniques listed with grade and source. Read-only during a fight except gear swaps the GM approves.
- **Condition dashboard.** The three clocks as dials: Stamina (band thresholds ⌊⅔⌋/⌊⅓⌋ marked, band name shown), Blood (markers at 4 and 8), Stress (current state chip White/Yellow/Red/Gray/Black with the *next* threshold shown as "Gray at N"). Derived penalties are displayed as the exact Ledger lines they will produce. **Gray-cap warning:** when in Gray, every skill on the sheet re-renders at `min(skill, grayCap(ER))` with the capped value highlighted — the Prize Student *sees* his 85 become 30.
- **Band strip.** The positional UI (per non-goal N1): one horizontal strip per opponent — `FAR · LONG · SWORD · CLOSE · BOUND` — with your marker on the current band, your weapon's optimal bands shaded, mismatch penalties printed on the off bands, and the grapple ladder (`Even Clinch → Dominant Tie → Down → Top Control → Pinned`) unfolding below Bound when entered. The pair's Vor/Nach state renders on the same strip (a chevron pointing at the Vor-holder; Press shown as a pushing chevron). This strip *is* the battlemap.
- **Declaration wizard.** Stepper: target → maneuver → guard mode → movement. The maneuver list is filtered to what is *legal now*: current band vs. `legalBands`, Schooling grade, weapon tags, Laboring's All-Out/Charge/Rush ban, Gray's Basic-only gate (with the Discipline TN 15 attempt offered explicitly). Every maneuver shows a tooltip with `rulesText` verbatim from the content pack. Illegal options are shown greyed with the reason ("spear at Close: −4 mismatch" is legal-but-lined; "Stop Hit: requires Master" is blocked).
- **CP slider.** A single AP↔GP slider over `cpCurrent` (which already shows Condition reductions), plus unengaged conversion options. **Commit** button hashes locally (`protocol` provides the canonical serializer), sends the hash, then locks the slider. Reveal is automatic when the server calls for it. Other players see only "committed ✓".
- **Ledger receipt.** Every roll involving you renders as an itemized receipt: die, then every line with category chip, label, signed value; total; margin; outcome row. Tapping a line shows its source rule. Receipts are the product's soul — they are how players learn the system.
- **Grit toasts.** Interrupt windows arrive as modal toasts with a server countdown (default 20 s, GM-tunable): "Your Guard lost by 3 — spend 1 Grit for +4? (would turn Bite into Defended)". Timeout = decline.
- **Private information.** You always see: your own concealed gear, your own Familiarity rungs and Reading results, your own CP split and receipts. You see of opponents only what you have earned: style shown at rung fidelity — Ignorant: "an unfamiliar style"; Acquainted: tradition name; Practiced: school name + Obscurity; Intimate: school, known Signature techniques. NPC clocks render as coarse GM-authorized descriptors ("bleeding", "laboring"), never numbers.

---

## 9.7 GM view

Everything a player sees for any combatant, plus:

- **Encounter builder.** Terrain Profile picker (the five entries of §4.4, with presets: tourney list, alley at Matins, the ford, burning stable) and a **Ledger line editor** to add arbitrary lines (category, label, ±2/±4/±8 or custom, visibility per line).
- **Roster manager.** Full NPC sheets for named fighters; **mook quick-stats** (Craft, Quick Guard total, CP with standing split, wounds-to-drop) creatable inline; squads that share declarations and morale (Ch. 7 Cohesion — the data model carries `side` and squad ids now, mechanics land in M5).
- **Initiative & phase rail.** Live phase indicator, who the table is waiting on, per-combatant status, and **force-advance** (skip a declaration, auto-reveal a commit as its committed value or void it, auto-decline interrupts).
- **All-secrets table.** Every combatant's exact clocks, CP splits (after reveal; before reveal, commit status only — the GM cannot see uncommitted splits either, see §9.9), wounds, Grit, Familiarity maps, concealed gear.
- **Override console.** Edit any roll, line, clock, band, tempo flag, or wound post-hoc. Every override emits a `GM_OVERRIDE` event with prior value and optional reason; overrides are visible in the log to the GM always, to players if flagged public. Undo = compensating override.
- **Secret roll button.** Roll anything (check, contest, Reading, ambush Stealth vs. Perception) with results visible to GM only; optionally publish later. Uses the same seeded RNG stream so replays hold.
- **Morale & cohesion prompts.** UPKEEP surfaces pending Nerve/collapse/Pain checks per combatant with roll-secret/roll-open buttons.
- **Fog-of-knowledge controls.** A matrix: for each player × NPC, what style fidelity they currently hold (auto-maintained from Familiarity, GM-editable). Also toggles for revealing NPC names, wound descriptors, and concealed gear discovery.
- **Session log export.** Markdown or JSON dump of the event log at any time; the END screen does it automatically.

---

## 9.8 Realtime protocol

WebSocket, JSON messages, all validated by zod schemas in `packages/protocol`. `S→C*` means server broadcast, filtered per recipient (§9.9).

| Message | Dir | Payload (key fields) | Who sees it |
|---|---|---|---|
| `join` | C→S | roomCode, roleToken?, name | server |
| `joined` | S→C | roleToken, snapshot(filtered), logSeq | joiner |
| `room-state` | S→C* | filtered EncounterState snapshot | all (each filtered) |
| `phase` | S→C* | from, to, waitingOn[] | all |
| `declare-request` | S→C | combatantId (your turn in reverse-init) | that player / GM |
| `declare` | C→S | ActionDeclaration | server |
| `declaration` | S→C* | public fields of the declaration | all |
| `commit` | C→S | AllocationCommit (hash only) | server |
| `commit-status` | S→C* | combatantId, committed: true | all (hash withheld) |
| `reveal-request` | S→C* | round (all hashes are in) | committed players |
| `reveal` | C→S | AllocationReveal (ap, gp, nonce) | server (verifies hash) |
| `resolve-step` | S→C* | EngineEvents batch (filtered) | per visibility |
| `interrupt-open` | S→C | InterruptRequest, options, deadlineMs | target player / GM |
| `interrupt-response` | C→S | interruptId, choice | server |
| `upkeep-prompt` | S→C | pending check/choice descriptor | target / GM |
| `upkeep-response` | C→S | promptId, choice | server |
| `reading-attempt` | C→S | combatantId, targetId (§1.9, once/Round) | server |
| `reading-result` | S→C | new rung or failure | that player / GM |
| `gm-override` | C(GM)→S | patch, reason, visibility | server; logged |
| `gm-secret-roll` | C(GM)→S / S→C(GM) | roll spec / RollBreakdown | GM only |
| `log-append` | S→C* | EventLog entries (filtered) | per visibility |
| `error` | S→C | code, message, refSeq | sender |

**Reconnection/resume.** Client reconnects with `join{roleToken, lastSeq}`; server replies with a filtered snapshot plus `log-append` of entries after `lastSeq`. Because state is a fold over the log, resume is exact — including a half-resolved Exchange waiting on an interrupt (the client re-receives the open `interrupt-open`). Idempotency: all C→S mutations carry a client `requestId`; the server dedupes.

---

## 9.9 Security and fairness

- **All dice are server-side.** Per-encounter seed generated at SETUP (`crypto.randomBytes`), stored with the encounter; every draw increments the logged cursor. Optionally publish `SHA-256(seed)` at fight start and the seed at END so the table can audit the whole fight post-hoc.
- **Commit-reveal for CP splits** (§1.5). `hash = SHA-256(canonicalJSON({combatantId, round, ap, gp}) + nonce)` with a client-random 128-bit nonce. The server stores only the hash until every engaged named combatant has committed, then requests reveals, verifies each hash and `ap + gp ≤ cpCurrent`, `ap, gp ≥ 0`, and rejects mismatches (GM prompted to void or force). No party — including the GM's client — can see a split before the simultaneous reveal. This is the digital closed fist of chits.
- **Role-scoped payload filtering, server-side only.** Every event and state field carries `visibility` (`public` / `owner` / `gm`). The filter in `packages/protocol` produces per-recipient views; **hidden fields are never serialized to a client that lacks them** — secrecy must survive a hostile client with devtools open, so it is never enforced client-side. NPC sheets, GM secret rolls, concealed gear, other players' splits, and gm-visibility Ledger lines simply do not cross the wire. **[DECISION]** On a player's *own* receipt, a gm-visibility line shows its value with a masked label ("——") — the roller already knows the total, so masking the value would protect nothing, but the label may name a secret.
- Role tokens are HMAC-signed; room codes rate-limited; GM actions require the GM token. No PII beyond a display name.

---

## 9.10 Testing

- **Golden tests.** Every worked example of play in Chapter 7 is encoded as a fixture: `{contentPins, seed, initialState, scripted inputs} → expected EventLog`. (Chapter 7 is being written in parallel; fixtures land with it, and the fixture format is frozen now so the two chapters converge.) Goldens are the contract that a refactor changed nothing.
- **Property tests** (fast-check):
  - Every `RollBreakdown`: `total === die + Σ lines` — the Ledger always sums to the roll.
  - Clocks: Blood and wound-penalty totals are monotone non-decreasing under damage events; SP never < 0; `ap + gp ≤ cpCurrent` after any sequence of reductions; no negative pools anywhere.
  - Gray cap: no skill contributes a Bonus above `floor(grayCap/10)` while `stressState === 'GRAY'`.
  - Determinism: `resolveStep` twice from identical inputs ⇒ identical outputs; fold(log) round-trips through snapshot/restore.
  - Margin table is total and exclusive: every integer margin maps to exactly one outcome row.
- **Content validation.** JSON Schema for every spec type; CI rejects a pack with unknown `RiderEffect` ops, bands outside the enum, or a Technique referencing a missing school.
- **Simulation harness.** Monte Carlo runner in `packages/engine` (node script, no server): pit two archetypes (e.g., Prize Student vs. Old Soldier of §3.5) for 10k fights per matchup; emit win rates, mean Rounds, wound distributions, Gray-entry rates. Rendered as balance dashboards (M6). Acceptance target from §3.5: Prize Student vs. Old Soldier ≈ even *in the alley* (low-prep, ambush-prone sims) and lopsided in salle conditions.

---

## 9.11 Build order

| Milestone | Scope | Exit criterion |
|---|---|---|
| **M1** | `engine` + `content` core: checks, Exchange, margins, damage, wounds, bands, Vor/Nach; CLI/hotseat duel of two named fighters | a full duel runs deterministically from a seed; goldens green |
| **M2** | `server` rooms, WebSocket protocol, commit-reveal, player & GM views, receipts | 1 GM + 2 players run a duel over the network; reconnect works |
| **M3** | Three clocks & full condition automation: Stamina bands, Blood, Daze, Stress states, Gray caps, readiness, interrupts (Grit, Riposte) | the death spiral of §3.7 emerges in play without GM math |
| **M4** | Techniques DSL complete; all twelve schools shipped as content; Familiarity & Reading; fog-of-knowledge | a new school ships as JSON with zero engine changes |
| **M5** | Mooks, Quick Guard, squads, morale/Cohesion, melee scale, missiles & mounts | Chapter 7's melee scenario runs with 12+ combatants |
| **M6** | Polish: replay viewer, balance dashboards, content editor UI, log exports | a fight can be replayed step-by-step from its log |

Each milestone ships behind the previous one's tests; the engine's purity is the non-negotiable that makes M6 free instead of impossible.

---

*End of the book. The rest is a repository.*
