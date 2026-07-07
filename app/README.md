# Crossing Steel — the digital table

A local web app that runs the complete **Crossing Steel** combat system (the rulebook in `../rulebook/`): character and NPC creation, encounter setup with every external factor as a Ledger line, secret Combat Pool splits, full Exchange resolution with itemized dice receipts, the three clocks (Stamina, Blood, Composure), Familiarity reading, Grit, grappling, missiles, mook squads and Cohesion — with a GM console that sees everything and per-player views that see only what their fighter would.

**Zero dependencies.** No install, no build step. Node.js 18+ is all you need.

## Run it

```
cd app
node server.js
```

Then open **http://localhost:8420** — the console also prints your LAN address so players on other devices at the table can join from their phones or laptops.

- **GM**: enter a name → *Enter as Game Master* → build fighters in **Roster**, set the field in **Set the Field**.
- **Players**: enter a name → *Claim* their fighter (the GM must have created it, or edit/create after claiming).

State persists in `app/data/state.json` — kill the server and restart, the table is as you left it.

## The round, at the table

1. **DECLARE** — every player picks maneuver, technique, target, weapon and mode, called shot, defense, ward, and secretly splits their Combat Pool between Attack and Guard. The GM declares for NPCs (or hits *auto* for sensible defaults; mooks always auto well).
2. **RESOLVE** — one click. The engine runs the whole Exchange: Vor priority, contests, margins, armor by damage type, wounds with locations and pain/drop/knockdown checks, Daze, Stress triggers with ER soak, Gray-state skill caps, Riposte and Vor changes, then Upkeep (Stamina costs, blood loss, state shifts). Every roll carries an itemized **Ledger receipt**.
3. **REVIEW** — the GM gets a drafted battle summary, edits it into the tale worth telling (or the lie the players deserve), and can override any number on any fighter first.
4. **PUBLISH** — the summary goes to the players, along with their own dice receipts. Next round.

Between blows, players can spend **Grit** (steady, shrug a wound, seize the Vor) and make free **Reading checks** to climb Familiarity rungs against enemy schools.

Also automated: **Criticals** (§1.8b — natural 20s always touch and roll on the Telling→Legendary table, with Might widening the threat range and worsening the result), **localized wounds** (necks bleed extra, blood blinds, ribs break, legs fail — per the Chapter 1 table), **Armor Points & Wear** (soak absorbs each blow; hard hits batter the harness down over a fight), the **Chapter 10 bestiary** (twelve beasts and monsters with natural weapons and traits — pack, venom, dread, deathless, holdfast — added from the encounter setup screen like mooks), and a **🎲 roll-your-own-d20 toggle** on every declaration form: check it, roll the real die at the table, type the result, and the engine uses it for that attack.

## GM powers

Everything is overridable: clocks, wounds, states, bands, the Vor, doom boxes. Add or strike world **Ledger lines** mid-fight ("rain begins −2", side-scoped). Apply **stress triggers** from the Chapter 3 table. Trigger squad **Cohesion checks**. Roll secretly. End it when it's ended.

## Files

| File | What |
|---|---|
| `server.js` | HTTP + Server-Sent Events, authoritative state, role-filtered views, persistence |
| `engine.js` | pure rules engine — the whole of rulebook chapters 1–4 and 7 as functions |
| `content.js` | every table as data: weapons, armor, maneuvers, the twelve schools and their 48 techniques, backgrounds, mooks, terrain |
| `public/` | join page, player view, GM console — vanilla JS, no framework |
| `smoketest.js` | scripted end-to-end API test (`node server.js` on a port, then `node smoketest.js <port>`) |
| `fuzz.js` | randomized multi-round battle to shake the engine |
| `uitest.js` | runs the real GM & player pages in jsdom against the live server and clicks through a full round — the only file with a dependency (dev-only: `npm i jsdom` somewhere on your NODE_PATH, or run it from a folder that has it) |

## Deviations from the rulebook (deliberate, documented)

- **Declarations are simultaneous and hidden** rather than spoken in reverse initiative — the app keeps secrets better than a table can, and secrecy is the point of the Pool.
- A few of the most situational school techniques apply as flagged reminders/Ledger lines for GM adjudication rather than bespoke automation (each says so in its rules text). The override console is the escape hatch the rulebook's GM chapter promises.
- Chapter 9 of the rulebook specifies a grander build (TypeScript monorepo, commit-reveal hashing, event-sourced replay). This app is the zero-install table that runs tonight; Chapter 9 remains the blueprint for the cloud version.
