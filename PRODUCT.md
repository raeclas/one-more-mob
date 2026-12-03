# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Plain static HTML, CSS and JS in one `index.html`, no build step and no dependencies. Hosted on GitHub Pages (github.com/raeclas/one-more-mob, raeclas.github.io/one-more-mob) for playtesting.

## Users

The developer and a small group of friends playtesting. They play **phone first**, in short sessions: open the tab, check what was earned, take a few actions, close it.

## Product Purpose

One More Mob is an incremental RPG with idle elements (direction in VISION.md). The hero farms trash mobs for gold. Gold buys gear enhancement attempts at falling success chances. Bosses drop the next tier of gear and open the next field. Success means friends keep coming back for "one more" attempt or kill, and the moments when something happens feel worth watching.

## Positioning

The **enhancement gamble** is the active heart of the game. Farming stays idle. Each upgrade attempt is a dramatic, readable moment: risk, streaks, near misses, a payoff you see. Seeing your hero and the skill effects is part of the appeal.

## Operating Context

- Played in a mobile browser tab, often one-handed, in short check-ins between other things.
- Progress continues offline (currently capped at 8h) and saves to localStorage on the device.
- Playtest builds ship by pushing to `main`. GitHub Pages serves them.

## Capabilities and Constraints

- Current build: a text-only prototype. It has auto-farming, weapon/armor upgrades, boss fights, zone progression, offline gold, and a `BAL` balance block for tuning.
- Scaling reference: `SCALING-NOTES.md`, curves taken from a Warcraft III custom map. This is **loose inspiration only**. Scaling, mechanics and theme can change if that plays better. Names, art and content stay original.
- No accounts, no server, no monetisation.
- Open decisions: the exact enhancement risk model (whether failure can cost levels), the gear slots, the skill system, and the visual setting.

## Brand Commitments

- Name: **One More Mob**.
- Must not feel like generic AI-generated game UI. The user explicitly asked for anti-"AI slop".

## Evidence on Hand

- `index.html`: the working prototype.
- `SCALING-NOTES.md`: reference curves (step chances, +20 cap, tier ×1.5, field HP ×4–5, jackpot gold rolls).
- No art assets, sounds, players, or testimonials exist yet. Do not invent any.

## Product Principles

1. Idle earns, the player decides. Automation covers farming. Each upgrade attempt is an active, deliberate choice.
2. Every gamble is a moment worth watching: clear odds going in, a dramatic resolution, and visible consequences.
3. Built for a phone in one hand and a 30-second visit.
4. Numbers grow big and feel big. Progress is legible at a glance.
5. Original world. The reference shapes the feel, never the content.
