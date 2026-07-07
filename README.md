# CROSSING STEEL
### A Grand Manual of Historical Combat for Tabletop Play

*A d20-tradition combat system for medieval Europe, the Middle East, and Eurasia — from the alleyway to the melee.*

---

## What This Is

**Crossing Steel** is a complete, self-contained medieval combat system in the d20 tradition, built on three convictions:

1. **Real fights are decided before the blades touch.** Preparation, nerve, fatigue, terrain, reach, and the ability to read an opponent in real time matter as much as skill with a weapon. Every one of those is a first-class input to this system.
2. **The historical masters already solved this.** The fechtbücher of Liechtenauer and Fiore, the furusiyya manuals of the Mamluk sultanate, the Byzantine military treatises, and the accounts of steppe warfare are a fifteen-hundred-year design document for how humans actually fight with steel. This system is built from them, and its regional traditions can be matched against one another through one generalized framework.
3. **The gap between the training hall and the street is the most interesting thing in combat.** A system that cannot distinguish a drilled duelist from a blooded killer cannot model a real fight. Ours can.

## The Book

| Chapter | File | Contents |
|---|---|---|
| Introduction & Core System | [01-core-system.md](rulebook/01-core-system.md) | The dice, the Exchange, Tempo (Vor/Nach/Indes), the Combat Pool, measure and range bands, maneuvers, resolution, damage — and the **Ledger**, the generalized inputs framework |
| The Fighter | [02-the-fighter.md](rulebook/02-the-fighter.md) | Sixteen attributes scored out of 100, skills, technique grades, Experience Rating, backgrounds, and the full character sheet template |
| Mind and Body | [03-mind-and-body.md](rulebook/03-mind-and-body.md) | Composure and the five arousal states, fear and the freeze, fatigue and exhaustion, wounds and blood, school training vs. real experience, dirty tricks and honor codes |
| Arms, Armor & Ground | [04-arms-armor-ground.md](rulebook/04-arms-armor-ground.md) | Weapon tables (Europe, Middle East, Eurasia), armor as damage reduction, the Terrain Profile, mounted combat, missile combat, fighting outnumbered |
| The Traditions | [05-traditions.md](rulebook/05-traditions.md) | The documented fighting traditions of medieval Europe, the Middle East, and Eurasia, with their sources, doctrines, and technical vocabularies |
| The Twelve Schools | [06-the-twelve-schools.md](rulebook/06-the-twelve-schools.md) | Twelve playable schools of combat — philosophy, signature techniques, codes of honor, claims to fame, and how they match up |
| Running the Fight | [07-running-the-fight.md](rulebook/07-running-the-fight.md) | The Game Master's chapter: NPC tiers, morale and the rout, building scenarios from knife fight to melee, worked examples of play |
| Sources | [08-sources.md](rulebook/08-sources.md) | Annotated bibliography — every historical and modern source used, and what each provides |
| Web Application Specification | [09-webapp-spec.md](rulebook/09-webapp-spec.md) | Full coding spec for a digital table: player views, GM console, real-time exchange resolution engine |
| The Bestiary | [10-bestiary.md](rulebook/10-bestiary.md) | Twelve creatures that fight with natural weapons — eight beasts, four monsters of the sagas, Nights, and Shahnameh — plus the traits that run them |

## The System in Sixty Seconds

Every check is **d20 + Attribute Bonus + Skill Bonus + Ledger modifiers** against a difficulty or an opposed roll. Attributes and skills run 0–100; divide by 10 for the bonus.

Combat runs in three-second **Exchanges**. One fighter holds the **Vor** (the initiative); the other fights from the **Nach**. Each Exchange you secretly split your **Combat Pool** between Attack and Guard, pick a maneuver, and reveal. Margins of success decide whether a blow grazes, bites, or kills. Meanwhile three clocks are always running: **Stamina** (fights exhaust real people in under a minute), **Blood** (wounds leak), and **Composure** (fear degrades everyone — the question is how fast, and what your training leaves you when it does).

A knife in an alley, a tavern brawl, a judicial duel in full harness, a wedge of Mamluk lancers meeting a shield wall: same engine, different inputs.

## The Digital Table

The system runs as a local web app — GM console, per-player fighter views, the whole engine automated with itemized dice receipts. Zero dependencies:

```
cd app
node server.js        →  http://localhost:8420
```

See [app/README.md](app/README.md) for the table guide.
