# OrbitControl — project specification

## 1. Purpose and scope

OrbitControl is a fictional, single-user satellite builder and defense simulator. A user assembles a satellite on a two-dimensional grid, customizes its appearance and specialization, saves it, views a fleet around Earth, and manually responds to fictional extraterrestrial threats. A separate persistent, turn-based space strategy campaign is defined in section 14 and available in the Defense Center. The figures and operational checks below are game rules, not real aerospace calculations.

Use plain HTML, CSS, and JavaScript without frameworks. Keep the implementation understandable to a beginner: one page is sufficient, and no server, account system, database, or real orbital simulation is required. **Keep the entire application in 2D**, including Earth, satellites, the builder, and threat visuals; use simple HTML and CSS shapes or flat images, not 3D rendering or perspective. The layout must work on desktop and mobile screens. On narrow screens, stack the controls, grid, results, and dashboard; keep the grid fully visible without horizontal page scrolling and make its cells usable by touch.

## 2. Navigation and main sections

Provide a navigation menu with exactly these six main sections, in this order:

1. **Overview:** a brief fleet summary and links to the other sections.
2. **Satellite Builder:** the existing 2D grid, component controls, appearance controls, specialization selector, simulation results, and save action.
3. **Orbital Dashboard:** the large 2D Earth and animated satellite overview described below.
4. **My Satellites:** the saved satellite list with edit and delete actions.
5. **Defense Center:** the campaign battlefield by default, with the original manual threat scan, fleet defense totals, and response controls available as a separate view (section 14).
6. **How to Play:** short, readable instructions for the implemented campaign, including resources, building, deployment, roles, turns, threats, progression, repairs, and defeat.

Each navigation item should lead to its section on desktop and mobile. The Overview and Orbital Dashboard may show the same fleet data in different levels of detail, but remain distinct sections.

## 3. Builder

- Show an 8 × 8 grid with a fixed 2 × 2 satellite core in the center. The core cannot be moved or removed.
- Offer seven draggable component types: solar panel, thruster, battery, antenna, camera, square hull module, and triangular hull module. Each occupies one empty grid cell. Users may place multiple copies of a type.
- A dropped component must be inside the grid, on an empty cell, and connected to the core through horizontally or vertically adjacent occupied cells. Reject invalid drops and explain why. Diagonal contact alone does not count.
- Let users move an existing component to another valid cell and remove it. Reject a move or removal if it would leave any remaining component disconnected from the core.
- Apply the same placement, movement, removal, and connection rules to both hull modules. Other components may connect through them. The triangular hull module occupies its full cell for connection checks regardless of the visible direction of its point.
- Let users rotate a selected triangular hull module clockwise in 90-degree steps, with a visible orientation label and a control usable by click, tap, and keyboard. Its four allowed orientations are `0`, `90`, `180`, and `270` degrees. A new triangle starts at `0`; the next rotation after `270` returns to `0`. Moving a triangle keeps its orientation. The square hull module and fixed core cannot be rotated.
- Provide a simple click-to-select and click-to-place option alongside drag and drop, so the builder can also be used without dragging.
- Show component counts and all calculated results after every valid change.
- Show each component's construction price beside its palette control and show the fixed core's price separately. Use the prices in `campaign.js`. Make total construction cost and available campaign credits prominent in the builder. Explain that design, editing, and saving are free; a valid deployment spends credits.

## 4. Satellite specializations

Each satellite has exactly one specialization. Provide a labeled selector in the builder and save the selected value with that satellite. Default a new satellite to **Communication**. Changing specialization does not alter component placement, weight, energy, propulsion, or the existing operational check.

**Mission readiness** is a separate result based only on the count of installed components required by the selected specialization. A satellite may be operational but not mission-ready, or mission-ready but non-operational. Neither result overrides the other. Only a **saved satellite that is both operational and mission-ready** can contribute its fleet role. Recalculate both results from its current components after loading or editing; do not store a readiness result as authoritative data. Show mission readiness and any missing mission components separately from operational status and its failure reasons.

| Specialization | Mission-ready when it has at least | Fleet role when operational and mission-ready |
| --- | --- | --- |
| Communication | 2 antennas | Provides the fleet coordination bonus described in section 9; no base defense or attack points. |
| Reconnaissance | 1 camera | Enables manual threat detection. |
| Scientific | 2 cameras | Reduces enemy durability during a response as described in section 9; no base defense or attack points. |
| Protection | 2 batteries | Provides 30 base defense points. |
| Attack | 3 thrusters | Provides 40 base attack points. |

Only placed components count toward these minimums. Extra components beyond a minimum do not multiply that satellite's fleet role. A camera remains optional for the **operational** check even when required for Reconnaissance or Scientific mission readiness; likewise, the operational check still requires only one antenna, battery, and thruster. Reject an unknown specialization value in new or edited input; do not silently assign it a role.

## 5. Appearance

- Let users choose two colors with HTML color inputs and set a mixing slider from 0% to 100%, initially 50%. Show both selected colors, the current percentage, and a mixed-color preview.
- For each RGB channel, calculate the mix as `round((1 - p / 100) × first color + (p / 100) × second color)`, where `p` is the slider percentage. At 0% the result is the first color; at 100% it is the second color. For example, `#FF0000` mixed with `#0000FF` at 50% produces `#800080`.
- Use the mixed color for the satellite body preview; component shapes remain identifiable through outlines or icons.
- Render both square and triangular hull modules in the current mixed color. Updating either input color or the mixing slider updates all placed hull modules and the preview immediately; it does not change their component data or simulation values.
- Let users import one logo image per satellite. Accept PNG or JPEG files up to 250 KB (256,000 bytes). Show a preview and allow the logo to be removed or replaced. Reject other formats and oversized files with a clear message.
- Store the chosen colors, slider percentage, and logo with the saved satellite. The logo is decorative and has no simulation effect.

## 6. Fictional satellite simulation rules

All weights, energy amounts, and propulsion values are fictional. Energy values represent points per simulation step; there is no real time or orbital physics model.

| Item | Weight (kg) | Energy produced | Energy consumed | Propulsion capacity | Stored energy |
| --- | ---: | ---: | ---: | ---: | ---: |
| Core (always present) | 100 | 0 | 2 | 0 | 0 |
| Solar panel | 12 | 10 | 0 | 0 | 0 |
| Thruster | 20 | 0 | 3 | 100 | 0 |
| Battery | 15 | 0 | 1 | 0 | 20 |
| Antenna | 5 | 0 | 2 | 0 | 0 |
| Camera | 8 | 0 | 2 | 0 | 0 |
| Square hull module | 20 | 0 | 0 | 0 | 0 |
| Triangular hull module | 10 | 0 | 0 | 0 | 0 |

Calculate each result from the current component counts:

- **Total weight:** 100 kg plus the weight of all placed components.
- **Available propulsion capacity:** 100 fictional kg of supported weight for each thruster. To operate, propulsion capacity must be at least the total satellite weight in kg.
- **Energy production:** 10 points for each solar panel.
- **Energy consumption:** 2 points for the core, plus the consumption of all placed components.
- **Stored energy capacity:** 20 points for each battery. This is displayed for information; it does not offset an energy-production shortfall.
- **Operational status:** operational only when the satellite has at least one solar panel, one thruster, one battery, and one antenna; production is at least consumption; and propulsion capacity is at least total weight. A camera is optional. Show every unmet condition when the satellite is not operational.

Production equal to consumption and propulsion equal to total weight both pass. Calculations use placed components only and update immediately; there are no negative component counts or fractional components.

Hull modules add weight but produce no energy, consume no energy, store no energy, and provide no propulsion. Rotation has no effect on weight, energy, propulsion, or operational status. The existing required components remain required; hull modules do not replace them.

### Worked examples

| Configuration in addition to the core | Weight | Propulsion / total weight | Energy produced / consumed | Status |
| --- | ---: | ---: | ---: | --- |
| Two panels, two thrusters, one battery, one antenna, and one camera | 192 kg | 200 / 192 | 20 / 13 | Operational |
| Two panels, two thrusters, one battery, one antenna, and two cameras | 200 kg | 200 / 200 | 20 / 15 | Operational: propulsion exactly covers weight |
| One panel, two thrusters, one battery, and one antenna | 172 kg | 200 / 172 | 10 / 11 | Not operational: insufficient energy production |
| Two panels, one thruster, one battery, and one antenna | 164 kg | 100 / 164 | 20 / 8 | Not operational: insufficient propulsion |
| One panel, one battery, and one antenna | 132 kg | 0 / 132 | 10 / 5 | Not operational: no thruster and insufficient propulsion |
| Two panels, two thrusters, one battery, one antenna, and one triangular hull module | 194 kg | 200 / 194 | 20 / 11 | Operational, at any triangle orientation |
| Two panels, two thrusters, one battery, one antenna, one triangular and one square hull module | 214 kg | 200 / 214 | 20 / 11 | Not operational: insufficient propulsion |

## 7. Saving and My Satellites

- Let users name and save a satellite. Trim surrounding spaces; require a nonempty name. Names need not be unique. Each saved satellite has its own generated ID.
- Persist satellites in browser `localStorage`, including name, occupied cells and component types, each triangular hull module's rotation, colors, slider percentage, logo, and specialization. Recalculate simulation results from saved components when loading rather than treating stored totals as authoritative. For an older valid saved entry that lacks a specialization, use Communication; for an older triangle without a rotation value, use `0`. Skip an entry with an unrecognized specialization or an invalid triangle rotation as malformed.
- On the first launch, when the satellite storage key does not yet exist, add two fictional example satellites with valid connected grid layouts: **Relay One** (two panels, two thrusters, one battery, one antenna, and one camera; operational; Communication) and **Scout One** (one panel, two thrusters, one battery, and one antenna; not operational because production is below consumption; Reconnaissance). Users may edit or delete either example. Once the key exists, including when its saved list is empty, do not add examples again.
- Keep those example layouts and operational outcomes. Under the mission rules, Relay One is not Communication-ready because it has only one antenna; Scout One is not Reconnaissance-ready because it has no camera. Neither contributes a fleet role until edited to meet both checks.
- In **My Satellites**, show each saved satellite's name, specialization, visual preview, weight, energy production and consumption, propulsion capacity, and operational status.
- Let users open a saved satellite for editing, save the changes to that same entry, or delete it after a confirmation prompt. Provide a clear way to start a new satellite without overwriting an existing one.
- An empty saved list shows a message inviting the user to build a satellite.

## 8. Orbital Dashboard

- Make the Orbital Dashboard a prominent, large **2D** view with Earth at the center and one visible satellite marker for each saved satellite around it. Use flat artwork or CSS shapes; do not add 3D models or realistic orbital physics.
- Animate the satellite markers gently around Earth for visual effect. Motion does not change saved positions, operational status, calculations, or defense results. Pause or remove the animation when the user requests reduced motion.
- Keep markers distinguishable and provide an accessible text list or labels with each satellite's name, specialization, and operational status. Do not rely on color or motion alone to convey status.
- Render each saved satellite marker as a button. Clicking, tapping, or using the keyboard to select it opens a satellite information panel beside the orbital view (below it on narrow screens). Show the selected satellite's name, specialization, operational status, weight, propulsion capacity, and energy production and consumption. Give the selected marker a visible state and an accessible name; display user-provided names with `textContent`.
- If a selected satellite is edited, refresh its panel from the saved data. If it is deleted, clear the selection and show a prompt to select another marker. No marker is selected by default, and selection does not change any simulation result.
- When there are no saved satellites, show Earth and an invitation to build one. On narrow screens, fit the scene within the viewport without horizontal scrolling and keep labels or the companion list readable.

## 9. Defense Center and fictional threats

The manual Defense Center mode is a session-only simulation. It does not damage satellites, consume energy, change the builder, or save threat history. Recalculate operational status and mission readiness from each saved satellite's current components for every scan and response. Unsaved designs contribute nothing. The campaign in section 14 has its own state and rules; playing either mode must not advance or reward the other.

- Show the count of saved, operational, mission-ready Reconnaissance satellites, the number of eligible Communication and Scientific satellites, and the fleet's defense and attack points. Each eligible Protection satellite adds **30 base defense points**; each eligible Attack satellite adds **40 base attack points**. A satellite contributes its role once regardless of extra qualifying components.
- If at least one saved Communication satellite is operational and mission-ready, add **10 coordination points once per fleet** to each **nonzero** base defense and attack total. Apply the bonus separately to the two totals: a zero defense or attack total stays zero. Two or more eligible Communication satellites do not stack the bonus. Communication contributes no base points.
- Each saved Scientific satellite that is operational and mission-ready reduces a detected threat's durability by **10 points for the response**. Cap the fleet's total reduction at **30** and keep effective durability at **10 or more**: `effective durability = max(10, original durability - min(30, 10 × eligible Scientific count))`. Scientific contributes no base defense or attack points. This reduction does not change the threat's listed durability, impact, scan order, or future scans.
- A user presses **Scan for threats** to detect a threat. A scan succeeds only if at least one saved Reconnaissance satellite is both operational and mission-ready. A failed scan shows why and does not reveal or advance a threat.
- Successful scans reveal one threat at a time from the fixed sequence below, starting with Unknown Probe, then Raider Craft, then Alien Swarm, and repeating from the start. The next threat advances only after a successful manual scan. A new successful scan replaces any previously detected threat and clears its response result.

| Threat | Impact to defend against | Durability to overcome |
| --- | ---: | ---: |
| Unknown Probe | 20 | 40 |
| Raider Craft | 60 | 80 |
| Alien Swarm | 90 | 120 |

- After a successful scan, the user may press **Respond** once for that detected threat. Recalculate eligible fleet roles, the coordination bonus, and scientific reduction from the **current** saved fleet at response time. The response succeeds only if final defense points are at least the threat's unchanged impact **and** final attack points are at least its effective durability. Show the base and bonus points, original and effective durability, both comparisons, and the outcome. Equality passes.
- Without a detected threat, Respond is unavailable. Repeated Respond presses for the same scan must not create another result; the user must scan again to start another response. No automatic scans, random events, timers, damage, or combat animations are required.
- The active threat, response result, and position in the threat sequence are kept only in memory. Reloading the page clears them and makes Unknown Probe the next threat. Saved satellites and their specializations remain in `localStorage`.

**Mission-ready satellite examples:** Start from a connected, operational satellite with two solar panels, two thrusters, one battery, and one antenna (184 kg, 200 propulsion, 20 energy produced, 11 consumed). A Communication specialization needs one more antenna; Reconnaissance needs one camera; Scientific needs two cameras; Protection needs one more battery; Attack needs one more thruster. Each added component affects the existing weight, energy, and propulsion calculations normally. A specialization change alone can change mission readiness but never changes those calculations or operational status.

**Defense examples:** One operational, mission-ready Reconnaissance, one Protection, and one Attack satellite can detect Unknown Probe and respond with 30 defense versus 20 impact and 40 attack versus 40 durability: success. If Protection has only one battery, it may remain operational but is not mission-ready, so defense is 0 and the response fails. Add one eligible Communication satellite and the same nonzero base totals become 40 defense and 50 attack; adding a second eligible Communication satellite leaves them at 40 and 50. If there is no eligible Protection satellite, Communication cannot raise defense above 0.

For Raider Craft, two eligible Protection satellites give 60 base defense and one eligible Attack satellite gives 40 base attack. Three eligible Scientific satellites reduce durability from 80 to 50. Without Communication, attack 40 is short; with one eligible Communication satellite, defense becomes 70 and attack becomes 50, exactly meeting effective durability. A fourth eligible Scientific satellite does not reduce durability below 50. For Unknown Probe, three eligible Scientific satellites reduce durability from 40 to the minimum 10.

## 10. Edge cases and feedback

- Ignore a drop outside the grid or onto the core or another component. Keep the previous design intact and show an understandable message.
- If a move would disconnect modules, leave them in their original positions and explain the connection rule.
- A satellite with only the core has weight 100 kg, production 0, consumption 2, propulsion 0, and a non-operational status.
- If the grid is full, users can still remove or move components, but cannot add another one until a cell is free.
- Reject rotation values other than `0`, `90`, `180`, and `270`, and rotation attempts on the core, square hull, other component types, or an empty cell. Keep the previous design intact and show a clear reason. Rotation does not move a triangle, free its cell, or disconnect neighboring components.
- If a move or removal of a hull module would disconnect any remaining component, reject it and leave the design intact. A triangle keeps its rotation after a valid move; removing it removes that rotation with the component.
- If an imported logo fails validation, retain the previous logo, if any.
- If browser storage is unavailable or full, keep the current design visible and report that it was not saved. Do not claim a save succeeded.
- If stored data is malformed, skip the affected saved entry and show a readable error instead of breaking the builder or dashboard.
- Display user-provided text, including satellite names and error details derived from saved data, with `textContent` rather than inserting it as HTML.
- At slider boundaries, 0% shows exactly the first color and 100% shows exactly the second. Changing either color or the percentage updates the preview immediately.
- At one below, exactly at, and above its specialization's component minimum, report mission readiness correctly. A satellite that meets its mission minimum but fails the unchanged operational check is still ineligible. Missing mission components must not appear as operational failure reasons.
- If a satellite becomes non-operational, loses mission readiness, changes specialization, or is deleted between Scan and Respond, recalculate all fleet effects at response time. An earlier successful detection remains visible, even if the scanning Reconnaissance satellite is now ineligible or absent.
- Multiple eligible satellites of one specialization contribute once each where their role is additive. Extra qualifying components on one satellite do not multiply its role. Communication is the exception: its 10-point bonus applies only once per fleet, and only to each nonzero base total.
- A fleet with no eligible Reconnaissance satellite cannot reveal a new threat. A fleet with no eligible Protection or Attack satellite has zero points for that category even with Communication. A fleet with no eligible Scientific satellite uses the threat's original durability.
- Scientific reduction is 0, 10, 20, or 30 for zero, one, two, or at least three eligible Scientific satellites, subject to the 10-point effective-durability floor. Recompute it for each response; it does not persist on a threat or alter defense points.
- An attempted scan without an operational, mission-ready Reconnaissance satellite leaves the current detected threat and scan position unchanged. An attempted response before detection or after a completed response leaves the prior state unchanged.

## 11. Suggested beginner-friendly structure

- `index.html`: the six navigation sections, builder controls, persistent campaign resource bar, simulation results, Defense Center controls, and How to Play cards.
- `style.css`: responsive layout, 2D grid, component visuals, color preview, and 2D Earth and satellite animations.
- `simulation.js`: component values (including both hull modules), grid and component validation, triangle rotation validation, color mixing, satellite calculations, specialization and mission-readiness checks, and pure fleet/defense calculations. Keep this independent of the page and browser storage.
- `storage.js`: first-launch examples, loading, saving, updating, and deleting satellites and their specializations in `localStorage`.
- `campaign.js`: pure construction prices, deployment, levels, repairs, and turn-based combat rules.
- `campaign-storage.js`: validated campaign load, save, initialization, and reset under a separate versioned key.
- `ui.js`: navigation, drag and drop, click/tap placement, form controls, screen updates, orbital markers, manual threat actions, campaign controls, and dashboard rendering. Use `textContent` for user-provided text.
- `tests/`: unit tests for the business rules. A small JavaScript test runner is sufficient; avoid a large toolchain.

Use simple JavaScript objects and arrays for component positions and saved satellites. Keep the JavaScript files' responsibilities distinct, with business rules callable without the UI.

## 12. Required unit tests

Unit tests must cover every business rule, including normal cases, boundaries, and edge cases:

- Grid placement, moving, and removal: inside/outside bounds, empty/occupied/core cells, horizontal or vertical connection, diagonal-only contact, and moves or removals that would disconnect components.
- Component counts and calculations: core-only satellite, each component type including both hull modules, repeated components, total weight, propulsion capacity versus total weight, energy production and consumption, and battery capacity. Check that each square adds 20 kg and each triangle adds 10 kg while all other values remain zero.
- Structural placement and movement: square and triangle beside the core and beside another connected module, a module used as a bridge, an isolated or diagonal-only module, occupied/core/out-of-bounds cells, removal or movement that disconnects a neighbor, and valid movement that preserves a triangle's orientation.
- Triangle rotation: default `0`, all four allowed orientations, clockwise wrap from `270` to `0`, rotation of a connected triangle without changing layout or simulation results, and rejected values or targets (including empty cell, core, square hull, and other component types) that leave the design intact.
- Structural color and storage: both hull types use the mixed color at slider boundaries and after color changes; save/load preserves each triangle's orientation; an older triangle without rotation defaults to `0`; invalid stored rotation is rejected.
- Operational status: each required component missing in turn, energy below/equal to/above consumption, propulsion below/equal to/above total weight, multiple simultaneous failures, and optional cameras.
- Color mixing: 0%, 50%, and 100%; rounding; and changed input colors.
- Names and logos: blank or whitespace-only names, duplicate names with distinct IDs, accepted image types and size boundary, rejected type or oversized image, and retention of an earlier logo after a failed import.
- Storage behavior: first-launch seeding, no reseeding after an empty saved list, loading and updating an existing satellite, deletion, malformed saved data, and unavailable or full storage. Use a storage substitute in tests so a browser is not required.
- Specializations: all five accepted values, default Communication for a new satellite and for an older valid saved entry without a specialization, rejection of unknown values, save/edit/load round trips, and specialization changes that leave weight, energy, propulsion, and operational status unchanged.
- Mission readiness: for each of the five specializations, test one component below, exactly at, and above its minimum; separate operational and mission-ready results; missing-component feedback; an operational but not-ready satellite; a ready but non-operational satellite; and recalculation after component or specialization edits. Confirm that mission requirements never change the existing satellite calculation or operational failure reasons.
- Fleet roles: only saved satellites passing both checks contribute. Test Reconnaissance scanning, 30 base defense per eligible Protection satellite, 40 base attack per eligible Attack satellite, multiple eligible satellites, extra components on one satellite, unsaved satellites, and the unchanged first-launch examples' ineligible roles.
- Coordination: no eligible Communication satellite, one, and multiple; a 10-point bonus to each nonzero base total exactly once; zero defense or attack staying zero; a bonus to only one nonzero category; and loss or gain of the bonus after fleet edits.
- Science: zero, one, two, three, and four or more eligible Scientific satellites; 10 points per satellite, the 30-point cap, the minimum effective durability of 10, original durability unchanged, and loss or gain of reduction after fleet edits. Ineligible Scientific satellites contribute no reduction.
- Threat flow: first scan, sequence order and wraparound, failed scan without eligible reconnaissance not advancing or revealing a threat, replacement of an earlier threat by a new scan, response unavailable before detection, and one response per successful scan.
- Threat outcomes: final defense and attack each below, equal to, and above its threshold after coordination and science effects; one threshold passing while the other fails; no eligible Protection or Attack satellites; fleet edits, readiness changes, or deletion between scan and response; the worked examples above; and session state reset on reload.

Tests should assert the expected numeric values and status reasons in the worked satellite and defense examples above. They should run whenever the business rules change. Also verify the six navigation destinations, the 2D orbital view, marker selection by pointer and keyboard, panel refresh and clearing, and reduced-motion behavior during interface review; these are presentation requirements rather than simulation unit tests.

## 13. Project limitations

- No real mass, thrust, power, battery discharge, sunlight cycle, orbit mechanics, collisions, or launch physics are simulated.
- The orbital dashboard is an animated 2D visual overview, not a live tracker. Its motion has no simulation effect.
- The manual Defense Center uses fixed fictional points. Its response has no damage, resource cost, or persistent campaign state. The separate campaign in section 14 adds those game mechanics without changing this mode.
- Data stays in one browser profile and may disappear if local storage is cleared. There is no synchronization, export, or sharing.
- The 8 × 8 grid, fixed core, one-cell components, logo size limit, and fixed component values keep the first version small. They may be changed in a later version, but are part of this specification for the initial application.

## 14. Space strategy campaign

This section defines the campaign. Keep sections 2–9 and their existing tests intact. The saved design list and animated orbital dashboard remain available; the campaign uses separately deployed copies of saved designs. The manual Defense Center remains a sandbox with its original scan order, points, and session-only state. Campaign actions must never change those manual-mode results. All campaign values are fictional integers.

### 14.1 Economy and deployment

Start a new campaign with **200 orbital credits**, Earth at **100/100 health**, **level 1**, no deployed satellites, no active battle, an empty combat history, and `last rewarded level = 0`. Its phase is **between battles**. There is no automatic deployment: the two first-launch example designs remain saved designs only. Building, customizing, saving, editing, and deleting designs cost **0 credits**. Show a design's construction cost in the builder and saved list, updating it after component changes. The fixed core is counted once, even though it occupies four grid cells.

| Component | Credits per unit |
| --- | ---: |
| Core | 20 |
| Solar panel | 4 |
| Thruster | 6 |
| Battery | 5 |
| Antenna | 3 |
| Camera | 5 |
| Square hull module | 2 |
| Triangular hull module | 3 |

`construction cost = 20 + 4 × panels + 6 × thrusters + 5 × batteries + 3 × antennas + 5 × cameras + 2 × square hulls + 3 × triangular hulls`. Color, logo, rotation, and specialization have no price. Cost is a separate calculation: do not change weight, energy, propulsion, operational status, or mission readiness.

Only a **saved, valid, operational, mission-ready** design can be deployed, and only between battles. Each successful deployment deducts its full construction cost once and creates a new, uniquely identified deployed satellite. Allow multiple deployments from one saved design, charging each one. The deployed satellite is a snapshot of the design's components, positions, rotations, appearance, name, and specialization at purchase time, with its own deployment ID and source design ID. Editing or deleting the saved design does not alter or remove that snapshot; saving edits never deploys anything. No selling or refunds are planned. If credits are below the cost, or deployment is attempted during combat or after defeat, reject it without changing credits or the fleet. Equality with the cost succeeds.

### 14.2 Levels and threats

The player chooses **Start battle** between battles. Require at least one deployed, eligible Attack satellite so a battle can be won. Starting creates the current level's threat at full resistance, with its information hidden, turn number **1**, and no used actions. The phase becomes **combat**. Threat types repeat in this fixed order: **Meteorite, Alien Probe, Raider Ship, Alien Swarm, Solar Storm, Alien Mothership**, then Meteorite again. Level determines the baseline numbers; each type has one fixed mechanic defined in section 14.3. For level `L ≥ 1`:

- `threat type = types[(L - 1) mod 6]`
- `initial resistance = 20 + 12 × (L - 1)`
- `incoming damage per enemy response = 8 + 4 × (L - 1)`
- `victory reward = 30 + 10 × (L - 1)` orbital credits

Resistance is the points needed to neutralize the threat; this also applies to meteorites and solar storms. It is not the satellite's propulsion or the manual Defense Center's durability. Resistance remaining persists across turns in that battle. A victory occurs when it reaches zero during End turn resolution: grant the level's reward once, set `last rewarded level = L`, unlock level `L + 1`, and return to the between-battles phase. There is no enemy response on the winning turn. Earth health carries into the next level. Level and rewards rise without a fixed final level. The player starts only the current unlocked level; battles cannot be skipped, replayed for rewards, or started while another battle is active.

### 14.3 Deployed satellites and turn actions

Only deployed satellites whose snapshot is **operational and mission-ready** may act. Reuse the existing calculation and readiness rules when validating a deployment and when loading campaign data. A saved design that was never deployed has no campaign action. There is one threat per battle. At the start of each turn, all eligible deployed satellites are available. The player selects a particular deployed satellite and activates its specialization action **at most once that turn**. Record used deployment IDs. A repeated action, unknown ID, wrong phase, or ineligible satellite is rejected without changing state. The player may leave satellites unused. Actions may be chosen in any order; **End turn** resolves their combined effects, then the enemy responds if resistance remains. No timers, randomness, damage to satellites, or action energy costs are planned.

Extra mission-specific components improve an action by the amounts below. Count only installed components beyond that specialization's readiness minimum, and count **at most two extras per satellite**. The core and unrelated components never add campaign power. Values from multiple eligible deployed satellites add unless a fleet cap is stated.

| Specialization | Once-per-turn action | Points from that satellite |
| --- | --- | --- |
| Communication | Coordinate attacks | `5 + 2 × min(2, antennas - 2)` coordination points; combined coordination is capped at **15** per turn. |
| Reconnaissance | Detect and track | Reveal threat name, current resistance, and incoming damage for the rest of the battle; `3 + min(2, cameras - 1)` tracking points, combined cap **10** per turn. |
| Scientific | Analyze weakness | `5 + 2 × min(2, cameras - 2)` weakness points, combined cap **15** per turn. |
| Protection | Shield Earth | `12 + 3 × min(2, batteries - 2)` shield points; shields add and last for this enemy response only. |
| Attack | Strike or neutralize | `20 + 5 × min(2, thrusters - 3)` base damage points. |

Before a Reconnaissance action, show the threat as an unidentified contact with numeric resistance and incoming damage hidden in the battlefield; the underlying values still follow section 14.2. Reconnaissance reveals its type and numbers immediately. The reveal persists for that battle and removes the Alien Probe's damage reduction from that turn onward. A revealed threat does not become hidden on a later turn. Tracking, weakness, coordination, and shields apply only on the current turn. Action order within a turn does not change the result: resolve all chosen actions together at **End turn**.

| Threat type | Distinct campaign mechanic |
| --- | --- |
| Meteorite | Standard rules; no attack or incoming-damage modifier. |
| Alien Probe | Until a Reconnaissance action has revealed it, halve the player's calculated attack damage each turn, rounding down. Once revealed, later turns use full damage. |
| Raider Ship | If **no Protection action** was used this turn, add **5** to its incoming damage before shields. |
| Alien Swarm | If **no Communication action** was used this turn, add **5** to its incoming damage before shields. |
| Solar Storm | If **no Scientific action** was used this turn, halve the player's calculated attack damage, rounding down. A Scientific action prevents the halving for that turn only. |
| Alien Mothership | Unless a Scientific action was used this turn, absorb the first **10** points of calculated attack damage, to a minimum of zero. A Scientific action prevents absorption for that turn only. |

Calculate each End turn in this order; apply only the current threat's row above, so threat effects never stack:

1. Count the eligible deployed satellites that acted this turn. Determine whether Reconnaissance, Scientific, Protection, and Communication actions were used. A Reconnaissance action reveals the threat **before** checking the Alien Probe effect, even if it was selected after an Attack action.
2. Sum Attack action points as `base attack`. If it is zero, `pre-threat attack = 0`. Otherwise `pre-threat attack = base attack + min(15, coordination sum) + min(10, tracking sum) + min(15, weakness sum)`.
3. Apply the threat's attack modifier to **pre-threat attack, including all role bonuses**, to get `effective attack`: Alien Probe while still unrevealed or Solar Storm without a Scientific action uses `floor(pre-threat attack / 2)`; Alien Mothership without a Scientific action uses `max(0, pre-threat attack - 10)`; all other cases use the full pre-threat attack. Zero pre-threat attack always remains zero.
4. Set `remaining resistance = max(0, previous resistance - effective attack)`. If it reaches zero, resolve the victory and reward **once**, with no enemy response or Earth damage. Do not apply a threat's incoming-damage modifier on a winning turn.
5. Otherwise start from the level's `incoming damage per enemy response`. Add **5** for a Raider Ship without a Protection action or an Alien Swarm without a Communication action; other types add zero. Then `shield = sum of Protection action points`, `Earth damage = max(0, adjusted incoming damage - shield)`, and `Earth health = max(0, previous Earth health - Earth damage)`. Record base incoming damage, any threat modifier, shield, and final Earth damage in the combat history. Until Reconnaissance reveals the threat, display only Earth damage and hide its type and incoming-damage details; reveal makes the recorded details readable.
6. If Earth health reaches **0**, enter the defeated phase: no further turns, deployments, repairs, or rewards until restart. Otherwise advance the turn number, clear used deployment IDs and turn-only points, and make each eligible satellite available again. Unused shield points do not carry over.

The existing manual Defense Center bonuses and Scientific durability formula do not apply to campaign turns. An action prevents its threat-specific penalty even if no Attack action was used; it does not carry that protection into the next turn. Reconnaissance is the exception: its **reveal** persists for the rest of the battle, while its tracking points do not.

### 14.4 Repairs and resource management

Earth damage persists between battles; a victory does not heal Earth. Between battles, the player may request an **integer** number of health points from `1` up to `100 - current health`. Repair price is `ceil(requested health / 2)` credits. Deduct that price and add exactly the requested health, never above 100. Reject zero, fractional, negative, excessive, unaffordable, in-battle, or post-defeat repairs without changing state. No repair is needed or allowed at full health. New deployments and repairs are both allowed between battles, in either order.

### 14.5 Worked examples

- A design with two solar panels, two thrusters, one battery, and one antenna costs `20 + 2×4 + 2×6 + 5 + 3 = 48` credits, while its existing satellite simulation remains 184 kg, 200 propulsion, and 20/11 energy. Add one camera for a mission-ready Reconnaissance design costing **53**; add one more thruster instead for a mission-ready Attack design costing **54**; add one more battery instead for a mission-ready Protection design costing **53**. Each remains operational under the existing rules. Deploying those three designs from 200 credits costs **160**, leaving **40**. Saving or editing them alone costs nothing.
- At level 1, a Meteorite has **20 resistance**, deals **8** damage if it responds, and awards **30** credits. On turn 1, one Reconnaissance action reveals it and adds 3 tracking, one Attack action adds 20 base damage, and one Protection action adds 12 shield. Total damage is **23**: the threat is defeated before its response. Earth stays at 100, credits rise from 40 to **70**, and level 2 unlocks. A second End turn cannot award the 30 credits again.
- At level 2, an Alien Probe has **32 resistance**, **12** baseline incoming damage, and a **40**-credit reward. On turn 1, only the same Attack satellite acts: its 20 pre-threat attack is halved to **10** while the probe is unrevealed, leaving **22** resistance. The probe responds and Earth falls from 100 to **88**. On turn 2, Reconnaissance reveals it and adds 3 tracking while Attack adds 20 base points. The resulting **23** effective attack defeats its remaining 22 resistance before a second response. Level 3 unlocks with Earth at 88 and credits **110**. Repairing 12 health between battles costs `ceil(12/2) = 6`, leaving **104** credits and restoring Earth to 100. On an unrevealed turn with 20 Attack plus 5 Communication points, the odd pre-threat attack of 25 is halved to **12**, not 13.
- An Attack satellite with five thrusters has two extras and deals **30** base damage, as long as it remains operational; a sixth thruster does not raise its campaign damage. If two Communication actions total 18 coordination points, only **15** apply, and none apply on a turn with no Attack action.
- At level 3, a Raider Ship has **44 resistance** and **16** baseline incoming damage. If no Protection action is used on a non-winning turn, incoming damage is **21**; with one standard Protection action, the extra 5 does not apply and its 12 shield limits Earth damage to **4**. At level 4, an Alien Swarm's baseline incoming damage is **20**: without Communication it becomes **25**, while any Communication action keeps it at **20** before shields.
- At level 5, a Solar Storm has **68 resistance**. One standard Attack action gives 20 pre-threat attack and only **10** effective attack without Scientific; adding 5 Communication points without Scientific gives 25, halved and rounded down to **12**. Add one standard Scientific action instead and pre-threat attack becomes 25 (20 base + 5 weakness); the storm takes the full **25**. At level 6, an Alien Mothership has **80 resistance**: one standard Attack action gives 20 pre-threat attack, of which it absorbs 10, leaving **10** effective attack. Add one standard Scientific action and its 5 weakness points make **25** effective attack with no absorption. Neither threat's modifier changes the level-based reward.

### 14.6 Persistence and interface

Store campaign data under a **separate versioned `localStorage` key** from saved designs. Persist credits, current level, Earth health, deployed snapshots and IDs, phase, last rewarded level, active threat and remaining resistance, revealed information, turn number, used deployment IDs, and a short combat history (most recent **50** events). Recompute role power from validated deployed snapshots and used IDs rather than trusting stored totals. An absent campaign key initializes the starting values once; reloading must not reset an existing campaign or regrant rewards. Validate loaded state and reject malformed entries with a clear error; do not silently replace a corrupted campaign with a fresh 200-credit state. If a write fails, report it and keep the last successfully saved campaign state, without granting a reward or free deployment in memory. Persist a victory, its reward, the new level, and the `last rewarded level` guard together; repeated handling of the same victory must have no effect. Keep the existing saved-design key and its entries untouched.

Offer **Restart campaign** only after confirmation. It resets campaign credits, level, Earth health, deployments, combat state, and history, but does **not** delete saved designs or reset the manual Defense Center. A canceled restart changes nothing. A confirmed restart that cannot be saved must report failure and retain the prior campaign state.

Use a responsive, entirely 2D battlefield inside the Defense Center: Earth, the current threat, assembled deployed satellites, Earth and threat health bars, credits and level, cost and Deploy controls, repair and battle controls, selected-satellite actions, available/used action states, and a readable combat history. Hide the threat's health bar and numeric details until Reconnaissance reveals them. Use labels and text as well as color for health and status. Support click, tap, and keyboard selection. On mobile, stack panels without horizontal page scrolling; respect reduced-motion preferences. Display user-provided names with `textContent`. Keep six main navigation sections, show Strategy Campaign by default in the Defense Center, and keep the original manual simulation available through a mode control. A small pure `campaign.js` holds the formulas and state transitions; `campaign-storage.js` handles campaign persistence, `storage.js` handles saved designs, and `ui.js` handles rendering and input. Do not introduce a framework or server.

Keep a visible resource bar outside the Defense Center showing campaign level, orbital credits, and Earth health. Fill it from the validated campaign state on load and update it after each successfully saved campaign action. If campaign data is unavailable, show an unavailable value rather than fresh starting resources. Include a How to Play section with short cards and visual icons that explain the objective, 200 starting credits, 100 starting Earth health, level 1, the builder's operational and mission checks, free design versus paid deployment, all five campaign roles, turn actions, the six distinct threat mechanics, rewards, repairs, and defeat. These instructions must match the implemented rules above and work on narrow screens.

### 14.7 Campaign edge cases and required tests

Add unit tests for every campaign business rule, using a storage substitute rather than a browser. Keep all existing tests passing. Required cases include:

- Cost of the core-only design, each component type, repeated parts, no charge for building or editing, exact-credit deployment, insufficient credits, multiple deployments of one design charged separately, and no deployment during combat or after defeat.
- Deployment eligibility, unique deployment IDs, snapshot preservation after saved-design edits or deletion, no free deployment through editing, invalid saved designs, and a newly initialized campaign with saved examples but no deployed satellites.
- Level 1, level 2, and the transition from level 6 to level 7; exact baseline resistance, incoming damage, reward, threat order, victory unlocking only the next level, and no skipped or replayed battles. Confirm that type mechanics do not change the progressive formulas or rewards.
- Every specialization action and its readiness requirement; an unavailable, unknown, or already used satellite; one action per deployment per turn; action order independence; reset of used actions on the next turn; extra-component bonuses at zero, one, two, and three extras; and coordination, tracking, and weakness caps.
- Threat information hidden before Reconnaissance and revealed afterward; zero Attack actions giving zero damage despite bonuses; damage equal to or above remaining resistance; winning before the enemy response; shield below, equal to, and above incoming damage; shield expiry; and Earth health stopping at zero.
- Meteorite with no modifier; Alien Probe halving with even and odd pre-threat attack, rounding down, persistent reveal, and Reconnaissance used after Attack in the same turn; Solar Storm halving with even and odd pre-threat attack, and Scientific used or omitted each turn; Alien Mothership absorption with pre-threat attack below, equal to, and above 10, and Scientific used or omitted. Verify that role bonuses are added before halving or absorption, and that zero base attack remains zero.
- Raider Ship incoming damage with and without a Protection action; Alien Swarm incoming damage with and without a Communication action; applying the extra 5 before shields; an action that prevents a penalty even without an Attack action; no enemy response or penalty after a winning attack; no threat-effect stacking; and turn-only effects resetting while the Alien Probe reveal persists. Assert the resulting resistance, Earth health, and combat-history numbers in the worked examples.
- Earth damage persisting after victory; repairs of 1, 2, and 12 health points; full-health, insufficient-credit, invalid-amount, in-battle, and post-defeat repair rejection; and deployments between battles.
- Duplicate End turn or victory handling without duplicate rewards; credit and state preservation on storage errors; first launch versus reload; mid-turn reload with used actions and revealed information; malformed campaign data; restart confirmed, canceled, or failed to save; and preservation of saved designs through restart.

Also review the interface on desktop and mobile for keyboard and touch actions, readable hidden/revealed information, status beyond color, history readability, and reduced motion. These are presentation checks, not substitutes for business-rule unit tests.

**Campaign limitations:** Each threat has only the single deterministic modifier above; there are no random or hidden special attacks. Satellite damage and repair use fixed fictional points; there is no orbital physics, satellite destruction, multiplayer, server synchronization, or protection against a person manually editing their own browser storage. The combat history retains only its most recent 50 events.
