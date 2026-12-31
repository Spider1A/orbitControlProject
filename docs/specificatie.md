# OrbitControl — project specification

## 1. Purpose and scope

OrbitControl is a fictional, single-user satellite builder. A user assembles a satellite on a two-dimensional grid, customizes its appearance, saves it, and views saved satellites in an orbital dashboard. The figures and operational checks below are game rules, not real aerospace calculations.

The future application should use plain HTML, CSS, and JavaScript. Keep the implementation understandable to a beginner: one page is sufficient, and no server, account system, database, framework, or real orbital simulation is required. The layout must work on desktop and mobile screens. On narrow screens, stack the controls, grid, results, and dashboard; keep the grid fully visible without horizontal page scrolling and make its cells usable by touch.

## 2. Builder

- Show an 8 × 8 grid with a fixed 2 × 2 satellite core in the center. The core cannot be moved or removed.
- Offer five draggable component types: solar panel, thruster, battery, antenna, and camera. Each occupies one empty grid cell. Users may place multiple copies of a type.
- A dropped component must be inside the grid, on an empty cell, and connected to the core through horizontally or vertically adjacent occupied cells. Reject invalid drops and explain why. Diagonal contact alone does not count.
- Let users move an existing component to another valid cell and remove it. Reject a move or removal if it would leave any remaining component disconnected from the core.
- Provide a simple click-to-select and click-to-place option alongside drag and drop, so the builder can also be used without dragging.
- Show component counts and all calculated results after every valid change.

## 3. Appearance

- Let users choose two colors with HTML color inputs and set a mixing slider from 0% to 100%, initially 50%. Show both selected colors, the current percentage, and a mixed-color preview.
- For each RGB channel, calculate the mix as `round((1 - p / 100) × first color + (p / 100) × second color)`, where `p` is the slider percentage. At 0% the result is the first color; at 100% it is the second color. For example, `#FF0000` mixed with `#0000FF` at 50% produces `#800080`.
- Use the mixed color for the satellite body preview; component shapes remain identifiable through outlines or icons.
- Let users import one logo image per satellite. Accept PNG or JPEG files up to 250 KB (256,000 bytes). Show a preview and allow the logo to be removed or replaced. Reject other formats and oversized files with a clear message.
- Store the chosen colors, slider percentage, and logo with the saved satellite. The logo is decorative and has no simulation effect.

## 4. Fictional simulation rules

All weights, energy amounts, and propulsion values are fictional. Energy values represent points per simulation step; there is no real time or orbital physics model.

| Item | Weight (kg) | Energy produced | Energy consumed | Propulsion capacity | Stored energy |
| --- | ---: | ---: | ---: | ---: | ---: |
| Core (always present) | 100 | 0 | 2 | 0 | 0 |
| Solar panel | 12 | 10 | 0 | 0 | 0 |
| Thruster | 20 | 0 | 3 | 100 | 0 |
| Battery | 15 | 0 | 1 | 0 | 20 |
| Antenna | 5 | 0 | 2 | 0 | 0 |
| Camera | 8 | 0 | 2 | 0 | 0 |

Calculate each result from the current component counts:

- **Total weight:** 100 kg plus the weight of all placed components.
- **Available propulsion capacity:** 100 fictional kg of supported weight for each thruster. To operate, propulsion capacity must be at least the total satellite weight in kg.
- **Energy production:** 10 points for each solar panel.
- **Energy consumption:** 2 points for the core, plus the consumption of all placed components.
- **Stored energy capacity:** 20 points for each battery. This is displayed for information; it does not offset an energy-production shortfall.
- **Operational status:** operational only when the satellite has at least one solar panel, one thruster, one battery, and one antenna; production is at least consumption; and propulsion capacity is at least total weight. A camera is optional. Show every unmet condition when the satellite is not operational.

Production equal to consumption and propulsion equal to total weight both pass. Calculations use placed components only and update immediately; there are no negative component counts or fractional components.

### Worked examples

| Configuration in addition to the core | Weight | Propulsion / total weight | Energy produced / consumed | Status |
| --- | ---: | ---: | ---: | --- |
| Two panels, two thrusters, one battery, one antenna, and one camera | 192 kg | 200 / 192 | 20 / 13 | Operational |
| Two panels, two thrusters, one battery, one antenna, and two cameras | 200 kg | 200 / 200 | 20 / 15 | Operational: propulsion exactly covers weight |
| One panel, two thrusters, one battery, and one antenna | 172 kg | 200 / 172 | 10 / 11 | Not operational: insufficient energy production |
| Two panels, one thruster, one battery, and one antenna | 164 kg | 100 / 164 | 20 / 8 | Not operational: insufficient propulsion |
| One panel, one battery, and one antenna | 132 kg | 0 / 132 | 10 / 5 | Not operational: no thruster and insufficient propulsion |

## 5. Saving and orbital dashboard

- Let users name and save a satellite. Trim surrounding spaces; require a nonempty name. Names need not be unique. Each saved satellite has its own generated ID.
- Persist satellites in browser `localStorage`, including name, occupied cells and component types, colors, slider percentage, and logo. Recalculate simulation results from saved components when loading rather than treating stored totals as authoritative.
- On the first launch, when the satellite storage key does not yet exist, add two fictional example satellites with valid connected grid layouts: **Relay One** (two panels, two thrusters, one battery, one antenna, and one camera; operational) and **Scout One** (one panel, two thrusters, one battery, and one antenna; not operational because production is below consumption). Users may edit or delete either example. Once the key exists, including when its saved list is empty, do not add examples again.
- Show saved satellites in an orbital dashboard as cards or icons arranged around a decorative Earth/orbit graphic. The orbit is illustrative; positions do not imply real trajectories or movement.
- Each dashboard entry shows its name, visual preview, weight, energy production and consumption, propulsion capacity, and operational status.
- Let users open a saved satellite for editing, save the changes to that same entry, or delete it after a confirmation prompt. Provide a clear way to start a new satellite without overwriting an existing one.
- An empty dashboard shows a message inviting the user to build a satellite.

## 6. Edge cases and feedback

- Ignore a drop outside the grid or onto the core or another component. Keep the previous design intact and show an understandable message.
- If a move would disconnect modules, leave them in their original positions and explain the connection rule.
- A satellite with only the core has weight 100 kg, production 0, consumption 2, propulsion 0, and a non-operational status.
- If the grid is full, users can still remove or move components, but cannot add another one until a cell is free.
- If an imported logo fails validation, retain the previous logo, if any.
- If browser storage is unavailable or full, keep the current design visible and report that it was not saved. Do not claim a save succeeded.
- If stored data is malformed, skip the affected saved entry and show a readable error instead of breaking the builder or dashboard.
- Display user-provided text, including satellite names and error details derived from saved data, with `textContent` rather than inserting it as HTML.
- At slider boundaries, 0% shows exactly the first color and 100% shows exactly the second. Changing either color or the percentage updates the preview immediately.

## 7. Suggested beginner-friendly structure

- `index.html`: builder controls, results, and dashboard sections.
- `style.css`: grid, component visuals, color preview, and dashboard layout.
- `simulation.js`: component values, grid and component validation, color mixing, and all calculations and operational rules. Keep this independent of the page and browser storage.
- `storage.js`: first-launch examples, loading, saving, updating, and deleting satellites in `localStorage`.
- `ui.js`: drag and drop, click/tap placement, form controls, screen updates, and dashboard rendering. Use `textContent` for user-provided text.
- `tests/`: unit tests for the business rules. A small JavaScript test runner is sufficient; avoid a large toolchain.

Use simple JavaScript objects and arrays for component positions and saved satellites. Keep the three JavaScript files' responsibilities distinct, with business rules callable without the UI.

## 8. Required unit tests

Unit tests must cover every business rule, including normal cases, boundaries, and edge cases:

- Grid placement, moving, and removal: inside/outside bounds, empty/occupied/core cells, horizontal or vertical connection, diagonal-only contact, and moves or removals that would disconnect components.
- Component counts and calculations: core-only satellite, each component type, repeated components, total weight, propulsion capacity versus total weight, energy production and consumption, and battery capacity.
- Operational status: each required component missing in turn, energy below/equal to/above consumption, propulsion below/equal to/above total weight, multiple simultaneous failures, and optional cameras.
- Color mixing: 0%, 50%, and 100%; rounding; and changed input colors.
- Names and logos: blank or whitespace-only names, duplicate names with distinct IDs, accepted image types and size boundary, rejected type or oversized image, and retention of an earlier logo after a failed import.
- Storage behavior: first-launch seeding, no reseeding after an empty saved list, loading and updating an existing satellite, deletion, malformed saved data, and unavailable or full storage. Use a storage substitute in tests so a browser is not required.

Tests should assert the expected numeric values and status reasons in the worked examples above. They should run whenever the business rules change.

## 9. Project limitations

- No real mass, thrust, power, battery discharge, sunlight cycle, orbit mechanics, collisions, or launch physics are simulated.
- The orbital dashboard is a visual overview, not a live tracker.
- Data stays in one browser profile and may disappear if local storage is cleared. There is no synchronization, export, or sharing.
- The 8 × 8 grid, fixed core, one-cell components, logo size limit, and fixed component values keep the first version small. They may be changed in a later version, but are part of this specification for the initial application.
