---
name: One More Mob
description: A warm inked serial in plum and bone; 1-bit pixel art lit by ember for the gamble and gold for the reward, with results stamped where they happen.
colors:
  ink: "#2a1d24"
  paper: "#ece4d6"
  ember: "#d47634"
  gold: "#e0a020"
  blood: "#e05040"
  leaf: "#80c030"
  hero-bone: "#f6f0e4"
typography:
  stamp:
    fontFamily: "Shippori Mincho B1, Yu Mincho, serif"
    fontSize: "46px"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.02em"
  stamp-big:
    fontFamily: "Shippori Mincho B1, Yu Mincho, serif"
    fontSize: "58px"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.02em"
  odds:
    fontFamily: "Shippori Mincho B1, Yu Mincho, serif"
    fontSize: "26px"
    fontWeight: 800
    lineHeight: 1
  action:
    fontFamily: "Shippori Mincho B1, Yu Mincho, serif"
    fontSize: "24px"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "0.02em"
  title:
    fontFamily: "Shippori Mincho B1, Yu Mincho, serif"
    fontSize: "22px"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "0.01em"
  card-title:
    fontFamily: "Shippori Mincho B1, Yu Mincho, serif"
    fontSize: "20px"
    fontWeight: 800
    lineHeight: 1.1
  gear-name:
    fontFamily: "Shippori Mincho B1, Yu Mincho, serif"
    fontSize: "16px"
    fontWeight: 800
    lineHeight: 1.15
  narration:
    fontFamily: "Shippori Mincho B1, Yu Mincho, serif"
    fontSize: "13.5px"
    fontWeight: 500
    lineHeight: 1.4
  body:
    fontFamily: "Zen Kaku Gothic New, Yu Gothic, sans-serif"
    fontSize: "15px"
    fontWeight: 500
    lineHeight: 1.4
  sub:
    fontFamily: "Zen Kaku Gothic New, Yu Gothic, sans-serif"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: 1.2
  label:
    fontFamily: "Zen Kaku Gothic New, Yu Gothic, sans-serif"
    fontSize: "11.5px"
    fontWeight: 900
    lineHeight: 1.2
    letterSpacing: "0.14em"
  toggle:
    fontFamily: "Zen Kaku Gothic New, Yu Gothic, sans-serif"
    fontSize: "13px"
    fontWeight: 900
    lineHeight: 1
    letterSpacing: "0.1em"
rounded:
  none: "0px"
spacing:
  gutter: "10px"
  frame: "2px"
  frame-heavy: "3px"
  panel-pad: "10px 10px 12px"
components:
  button-attempt:
    backgroundColor: "{colors.ember}"
    textColor: "{colors.ink}"
    typography: "{typography.action}"
    rounded: "{rounded.none}"
    padding: "10px 12px"
    height: "66px"
  button-boss:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.action}"
    rounded: "{rounded.none}"
    padding: "10px 12px"
    height: "66px"
  button-action-disabled:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
  button-go:
    backgroundColor: "{colors.ember}"
    textColor: "{colors.ink}"
    typography: "{typography.gear-name}"
    rounded: "{rounded.none}"
    padding: "0 16px"
    height: "44px"
  button-go-quiet:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.gear-name}"
    rounded: "{rounded.none}"
    padding: "0 16px"
    height: "44px"
  button-nav:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    height: "44px"
    width: "44px to 96px"
  gear-panel:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "{spacing.panel-pad}"
  toggle:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.toggle}"
    padding: "0 8px"
    height: "44px"
    width: "60px"
  verdict-chip:
    backgroundColor: "{colors.ember}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    padding: "3px 6px 2px"
  narration-box:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.narration}"
    rounded: "{rounded.none}"
    padding: "6px 10px 7px"
---

# Design System: One More Mob

## Overview

**Creative North Star: "The Long Journey"**

One knight on one road that keeps going. The page is a serial told in warm ink: plum lines on bone paper, heavy square frames, wide gutters, and pixel art that carries the colour of each place the knight reaches. Every zone has its own sky and ground, sampled from its island; every gear tier has its own colour; the road changes hue as you travel it, and the frames around it stay the same. The look should feel lantern-lit, stark and readable, playful without turning cute.

The page is one phone column, at most 480px, on a plum desk. The battle panel takes the top, a title line names the zone and the gold, two gear cards sit at equal scale, and the two actions own the thumb zone. Map and Items open as full-height pages over the column. Results land where they happen: an attempt stamps its gear card, a boss fight or time away stamps the battle panel. There is no full-screen splash. Refuses the dark-fantasy HUD (gold trim, glow, bevels) and the cheerful kids-comic look.

**Key Characteristics:**
- Plum ink and bone paper for every frame and letter; ember means go or gamble; one gold means reward.
- Colour lives in the art: per-zone skies and grounds, per-tier gear colours, the Map's isometric islands.
- 1-bit pixel sprites (Kenney 1-Bit Pack, CC0) tinted per use, with a 1px ink rim like the island tiles; whole-pixel zoom, smoothing off.
- Square panels, 2px ink frames, a 10px gutter.
- Shippori Mincho B1 speaks (titles, numbers, story); Zen Kaku Gothic New labels (small, heavy, tracked).
- Results are stamps: a word pressed onto a card over a colour burst or an ember slash.

## Colors

A warm two-value page (plum ink on bone) with two working hues, ember and gold, and the art's own colours inside the frames.

### Primary
- **Lantern Ember** (`ember`, CSS `--accent`, JS `ACCENT`): the go and gamble colour. The Attempt button, Go and Fight when worth pressing, Forge on the Items page, WIN chips, the slash on a failed stamp, the streak heat that warms a gear card from the bottom. Lettering on it is ink (4.96:1).

### Secondary
- **Reward Gold** (`gold`, CSS `--gold`, JS `GOLD`): reward only. The gold count (with an ink outline on bone, which carries its contrast), floating gold numbers, the boss crown, the rays behind a boss or away result, the page flash on a big win, the panel wash on a crit or jackpot.

### Tertiary
- **Wound Red** (`blood`, JS `BLOOD`): the enemy's HP fill on the ink gauge track, and the hero flashing when struck.
- **Field Green** (`leaf`, JS `LEAF`): the hero's HP fill during a boss fight.

### Neutral
- **Plum Ink** (`ink`, CSS `--ink`, JS `INK`): every frame, letter, rule and sprite rim; the desk behind the page; the Map's backdrop; `theme-color`. Taken from the island tiles' outline colour.
- **Bone Paper** (`paper`, CSS `--paper`, JS `PAPER`): the page, every panel and dialog, captions and balloons, effect bodies.
- **Hero Bone** (`hero-bone`, JS `HERO_COL`): the knight's body, a touch lighter than paper so it reads on every zone's sky.

Art palettes live in code, not in tokens: `ZONE_COL` (each zone's main and ground colour, sampled from its island; the sky is the main colour mixed 40% toward paper) and `TIER_COL` (one colour per gear tier, cycling after 20). Pale tiers are darkened toward ink before they're used for stamp rays on bone.

### Named Rules
**The Ember Means Go Rule.** Ember marks only what you press to act or gamble, and the gamble's own feedback. Selection, state and navigation never use it.

**The One Gold Rule.** Gold is reward and nothing else, always the same #e0a020, outlined in ink when it sits on bone.

**The Colour Lives In The Art Rule.** UI chrome stays plum and bone. New colour enters through sprites, skies, islands and tier colours, not through tinted panels or coloured text.

## Typography

**Title Font:** Shippori Mincho B1, 500 and 800 (fallback Yu Mincho, serif)
**UI Font:** Zen Kaku Gothic New, 500 and 900 (fallback Yu Gothic, sans-serif)

**Character:** a calligraphic serif for anything spoken or counted, against a heavy, tracked grotesque for labels. Both are self-hosted Latin subsets in `assets/fonts/`, `font-display: swap`. Words are in sentence and title case; only Zen labels are uppercase.

### Hierarchy
- **Stamp** (Mincho 800, 46px, -0.02em): the result word on a gear card (`+N`, `Failed`, `0/10`); 30px for a miss; 20 to 30px on smaller cards.
- **Stamp big** (Mincho 800, 58px): long-shot wins, +10/+15/+20 milestones, and every battle-panel result (`Drop`, `Beaten`, `Defeated`, away gold).
- **Odds** (Mincho 800, 26px): the percentage on each gear card.
- **Action** (Mincho 800, 24px, 0.02em): the Attempt and Boss words.
- **Title** (Mincho 800, 22px): the zone name and the gold numeral (tabular); page headings on Map and Items at 24px.
- **Card title** (Mincho 800, 20px): zone and boss names on Map cards; item names on the Items page at 17px.
- **Gear name** (Mincho 800, 16px): gear card names, Go and Forge buttons.
- **Narration** (Mincho 500, 13.5px, 1.4): the battle caption and Map reads.
- **Body** (Zen 500, 15px, 1.4); **Sub** (Zen 500, 12px): action sub-lines, cost, odds lines.
- **Label** (Zen 900, 11.5px, 0.12 to 0.14em, uppercase): chapter, GOLD, stat lines, HP gauge names, verdict chips, nav buttons, section heads.

Canvas numerals (`+n`, damage, gold) are Mincho 800 with a counter-colour stroke of 0.2 of their size.

### Named Rules
**The Two Voices Rule.** Mincho speaks (titles, numbers, story); Zen labels (small, heavy, tracked). Never swap them.

## Layout

One column, `max-width: 480px`, `100dvh`, centred on the plum desk. CSS grid with the 10px gutter as both padding and gap, plus safe-area insets. Rows: `clamp(140px, 25dvh, 210px) auto auto 1fr` for the battle strip, title line, gear pair, then a flexible row whose controls sit at the bottom in thumb reach. The battle is secondary: a short strip, never the focus. The spare height between the gear and the buttons stays empty on purpose: the card dots and the Auto tag already say what is new or running. The title line sits on a 2px ink rule. Gear is two equal columns; actions are 1.6fr / 1fr. Below the actions, one row that never grows: ×1 / ×10 at left, then Map and Journal. Every other page lives in the Journal, however many systems unlock.

Map and Items are full-height dialogs in the same 480px column, with a sticky header (heading, close) on a 2px rule and a single list of framed cards with the gutter between them.

Touch targets are at least 44px; actions are 66px.

**The One Gutter Rule.** Every gap between framed elements is `--gutter`.

## Elevation & Depth

Flat. No drop shadows, blur, glow or bevels. Depth comes from the battle scene itself (sky, distant island landmark, ground slab with a lit top edge) and from overlap. Selection is a heavier frame, not lift. Box shadows appear only as inset frame weight: the 3px inset ring on the selected gear card, a 1px ring on worn items, a bottom bar on a held Attempt and on Items when something new landed. The focus ring is a 3px ink outline with a 6px paper halo so it reads on any surface. The one gradient is the streak heat: ember rising from a gear card's foot as a miss streak grows.

**The Frame Weight Rule.** Emphasis is frame weight: 2px at rest, 3px inset when selected, dashed when disabled, locked or worse.

## Shapes

Square corners everywhere. Frames 2px; locked zones and bosses, disabled actions and worse equips take a dashed frame. Organic forms live only in the art and effects: elliptical speech balloons with a tail, the ember slash across a failed stamp, the conic ray burst behind a win, the isometric islands. Sprites and their effects are square pixels.

## Components

### Action Buttons
Confident blocks in the thumb zone.
- **Attempt:** ember block, ink lettering, 2px ink frame, Mincho word plus a Zen sub-line (item, odds, cost; ×10 shows the full cost). Hold 600ms to repeat; an ink bar along the bottom shows while it repeats.
- **Boss:** paper block, 2px ink frame; the sub-line names the target boss with a WIN chip and time when beatable, "too strong" otherwise. Reads Leave during a fight.
- **Pressed:** down 2px. **Disabled:** paper fill, dashed frame.

### Gear Cards
The whole card is the button (`aria-pressed`). Mincho name, 104px canvas art (the tier's sprite in its tier colour, ink-rimmed), `+N` Mincho numeral top right, a labelled miss tally bottom right ("15 MISSES", marks cap at two groups of five), Zen stat label showing the hero's total (the number bosses check), Mincho odds with Zen cost. While Auto-forge works on a card, a small framed Zen tag sits top left of its art: `AUTO · 7S` counting down, `AUTO · WAITS` or `AUTO · DONE`. **Selected:** 3px inset ink ring. A miss streak warms the card with ember from the bottom.

### Result Stamps
The signature moment. A word lands on the card where the result happened, over a paper veil:
- **Win:** a conic ray burst in the item's tier colour (gold on the battle panel), the word scales in from 1.6×.
- **Fail:** an ember diagonal slash, the card shakes. The line below gives the cost and the streak it feeds (`−40 g · 9 in a row`).
- Detail and kicker lines sit on a small paper plate, so neither the rays nor the slash cross them.
- **Every win** says what it gained below the word (`ATK 16 → 18`; `Gives ATK …` for a bag item). On a gear card the word grows with the odds against it, from 40px for a sure +1 to about 54px, and holds from 0.9s up to 1.6s. A hit after 3 or more misses names the streak in a kicker above (`after 9 misses`); an Auto-forge hit is kicked `Auto-forge`.
- **Big:** long-shot wins and milestones stamp at 58px for 1.8s and flash the page gold; battle-panel results hold 2.8s with a kicker line above and detail lines below.
- Fails last about 0.9s.

### Buttons: Go, Fight, Forge
Mincho 16px on a 2px frame, 44px tall. Ember when worth pressing (Go on an open zone, Fight on a winnable boss, Forge); paper otherwise; dashed when disabled or when an Equip would lower your stats.

### Navigation
Map and Journal: 44px-tall paper buttons with a 2px frame and a Zen label (11.5px, 0.06em) beside the toggle. The Journal is a full-height page of small cards, three across: a 1-Bit icon (Kenney, 32px), a one-word Mincho name and one Zen number (Items: bag count; Bestiary: its ×bonus; Auto: the countdown), with no flavour text and no target numbers. A running system inverts to ink; an 8px ember square at the top right marks something new, on the card and on the Journal button. Cards appear only once their system unlocks; opening a card stacks its page over the Journal, so Close returns there. Inside the Map, Zones / Bosses tabs share the ×1 / ×10 toggle style. Wipe save is an underlined Zen label with no frame. Each full-height page ends in a footer bar (paper, 2px ink top rule) holding a framed Close at right; content scrolls under the rule, and on the Bestiary it reads Back while an entry is open.

### Toggle
×1 / ×10: borderless Zen 900 13px cells, at least 44 by 44px; the on state is a 3px ink underline. Every on/off or pick-one choice uses this style (Map tabs, Auto-forge Off / On, Works on Blade / Coat), never ember.

### Map and Item Cards
Framed list cards with the gutter between them. Map zone cards show the zone's island (locked: a 12% silhouette, dashed frame); boss cards show the crowned boss sprite and a WIN or LOSE chip with a fight read. The current zone inverts to ink. Item rows put a 56px sprite left of the name, stat and odds, with Forge, Equip and Throw away below; worn items carry a heavier frame.

### Auto Page
One framed box: Auto-forge's name, tick and live status (item, odds, cost, next try or why it waits, tries · hits · gold spent) with the Off / On toggle top right; below it, rows on 1px rules with a Zen label left and the control right: Works on (Blade / Coat toggle), Stop at (a framed select, +1 to +20), Keep gold (a framed number field). Controls are 44px tall, Mincho numerals, square. The head's status is Mincho 22px (`Next try in 7 s`, `Waiting for gold`, `Stopped at +20`) over a 6px framed tick bar that fills towards the next try. **On:** the head inverts to ink, as the Map's current zone does. Keep gold echoes what you type (`Keeps 250K g`, or `Spends down to 0 g`). Auto-forge holds its tick while you hold Attempt or a stamp is still on its card. The page is built once on open and only its text updates each tick.

### Battle Panel
Sky in the zone's main colour mixed toward paper, a half-scale island landmark top left (hidden on short panels), rain on two zones, a ground slab in the zone's dark tone with a lit top edge and ink rules. The bone knight's sword is redrawn in the Blade's tier colour; mobs use the zone colour darkened, packs overlap with ink rims; bosses are the zone's mob at 1.5× under a gold crown. Effects (`assets/fx.png`) are paper bodies with an ink rim. HP gauges are an 8px ink track with a red (enemy) or green (hero) fill and a bone label with an ink edge. A kill leaves a small ring the size of the mob that fades as it grows; the big ring is kept for boss kills and jackpots. One impact mark per hit (the slash); no speedlines. Damage numbers are sized for the strip: plain hits 13 to 22px in paper with an ink edge, steady, gone in 0.6s and rising only part way so they stay under the gauge label; crits are ember with a slight tilt and land big, then settle. The gold number (19px, gold with an ink edge) is never smaller than a plain hit. Hit-stop holds only on crits and kills. Shake and the gold wash are kept for boss kills and jackpots. The enemy gauge drops its number while the mob falls. Battle stamps are sized to fit a 140px strip (34px, 40px big). The narration is for screen readers only; nothing covers the fight, and no line ever tells the player what stat to aim for.

## Do's and Don'ts

### Do:
- **Do** paint chrome in plum ink and bone paper; use ember only for go and gamble, gold only for reward.
- **Do** let colour come from the art: zone skies, tier colours, islands.
- **Do** rim sprites with 1px ink and keep zoom whole-pixel with smoothing off.
- **Do** stamp results on the card or panel where they happened.
- **Do** use Mincho for titles, numbers and story lines; Zen 900 tracked uppercase for labels.
- **Do** keep 2px frames, square corners, the 10px gutter, 44px minimum targets.
- **Do** gate shake, stamps, flashes and washes on `prefers-reduced-motion`.

### Don't:
- **Don't** add drop shadows, glows, blur or bevels.
- **Don't** round corners.
- **Don't** use ember for selection or state, or gold for anything but reward.
- **Don't** tint panels or text to add colour; put it in the art.
- **Don't** build gold-trimmed dark-fantasy HUD panels or a cheerful kids-comic look.
- **Don't** borrow characters, names or art from any reference work; fields, mobs, bosses and tiers stay original. Licensed packs the user owns (Kenney, CC0; Isometric Fantasy Tiles, CC-BY with credit) are fine.
