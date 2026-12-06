# Plan: Crib and Crew, round two (depth)

Status: C1 and C2 are built (see "As built" at the bottom). C3 (Hit back) and Reputation are not built and not approved.

This builds on CRIB_PLAN.md (B1 bank and Crib, B2 crew, B3 raids), which is all shipped.

## A. Objective

Make the Crib and Crew matter all game, not just until you have bought everything. Today:

- There are only 4 OGs and 3 Crib levels, and each is bought once. After that, cash has nothing to buy here.
- Crew only matters when a raid happens. The rest of the time they do nothing you can see.
- Raids are passive. You prepare and then read a report. You never get to answer one.
- Reputation shows in the top bar but nothing earns it and nothing uses it.

## B. Findings (what the code does today)

Facts, from the current catalog and engine:

- Crib: 3 levels (garage 3 / 4 / 5, crew slots 1 / 2 / 3). Security: 3 levels (+6 / +14 / +26 Defense).
- OGs: Lil' Dre (lookout, -4 chance), Big Ro (muscle, +10), Mama Tee (lookout, -8), Unc (muscle, +22). One-time cost, no upkeep, healing after injury.
- With 3 slots at the top Crib you can hold at most 3 of the 4 OGs. That is a real choice, which is good.
- Raids: one roll per 3-hour window, at most 3 rolls, only at Level 3+ with $250+ on hand.
- Reputation is stored and shown, but nothing changes it.

Opinion: the first hour of the Crib is good. What is missing is a reason to come back to it later.

## C. Root cause

All Crib and Crew spending is one-time. There is no ongoing cost, no growth in an OG, and no daily use of the crew. So the system ends the moment you can afford it.

Upkeep (a recurring bill) is the usual fix, but it does not fit this game. Everything is lazy and has no timers, so upkeep would charge you while you are away from the game. We should not punish players for not playing.

## D. Risks

- **Balance risk:** crew that helps with Jobs or Fights can make those too easy. Needs a balance test (see Tests).
- **Scope risk:** this is three separate ideas. Doing all at once is too much, so it is split into C1, C2, C3 and each can be skipped.
- **UX risk:** the Turf screen already has three tabs. Anything new must fit without scrolling on a phone.
- **Data risk:** each part adds columns or tables. All changes are new migrations, never edits to old ones.
- **Maintenance risk:** the single shared save (no accounts yet) means any family member playing changes the same crew.

## E. Recommendations (in priority order)

### C1. Crew training (a lasting cash sink, no upkeep)

- **What the player sees:** each hired OG has a Rank (1 to 3). A Train button on the Crew tab raises Rank for a one-time cost. Higher Rank multiplies the OG's power.
- **Proposed numbers (draft, to tune):** Rank 2 costs 100% of the hire price and gives 1.5x power. Rank 3 costs 250% and gives 2x power.
- **Why it matters:** gives cash a use after the last OG is hired, and makes one strong OG a real alternative to many weak ones.
- **Expected impact:** the Crew tab stays relevant to Level 10 and beyond.
- **Tradeoff:** more numbers to balance. Raid Defense can climb quickly, so Security and raid power may need a second look.
- **Rules:** training is one atomic batch, cash-conditional and double-click safe, like Hire and Heal. An injured OG cannot be trained.

### C2. Crew that works every day (not only during raids)

- **What the player sees:** a line on the Jobs and Fight screens showing what your crew is adding, so the effect is visible.
- **Proposed effects (draft):**
  - Each healthy **lookout** takes 1 Heat off every job you finish (never below 1), stacking with the tire bonus.
  - Each healthy **muscle** adds a small bonus to Fight win chance (for example +2% per 10 power, capped).
- **Why it matters:** your crew starts paying you back every session, so hiring and healing them feels useful all the time.
- **Tradeoff:** touches two working systems (jobs and fights). It must go through `getPlayerBonuses`, where gear and tuning already combine, so there is one place for all bonuses.
- **Needs checking before build:** how `getPlayerBonuses` and the fight odds are built, so the crew bonus slots in without new parallel code.

### C3. Answer a raid: "Hit back"

- **What the player sees:** after a Hit or Bad night, the raid report offers a Hit back button for 1 hour. It starts a fight against the raiders.
- **Proposed rules (draft):** the fight costs normal Fight Energy. A win returns up to 50% of the cash you lost and earns Reputation. A loss costs health as usual. The offer expires and cannot be repeated for the same raid.
- **Why it matters:** raids stop being only bad news, and it gives Reputation its first source.
- **Tradeoff:** the biggest piece of work, and it is the one most likely to need balancing. It should come last, and only if C1 and C2 land well.
- **Reputation use:** once Reputation can change, it lowers raid chance (for example -1 point per 25 Rep, capped). This only happens in C3.

### Also worth doing (small)

- **Raid history:** a list of the last 20 raids on the Crew tab, so a "Got it" no longer erases the record.

## F. Implementation plan

- **Now:** you answer the decisions below. No code.
- **Next:** C1 (training), because it is the smallest and the most self-contained.
- **Then:** C2 (daily crew effects), after a balance test is written.
- **Later:** C3 (hit back) and Reputation, only if wanted.

## G. Files affected (expected, nothing changed yet)

- `src/server/catalog/ogs.ts` (rank costs and multipliers)
- `src/server/engine/crew.ts` and `crib-math.ts` (train action, ranked power)
- `src/server/engine/bonuses.ts` (crew bonuses for Jobs and Fights, C2)
- `src/server/engine/jobs.ts` and `fights.ts` (use the bonus, C2)
- `src/components/game/CrewPanel.tsx`, `StreetJobsList.tsx`, `FightScreen.tsx`
- `src/app/api/crib/route.ts` (new action)
- `migrations/0010_crew_rank.sql` (adds a rank column to `character_ogs`)
- `tests/crew.test.ts`, a new balance test, and later `tests/raids.test.ts`
- `CRIB_PLAN.md` (an "As built" note per part)

## H. Proposed changes (C1 only, the first step)

1. Migration `0010_crew_rank.sql`: add `rank INTEGER NOT NULL DEFAULT 1` to `character_ogs`.
2. Catalog: rank prices and power multipliers per OG.
3. Math: power at a given rank, and a `checkTrain` rule (healthy, not max rank, enough cash).
4. Engine: `trainOg`, one atomic batch with the cash condition and a log row, using the same marker pattern as Heal.
5. UI: a Train button and rank display on each OG row, with the Risk card using ranked power.
6. Tests: rank math, double-click safety, cash conditions, injured OG refused, Risk card numbers.

## I. Expected outcome

- Cash has a use at every stage of the game.
- Choosing between one strong OG and several weak ones is a real decision.
- Success measures: all new tests pass, Turf still fits a 375x667 screen with no scrolling, and the balance test shows no job or fight gets easier than intended.

## Tests (for all parts)

- Vitest with real SQL, as for earlier phases.
- A new **balance test**: crew bonuses never push a job or fight above a stated cap, and training costs stay above a stated share of what Defense they add.
- Concurrency tests for every new spend: two clicks at once must charge once.

## Decisions to confirm

1. **Scope:** build only C1 first, or plan C1 and C2 together?
2. **Training numbers:** are 1.5x and 2x power at 100% and 250% of the hire price the right size?
3. **Hit back:** do you want it at all? If yes, 50% of the lost cash back is the draft.
4. **Reputation:** should it only come from Hit back, or also from other places (jobs, fights)?
5. **New OGs:** do you want more OGs added, or should depth come only from ranks?
6. **No upkeep:** confirm that recurring costs stay out, because the game is lazy and cannot bill you while you are away.

---

## As built: C1 (Crew training) and C2 (Daily crew effects)

Approved scope: C1 and C2. C3 (Hit back) and Reputation are not built.

**C1: training**
- Migration `0010_crew_rank.sql` adds `character_ogs.og_rank` (default 1, so existing crew stay at rank 1).
- Each OG has ranks 1 to 3. Rank 2 costs 100% of the hire price, rank 3 costs 250% more (3.5x the hire price in total). The Crew tab shows "Rank n/3" and a Train button, and "Max rank" at the top.
- **Numbers differ from the draft:** power is 125% at rank 2 and 150% at rank 3, not 150% and 200%. Reason: lookouts at 200% would take 16 and 32 points off the raid chance, which would end raids for a fully trained crew. At 125% and 150%, a fully trained Mama Tee cuts 12, so raids stay a real risk. The draft numbers were labelled "to tune".
- Training is one atomic batch. A rank marker (the OG's rank set to minus the new rank) is set in step 1, every other step applies only while it is there, and the last step makes it the real rank.
- **Found while testing:** my first version, which copied the Hire pattern, charged twice when two clicks arrived at once. The second click inserted no log row but still passed the "log row exists" check because the first click's row was already there. The marker design fixes it, and there are two and five click tests for it. This is the same flaw Heal had earlier.
- An injured OG cannot be trained.

**C2: daily crew effects**
- Each healthy **lookout** takes 1 Heat off every street job, capped at 2. Rank does not change this.
- Healthy **muscle** adds 1 Fight power per 10 muscle points (ranked), capped at 4. One Fight power is 2% win chance, so the crew is worth at most 8 points.
- Both go through `getPlayerBonuses`, so jobs and fights needed no new code. Raid Defense is unchanged, because the raid code already adds crew muscle itself.
- The Jobs screen shows "Crew: -N Heat per street job" and the Fight screen shows "Crew: +N% win chance", and only when the crew adds something.

**Checks**
- 220 tests pass, 15 repeated runs with no failures, and the typecheck is clean. New file: `tests/crew-training.test.ts`.
- The Crew tab fits a 375x667 phone screen with no scrolling.
- **Not seen on screen:** the Train button and the two crew lines, because the local save has no crew and I did not add any. They are covered by tests only.
- Migration 0010 is applied locally. It has not been run on the live database yet.
