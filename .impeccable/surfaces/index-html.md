---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: []
---

# Surface: game screen (index.html)

Mode: Experience. Phone-first portrait, 30-second check-ins by the dev and friends.

Job: watch the hero farm, decide when to spend gold on enhancement attempts, challenge the boss to move fields. Success = "one more attempt" pull, and the attempt moment is worth watching.

Confirmed: failure costs gold only, no pity meter. No skills yet. Weapon (damage) and armor (HP) both kept: bosses hit back, so HP is tension. Balance unchanged from the manga build.

## Direction contract

THESIS: A stark black-and-white cinematic serial: 1-bit pixel sprites on paper, and every enhancement attempt cuts to a full-bleed splash page that holds a beat before the verdict. It refuses the dark-fantasy HUD (gold trim, glow, gradients) and the cheerful kids-comic look of the previous build.

OWN-WORLD: Ink #0c0c0c on paper #f3f3f0, nothing else; one `--accent` knob (currently ink) for a single colour to be decided later with the user. 1-bit pixel sprites (Kenney 1-Bit Pack, CC0) tinted to ink, effects crushed to 1-bit, dot screentone for skies and moons, per-field backdrop motifs, rain on some fields. Type: Shippori Mincho B1 for titles, numbers and odds (calligraphic serif weight); Zen Kaku Gothic New for UI labels, uppercase and tracked. Selected gear inverts to black. State is mark, not hue: tally strokes for fails, inversion for selection, a whole-canvas invert for crits and jackpots. No glows, no gradients, no rounded cards. Original names only (fields, mobs, bosses, tiers); no borrowed characters or art.

STORY: The player sees their pixel knight mid-fight against the zone's mob. Gold ticks up. They read the odds on the selected gear and tap ATTEMPT. The screen cuts to a black splash with the odds and a verse; it holds, then cuts white with "+N" and speedlines, or slashes diagonally to "Not yet". Bosses hit back; a loss ends on "Fallen", a win on "Severed".

FIRST VIEWPORT: Battle panel top ~55% with HP hairlines and a caption bottom-left. Title line (field, chapter, gold) under it. Two gear panels at equal scale with +level, stat, odds and cost. ATTEMPT (solid black) and BOSS (bordered paper) in the thumb zone, ×1/×10 and Wipe save below.

FORM: seed: none (pinned). The user pinned the direction in their own words: "Stark black & white", "Cinematic splash pages", "I was imagining more like bleach" (as mood only; nothing from that work is used).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
