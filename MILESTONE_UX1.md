# South Cannon Kings - Milestone UX-1

**Status:** Proposal only

**Purpose:** Transform the first-play experience from a resource-management dashboard into a location-driven game dashboard.

**Development policy:** No new gameplay systems. No economy changes. No new mechanics. Existing jobs, Heat, recovery, arrests, Chop Shop timers, inventory, and upgrades remain unchanged.

## A. Objective

Make the player understand:

1. Where they are
2. Who they are
3. Why the location matters
4. What action is currently meaningful
5. What risk and reward they will face
6. What visible outcome comes next

The primary player problem is that the current interface presents repeatable actions as isolated buttons before establishing an Austin district, a character, a reason to act, or a clear goal.

## B. Findings

### Confirmed Human Feedback

- The player is bored by clicking Jobs and boosting cars.
- The purpose of boosting a Chop Shop vehicle is not visible.
- The dashboard currently communicates state before motivation.
- Actions appear functional but do not communicate progression.
- The player needs an apparent world, not a collection of panels.

### Existing Strengths

- Persistent HUD and mobile navigation already exist.
- Character archetypes and attributes exist.
- Job, Chop Shop, recovery, Heat, arrest, and upgrade rules exist.
- The Austin/District concept is already part of the project direction.
- The project has an established dark neo-noir visual identity.

### UX Problems

- City, Jobs, Chop Shop, Character, and recovery lack a shared visual hierarchy.
- The district view reads like a location list rather than a playable place.
- Chop Shop vehicle actions do not show story, purpose, or progression destination.
- The active character is not the visual anchor.
- The objective and next upgrade are too separate from the main play screen.
- Reputation appears only as a HUD number.
- Active Chop operations have too little spatial and narrative weight.

## C. Root Cause

The game shell was built around state and route availability before the world was presented as a place with a next decision.

The management-oriented structure exposes:

- Resource totals
- Generic links
- Locked or active actions
- Timers and payouts

It does not expose:

- The player’s relationship to South Cannon
- The character’s presence in the world
- District distance and progression
- A current objective
- The outcome of a Chop operation
- The next meaningfully visible milestone

## D. Risks

### UX Risk

- Making the map too dominant could hide immediate actions.
- Large artwork can reduce mobile usability.
- Too much atmosphere could obscure costs, timers, and status.
- Character portraits can become decorative rather than useful.

### Content Risk

- Austin map labels could imply real-world locations or distances that are not implemented.
- The visual world could overpromise future jobs or unlockable areas.
- Fictionalized locations must remain clear and consistent with the lore.

### Technical Risk

- Large hero art can increase asset weight.
- The route structure must remain predictable.
- Vehicle and active-operation UI must remain based on existing server timestamps.
- Countdown UI must not poll D1.

### Scope Risk

- The mockup contains locations and systems beyond current Milestone 2.6 scope.
- Only currently implemented locations should be interactive.
- Future locations should appear as clearly locked destination indicators.

### Maintenance Risk

- District, location, objective, and HUD data should come from shared presentation catalogs.
- Copy and status data should not be duplicated across every page.

## E. Recommendations

### 1. District Hero Screen

Create `/city` as the primary visual entry point.

Recommended layout:

- Full-width South Cannon district hero
- Character portrait and name in the left or lower-left area
- District name and status in the hero copy
- Current objective as the first decision beneath the hero
- 3-4 location cards
- Austin progression map below location cards

The hero should answer:

- “Who am I?”
- “Where am I?”
- “What should I do now?”

Do not show every future location as an active button.

### 2. Character Portrait System

Use one reusable character portrait component across:

- Character creation preview
- City hero
- Character screen
- HUD profile area

The component should accept:

- Archetype
- Avatar configuration
- Name/nickname
- Level
- Optional status

The first M2.6 implementation should use illustrated portrait placeholders or CSS-based portrait treatment. R2 assets are not required for the proposal.

The portrait should support:

- A selected archetype
- The configured skin tone
- The configured hair/facial hair/outfit values
- A visible current status

### 3. Location Cards

Turn current destinations into presentation cards:

#### South Cannon

- Chop Shop
- Safe House
- Jobs
- Cannon Corner

Each card should show:

- Location name
- One-line purpose
- Current activity count, if applicable
- One clear action
- Locked/unavailable state only when the system is genuinely unavailable

For example:

- Chop Shop: “Start or monitor a vehicle teardown”
- Jobs: “Choose a short South Cannon activity”
- Safe House: “Rest and reduce Heat”
- Cannon Corner: “Recover Energy or purchase the Recovery Pass”

Cards should be larger than navigation tiles and use visual image or symbol treatment without becoming decorative-only.

### 4. Action Cards

Replace generic action buttons with action cards that show the complete decision.

Street job cards should display:

- Activity name
- Location
- Energy cost
- Payout range
- XP
- Heat
- Arrest risk
- Special benefit

Chop Shop cards should display:

- Vehicle
- Teardown duration
- Current risk snapshot
- Clean/hot/bust outcome bands
- Potential payout
- Required Energy
- Active operation state

Action cards should be the dominant interaction surface.

### 5. Austin District Map

Create a stylized Austin district map on `/city`.

Milestone UX-1 should show:

- South Cannon as unlocked
- Lady Bird Lake as a visual divider
- Downtown Austin as locked or a future destination
- The Chop Shop as a marked South Cannon location
- Safe House, Jobs, and Cannon Corner as marked locations

The map should support:

- A large desktop view
- A simplified mobile location list or compressed map
- Clear locked labels
- A route to the active district

No new map routes or unlock mechanics are required.

The map should be based on existing areas and should not imply destinations that do not exist.

### 6. Current Objective Panel

Add a persistent current objective panel to the city/dashboard view.

Proposed objective sequence using existing mechanics:

1. “Choose your first job”
2. “Start a Chop Shop teardown”
3. “Claim your first chop”
4. “Reach $650 for Security Level 2”
5. “Review your next Economic Ladder goal”

Only one objective should be visually primary.

Objective progress should come from existing state:

- Character existence
- Cash
- Chop Shop activity/history
- Upgrade level

Do not add a quest database or quest records.

### 7. Progression Destination Indicators

Show progression as destinations, not disconnected numbers.

Examples:

- “Security 2 — $650”
- “Tools 2 — $900”
- “Bay 2 — $1,250”
- “Recovery Pass — $1,650”

Only destinations supported by existing or approved Economy Ladder logic should appear.

The UI should show:

- Current target
- Target cost
- Remaining cash
- Immediate benefit

Locked future locations or systems should use a clear lock state.

### 8. Reputation Visualization

Reputation should become a simple visible progression lane.

Recommended presentation:

- Reputation number
- Short label based on value
- One progress marker toward the next City standing band
- Text explaining what Reputation gates

Milestone 2.6 should not add new Reputation gains or unlock calculations unless existing data already supports them.

No fake future reputation thresholds should be displayed until the threshold system exists.

### 9. Active Operation Display

Make Chop Shop operations a primary dashboard module.

Each active operation should show:

- Vehicle name
- Vehicle visual card
- Current status
- Server-authoritative countdown
- Risk snapshot
- Estimated payout
- Claim availability
- Current location: South Cannon Chop Shop

The UI should explain the operation:

- “The vehicle is waiting in the teardown bay.”
- “The payout can be claimed when the bay timer finishes.”
- “This operation can end as clean, hot, or busted.”

No server polling every second.

### 10. Vehicle Cards for Chop Shop Jobs

Replace plain vehicle options with vehicle cards.

Each card should include:

- Vehicle silhouette or illustration
- Vehicle name
- Teardown duration
- Base or risk-adjusted payout
- Heat impact
- Bust chance
- Clean/hot/bust result summary
- Start button

The visual treatment should support the mockup's dark automotive and South Cannon identity.

## F. Implementation Plan

### Now

Prepare only the UX-1 proposal.

No implementation should begin until this presentation direction is approved.

### Next

After approval:

1. Create a shared district presentation catalog
2. Create character portrait component
3. Add location-card component
4. Rebuild `/city` into a district hero experience
5. Add current objective panel
6. Add Austin district map
7. Rebuild Chop Shop vehicle cards and active operation display
8. Improve action-card presentation for Jobs and Cannon Corner

### Later

- Real R2 character and location art
- Animated city and map layers
- Reputation bands
- Vehicle illustration library
- Future district expansion

## G. Files Affected

The proposal will likely affect:

- [page.tsx](C:\Users\iambj\Documents\GitHub Repo Projects\southcannonkings\src\app\city\page.tsx)
- [CityDashboard.tsx](C:\Users\iambj\Documents\GitHub Repo Projects\southcannonkings\src\components\game\CityDashboard.tsx)
- [GameShell.tsx](C:\Users\iambj\Documents\GitHub Repo Projects\southcannonkings\src\components\game\GameShell.tsx)
- [CharacterCreator.tsx](C:\Users\iambj\Documents\GitHub Repo Projects\southcannonkings\src\components\game\CharacterCreator.tsx)
- [CharacterProfile.tsx](C:\Users\iambj\Documents\GitHub Repo Projects\southcannonkings\src\components\game\CharacterProfile.tsx)
- [JobsPanel.tsx](C:\Users\iambj\Documents\GitHub Repo Projects\southcannonkings\src\components\game\JobsPanel.tsx)
- [ChopShopPanel.tsx](C:\Users\iambj\Documents\GitHub Repo Projects\southcannonkings\src\components\game\ChopShopPanel.tsx)
- [CannonCornerPanel.tsx](C:\Users\iambj\Documents\GitHub Repo Projects\southcannonkings\src\components\game\CannonCornerPanel.tsx)
- [globals.css](C:\Users\iambj\Documents\GitHub Repo Projects\southcannonkings\src\app\globals.css)
- [economy.ts](C:\Users\iambj\Documents\GitHub Repo Projects\southcannonkings\src\server\catalog\economy.ts)
- [archetypes.ts](C:\Users\iambj\Documents\GitHub Repo Projects\southcannonkings\src\server\catalog\archetypes.ts)

No files have been changed yet.

## H. Proposed Changes

This milestone changes presentation and information hierarchy only.

It would add:

- A District Hero
- Character portrait presentation
- South Cannon location cards
- A stylized Austin district map
- A current objective
- A destination-based progression ladder
- A visible active-operation module
- Vehicle-specific Chop Shop cards

It would not add:

- New jobs
- New vehicles
- New Chop Shop mechanics
- New upgrades
- New Reputation gains
- New map unlock rules
- New arrest rules
- New database tables

## I. Expected Outcome

The player should enter `/city` and immediately understand:

- The character and location
- The next objective
- Which locations are meaningful
- Why the Chop Shop exists
- What the first upgrade unlocks
- What operation is currently running
- When a Chop Shop action is ready

Success measures:

- The player identifies the current objective without instruction
- The player understands one Chop Shop purpose in under 30 seconds
- The player can distinguish Jobs, Chop Shop, Safe House, and Cannon Corner
- The player knows whether an action is immediate or timed
- The player can identify the next cash goal
- The player wants to start a location action rather than repeatedly click a dashboard

## J. Next Step

Approval of this UX-1 proposal is required before implementation. The next implementation step should be a single presentation pass starting with `/city`, the district hero, character portrait, objective, map, and location cards.
