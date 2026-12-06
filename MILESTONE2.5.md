# South Cannon Kings — Milestone 2.5 Balance Proposal

**Status:** Design proposal only. No implementation or balance-value changes have been made.

## Purpose

Close the progression gap between Milestone 2 and Milestone 3 by giving the first hour:

- A reachable Chop Shop reinvestment choice
- A meaningful Heat consequence
- Distinct arrest and bust outcomes
- A deliberate recovery economy
- A smoother XP curve
- A visible sense of first-day progression

Milestone 2.5 must not introduce properties, gyms, story events, Downtown, or multiple district mechanics.

## 1. First Chop Shop Upgrade

### Recommendation

Make **Security Upgrade 1** the first purchasable Chop Shop upgrade.

- Current level: `1`
- Target level: `2`
- Cost: `650 cash`
- Effect:
  - Reduce the chop risk snapshot by `5`
  - Reduce final bust Heat by `3`
  - Reduce the chance of a follow-on arrest after a chop bust

Why Security first:

- Bay and Tools reduce or accelerate the whole loop, but add timing and complexity.
- Security is immediately legible: lower risk and lower consequences.
- It creates a meaningful use for early cash before properties exist.
- It supports the Heat/arrest system instead of bypassing it.

### Future Upgrade Values

Do not implement these targets in 2.5. Record them for later balancing:

| Level | Bay | Tools | Security |
|---|---:|---:|---:|
| 2 | $900 | $900 | $650 |
| 3 | $1,500 | $1,400 | $1,150 |
| 4 | $2,300 | $2,100 | $1,800 |

Milestone 2.5 only exposes `Security Level 2`.

### First Upgrade Time Target

Assuming normal successful activity:

- Starting cash: `$500`
- Four successful Courier jobs: `+$220`
- One clean Sedan chop: `+$154`
- Total available cash: approximately `$874`

The player should be able to purchase Security Level 2 after a normal first-hour mix.

The purchase should not require a perfect run.

## 2. Heat Consequence System

### Heat Bands

| Heat | Band | Player state | Street success effect | Arrest risk |
|---:|---|---|---|---:|
| 0-29 | Clear | Normal activity | No effect | 0% |
| 30-49 | Watched | Police attention is rising | Existing success formula | 0% |
| 50-69 | Hot | High-risk choices should be visibly marked | Existing success formula | 0% |
| 70-84 | Critical | Arrest becomes possible | Existing success formula | 4% per street job |
| 85-100 | Locked Target | High-risk activity is strongly discouraged | Existing success formula | 8% per street job |

For a player at 100 Heat:

- Street success remains at the 35% floor.
- Arrest risk remains `8%` for repeated street activity.
- Chop bust or high-risk outcome may have an additional follow-on arrest roll.

### Heat Reduction

Add immediate visible Heat consequences to recovery:

- Free Safe House rest:
  - Full Energy
  - 30-minute cooldown
  - Reduce Heat by `15`
- Free nap:
  - +15 Energy
  - 10-minute cooldown
  - No Heat reduction
- Cold water:
  - No Heat change
- Breakfast:
  - No Heat change

This gives rest a strategic role without removing the nap fallback.

## 3. Arrest and Bust Outcomes

### Bust Outcomes

Chop outcomes remain:

- **Clean**
- **Hot**
- **Busted**

Current payout rules remain for the proposal:

- Clean: full payout
- Hot: 55% payout
- Busted: no payout

Milestone 2.5 adds consequences:

| Outcome | Cash consequence | Heat consequence | Arrest consequence |
|---|---|---|---|
| Clean | Full payout | Normal low claim Heat | None |
| Hot | 55% payout | Full vehicle Heat | None |
| Busted | Lose fixed $25 or 5% on-hand cash, whichever is lower | Full vehicle Heat, doubled and capped at 25 | Conditional arrest roll |

This keeps a bust costly without deleting a player's entire wallet.

### Arrest Rules

Street arrest roll:

- Below 70 Heat: 0%
- 70-84: 4%
- 85-100: 8%

Chop bust follow-on arrest:

- Heat below 70: 10%
- Heat 70-84: 20%
- Heat 85-100: 35%

If arrested:

- Set `status = 'jail'`
- Set `status_until = now + 10 minutes`
- Apply a `10% on-hand cash loss`, capped at `$100`
- Preserve all banked cash
- Preserve inventory and properties
- Add an arrest activity-log entry

If a Chop bust does not lead to arrest:

- Set no Jail status
- Apply the $25/5% bust loss
- Add a bust activity-log entry

### Status Handling

While `status = 'jail'`:

- Street jobs are unavailable
- Chop Shop boost and claim are unavailable
- Safe House rest remains available
- Character and HUD remain visible

The UI shows a server-derived countdown based on `status_until`.

No hospital status is introduced in 2.5.

## 4. Recovery Economy Balance

### Proposed Values

| Source | Cost | Energy restored | Cooldown | Heat effect |
|---|---:|---:|---:|---:|
| Safe House rest | Free | Full | 45 minutes | -15 |
| Nap | Free | +15 | 10 minutes | None |
| Cold water | $18 | +15 | None | None |
| Breakfast plate | $42 | +35 | None | None |

### Balance Intent

- Naps remain free and prevent soft-lock.
- Rest remains free but is now slower and strategically valuable.
- Cold water is better at the edge of depletion.
- Breakfast becomes a deliberate full-session recovery purchase.
- Paid recovery has no cooldown but should not become the dominant Energy source.

### Anti-Abuse Rules

- Never allow a paid recovery purchase when Energy is full.
- Use the server-side cash guard:
  `cash >= cost`
- Restore only to `max_energy`.
- Commit cash, Energy, and activity log in one D1 batch.
- Show the exact cost and resulting Energy before purchase.

## 5. XP Curve Balance

### Proposed XP Thresholds

| Level transition | XP required |
|---|---:|
| 1 to 2 | 120 |
| 2 to 3 | 180 |
| 3 to 4 | 260 |
| 4 to 5 | 340 |
| 5 to 6 | 420 |
| 6+ | Add 100 XP per additional level, or formula `100 + level * 80` |

Use an explicit XP threshold table through Level 6. After Level 6, use a deterministic formula if needed.

Do not store XP thresholds inside UI components. Put XP thresholds in `src/server/catalog/progression.ts`.

### Job XP

Keep initial XP values:

| Action | Success/favor XP | Failure/unfavorable XP |
|---|---:|---:|
| Courier | 18 | 9 |
| Lookout | 20 | 10 |
| Swap | 24 | 12 |
| Clean chop | 35 | 35 |
| Hot chop | 18 | 18 |
| Busted chop | 8 | 8 |

The 120 XP Level 1 target will require:

- 7 successful Couriers
- 5 successful Swaps
- 6 successful Lookouts
- Or approximately 3 successful jobs plus one clean chop

This is slower than 6 Couriers and still fast enough for a visible first milestone.

### Skill-Point Feedback

When a level is gained:

- Increment `unspent_skill_points`
- Add a level-up line to the activity ledger
- Show a visible "Skill point available" HUD indicator
- Add a Character screen allocation step

Milestone 2.5 does not need every unspent-point use to be complex. It should establish at least the spend UI and one attribute-allocation decision.

## 6. First Chop Shop Timing

Keep server-authoritative timestamps.

Recommended vertical-slice timers:

| Vehicle | Proposed teardown |
|---|---:|
| Old-School Sedan | 8 minutes |
| South Cannon Coupe | 12 minutes |

The Chop Shop page should let the player leave for jobs or recovery during the timer.

The UI must not poll D1 every second.

Only refresh:

- On page load
- After a boost or claim
- On a user-triggered refresh

Client countdown updates once per second.

## 7. Chop Risk Snapshot

Keep one server-calculated snapshot at boost time.

Recommended formula:

```text
risk = base vehicle risk
     + floor(Heat / 5)
     - floor((Dexterity + Street Smarts) / 3)
     - mechanic Chop bonus
     - security level effect
```

Recommended values:

- Sedan base risk: 18
- Coupe base risk: 28
- Mechanic Chop bonus: 8
- Security Level 1 effect: 0
- Security Level 2 effect: 5
- Clamp: 5-75

Outcome bands:

- Bust: roll from `0` through `floor(risk / 3)`
- Hot: roll from bust boundary through `risk`
- Clean: roll at or above `risk`

Starting Mechanic Sedan snapshot:

- 18 base
- 0 Heat
- 4 attribute reduction
- 8 Mechanic reduction
- 0 Security reduction
- Result: 6

This means:

- 2% bust
- 4% hot
- 94% clean

After Security Level 2:

- Result: 1 clamped to 5
- 1-2% bust
- 3% hot
- 95%+ clean

The Sedan should remain low-risk; the Coupe or higher Heat should provide meaningful risk.

## 8. Database Changes

### Existing Tables

No new gameplay tables are required for Milestone 2.5.

The existing v0.2 tables remain authoritative:

- `characters`
- `chop_shops`
- `chop_jobs`
- `inventory_items`
- `character_properties`
- `story_records`
- `activity_logs`

### Character Fields

Existing fields already support the proposed rules:

- `status`
- `status_until`
- `heat`
- `cash`
- `bank_cash`
- `last_rested_at`
- `last_napped_at`
- `xp`
- `level`
- `unspent_skill_points`

No new character column is strictly required.

For future audit clarity, add:

- `last_arrested_at INTEGER`
- `arrest_count INTEGER NOT NULL DEFAULT 0`

These fields are optional for 2.5 and would make arrest testing and economy review easier.

If no arrest_count is added, arrest history remains in `activity_logs`.

### Chop Shop Fields

No migration is required for level fields. The existing `chop_shops` table already contains:

- `bay_level`
- `tools_level`
- `security_level`

Milestone 2.5 adds rules and UI for `security_level = 2`.

### Activity Log Categories

No database enum exists, so add consistent category strings:

- `job`
- `chop_shop`
- `recovery`
- `upgrade`
- `heat`
- `arrest`

### Migration File

Recommended future migration:

```sql
ALTER TABLE characters ADD COLUMN last_arrested_at INTEGER;
ALTER TABLE characters ADD COLUMN arrest_count INTEGER NOT NULL DEFAULT 0;

CREATE INDEX idx_chop_jobs_status_character
  ON chop_jobs(status, character_id);

CREATE INDEX idx_activity_category_character
  ON activity_logs(category, character_id);
```

Only add the character columns if no migration compatibility issue makes the optional fields unnecessary.

## 9. New Gameplay Rules

### Upgrade Purchase

Server checks:

1. Character exists
2. Character is active
3. `security_level === 1`
4. Character cash is at least 650
5. Atomic cash deduction and level increment succeed

The server must not accept the target level or cost from the client.

### Heat

Heat is clamped to `0-100`.

Each Heat-producing action is calculated on the server.

High Heat must be reflected before the player chooses an action.

### Arrest

Arrest is resolved only by server RNG.

The character becomes jailed:

- 10-minute status
- 10% cash loss capped at $100
- Banked cash unchanged

No permanent save loss.

### Bust

A bust applies:

- No chop payout
- Vehicle-level Heat
- Optional fixed or percentage cash loss
- Optional arrest

The result should show an explicit "busted" banner, not a generic failure.

## 10. UI Changes

### Chop Shop

- Display 12-minute Sedan and Coupe target timers
- Display base payout
- Display clean/hot/bust chances
- Display risk reason:
  - Heat
  - Attributes
  - Mechanic
  - Security level
- Display first upgrade card
- Display exact `$650` cost and resulting bonus
- Disable boost while already in a bay
- Disable claim until server completion timestamp

### Heat

- Show `Clear`, `Watched`, `Hot`, `Critical`, or `Locked Target`
- Use text and labels in addition to color
- Show exact street and Chop Shop arrest risk
- Show "Safe House rest reduces Heat by 15"

### Jail

- Replace primary action surface with a jail countdown
- Preserve navigation and character state
- Show:
  - Cash lost
  - Time remaining
  - Why status began

### Recovery

- Show exact cost and Energy restored
- Disable purchase at full Energy
- Show nap/rest remaining cooldown
- Keep rest and nap explanations concise

### Character

- Show level-up and unspent skill points
- Add a clear attribute-allocation control
- Keep attribute totals and skill points visible

### Activity Ledger

Add entries for:

- Upgrade purchased
- Heat reached critical band
- Arrest
- Jail release
- Bust
- Safe House Heat reduction

## 11. Risks

### Technical Risks

- D1 batch statements must be conditional and assert `meta.changes`.
- Jail status and upgrade purchase should both guard against double-clicks.
- `status_until` must be checked against server time, not browser time.
- Arrest RNG must be resolved once and stored in the activity ledger.
- Premature chop claim must remain server rejected.

### UX Risks

- A 10-minute jail could feel punitive if no countdown explanation exists.
- Heat bands could feel arbitrary without exact action previews.
- Full rest cooldown and paid recovery may confuse players if costs are not clear.

### Economy Risks

- The `$650` upgrade could arrive too late or too early if Street Jobs are overused.
- Starting cash can reduce the need for the first progression risk.
- Too much XP can remove the need for activity diversity.

### Scope Risks

- Arrest state could expand into full Jail, bail, and lawyer systems.
- Heat could expand into permanent reputation damage.
- Chop upgrades could expand into three independent purchase systems before one is balanced.

Milestone 2.5 should keep one upgrade action and one consequence loop.

## 12. Balance Values Summary

| System | Proposed value |
|---|---|
| Starting cash | $500 |
| First upgrade | Security Level 2 |
| First upgrade cost | $650 |
| Risk reduction | 5 points |
| Sedan timer | 8 minutes |
| Coupe timer | 12 minutes |
| Safe House rest cooldown | 45 minutes |
| Safe House Heat reduction | 15 |
| Nap cooldown | 10 minutes |
| Nap Energy | +15 |
| Cold water | $18 / +15 Energy |
| Breakfast | $42 / +35 Energy |
| Jail duration | 10 minutes |
| Arrest cash loss | 10%, capped at $100 |
| Bust cash loss | $25 or 5%, whichever is lower |
| Level 1 to 2 XP | 120 |
| Level 2 to 3 XP | 180 |
| Level 3 to 4 XP | 260 |

## 13. Expected First-Hour Player Experience

### 0-15 Minutes

- Player completes character creation and sees South Cannon.
- The player chooses Courier, Lookout, or Chop Shop.
- At least one Chop is available within 8 minutes.
- Heat remains mostly low.
- XP reaches around Level 2 or near Level 2.

### 15-30 Minutes

- Player spends on recovery for the first time or naps/rests.
- Player notices Heat reducing Street success or adding arrest risk.
- The player sees a first Chop Shop clean/hot/bust result.
- Cash reaches roughly `$700-$900`.

### 30-45 Minutes

- Player earns enough for the `$650` Security upgrade.
- Security is presented as a clear, meaningful purchase.
- The player chooses to upgrade instead of holding cash.
- The Chop risk snapshot becomes visibly safer.

### 45-60 Minutes

- Player completes another Chop or street job mix.
- Player reaches Level 2 or approaches Level 3.
- Player has spent skill points or can see that a point is available.
- Heat is high enough to be relevant but not guaranteed to trigger arrest.

### Expected Feeling

Milestone 2.5 should feel:

- **Too fast:** No
- **Too slow:** Not at the low levels
- **Too punishing:** Only if the player ignores Heat
- **Too rewarding:** Only if the player stays at low-risk jobs and never engages with Heat

The overall target is a short, repeatable loop with one visible reinvestment choice in the first hour.

## 14. Implementation Sequence

1. Add arrest and upgrade fields only if required
2. Add the Security upgrade catalog and purchase API
3. Add Heat bands and server-side arrest resolution
4. Add Jail status handling
5. Rebalance Chop timers and recovery values
6. Update XP thresholds and skill-point UI
7. Update Chop Shop, HUD, Character, and activity ledger UI
8. Test the complete first-hour loop

No Milestone 3 code or features should be included in this implementation.

## 15. Economic Ladder

The Economic Ladder defines the visible reinvestment targets after the player reaches Security Level 2. Values are planning targets for Milestone 2.5 and later milestones; only Security Level 2 is purchasable in this milestone.

| Step | Target | Proposed Cost | Long-term Effect | Purpose |
|---|---|---:|---|---|
| 1 | Chop Shop Security Level 2 | $650 | -5 risk snapshot, -3 bust Heat | First upgrade; makes existing risk immediately less punishing |
| 2 | Chop Shop Tools Level 2 | $900 | Faster teardown or +10% payout | First yield and time efficiency improvement |
| 3 | Chop Shop Bay Level 2 | $1,250 | Unlocks a second concurrent teardown slot | Turns Chop Shop from one task into empire-style scheduling |
| 4 | Cannon Corner Recovery Capacity | $1,650 | Better meal/supply discount or lower recovery cost | Creates a recurring recovery sink |
| 5 | South Cannon Car Wash | $2,400 | $35/hour passive income | First property-style cash sink and passive income loop |
| 6 | Chop Shop Security Level 3 | $3,000 | Larger risk reduction and lower bust arrest chance | Rewards consistent late early-game reinvestment |
| 7 | Boxing Gym Starter Package | $3,800 | Strength/Endurance progression discount or bonus | Connects cash to repeatable physical stat growth |
| 8 | Velvet Lounge Front | $5,500 | $120/hour passive income | Establishes first high-tier empire goal |
| 9 | Downtown Access Preparation | $7,500 | Reputation/Heat or Downtown vehicle prerequisite | Creates a visible transition toward Downtown |
| 10 | Chop Shop Tools Level 3 | $9,000 | Faster teardowns and better rare-part chance | Final early-empire yield optimization |

### Ladder Rules

- The HUD should show the next currently achievable major target.
- The Ladder should be visible from Chop Shop and Character screens without opening a separate economy dashboard.
- Security Level 2 is the only ladder purchase implemented in Milestone 2.5.
- Later ladder items should remain clearly locked or "coming in a later milestone."
- A target should never be labeled as achievable before the player has unlocked the required location or system.
- D1 and catalog values should remain authoritative; target labels in UI must read from the catalog, not duplicate price constants.
