# Jobs ladder and Level 10 gear plan

Status: **proposal, nothing built yet.** Every number is a default for you to change.

## Why

There are 3 street jobs and they never change. They pay $55 to $85, they unlock for everyone at Level 1, and they only use 3 of the 6 attributes (Dexterity, Street Smarts, Intelligence). Strength, Endurance and Charisma do nothing for jobs, so spending skill points there feels pointless. Level 10 also has nothing special waiting for you.

## What the player sees

**More jobs in four tiers.** The Jobs tab (Street) gets a tier row on top: **I, II, III, IV**. Tiers you haven't reached are dimmed with their level. Under it, 3 jobs for the selected tier. That's 12 jobs, and the screen still never scrolls.

| Tier | Unlocks | Feel |
|---|---|---|
| I | Level 1 | The current 3 jobs, unchanged |
| II | Level 3 | Steady money, a bit more Heat |
| III | Level 6 | Real money, real Heat |
| IV | **Level 10** | Big scores, and a failure actually hurts |

**Level 10 gear.** A fourth Weapon and Armor tier, plus a new top rival to fight. See the end.

**Random events** on jobs, so the same job doesn't play out the same way every time.

## The jobs

Every attribute now matters. The odds chip on each card works as today (55 + 3 per attribute point - Heat, kept 35 to 90, plus your whip's job bonus).

| Tier | Job | Attribute | Energy | Pay | Heat | XP |
|---|---|---|---|---|---|---|
| I | Corner Courier | Dexterity | 8 | $55 | +2 | 18 |
| I | Clean Parts Swap | Street Smarts | 12 | $85 | +3 | 24 |
| I | Block Lookout | Intelligence | 10 | $70 | +1 | 20 |
| II | Corner Store Collection | Strength | 14 | $150 | +4 | 36 |
| II | Night Haul | Endurance | 14 | $140 | +3 | 34 |
| II | Smooth Talk the Fence | Charisma | 12 | $130 | +3 | 30 |
| III | Warehouse Run | Dexterity | 18 | $290 | +6 | 55 |
| III | Numbers Spot | Intelligence | 16 | $255 | +5 | 50 |
| III | Shakedown | Strength | 20 | $330 | +7 | 62 |
| IV | Armored Truck Tip | Intelligence | 26 | $640 | +10 | 110 |
| IV | Dockside Heist | Endurance | 28 | $700 | +11 | 120 |
| IV | Casino Back Room | Charisma | 24 | $580 | +9 | 100 |

**Pay per Energy** climbs from about $7 (tier I) to $11 (II), $16 (III) and $24 (IV). A fair fight is still worth more than a street job at the same level, as it is today.

**XP per Energy** climbs from about 2 to 3.5, so higher tiers speed up leveling instead of slowing it.

## What makes Tier III and IV riskier

Today a failed job still pays 35% of the base. That stays for tiers I and II. For the higher tiers:

| Tier | On failure |
|---|---|
| III | Pays 35%, +2 extra Heat, **5%** chance of arrest |
| IV | **Pays nothing**, +3 extra Heat, **15%** chance of arrest |

The arrest chance is on top of the existing high-Heat arrest chance. Jail, the arrest cash loss and the Jail timer all work as they do now.

## Random events

On a **successful** job, one roll decides whether something happens:

| Chance | Event | Effect |
|---|---|---|
| 10% | Bonus find | +30% cash on that job |
| 6% | Tip-off | Refund 3 Energy |
| 8% | Heat spike | +3 extra Heat |
| 76% | Nothing | |

The event text shows in the result message. Events are decided by the server, never the screen. Clean Parts Swap keeps its existing chance to drop Cleaning Parts.

## Level 10 gear and fight

| Item | Name | Price | Effect |
|---|---|---|---|
| Weapon tier 4 | Cannon Special | $18,000 | +28 Attack |
| Armor tier 4 | Ceramic Plate Carrier | $18,000 | +28 Defense |
| Rival | The Underboss (Level 10) | n/a | Power 100, pays $2,800, 180 XP, +8 Heat |

Why those numbers: a Level 10 player with decent Strength and Endurance and tier 3 gear sits around 82 power. Against the Underboss that is about a 14% win. With the new weapon and armor it is about 66%. So the new gear is what makes the top fight winnable, and a fight with no gear is a long shot.

The Inventory Gear tab gets a 4th row per slot and still fits.

## Code changes (no database migration needed)

- `catalog/jobs.ts`: the 12 jobs with tier, level gate, failure rules. The key type becomes a string checked against the catalog.
- `engine/jobs.ts`: **level gate** (a job above your level is refused; today nothing is checked), failure rules per tier, and the event roll.
- `engine/job-math.ts` (pure): `rollJobEvent(roll)`, failure payout and failure arrest chance. Randomness is passed in so tests control it.
- `engine/job-odds.ts`: odds for all 12 jobs.
- `JobsScreen` and `StreetJobsList`: tier row plus 3 jobs, locked tiers dimmed with the level.
- `catalog/gear.ts`: tier 4 for Weapon and Armor.
- `catalog/fights.ts`: the Underboss.

## Tests (Vitest, real SQL)

- Catalog: pay, Energy, Heat and XP rise with tier. Every one of the 6 attributes is used. Each tier has 3 jobs.
- A job above your level is refused and changes nothing (no Energy spent).
- Tier III and IV failures: payout, extra Heat and the arrest chance, with controlled rolls.
- Events: edges of each band (rolls 0, 9, 10, 15, 16, 23, 24), bonus cash, Energy refund and Heat spike applied correctly and never past limits (Heat cap 100, Energy cap).
- The odds chip matches what the server actually rolls against.
- Gear tier 4: level gate 10, price, and the Attack/Defense bonus reaching fights.
- The Underboss: unlock at Level 10, odds with and without tier 4 gear.

## Build order

1. **Jobs ladder:** catalog, level gate, tier row UI, odds, tests.
2. **Failure rules and events:** tiers III and IV risk, event rolls, result messages, tests.
3. **Level 10 gear and the Underboss:** tier 4 weapon and armor, the new rival, tests.

Each step is committed and testable on its own.

## Pacing, so you know what you're signing up for

Reaching Level 10 takes about **3,900 XP**. At roughly 2.8 XP per Energy that is about **1,400 Energy, or 14 full Energy bars**. Energy regenerates slowly (a bar takes 5 hours), but the Safe House gives a full refill every 45 minutes, so that is about 10 hours of active play, not days. If that feels too slow or too fast, the XP curve is the one number to change.

## Decisions to confirm

1. **Tier unlock levels** 1, 3, 6, 10. Change any?
2. **Tier IV failure** pays nothing and has a 15% arrest chance. Too harsh, or exactly the stakes you want?
3. **Events:** are Bonus find, Tip-off and Heat spike the right three, and are the chances fine?
4. **Names:** the job names and Cannon Special, Ceramic Plate Carrier and The Underboss are placeholders.
5. **XP pace:** keep the current curve, or make Levels 6 to 10 faster?

---

## As built

Built exactly as planned, all three steps, with the defaults above. No database migration was needed.

- **12 jobs in four tiers** (Level 1, 3, 6, 10) with a tier row on the Jobs tab. The row opens on your highest unlocked tier, and locked tiers can still be browsed, dimmed.
- **Level gate:** the engine now refuses a job above your level and spends no Energy.
- **Failure rules:** tier III failures have a 5% arrest chance. Tier IV failures pay nothing, add 3 extra Heat and have a 15% arrest chance. Tiers I and II are unchanged.
- **Events:** on a success, 10% bonus find (+30% cash), 6% tip-off (3 Energy back), 8% Heat spike (+3 Heat). The result message says which one happened.
- **Level 10 gear:** Cannon Special and Ceramic Plate Carrier, $18,000 each. New rival The Underboss.
- **Odds:** the "% win" chip works for all 12 jobs, using the right attribute for each.
- Job keys `courier`, `swap` and `lookout` and their numbers are unchanged, so old activity log entries still line up.
