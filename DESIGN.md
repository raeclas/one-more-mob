---
name: One More Mob
description: A weekly two-color manga serial on cheap newsprint; every enhancement attempt is a full-bleed splash page.
colors:
  ink: "#141214"
  spot-red: "#ad1a1a"
  desk-tone: "#2a2629"
  paper-turnip-rows: "#f2d4d7"
  paper-mud-ferry: "#f1e6b8"
  paper-lantern-alley: "#cfd6dc"
  paper-salt-marsh: "#cfe3d2"
  paper-bell-quarry: "#dcd2e6"
  paper-kiln-steps: "#f2d5bf"
  paper-paper-pass: "#d6e4ec"
  paper-thunder-docks: "#ece3a8"
  paper-glass-orchard: "#d9ead9"
  paper-black-pagoda: "#e6cfd8"
typography:
  display:
    fontFamily: "Dela Gothic One, Shantell Sans, sans-serif"
    fontSize: "clamp(44px, 16vw, 76px)"
    fontWeight: 400
    lineHeight: 0.95
  stamp:
    fontFamily: "Dela Gothic One, Shantell Sans, sans-serif"
    fontSize: "clamp(40px, 13vw, 64px)"
    fontWeight: 400
    lineHeight: 1
  headline:
    fontFamily: "Dela Gothic One, Shantell Sans, sans-serif"
    fontSize: "22px"
    fontWeight: 400
    lineHeight: 1
  odds:
    fontFamily: "Dela Gothic One, Shantell Sans, sans-serif"
    fontSize: "20px"
    fontWeight: 400
    lineHeight: 1
  title:
    fontFamily: "Dela Gothic One, Shantell Sans, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: "0.01em"
  title-sm:
    fontFamily: "Dela Gothic One, Shantell Sans, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.1
  body:
    fontFamily: "Shantell Sans, Comic Sans MS, cursive"
    fontSize: "15px"
    fontWeight: 500
    lineHeight: 1.35
  caption:
    fontFamily: "Shantell Sans, Comic Sans MS, cursive"
    fontSize: "14px"
    fontWeight: 800
    lineHeight: 1.2
  narration:
    fontFamily: "Shantell Sans, Comic Sans MS, cursive"
    fontSize: "13px"
    fontWeight: 700
    lineHeight: 1.35
  label-lg:
    fontFamily: "Shantell Sans, Comic Sans MS, cursive"
    fontSize: "13px"
    fontWeight: 800
    lineHeight: 1.35
  label:
    fontFamily: "Shantell Sans, Comic Sans MS, cursive"
    fontSize: "12px"
    fontWeight: 800
    lineHeight: 1.35
rounded:
  none: "0px"
spacing:
  gutter: "8px"
  frame: "3px"
  caption-y: "6px"
  caption-x: "10px"
components:
  button-attempt:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper-turnip-rows}"
    typography: "{typography.headline}"
    rounded: "{rounded.none}"
    padding: "12px 10px"
    height: "64px"
  button-boss:
    backgroundColor: "{colors.spot-red}"
    textColor: "{colors.paper-turnip-rows}"
    typography: "{typography.headline}"
    rounded: "{rounded.none}"
    padding: "12px 10px"
    height: "64px"
  button-action-disabled:
    backgroundColor: "{colors.paper-turnip-rows}"
    textColor: "{colors.ink}"
  toggle-off:
    backgroundColor: "{colors.paper-turnip-rows}"
    textColor: "{colors.ink}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.none}"
    padding: "0 10px"
    height: "44px"
    width: "64px"
  toggle-on:
    backgroundColor: "{colors.paper-turnip-rows}"
    textColor: "{colors.spot-red}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.none}"
    padding: "0 10px"
    height: "44px"
    width: "64px"
  gear-panel:
    backgroundColor: "{colors.paper-turnip-rows}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "8px 8px 10px"
  caption-box:
    backgroundColor: "{colors.paper-turnip-rows}"
    textColor: "{colors.ink}"
    typography: "{typography.caption}"
    rounded: "{rounded.none}"
    padding: "6px 10px"
  narration-box:
    backgroundColor: "{colors.paper-turnip-rows}"
    textColor: "{colors.ink}"
    typography: "{typography.narration}"
    rounded: "{rounded.none}"
    padding: "5px 9px"
  stamp-win:
    backgroundColor: "{colors.paper-turnip-rows}"
    textColor: "{colors.spot-red}"
    typography: "{typography.stamp}"
    padding: "6px 14px 8px"
  stamp-lose:
    backgroundColor: "{colors.paper-turnip-rows}"
    textColor: "{colors.ink}"
    typography: "{typography.stamp}"
    padding: "6px 14px 8px"
---

# Design System: One More Mob

## Overview

**Creative North Star: "The Weekly Serial"**

The game is a two-color manga chapter printed on cheap pulp. Every surface is a page of panels on one strict gutter grid: heavy ink frames, black ink and a single spot red on tinted newsprint, shading done with dot screentone and motion done with speedlines. The page is the product; there is no chrome around it, only the dark desk the page lies on.

Density is a phone page, one column at most 480px wide. The battle panel takes the top with its narration lettered in a caption box in the panel's bottom-left corner, the caption strip runs underneath, two gear panels sit side by side at the same scale, and the two big actions live in the thumb zone. An enhancement attempt takes over everything above the action bar as a full-bleed splash page: odds held big, then a stamp slams in over radiating speedlines.

All marks are ink marks. State is shown the way a printer would show it: fails as a hand-struck X tally grouped in fives, success as a red stamped seal, upgrades as marks that accrue on the drawn gear. Lettering is hand caps throughout. The confirmed anti-reference is the dark-fantasy HUD: gold-trimmed panels, glowing buttons, gradients, rounded cards.

**Key Characteristics:**
- Two inks only: near-black ink and one spot red. Paper is the only light ground.
- Each field prints on its own paper stock; the whole page re-tints when the field changes.
- Square-cut panels with 3px ink frames separated by an 8px gutter.
- Hand lettering in caps (Shantell Sans) for words, hand-cut SFX (Dela Gothic One) for impact.
- Screentone, speedlines, bursts, balloons and stamps are the vocabulary; no glows, no gradients, no rounding.

## Colors

Two inks on tinted pulp: one near-black, one spot red, and the paper itself.

### Primary
- **Spot Red** (`spot-red`): the second ink. The boss button, the odds percentage, the success stamp, the selected gear frame, red speedlines behind a win, the hero's scarf, boss crowns and scars, gear marks from +7 up, focus rings and text selection. It never carries body text.

### Neutral
- **Press Ink** (`ink`): every frame, line, letter and solid. Also the primary action fill and the outer desk behind the page.
- **Desk Tone** (`desk-tone`): the 1px dot screen printed over the ink desk outside the page (6px pitch). It appears nowhere on the page itself.
- **Paper stocks** (`paper-*`): one tinted newsprint per field, cycling through ten: blush (Turnip Rows), straw (Mud Ferry), slate (Lantern Alley), celadon (Salt Marsh), lilac (Bell Quarry), peach (Kiln Steps), sky (Paper Pass), mustard (Thunder Docks), mint (Glass Orchard), rose (Black Pagoda). The live stock is set at runtime into the `--paper` custom property and the canvas paper variable; every panel, caption, balloon, SFX outline and drawn highlight uses it. Components reference the first stock only as a representative value.

### Named Rules
**The Two Inks Rule.** Only ink and spot red are ever printed. Anything that reads as "white" is unprinted paper in the current field's stock; there is no white ink and no third color.

**The Paper Stock Rule.** A field is a paper stock. Change field, change the whole page's ground (0.6s ease-out background transition), never just an accent.

## Typography

**Display Font:** Dela Gothic One (with Shantell Sans, sans-serif)
**Body Font:** Shantell Sans, variable 300 to 800 (with Comic Sans MS, cursive)

**Character:** Shantell Sans is the letterer's hand in balloons and caption boxes; Dela Gothic One is the cut-paper SFX and logo weight. Everything is uppercase: the body sets `text-transform: uppercase`, and canvas labels are uppercased in code.

### Hierarchy
- **Display** (Dela 400, clamp(44px, 16vw, 76px), 0.95): the odds on a splash page, on a paper knockout.
- **Stamp** (Dela 400, clamp(40px, 13vw, 64px), 1): the stamped result seal.
- **Headline** (Dela 400, 22px, 1): ATTEMPT and BOSS.
- **Odds** (Dela 400, 20px, 1, spot red): the percentage callout under each gear panel.
- **Title** (Dela 400, 17px, 1.1): the field name in the caption strip. Title-sm (15px) for gear names.
- **Body** (Shantell 500, 15px, 1.35): base lettering; splash sub-captions at 800, max 30ch.
- **Caption** (Shantell 800, 14px, 1.2): corner caption box on splash pages.
- **Narration** (Shantell 700, 13px, 1.35): the narration caption box inside the battle panel.
- **Label-lg** (Shantell 800, 13px, 1.35): the x1 / x10 toggle cells; the same weight and size letters the canvas speech balloons.
- **Label** (Shantell 600 to 800, 12px): stats, costs, gold label, action sub-lines, the WIPE SAVE text button.

Canvas lettering: balloons at Shantell 800 13px; HP labels Shantell 700 12px; SFX and damage numerals in Dela at 16 to 34px.

### Named Rules
**The Hand Caps Rule.** All lettering is uppercase hand lettering. No mixed case, no system UI face, no tracking-heavy labels.

**The Hand-Cut SFX Rule.** SFX and numerals are set per glyph with deterministic wobble (offset, rotation, scale), a thick paper outline (0.28 of size) and a thin ink keyline (0.09 of size), painted in three passes over the whole word (all paper halos, then all ink keylines, then all fills) so neighbouring glyphs never cut into each other. Never straight-set impact text.

## Layout

One column page, `max-width: 480px`, centered on the desk, full dynamic viewport height. The page is a CSS grid with an 8px gutter used as both padding and gap, extended by safe-area insets. Rows: `minmax(240px, 1fr) auto auto auto`, which are the battle panel (flexible), caption strip, gear pair and action block. Narration takes no row: it overlays the battle panel's bottom-left corner. Caption strip is a two-column grid (title takes the rest, gold box sized to content). Gear is two equal columns; actions are 1.6fr / 1fr so ATTEMPT is the bigger target. One row under the actions, a gutter below them, holds the small x1 / x10 toggle at the left and the WIPE SAVE text button at the right.

Touch targets are at least 44px; the two primary actions are 64px tall. The splash page is positioned inside the page from the top gutter down to just above the action bar, so the thumb zone stays live.

**The One Gutter Rule.** Every gap between panels is the 8px gutter. No other spacing between framed elements.

## Elevation & Depth

Flat. Nothing floats, nothing casts a shadow. Depth is printed: dot screentone (6px tile, 1.05px dots at 55% ink) on shadow sides of figures and a horizon band; speedlines radiating from a focus; ground hatching. Selection on gear is a doubled frame (red 3px border plus a 2px inset red line), on the toggle a red frame with a 4px inset red underline mark; neither is lift. Pressed actions move down 2px. The splash page sits over the panels by z-order alone, framed like any other panel.

**The Printed Depth Rule.** Depth comes from tone, speedlines and overlap, never from blur, glow or drop shadow.

## Shapes

Square corners everywhere (0px). Panels are rectangles with 3px ink frames. Organic shapes exist only inside the drawings: elliptical speech balloons with a pointed tail, star bursts with irregular spikes, wobbled blob mobs. Strokes use round joins and caps at 2.5 to 3px for figures, 1.5px for leader lines, 7px for limbs. The stamp is a 5px bordered rectangle rotated -8deg.

## Components

### Action Buttons
Solid printed blocks in the thumb zone.
- **Shape:** square, 3px ink frame, 64px min height.
- **Attempt:** ink fill, paper lettering; headline word plus a 12px sub-line (cost and multiplier).
- **Boss:** spot red fill, ink frame, paper lettering; the sub-line is just the boss name (FIGHTING… while a fight runs).
- **Pressed:** shifts down 2px. **Disabled:** drops to paper fill with ink lettering, headline at 55% opacity.
- **Focus:** 3px spot red outline, 2px offset (global).

### Toggle (x1 / x10)
A setting, not an action, so it is set small and quiet beside the WIPE SAVE text button.
- **Style:** two cells 6px apart, paper fill, 2px ink frame, Shantell 800 13px (label-lg), at least 44px tall and 64px wide, square.
- **On** (via `aria-pressed`): red frame, red lettering and a 4px inset red underline mark along the bottom edge. No ink fill and no display face, so it never competes with ATTEMPT.

### Wipe Save
An underlined Shantell 700 12px text button, no frame and no fill, at the right end of the toggle row.

### Gear Panels
The two gear choices, always drawn at the same scale.
- **Frame:** paper panel, 3px ink frame, 8px 8px 10px padding; the whole panel is the button.
- **Selected:** spot red frame plus 2px inset red line.
- **Contents:** Dela name, 112px canvas art, stat line, red odds percentage and cost. A 1.5px ink leader line with a dot runs from the odds callout to the item. The hand-cut `+n` numeral sits top right (red from +10). Fails show as an X tally bottom right.
- **Upgrade marks:** a fuller line at +3, red guard or band at +7, ink speedlines behind the item at +10 (denser at +15, red at +20), red gem at +15.

### Caption Box
- **Style:** paper fill, 3px ink frame, 6px 10px padding, square. Title in Dela, supporting line in Shantell 800 12px.
- **Narration caption:** sits inside the battle panel, flush to its bottom-left corner, frame only on its top and right edges, max-width 78%, 5px 9px padding, Shantell 700 13px on the paper ground. Hidden when empty, so no space is reserved.
- **Corner caption (splash):** flush to the top-left corner of the splash panel, frame only on its right and bottom edges; holds the actual event line (item and step), never a category label.

### Splash Page
Full-bleed panel above the action bar. Paper ground with 90 radiating speedlines, ink for odds and fails, spot red for wins. Sequence: corner caption plus display odds on a paper knockout (holds 520ms, 220ms at certain odds, 150ms reduced motion), then stamp plus sub-caption (paper box, 2px ink frame). Tap anywhere to dismiss; auto-closes after 1.5s.

### Stamp
The result seal. Dela at stamp size, 5px border in currentColor, paper fill, rotated -8deg. **Win:** spot red. **Lose:** ink. Slams in from 2.4x scale and -14deg over 320ms (`cubic-bezier(.2, 1.4, .4, 1)`); a win also shakes the page 280ms. Both are removed under reduced motion.

### Fail Tally
Wobbled ink X marks, 2.2px round-capped, five per row, up to three rows; past 15 an ink count is lettered beside them.

### Battle Panel
Paper ground, toned horizon band, 3px ink ground line with hatching. Inked hero with the one red scarf; mobs are one wobbled silhouette family varied per field, bosses scaled 1.45x with a red crown and scar. Hits invert fills to ink and throw a paper star burst. HP bars are ink-framed paper with spot red fill for the enemy and ink fill for the hero. Speech balloons and hand-cut SFX float over the scene.

## Do's and Don'ts

### Do:
- **Do** print with two inks only: `ink` and `spot-red` on the current paper stock.
- **Do** read the live paper from `--paper` (CSS) or the canvas paper variable; never hardcode a stock into a component.
- **Do** frame every panel with a 3px ink border and separate panels with the 8px gutter.
- **Do** shade with dot screentone and show motion with speedlines and bursts.
- **Do** letter in uppercase: Shantell Sans for words, Dela Gothic One for titles, numerals and SFX.
- **Do** show state as ink marks: X tally for fails, red stamp for success, accruing marks on gear.
- **Do** keep primary actions 64px tall and every other target at least 44px.

### Don't:
- **Don't** print white ink or any third color; light areas are unprinted paper.
- **Don't** use glows, gradients, drop shadows or blur. The only background-image is the dot screen on the desk.
- **Don't** round corners on panels, buttons or captions.
- **Don't** build gold-trimmed, glowing dark-fantasy HUD panels.
- **Don't** set SFX or numerals as straight type; cut them per glyph with a paper outline.
- **Don't** add small category labels above titles; caption boxes carry the actual line of story.
