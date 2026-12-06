# Gear & Armory — Plan for Approval

Status: **draft, not built.** Nothing here is implemented until approved.
Follows `game-standards.md`: sinks match faucets, integer math, server authority, atomic purchases.

## Why gear first
- Cash has almost no sink after the Chop Shop ladder ($650 / $900 / $1,250).
- Fights (next) need Attack and Defense to mean something.
- The Gear tab and its three slots already exist as an empty layout.

## How much money moves today (the basis for prices)
- Street jobs: $55–85 for 8–12 Energy (~$7 per Energy).
- Chop: $140–210 for 12 Energy (~$12–17 per Energy, plus a timer and bust risk).
- A full Energy bar (100) is worth roughly $700–900. A Safe House rest refills it once every 45 min.
- Rule of thumb used below: **Tier 1 ≈ 0.6 of a full bar, Tier 2 ≈ 2.5, Tier 3 ≈ 8.**

## Proposed gear (3 slots, 3 tiers each)

| Slot | Tier | Name | Price | Unlocks | Bonus |
|---|---|---|---|---|---|
| Weapon | 1 | Tire Iron | $450 | Level 1 | +3 Attack |
| Weapon | 2 | Street Pistol | $1,800 | Level 5 | +8 Attack |
| Weapon | 3 | Custom Shotgun | $6,000 | Level 8 | +15 Attack |
| Armor | 1 | Work Jacket | $450 | Level 1 | +3 Defense |
| Armor | 2 | Kevlar Vest | $1,800 | Level 5 | +8 Defense |
| Armor | 3 | Reinforced Vest | $6,000 | Level 8 | +15 Defense |
| Vehicle | 1 | Beater Sedan | $500 | Level 1 | +3 job success |
| Vehicle | 2 | Sport Coupe | $2,000 | Level 5 | +6 job success |
| Vehicle | 3 | Tuned Muscle | $6,500 | Level 8 | +9 job success |

- "Job success" adds percentage points to the existing street-job success chance
  (`55 + attribute*3 − Heat`, capped 35–90). It never raises the 90 cap.
- Attack and Defense are only used by Fights, which come next. Until then the
  Vehicle is the only slot that changes gameplay immediately.
- One item per slot, owned permanently. Buying a higher tier replaces the lower one.

## Open decisions (need your call)
1. **Sell-back:** none (simplest), or 50% back so mistakes aren't punishing?
2. **Level gates:** keep Level 1 / 5 / 8, or gate by cash only?
3. **Prices:** happy with the Tier 1 / 2 / 3 ladder above, or shift cheaper/pricier?
4. **Energy regeneration** is still undecided (see the Safe House discussion). Fights will
   cost Energy, so the answer changes how fast players can afford Tier 2 and 3.

## Build plan (after approval)
1. `src/server/catalog/gear.ts`: static gear table (the one above).
2. Migration: `character_gear` (character_id, item_key, equipped).
3. `src/server/engine/gear.ts`: buy and equip, one atomic batch with
   `UPDATE characters SET cash = cash - ? WHERE id = ? AND cash >= ?`.
4. `/api/gear` routes (buy, equip). The client sends only the item key.
5. Gear tab UI: 3 slots on top, 3 item rows for the selected slot, one Buy/Equip
   button per row. Fits one screen, no scrolling.
6. Hook the Vehicle bonus into `runStreetJob`; tests for price, gate and double-click races.

---

## Decisions made while building (adjust any of these)

- **Energy regen:** +1 Energy every 3 minutes, computed lazily from `energy_synced_at` (no timers). A full bar restarts the clock.
- **Gear:** one item per slot (Weapon, Armor, Vehicle), 3 tiers each. Owning a tier equips it. No sell-back. Level gates 1 / 5 / 8. Prices $450 / $1,800 / $6,000 (Vehicle $500 / $2,000 / $6,500).
- **Bonuses:** Weapon = Attack, Armor = Defense, Vehicle = % added to street-job success (job success is still capped at 90%).
- **Fights:** cost 10 Energy, need 20+ Health. Win chance = clamp(10, 90, 50 + 2 × (your power − rival power)); power = 2×Strength + 2×Endurance + 2×Level + Attack + Defense. Win: payout, XP, +Heat, −5 Health. Loss: a quarter of the XP, +1 Heat, −15 Health, no cash.
- **Purchases are atomic:** a fixed log id per character/slot/tier makes a double click or race roll the whole batch back, so nobody is charged twice.
- **Not built yet:** the Gym screen.
- **Tests:** `npm test` runs the game math and the real SQL against an in-memory SQLite built from `migrations/`.

## Turf decisions

- **Properties:** Cannon Car Wash ($2,400, Lv 5, $35/hr) and Velvet Lounge Front ($5,500, Lv 8, $120/hr). One of each.
- **Upgrades:** up to level 4. Each level adds 20% of base income; level N costs 25% of the price × (N − 1).
- **Manual collect:** income builds up on the Turf screen and is banked when you press Collect. The old automatic payout on visiting Home was removed so Collect means something. There is no cap on how much can build up while you are away.
- **Safe timing:** buying or upgrading first pays out what is owed at the old rate, so a new property never earns for time before it was bought.
