# South Cannon Kings — Milestone 2.6 Economy & Activity Identity

**Status:** Balance proposal only. No implementation or code changes.

## A. Objective

Make the existing first-hour systems viable through the first five hours of gameplay.

Milestone 2.6 should:

- Add post-Security spending decisions
- Reduce Courier dominance
- Give Courier, Lookout, Swap, and Chop Shop distinct roles
- Make Heat understandable before an action
- Improve Jail feedback and recovery
- Avoid new major systems

## B. Findings

The 10 simulated journeys found that:

- Courier is the dominant repeatable first-hour action
- Security Level 2 is the only meaningful implemented cash sink
- Lookout lacks a unique player benefit
- Clean Parts Swap needs stronger identity
- Heat is visible after changes but not fully explainable before actions
- Jail lacks an immediate recovery choice
- Cash hoarding becomes viable after the first upgrade

## C. Root Cause

The existing economy provides an upgrade and a few income actions, but it does not create a complete sequence of short-term decisions.

The first five hours need:

- More than one cash sink
- Distinct job roles
- A visible next goal
- Risk previews
- A Jail state that tells the player what to do

## D. Risks

- New sinks could become mandatory grind requirements
- Courier reductions could make the opening job feel unrewarding
- Lookout or Swap bonuses could create a hidden dominant activity
- Heat previews could expose too much certainty or remove tension
- Jail recovery could become an exploit or a second paid soft-lock

## E. Recommendations

### 1. Post-Security Economic Sinks

Implement a small sequence of cash sinks using existing systems.

#### Security Level 2

Keep as the first target:

- Cost: $650
- Risk reduction: 5
- Bust Heat reduction: 3

#### Chop Shop Tools Level 2

Make this the second target:

- Cost: $900
- Effect: 10% clean-payout increase
- Effect: 1 rare-part chance on clean Sedan/Coupe chops
- Effect: no teardown-time change

#### Chop Shop Bay Level 2

Make this the third target:

- Cost: $1,250
- Effect: allow one additional concurrent in-progress Chop job
- Effect: no direct payout increase

This is an implementation of an existing Milestone 2.5 Economic Ladder target, not a new major system.

#### Cannon Corner Recovery Pass

Make this the fourth target:

- Cost: $1,650
- Effect: Cold Water becomes $14 instead of $18
- Effect: Breakfast Plate becomes $34 instead of $42
- Effect: all discount effects apply only to Cannon Corner purchases

This target must remain within the existing Cannon Corner system.

### 2. Courier Dominance Reduction

Do not remove Courier as the onboarding job.

Use three controls:

- Courier success payout: $55 remains unchanged
- Courier XP: 18 remains unchanged
- Courier repeated-run Heat: first 4 successful runs add 2 Heat; the 5th and later Courier within 30 minutes add 3 Heat
- Courier activity attribute gain: 1 Dexterity remains unchanged

The 30-minute repeated-run state is server-derived and not stored in a separate table. Use the existing `activity_logs.created_at` and character Heat as server state.

Alternative lower-complexity rule:

- Count Courier entries in the last 30 minutes
- At 5+ runs, Courier payout becomes $45
- At 8+ runs, Courier payout becomes $40
- Minimum payout never drops below 35% on failure

Recommended first implementation:

- Keep payout and XP unchanged
- Increase Heat after 5 Courier runs
- Add a visible "Block cooling down" label after 8 runs

This reduces repeated grinding without making the activity unusable.

### 3. Lookout Identity

Make Lookout a low-risk information and stability job.

#### Proposed Values

- Energy cost: 10
- Base success payout: $70
- Failure payout: $24
- Success Heat: 1
- Failure Heat: 3
- Success XP: 20
- Failure XP: 10
- Attribute: Intelligence

#### Unique Benefit

On success, Lookout returns a server-generated risk preview:

- Current Street Job arrest chance
- Current Chop Shop Bust chance
- Current Heat band

This preview affects no outcome by itself.

The benefit is:

- Lower Heat
- A readable risk report
- Better player agency
- Intelligence progression

Lookout is the anti-grind activity:

- It should not produce the highest payout
- It should be used before high-risk choices
- It should remain the safest knowledge-based job

### 4. Clean Parts Swap Identity

Make Swap a high-payout strategic parts activity.

#### Proposed Values

- Energy cost: 12
- Base success payout: $85
- Failure payout: $29
- Success Heat: 3
- Failure Heat: 5
- Success XP: 24
- Failure XP: 12
- Attribute: Street Smarts

#### Unique Benefit

On success:

- 25% chance to grant a non-equipped consumable or parts inventory entry
- 75% chance to grant $85 cash only

Use existing `inventory_items` data and existing catalog patterns.

Only one starter item:

- `cleaning_parts`
- Category: `vehicle_part`
- Quantity: 1

Milestone 2.6 should not introduce a separate loot or inventory market system.

The player may hold parts, but no part sale or crafting system is introduced until later.

Swap becomes valuable because:

- It pays well
- It generates Street Smarts
- It has a chance to contribute future Chop Shop value

To prevent a hidden Swap-only grind:

- Swap is not available if Energy is below 12
- Failure still applies full 5 Heat at high-risk conditions
- Clean-parts reward is one per successful Swap, capped at 3 owned parts

### 5. Heat Transparency

Before every Street Job and Chop Shop boost, show:

- Heat band
- Current Heat value
- Street arrest chance
- Chop Shop bust chance
- Heat generated by that action
- Expected result if successful
- Expected result if failed

#### Heat Bands

Keep the existing bands:

| Heat | Band | Street arrest chance | Chop bust concern |
|---:|---|---:|---|
| 0-29 | Clear | 0% | Normal |
| 30-49 | Watched | 0% | Elevated |
| 50-69 | Hot | 0% | High |
| 70-84 | Critical | 4% | High |
| 85-100 | Locked Target | 8% | Severe |

#### Job-Level Preview

Use plain language:

- Courier: `2 Heat · 0% arrest risk`
- Lookout: `1 Heat · 0% arrest risk`
- Swap: `3 Heat · 0% arrest risk`
- Chop Shop: `Vehicle risk 6% · Bust chance 2% · No direct street arrest`

Chop bust arrest chance should remain a separate risk line.

The UI must never imply that Heat or arrest odds are guaranteed.

### 6. Jail Feedback and Recovery

#### Jail HUD

When jailed:

- Show `Jail` instead of XP in the primary status region
- Show a 10-minute countdown
- Show the reason: street arrest or Chop bust arrest
- Show the cash loss already applied
- Show the next available action

#### Jail Recovery

Keep no direct Milestone 2.6 early escape purchase.

Available recovery actions:

- Safe House rest:
  - Jail countdown remains server-authoritative
  - Rest does not instantly reduce Jail time
- Character navigation remains available
- Street jobs and Chop Shop boosts remain unavailable

Add one clear recovery rule:

- At 0 seconds remaining, `status_until` expires and the character becomes active on the next server read or action
- The UI refreshes and displays `Jail time served`

Do not begin bail, lawyer, fine payment, or prison labor systems.

#### Jail Feedback

On Jail entry:

- Show the activity ledger arrest entry
- Show a red state banner
- Show the exact release timestamp
- Show the cash loss cap
- Show "Heat remains; rest or wait before returning"

## F. Implementation Plan

No implementation now.

Future implementation should be sequential:

1. Add Tools Level 2 and Bay Level 2 values to the economy catalog
2. Add Cannon Corner Recovery Pass as a server-owned purchase
3. Add post-Security Economic Ladder targets to UI
4. Add 30-minute Courier repeat tracking using activity logs
5. Add Lookout risk previews
6. Add Swap starter parts
7. Add Heat preview fields to existing job and Chop Shop cards
8. Improve Jail HUD and recovery feedback

No properties, gym, story, or Downtown code is allowed.

## G. Database Changes

Use existing tables:

- `characters`
- `chop_shops`
- `chop_jobs`
- `inventory_items`
- `activity_logs`

Potentially add a Cannon Corner recovery discount field to `characters`:

```sql
recovery_discount_level INTEGER NOT NOT NULL DEFAULT 0
```

If this field complicates v0.2 migration, store the discount in `chop_shops`-adjacent or a server catalog tied to a recovered character status. However, the purchase is a character economic upgrade, so a dedicated `character_upgrades` table may be cleaner in a later milestone.

No major inventory or property tables should be added.

## H. Proposed Balance Values

| System | Current | Proposed |
|---|---:|---:|
| Security Level 2 | $650 | $650 |
| Tools Level 2 | Not purchasable | $900 |
| Bay Level 2 | Not purchasable | $1,250 |
| Recovery Pass | Not purchasable | $1,650 |
| Courier payout | $55 | $55, with repeated-run Heat |
| Courier base Heat | 2 | 2 until 5 runs, 3 afterward |
| Lookout payout | $70 | $70 |
| Lookout Heat | 3 success | 1 success |
| Lookout failure Heat | 5 | 3 |
| Swap payout | $85 | $85 |
| Swap rare reward | None | 25% cleaning parts |
| Cold Water | $18 / +15 | $14 / +15 with Recovery Pass |
| Breakfast Plate | $42 / +35 | $34 / +35 with Recovery Pass |
| Jail duration | 10 minutes | 10 minutes |

## I. UI Changes

### Economic Ladder

- Show one current target
- Show one next target
- Hide unreachable targets until their location/system unlocks
- Show exact price and immediate benefit

### Street Jobs

- Show Energy cost
- Show success payout
- Show failure payout
- Show Heat change
- Show arrest risk
- Show each job's unique benefit

### Chop Shop

- Show clean/hot/bust chance
- Show bust cash loss
- Show bust arrest chance
- Show Security/Tools/Bay effect

### Jail

- Show countdown
- Show release timestamp
- Show arrest reason
- Show cash loss
- Show Heat

## J. Risks

### Economic Risks

- Tools, Bay, and Recovery Pass may require prices to be tuned after five-hour playtests
- Players may still hoard for later targets
- Ladder targets should not be mandatory for progression

### Gameplay Risks

- Courier penalties could feel hidden
- Lookout risk previews could reduce tension
- Swap parts could become an unintended Chop Shop farm
- Jail could still feel unfair at high Heat

### Technical Risks

- Recovery discount storage needs a clear owner
- Courier 30-minute counts can be calculated repeatedly from activity logs
- Inventory rewards must use quantity and unique-character constraints
- Heat and arrest previews must use the same server formula as execution

## K. Expected Five-Hour Experience

### Hour 1

- Player buys Security Level 2
- Courier remains useful but less repeated
- Lookout becomes a low-Heat decision
- Swap becomes the high-yield risk choice

### Hours 2-3

- Player earns toward Tools Level 2 or Bay Level 2
- Chop Shop becomes a visible scheduling loop
- Heat and arrest have clear previews

### Hours 4-5

- Player buys or approaches Bay/Tools/Recovery Pass
- Cash is spent on a visible progression goal
- Hording becomes less appealing
- Existing activities remain viable

## L. Economy Validation Targets

These targets are testable success criteria, not implementation estimates.

| Spending milestone | Target timing | Cash range | XP range | Required validation |
|---|---|---:|---:|---|
| Security Level 2 | 45-75 minutes | $650-$900 | Level 2-3 | 70% of simulated first-hour players should be able to afford it without farming only Courier |
| Tools Level 2 | 90-150 minutes | $900-$1,400 | Level 3-4 | Tools purchase should remain optional but valuable; clean Chop payouts should increase, not eliminate risk |
| Bay Level 2 | 2-3 hours | $1,250-$1,900 | Level 4-5 | One second concurrent teardown should feel useful but should not double cash by trivially repeating the same vehicle |
| Recovery Pass | 3-5 hours | $1,650-$2,300 | Level 5-6 | Purchasing it should reduce paid recovery cost enough to matter but not remove the need to manage Energy |

### Economy Guardrails

- Security Level 2: no player should require more than 6 Sedans or 12 successful low-risk jobs to afford it.
- Tools Level 2: clean Chop value should improve, but no setup should exceed 2.5x the Sedan base payout.
- Bay Level 2: two concurrent teardowns should increase available choices, not permit free repeated claims.
- Recovery Pass: total paid recovery cost per 100 Energy should fall at least 15% after purchase.
- First 5 hours: at least 80% of a balanced simulated journey should end with a visible next purchase and no mandatory 30-minute idle.

### Early-Game Validation Metrics

Measure all simulations at:

- 15 minutes
- 60 minutes
- 3 hours
- 5 hours

For each milestone record:

- Real cash
- Gross payouts
- Upgrade spending
- Recovery spending
- XP
- Heat
- Arrests
- Repeat-Courier count
- Chop Shop clean/hot/bust counts

No milestone should be marked viable until the worst reasonable strategy can reach it within 5 hours.

## M. Next Step

Milestone 2.6 is ready for approval and implementation after the Milestone 2.5 balance review is complete.
