# Reference map scaling notes

Source: `Slave RPG season 2.32.w3x` (English-translated build of 강화의노예 RPG, "2.2L").
Pulled from the map's JASS script (`scripts\war3map.j`, string-obfuscated, decoded) and item object data (`war3map.w3t`).
These are reference curves to learn from, not data to copy.

## Number display
Big numbers use 10^4 steps (Korean 만/억/조 style): `A` < 1e4, `B` = ×1e4, `C` = ×1e8, `D` = ×1e12, `E` = ×1e16.
Gold is stored as a decimal string (bigint), HP as mantissa × 10^exp.

## Enhancement (the core gamble)
- Max level **+20**.
- **Cost is flat per item tier**. It does NOT grow with + level. You keep paying the same gold for each attempt.
- **Failure costs only the gold.** No level loss, no break.
- Success chance is a step function of current + level:

| current + | normal items | high-tier items (tier 13+) | top-tier "special" items |
|---|---|---|---|
| +0 to +2 | 100% | 100% | 100% |
| +3 to +6 | 30% | 24% | 30% |
| +7 to +9 | 12% | 9% | 12% |
| +10 to +14 | 1.8% | 1.2% | 1.8% |
| +15 to +19 | 0.45% | 0.3% | 1.8% (0.45% on one item) |

- Multipliers on chance: party/host/VIP rate (×players), "Kiri's Blessing" consumable ×1.5. Capped at 100%.
- Batch buttons: x1 / x5 / x20 / x50 attempts. Free tickets pay for attempts.

Expected attempts to go 0 to 20 on a normal item: 3 + 4/0.30 + 3/0.12 + 5/0.018 + 5/0.0045 ≈ **1,430 attempts**. Most of that is +15 to +20.

## Item stat per + level
`stat(n) = base + a·T(min(n,20)) + b·T(clamp(n-10, 0, 10))`, where `T(k) = k(k+1)/2` (triangular number).

Attack Power for the main item line: `a ≈ 2.5% of base`, `b ≈ 20% of base` (8× a).
- +10 ≈ **2.2× base**
- +20 ≈ **15 to 17× base**

So +11 to +20 is where most of an item's power is. That lines up with the 1.8% / 0.45% chance cliff.

## Item tiers (Attack Power and enhance cost per attempt)
Each tier's base Attack is **×1.52** the previous. Five items per tier (weapon/accessory slots).

| tier | base atk | +20 atk | cost / attempt |
|---|---|---|---|
| 6 | 450 | 6,950 | 20,000 |
| 7 | 684 | 10,580 | 90,000 |
| 8 | 1,040 | 16,060 | 300,000 |
| 9 | 1,580 | 24,400 | 7e6 |
| 10 | 2,135 | 36,810 | 1e8 |
| 12 | 4,933 | 85,090 | 8e9 |
| 15 | 17,320 | 298,800 | 1.8e12 |
| 20 | 140,500 | 2.42e6 | 6.9e14 |
| 25 | 1.14e6 | 1.97e7 | 9.2e17 |
| 30 | 9.25e6 | 1.60e8 | 3.3e20 |
| 35 | 7.51e7 | 1.30e9 | 3.3e22 |
| 40 | 6.09e8 | 1.05e10 | 6.5e24 |
| 43 | 2.14e9 | 3.69e10 | 2.6e26 |

Key detail: a **new tier at +0 is weaker than the previous tier at +20** (1.52× vs about 17×). The next tier only pays off once it's enhanced. Cost per attempt grows about ×3 to ×14 per tier (avg about ×5).

Starter items (tiers 1 to 3): cost 21 / 66 / 350 gold. Attack is `1 + T(n) + 8·T(n-10)`, `30 + 3T + 24T'`, `100 + 7T + 56T'`.

## Hunting fields (43 total)
Mob HP grows **about ×4.3 per field** (alternating ×4 / ×5). A field boss = **10×** that field's mob HP.

| field | mob HP | avg gold/kill | HP ÷ gold |
|---|---|---|---|
| 1 | 100 | 10 | 10 |
| 5 | 2.5e4 | 1.8e3 | 14 |
| 10 | 1e8 | 1.4e6 | 72 |
| 15 | 1e11 | 8.7e8 | 115 |
| 20 | 1.5e14 | 3.4e12 | 44 |
| 25 | 5.9e16 | 1.5e15 | 38 |
| 30 | 9.4e19 | 2.4e18 | 38 |
| 35 | 1.9e23 | 4.9e21 | 39 |
| 40 | 4.2e26 | 7.8e24 | 54 |
| 43 | 4.5e28 | 6.3e26 | 72 |

Gold per normal kill = `base` (1/5/20 on fields 1 to 3 only) + three rolls on the field's gold value G:
- 20% chance: +1×G
- jackpot: 15% chance (80% on field 19+) for +60×G (fields 1 to 10), +40×G (11 to 18), +20×G (19+)
- Gold Booster consumable: ×1.8

Field boss kill: G × 20 (fields 1 to 18) or G × 10 (19+), XP × 15. Fields 1 to 10 share boss gold with everyone standing in the field.
Kills also give hero XP (22, 30, 40, 50, 250, 1000 … per field) and, on some fields, permanent Attack.

## Why the numbers work
- Item atk ×1.52/tier, but mob HP ×4.3/field. Items alone don't keep up. The gap is filled by multiplicative sources: hero level, permanent Attack from kills, and skills that deal `skill level × attack power × 1,800 … 9,000,000`.
- Gold grows about as fast as HP (HP÷gold stays about 10 to 115). So "time to afford one attempt" stays roughly flat in each field once you can farm it.
- Pacing comes from the **chance curve**, not cost growth. The +15 to +20 grind is about 1,100 attempts at a fixed price.

## Takeaways for One More Mob
1. Flat cost per tier, step-down chance, no failure penalty, cap +20.
2. Triangular stat growth with a second, 8× steeper triangle after +10.
3. New tier base ×1.5. Enhanced old tier beats a fresh new tier.
4. Field HP ×4 to ×5. Gold scales with HP. Boss = 10× mob HP.
5. A jackpot gold roll per kill makes farming feel lucky.
6. Show big numbers in 10^4 or K/M/B units.

## Full item tier table and boss mapping (extracted 2026-12-03)
Boss k (1-based, 39 normal bosses) drops tier **k + 5** items (Hell Party = tier 6). Each tier: `atk(n) = base + a·T(n) + 8a·T(n−10)`, +20 ≈ 15–17× base. Base grows ×1.52 per tier.

| tier | +20 atk | cost / try | | tier | +20 atk | cost / try |
|---|---|---|---|---|---|---|
| 6 | 6,950 | 2e4 | | 25 | 1.97e7 | 9.2e17 |
| 7 | 1.06e4 | 9e4 | | 26 | 2.99e7 | 4.64e18 |
| 8 | 1.61e4 | 3e5 | | 27 | 4.55e7 | 1.65e19 |
| 9 | 2.44e4 | 7e6 | | 28 | 6.91e7 | 4.3e19 |
| 10 | 3.68e4 | 1e8 | | 29 | 1.05e8 | 1.25e20 |
| 11 | 5.60e4 | 7e8 | | 30 | 1.60e8 | 3.3e20 |
| 12 | 8.51e4 | 8e9 | | 31 | 2.43e8 | 8.6e20 |
| 13 | 1.29e5 | 7e10 | | 32 | 3.69e8 | 2.15e21 |
| 14 | 1.97e5 | 5.5e11 | | 33 | 5.61e8 | 5.3e21 |
| 15 | 2.99e5 | 1.8e12 | | 34 | 8.52e8 | 1.33e22 |
| 16 | 4.54e5 | 5.4e12 | | 35 | 1.30e9 | 3.32e22 |
| 17 | 6.91e5 | 1.62e13 | | 36 | 1.97e9 | 8.3e22 |
| 18 | 1.05e6 | 4.86e13 | | 37 | 2.99e9 | 2.08e23 |
| 19 | 1.60e6 | 1.51e14 | | 38 | 4.55e9 | 5.81e23 |
| 20 | 2.42e6 | 6.94e14 | | 39 | 6.91e9 | 1.63e24 |
| 21 | 3.69e6 | 2.71e15 | | 40 | 1.05e10 | 6.5e24 |
| 22 | 5.60e6 | 1.51e16 | | 41 | 1.60e10 | 3.9e25 |
| 23 | 8.51e6 | 6.63e16 | | 42 | 2.43e10 | 9.75e25 |
| 24 | 1.29e7 | 2.41e17 | | 43 | 3.69e10 | 2.63e26 |

Boss HP ÷ the previous boss's drop at +20 (item attack only): about 2.6e4 hits at boss 2, 6e9 at boss 10, 1e17 at boss 39. Items are a small share of damage there; skills (`skill level × attack × 1,800 … 9,000,000`), hero levels and permanent Attack carry it. Ours is a flat 11.6 because we have no other damage source yet.

Source: `tiers.py` next to the decoded script (see memory note); boss HP in `HEROES-REFERENCE.md`.

## The map creator's DPS dashboard (read 2026-12-03)
Source: `Slave_RPG_CURRENT_x5_Progression_DPS_Dashboard_v3_Balanced_Tiers.html` (the user's Downloads; 855 rows = 19 heroes × 45 stages). Each stage fights with the **previous boss's gear at +20**, the skills unlocked so far, and special-boss sets and talismans as they arrive. Boss HP includes the play multiplier (×10 for bosses 1–12, ×5 after). Per-stage summary (fastest, median, slowest hero; AP; DPS; HP) saved in `tools/ref-dashboard-stages.json`.

| Boss | Median kill | Fastest | AP (median) | DPS ÷ AP |
|---|---|---|---|---|
| 1 | 38 s | 17 s | 3.3e4 | 20 |
| 5 | 36 s | 3 s | 2.7e5 | 8e4 |
| 9 | 3 min | 35 s | 3.3e6 | 4e6 |
| 10 | 9 min | 1.7 min | 4.6e6 | 5e6 |
| 15 | 33 min | 7 min | 3.6e7 | 2.7e7 |
| 20 | 1 h | 15 min | 3.8e8 | 2.4e8 |
| 30 | 6.3 h | 1.9 h | 3.3e10 | 1.4e10 |
| 39 | 8.8 h | 3 h | 1.9e12 | 5.5e11 |

- Shape: about 30 s for bosses 1–7 while skill slots unlock (Q at boss 1, one more per boss to SW at boss 9; M later). From boss 10, median kill time grows **about ×1.13 per boss**.
- From boss 13 on: boss HP ×2.67 per boss, AP ×1.57 (items, sets, talismans), DPS ÷ AP ×1.51 (skill levels, buffs). DPS ×2.37 against HP ×2.67 gives the ×1.13.
- For us: the reference's "DPS ÷ AP" line (about ×1.5 per boss) is the job our per-boss systems would have to do if we copied its item and HP curves.

### Trying the reference shape (2026-12-03)
`wallAt(b)` multiplies boss HP and divides boss DPS (survival scales with the fight). Knobs `wallJump` 2.2 for bosses 8–12, then `wallStep` 1.1. Kill time with the previous boss's drop at +20 (ours, then reference median): B1–7 26 s (30 s), B8 56 s (2.7 min), B10 4.5 min (9 min), B12 22 min (36 min), B20 47 min (60 min). Our per-boss systems are meant to bring these down, the way skills do in the reference.
