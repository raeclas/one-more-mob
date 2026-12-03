---
name: One More Mob
description: A stark black-and-white cinematic serial; 1-bit pixel sprites on paper, and every enhancement attempt cuts to a full-bleed splash page.
colors:
  ink: "#0c0c0c"
  paper: "#f3f3f0"
  accent: "#0c0c0c"
typography:
  splash-odds:
    fontFamily: "Shippori Mincho B1, Yu Mincho, serif"
    fontSize: "clamp(72px, 30vw, 132px)"
    fontWeight: 800
    lineHeight: 0.9
    letterSpacing: "-0.02em"
  splash-word:
    fontFamily: "Shippori Mincho B1, Yu Mincho, serif"
    fontSize: "clamp(52px, 19vw, 96px)"
    fontWeight: 800
    lineHeight: 0.95
    letterSpacing: "-0.01em"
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
  gear-name:
    fontFamily: "Shippori Mincho B1, Yu Mincho, serif"
    fontSize: "16px"
    fontWeight: 800
    lineHeight: 1.15
  verse:
    fontFamily: "Shippori Mincho B1, Yu Mincho, serif"
    fontSize: "16px"
    fontWeight: 500
    lineHeight: 1.5
  caption:
    fontFamily: "Shippori Mincho B1, Yu Mincho, serif"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: 1.4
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
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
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
  gear-panel:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "{spacing.panel-pad}"
  gear-panel-selected:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.none}"
    padding: "{spacing.panel-pad}"
  toggle:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.toggle}"
    padding: "0 8px"
    height: "44px"
    width: "60px"
  narration-box:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.narration}"
    rounded: "{rounded.none}"
    padding: "6px 10px 7px"
  splash-caption:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.caption}"
    rounded: "{rounded.none}"
    padding: "5px 9px"
---

# Design System: One More Mob

## Overview

**Creative North Star: "The Cinematic Serial"**

A stark black-and-white serial: black 1-bit pixel sprites on off-white paper, thin frames, wide paper gutters. The page is one phone column, at most 480px, on an ink desk. The battle panel takes the top, a title line names the field and the gold, two gear panels sit at equal scale, and the two actions own the thumb zone.

Every enhancement attempt cuts to a full-bleed splash page above the action bar: the odds held big in silence with one line of verse, then a hard cut to the verdict. State is shown by mark, not hue: tally strokes for fails, inversion for selection, a whole-panel invert for crits and jackpots. Refuses the dark-fantasy HUD (gold trim, glow, gradients) and the cheerful kids-comic look.

**Key Characteristics:**
- UI in two values only: ink and paper. One reserved accent knob, currently ink. Art may carry colour where it earns it (the Map's islands); the user relaxed strict black and white on 2026-12-03.
- 1-bit pixel sprites (Kenney 1-Bit Pack, CC0) tinted to ink or paper, drawn at whole-pixel zoom; dot screentone for skies, moons and backdrops.
- Square panels, 2px ink frames, 10px gutter.
- Shippori Mincho B1 for titles, numbers, odds and narrated lines; Zen Kaku Gothic New for UI labels, uppercase and tracked.
- All art is canvas-drawn at runtime. No shipping rasters.

## Colors

### Neutral
- **Ink** (`ink`, `#0c0c0c`): every frame, figure, solid and letter on paper; the desk behind the page; the ATTEMPT fill; the selected gear panel; the losing and holding splash ground; `theme-color`.
- **Paper** (`paper`, `#f3f3f0`): the page ground, every panel, caption and balloon fill, sprite rims and effect bodies, the winning splash ground.

### Reserved
- **Accent** (`accent`, CSS `--accent`, JS `ACCENT`): the single colour knob, currently aliased to ink. Undecided; the user picks it later. Nothing consumes it yet. When it is set it carries one job, not a second palette.

### Named Rules
**The Two Values Rule.** Only ink and paper are painted. Mid-tones come from dot screentone density, never from a grey.

**The One Knob Rule.** A colour enters only through `--accent` / `ACCENT`, one hue, one job.

## Typography

**Title Font:** Shippori Mincho B1, 500 and 800 (fallback Yu Mincho, serif)
**UI Font:** Zen Kaku Gothic New, 500 and 900 (fallback Yu Gothic, sans-serif)

Both are self-hosted Latin subsets in `assets/fonts/`, `font-display: swap`. Words in sentence and title case; only Zen labels are uppercase.

### Hierarchy
- **Splash odds** (Mincho 800, clamp(72px, 30vw, 132px), 0.9, -0.02em): the held percentage.
- **Splash word** (Mincho 800, clamp(52px, 19vw, 96px), 0.95): the verdict (`+N`, `Not yet`, `Severed`, `Fallen`).
- **Odds** (Mincho 800, 26px): the percentage on each gear panel.
- **Action** (Mincho 800, 24px, 0.02em): ATTEMPT and BOSS words.
- **Title** (Mincho 800, 22px): field name and gold numeral (tabular).
- **Gear name** (Mincho 800, 16px).
- **Verse** (Mincho 500, 16px, 1.5, max 24ch): the splash line under the odds.
- **Caption** (Mincho 500, 14px): splash corner caption and canvas speech balloons.
- **Narration** (Mincho 500, 13.5px, 1.4): battle panel caption.
- **Body** (Zen 500, 15px, 1.4); **Sub** (Zen 500, 12 to 13px): action sub-lines, cost, splash sub-line.
- **Label** (Zen 900, 11.5px, 0.12 to 0.14em, uppercase): chapter, GOLD, stat lines, HP gauge names, Wipe save.

Canvas numerals (`+n`, damage, gold) are Mincho 800 with a 0.2-of-size counter-colour stroke.

### Named Rules
**The Two Voices Rule.** Mincho speaks (titles, numbers, story); Zen labels (small, heavy, tracked). Never swap them.

## Layout

One column, `max-width: 480px`, `100dvh`, centered on the ink desk. CSS grid with the 10px gutter as both padding and gap, plus safe-area insets. Rows: `minmax(250px, 1fr) auto auto auto` for battle panel, title line, gear pair, actions. The title line is a 2px ink rule beneath field name and gold. Gear is two equal columns; actions are 1.6fr / 1fr. Below the actions: ×1 / ×10 at left, Wipe save at right.

Touch targets are at least 44px; actions are 66px. The splash is sized at runtime from the page top to one gutter above the actions, so the thumb zone stays live.

**The One Gutter Rule.** Every gap between framed elements is `--gutter`.

## Elevation & Depth

Flat. No shadows, blur, glow or gradients. Depth is screentone (5px dot pitch for backdrops, 9px paper tone on the holding splash), speedlines and overlap. Selection is inversion, not lift. The only `box-shadow` is the 6px paper halo behind the 3px ink focus outline, so focus reads on ink surfaces.

**The Inversion Rule.** Emphasis flips ink and paper: selected gear, hit figures, crits and jackpots (whole panel inverts 70ms / 120ms), win flash (page `filter: invert` 220ms).

## Shapes

Square corners everywhere. Frames 2px; BOSS takes 3px to read as the second action. Organic forms live only in the drawings: tapered strokes (thick middle, needle ends) for slashes and the losing cut, elliptical balloons with a tail, the canvas drawings; sprites and their effects are square pixels.

## Components

### Action Buttons
- **Attempt:** ink block, paper lettering, Mincho word plus Zen sub-line (item, odds, cost).
- **Boss:** paper block, 3px ink frame; sub-line is the boss name.
- **Pressed:** down 2px. **Disabled:** paper fill, dashed frame.

### Gear Panels
Whole panel is the button (`aria-pressed`). Mincho name, 104px canvas art, Zen stat label, Mincho odds with Zen cost. `+n` Mincho numeral top right; fail tally bottom right. **Selected:** inverts to ink. Upgrade marks: a hairline fuller at +3, speedlines behind the item at +10 (44 lines, 55%) and +15 (70 lines, 90%). A bordered swap button appears under a panel when a boss drop is waiting.

### Fail Tally
1.6px square-capped strokes, four plus a diagonal per five, up to three groups; past 15 a Zen count sits beside them.

### Toggle and Wipe Save
×1 / ×10: borderless Zen 900 13px cells, 44 by 60px; on state is a 3px ink underline. Wipe save: underlined Zen label, no frame.

### Narration and Captions
Paper box flush to the battle panel's bottom-left, frame on top and right only, max 82%, hidden when empty. On the splash a corner caption carries the actual event line (item and step), inverted on the white splash.

### Splash Page
- **Hold:** ink ground, paper tone band on the lower 38%, odds plus verse. 900ms (320ms at certain odds, 200ms reduced motion).
- **Win:** cuts to paper, 120 ink speedlines, the verdict opens from a horizontal slit (420ms `cubic-bezier(.16, 1, .3, 1)`), page flashes inverted. Closes after 1.7s.
- **Lose:** stays ink, one tapered paper diagonal cut; the verdict wipes in on a diagonal clip.
- Boss results use the same page (`Severed` on paper, `Fallen` on ink), 2.8s. Tap anywhere dismisses. Fade 100ms in, 140ms out.

### Battle Panel
Paper sky with a per-field screentone motif cycling moon, pillars, ridgeline, tower; 0.5px rain on two fields; solid ink ground slab. Sprites come from `assets/1bit.png` (Kenney 1-Bit Pack, 16px tiles), tinted to ink, zoom `round(6 × scale)`. Hero is a knight with sword and shield; one mob sprite per zone (`MOBS`, same order as `FIELDS`), flipped to face the hero, with a paper rim so packs read where they overlap. Bosses reuse their slot's sprite at 1.5× under a crown sprite. Gear cards show one sword per Blade tier (`BLADES`, 20) and one of six armours for the Coat (`COATS`, cycling). Effects come from `assets/fx.png`: Kenney Particle Pack shapes crushed to 32px 1-bit, drawn paper with an ink rim. A hit shows a slash, a crit claw marks plus a star, a kill a ring and debris burst. The hero flashes paper when struck. HP gauges are a 1px ink hairline with a 6px fill and a Zen label. Shake 7px on crits, off under reduced motion.

### Map Islands
Each zone card on the Map shows its island: a hand-laid isometric block island from Isometric Fantasy Tiles (Raphael Hatencia, CC-BY 4.0), pre-rendered by `tools/islands.py` from `tools/islands.json` into `assets/islands/NN.png`, shown at 1× with pixelated scaling. A locked zone shows only the island's outline (ink at 12%). The credit line sits at the foot of the Map.

## Do's and Don'ts

### Do:
- **Do** paint UI with `ink` and `paper` only; reach for `--accent` / `ACCENT` for any future UI colour.
- **Do** shade with dot screentone and show emphasis by inversion.
- **Do** use Mincho for titles, numbers and story lines; Zen 900 tracked uppercase for labels.
- **Do** keep 2px frames, square corners, the 10px gutter, 44px minimum targets.
- **Do** draw art on canvas from the shared helpers (`spr`, `fxSpr`, `tone`, `speedlines`, `taper`, `balloon`, `tally`); keep sprite zoom whole-pixel and smoothing off.
- **Do** gate shake, flashes, inverts and cut animations on `prefers-reduced-motion`.

### Don't:
- **Don't** add greys, gradients, glows, blur or drop shadows; crush any soft asset to 1-bit first.
- **Don't** round corners.
- **Don't** add UI colour outside the accent knob.
- **Don't** build gold-trimmed dark-fantasy HUD panels or a cheerful kids-comic look.
- **Don't** borrow characters, names or art from any reference work; fields, mobs, bosses and tiers stay original. Licensed asset packs the user owns (Kenney, CC0) are fine.
