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
