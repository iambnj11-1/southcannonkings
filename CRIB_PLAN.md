# Phase B plan: Crib, bank, crew (OGs) and raids

Status: **proposal, nothing built yet.** Every number is a default for you to change. Builds on `WHIP_PLAN.md` (Phase A, done).

## Why

You want a home to protect. Right now cash just sits in your pocket with no risk, and no reason to spend on defense, hire people or bank money. Phase B adds that tension: the more you carry and the hotter you are, the more you need protection.

## What the player sees

The **Turf tab** gets a segmented control: **Income | Crib | Crew**. Income is the property screen that exists today.

- **Crib:** your cash split, your home, your defense.
  - **Cash row:** On hand and Bank, with Deposit and Withdraw.
  - **Risk card:** "Raid chance 16% per 3 hours" and "Your defense 24 vs a typical raid 39", so you can see why you're exposed.
  - **Home upgrade** and **Security upgrade** rows.
- **Crew:** your OGs. Hire, see who is injured, pay to heal.
- **Raid report:** if a raid happened while you were away, a card shows on top of Turf and a one-line alert shows on Home until you open it. It says what you lost, what got hurt, and what held.

## Cash: on hand versus bank

- **On hand** is what you spend and what raids can take.
- **Bank** (`bank_cash` already exists and already shows in the top bar) is **raid-proof**.
- **Deposit** costs a **5% fee** (rounded up, minimum $1). **Withdraw** is free. The fee is the cost of safety. Without it, everyone would keep everything banked and raids would mean nothing.

## The Crib (home)

| Level | Name | Cost | Level req | Garage | Crew slots |
|---|---|---|---|---|---|
| 1 | Back-room Apartment | free | 1 | 3 | 1 |
| 2 | Corner House | $4,000 | 6 | 4 | 2 |
| 3 | Block House | $12,000 | 10 | 5 | 3 |

The Whip garage size (now fixed at 3) comes from the Crib level.

**Security** is a separate upgrade, 3 levels, and adds raid Defense:

| Level | Name | Cost | Level req | Defense (total) |
|---|---|---|---|---|
| 1 | Locks | $300 | 1 | +6 |
| 2 | Cameras | $900 | 4 | +14 |
| 3 | Alarm + gate | $2,500 | 8 | +26 |

## Crew (OGs)

Each OG has a role and a one-time hire cost. There is **no upkeep** in this phase.

| OG | Role | Cost | Level req | Effect |
|---|---|---|---|---|
| Lil' Dre | Lookout | $600 | 3 | Raid chance -4 points |
| Big Ro | Muscle | $900 | 4 | Defense +10 |
| Mama Tee | Lookout | $2,400 | 7 | Raid chance -8 points |
| Unc | Muscle | $4,000 | 9 | Defense +22 |

- **Lookouts** lower the chance of a raid. **Muscle** raises Defense. That gives two different ways to protect yourself.
- Crew slots are limited by the Crib level.
- An **injured** OG gives nothing until healed. Healing is free after 30 minutes, or pay 15% of the hire cost to heal instantly.

## Raids (the part you asked for)

Raids are **lazy**, with no timers or background jobs, like Energy regen. When you load any page, the game checks how many full **3-hour windows** passed since the last check and rolls once per window, **at most 3 rolls** per check. Being away for days cannot stack up. New and existing characters start a fresh clock, so nothing happens retroactively.

A raid only rolls if you have **at least $250 on hand**. No cash to steal, no raid. (Banking everything makes you safe but costs the 5% fee and a trip to withdraw before you spend.)

**1. Chance** (percent per window, kept between 0 and 35):

```
chance = 5 + floor(Heat / 4) + floor(cash on hand / 500) - Lookout points
```

A starter-ish player (Heat 32, $1,776 on hand) is at 16%.

**2. Raid power** (how strong the crew coming for you is):

```
power = 15 + Level × 3 + floor(Heat / 4) + floor(cash on hand / 1000)
```

**3. Your defense:**

```
defense = Security + healthy Muscle + Armor gear + whip Armor tuning
```

**4. Result.** `margin = defense - power + a random swing of -10 to +10`.

| Margin | Result | What happens |
|---|---|---|
| 0 or more | **Held** | Nothing lost. |
| -1 to -15 | **Hit** | Lose 10 to 20% of cash on hand. |
| below -15 | **Bad night** | Lose 25 to 40% of cash on hand, your active car loses 15 condition (never below 10), and one healthy OG is injured for 30 minutes. |

Hard limits so it never feels unfair: **bank cash is never touched, a car is never destroyed, and loss is capped at 40% of what you had on hand.**

Reputation is not used, because nothing in the game changes it yet. If we add a way to earn Reputation later, it can slot into the chance formula.

## Data

Migration `0007_crib.sql`:

```sql
ALTER TABLE characters ADD COLUMN last_raid_check_at INTEGER NOT NULL DEFAULT 0;
-- start existing characters' raid clock now, so nothing is retroactive
UPDATE characters SET last_raid_check_at = CAST(strftime('%s','now') AS INTEGER) * 1000;

CREATE TABLE cribs (
  character_id TEXT PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
  level INTEGER NOT NULL DEFAULT 1,
  security INTEGER NOT NULL DEFAULT 0
);
INSERT INTO cribs (character_id) SELECT id FROM characters;

CREATE TABLE character_ogs (
  id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  og_key TEXT NOT NULL,
  injured_until INTEGER,
  hired_at INTEGER NOT NULL,
  UNIQUE(character_id, og_key)
);

CREATE TABLE raid_reports (
  id TEXT PRIMARY KEY,           -- 'raid:<character>:<window>' so a window can only resolve once
  character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  occurred_at INTEGER NOT NULL,
  outcome TEXT NOT NULL,         -- 'held' | 'hit' | 'bad'
  cash_lost INTEGER NOT NULL DEFAULT 0,
  car_damage INTEGER NOT NULL DEFAULT 0,
  og_key TEXT,
  defense INTEGER NOT NULL,
  power INTEGER NOT NULL,
  seen INTEGER NOT NULL DEFAULT 0
);
```

New characters get a Crib row in the create-character batch. A character with no Crib row is treated as level 1, security 0.

## Engine (server-authoritative, atomic)

- `catalog/crib.ts`, `catalog/ogs.ts`, raid tuning constants.
- `engine/crib-math.ts` (pure): raid chance, power, defense, outcome from margin, loss amounts, deposit fee. Randomness is passed in so tests control it.
- `engine/crib.ts`: `deposit`, `withdraw`, `upgradeHome`, `upgradeSecurity`. Each is one batch with cash-conditional statements and a fixed-id log row (same pattern as Gear, Turf and Whip).
- `engine/crew.ts`: `hireOg`, `healOg`.
- `engine/raids.ts`: `resolveRaids(row, now)`, called from `getCharacter()` only when a full window has passed (a cheap check on the row already loaded). It writes the report, the cash loss (`cash = cash - MIN(cash, loss)`), the car damage and the OG injury in one batch, and advances `last_raid_check_at` with a compare-and-swap so two tabs cannot raid you twice. `getReports`, `markReportsSeen`.
- `GARAGE_SIZE` becomes a function of Crib level (used by the Whip engine and screen).
- `API`: `POST /api/crib` with `{ action: "deposit" | "withdraw" | "home" | "security" | "hire" | "heal" | "seen", ... }`.

## Tests (Vitest, real SQL)

- Deposit fee math, withdraw, and never moving money you don't have.
- Home and Security upgrades: cost, level gate, order, double-click safety.
- Hire: slot limit, level gate, no duplicates. Heal: free after 30 minutes, paid before.
- Raid math: chance, power, defense, and outcome edges (margin exactly 0, -1, -15, -16).
- Raid resolution with controlled rolls: held, hit, bad. Bank untouched, car never destroyed, loss never over 40%, never below zero cash, OG injured only on a bad night.
- No raid under $250 on hand. At most 3 rolls after a long absence. One window can never resolve twice, even with two concurrent loads.
- Migration gives existing characters a Crib and a fresh raid clock.

## Build order

1. **B1: Bank and Crib.** Migration, deposit/withdraw, Crib and Security upgrades, garage size, the Income | Crib | Crew control with Crib working.
2. **B2: Crew.** OG hiring and healing, and their effects shown in the Risk card (no raids yet).
3. **B3: Raids.** Raid resolution, reports, the Home alert, and the tests above.

Each step is committed and testable on its own. B3 comes last so you can see the numbers on the Risk card before anything can actually take your money.

## Decisions to confirm

1. **Deposit fee:** 5% is a lot at small amounts and a small price at big ones. Keep, change, or make it a flat amount?
2. **Raid severity:** is "lose up to 40% of cash on hand, and a damaged car" the right ceiling? Lower makes it a nuisance, higher makes it scary.
3. **$250 floor:** should raids be able to happen at any cash level instead?
4. **Window length:** 3 hours with at most 3 rolls per check. Longer feels calmer, shorter feels busier.
5. **Names and roles:** are Lil' Dre, Big Ro, Mama Tee and Unc fine as placeholders? Easy to rename.

---

## As built: B1 (Bank and Crib)

- Turf now has **Income | Crib**. The Crew segment arrives in B2.
- Migration `0007_crib.sql` adds only the `cribs` table for now. The crew table, raid reports and raid clock come in B2 and B3.
- **Bank:** deposit fee 5% (rounded up, at least $1, and the deposit must exceed the fee). Withdrawing is free. Cash plus bank only ever drops by the fee.
- **Home and Security** upgrades are in, with the level gates and prices from the tables above.
- **Garage size** now comes from your Crib level (3, 4, 5) in both the Steal action and the Whip screen.
- Everything is atomic and double-click safe, like Gear, Turf and Whip.

## As built: B2 (Crew)

- Turf now has **Income | Crib | Crew**.
- Migration `0008_crew.sql` adds the `character_ogs` table. An OG can only be hired once per character.
- **Hiring:** the four OGs, with level gates, prices and the crew-slot limit from the Crib level. Hire is one batch, double-click safe, and two different OGs hired at once with one slot can never both go through.
- **Healing:** an injured OG heals on their own after 30 minutes, or you pay 15% of their hire price to heal right away. Nothing injures an OG yet; that arrives with raids in B3.
- **Risk card** on the Crew tab shows raid chance per 3 hours, your Defense against a typical raid, your crew count, and the lookout reduction. The numbers use the final raid formulas from this plan, so you can see them before raids exist.
- Found and fixed while testing: a double-click on Heal charged twice, because the second click saw the first click's log row. Heal now marks the OG inside one batch so only a click that actually heals can charge.

## As built: B3 (Raids)

Built as planned, with the plan's defaults. The Crib is now complete.

- Migration `0009_raids.sql` adds `characters.last_raid_check_at` and the `raid_reports` table.
- **Lazy raids:** `getCharacter()` resolves any raids that came due, so every page and action sees an up-to-date character. One roll per full 3-hour window, at most 3 rolls after a long absence, and the clock always moves forward by every window that passed.
- **First load starts the clock** without rolling. Your existing character's clock started the first time the page loaded after this update, so nothing happened retroactively and the first raid roll can come 3 hours later.
- **Rules** match the plan: raid chance, power and Defense formulas, the margin swing of -10 to +10, Held / Hit (10 to 20%) / Bad night (25 to 40%, car -15 condition, one healthy OG hurt for 30 minutes). Bank cash is never touched, cars are never destroyed (condition never below 10), and a raid never takes more than 40% of cash on hand.
- **Two additions to the plan:**
  - **Level 3 grace period.** No raids below Level 3. A brand-new character has almost no way to defend yet, and Lil' Dre, the first lookout, unlocks at Level 3.
  - **Injury time** counts from when the raid is shown to you, not from when it happened, so you always have a real window to heal.
- **Reports:** a card on top of Turf and a one-line alert on Home until you press "Got it". The card summarizes all raids you missed.
- **Race safety:** two page loads at once cannot raid you twice, even if their dice come out differently. The clock move gates every other statement in the batch, so a load that loses the race changes nothing.
