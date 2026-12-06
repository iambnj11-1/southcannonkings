# Inventory + Whip plan (Phase A) and Crib outline (Phase B)

Status: **proposal, nothing built yet.** Every number below is a default for you to change.

## Why

Today you can't keep a car. Chop Shop "coupes" are jobs that pay about $210 and vanish, and the Gear tab's Vehicle is one slot holding a single % bonus. There is nothing to sell, keep, or trick out. Phase A makes cars real. Phase B (Crib, banking, OGs, raids) is outlined at the end and is built after A.

## Phase A: what the player sees

**The Gear tab becomes Inventory**, with a segmented control: **Gear | Whip | Items**. It stays no-scroll like the other tabs.

- **Gear:** Weapon and Armor shop and levels, exactly as now. The Vehicle slot is removed, since cars live in Whip.
- **Whip:** your garage. The active car on top, then other cars. Each car shows condition, tuning, and its bonus.
  - Actions per car: **Drive** (make it active), **Tune**, **Sell**.
- **Items:** loose items (cleaning parts and similar), read-only with counts.

**Chop Shop gets a "Boost a car" job.** It costs Energy, adds Heat, has a risk of failure, and on success puts a real car in your garage. You then choose: chop it for parts cash (existing teardown), sell it, or keep it. The existing teardown jobs stay as quick cash.

**Everyone starts with an Old-School Delta 88** as the active car. Existing players get one on migration.

## Cars

| Car | Source | Base value | Base job bonus |
|---|---|---|---|
| Old-School Delta 88 | Starter, boost | $600 | +3% |
| Cannon Coupe | Boost (Lv 5+) | $2,000 | +6% |
| Tuned Muscle | Boost (Lv 8+) | $6,500 | +9% |

Each car has **condition** (0 to 100). A boosted car arrives at 50 to 90. Condition is a multiplier on sale value and does not change the bonus, to keep it simple.

**Garage size:** 3 cars. The Crib raises this later.

## Tuning

Four parts, 3 levels each. Part cost scales with the car's base value. Cost of a level is 15%, 30% and 45% of base value.

| Part | Effect per level |
|---|---|
| Engine | +1% street job success |
| Tires | -1 Heat on every street job |
| Paint | -2% arrest risk on busts |
| Armor plating | +2 Defense in fights (and later, raids) |

The active car's base bonus plus its Engine tuning replaces today's Vehicle gear bonus. Tires, Paint and Armor are the new "trick it out" payoffs.

## Selling

Sale value = base value × condition ÷ 100, plus **50% of tuning money spent**. Selling is instant and pays cash. You cannot sell your only car (you would have no active whip).

## Data

Migration `0006_whip.sql`:

```sql
CREATE TABLE character_cars (
  id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  model_key TEXT NOT NULL,
  condition INTEGER NOT NULL,
  engine INTEGER NOT NULL DEFAULT 0,
  tires INTEGER NOT NULL DEFAULT 0,
  paint INTEGER NOT NULL DEFAULT 0,
  armor INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 0,
  acquired_at INTEGER NOT NULL
);
CREATE INDEX idx_character_cars_character ON character_cars(character_id);
-- one active car per character
CREATE UNIQUE INDEX idx_character_cars_active ON character_cars(character_id) WHERE is_active = 1;
-- starter Delta 88 for every existing character
INSERT INTO character_cars (id, character_id, model_key, condition, is_active, acquired_at)
SELECT 'starter-' || id, id, 'old_school_delta_88', 80, 1, created_at FROM characters;
```

Existing `character_gear` vehicle rows are left in place and ignored. Characters created later get their starter car in the create-character flow.

## Engine (server-authoritative, as in the standards)

- `catalog/cars.ts` and `engine/car-math.ts`: models, tuning costs, sale value, bonuses (pure, integer math).
- `engine/garage.ts`: `getCars`, `driveCar`, `tuneCar`, `sellCar`, `addCar`. Every purchase or sale is one atomic batch with cash-conditional statements and a fixed-id log row, the same pattern as Gear and Turf.
- Boost job in `engine/jobs.ts` or a new `engine/boost.ts`: Energy and Heat cost, a server roll, then a new car row.
- `gearBonuses` takes the active car instead of the Vehicle gear tier.
- `API`: `POST /api/garage` with `{ action: "drive" | "tune" | "sell", carId, part? }`.

## Tests (Vitest, real SQL)

- Tuning charges the right amount, raises the right part, caps at 3, and cannot be done twice by a double click.
- Selling pays the formula, refuses the only car, and removes it exactly once.
- Only one car can be active (the unique index holds).
- Boost job: cost, roll, garage-full refusal, and Heat.
- Active car bonus feeds job success, fight Defense, and arrest chance correctly.
- Migration gives every existing character one active Delta 88.

## Build order

1. Migration, catalog, math, tests for math.
2. Garage engine, API, SQL tests.
3. Inventory screen (Gear, Whip, Items) and the nav rename.
4. Boost job in Chop Shop.
5. Browser check at 375×667 and desktop, then update `GEAR_PLAN.md`.

## Phase B outline (not part of this build)

- **Crib:** home with Security levels, a bigger garage, and a deposit spot.
- **Cash split:** on hand versus bank. Bank is raid-proof. On-hand cash is what raids can touch.
- **OGs:** hire lookouts who add to Defense and have their own upkeep.
- **Raids:** chance rises with Heat, Reputation and cash on hand. Defense is Crib Security + OGs + Armor + the active car's armor plating. A loss takes a share of on-hand cash, and a bad loss can damage your car or hurt an OG. A result card shows what happened on your next visit.

## Decisions to confirm

1. Tuning effects above (Engine, Tires, Paint, Armor). Keep or change?
2. Garage size 3 for Phase A.
3. Can you sell your only car? Default: no.
4. Should chopped cars be able to come back damaged to sell cheaper? Default: not in Phase A.

---

## As built (Phase A)

Built as planned, with these differences:

- **Steal a car** is on the Whip tab, not in the Chop Shop, because the Chop Shop screen had no room left on a phone. Same rules: 12 Energy, Heat on success (+4) or failure (+8), success chance 45 + 2×Dexterity + Street Smarts − Heat/4 (kept 25–80).
- **No separate "chop it" button.** Chop Shop teardown jobs still work as before for quick cash. A car you own is cashed out with **Sell**.
- **Active car is one statement, not a unique index.** A single UPDATE flips the whole garage so there is never a moment with two or no active cars.
- **Your existing save:** the migration gave every character a car. Anyone who had bought a Vehicle in Gear got the matching car at 100 condition (Sport Coupe became a Cannon Coupe, Tuned Muscle stayed). Everyone else got a Delta 88 at 80 condition.
- **Gear no longer has a Vehicle slot.** Old vehicle gear rows are ignored.
- **Nav:** the Gear tab is now **Inventory** (`/inventory`; `/gear` redirects there). Inventory has Gear, Whip and Items.
- **Items** shows loose items like Cleaning Parts, read-only.
- Selling pays value × condition ÷ 100 plus half of the tuning money. You can't sell your only car. Garage holds 3.

## As built: bike start

- **New characters start with an Old Bike**, not the Delta 88. It is a real garage vehicle: $120 value, +1 job success, level 1.
- **The bike is never stolen** (`weight: 0`) and **cannot be tuned** (`maxTune: 0`). Tuning bonuses do not depend on a ride's price, so a tunable $120 bike would max out for about $430 against about $2,160 for a Delta. The Whip screen shows "Stock ride" instead of the tuning grid.
- A stolen car joins the garage next to the bike and does not take over; you pick **Drive**. The bike can be sold once you own another ride (you still cannot sell your only one).
- **Existing saves are untouched.** Characters who already have a Delta keep it. No migration.
- `CarModel` gained `maxTune`, and `weight: 0` now means "never stolen".
