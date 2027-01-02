# Project guidance for agents

## Source of truth

Read and follow [docs/specificatie.md](docs/specificatie.md) before changing this project. It defines the required behavior, fictional values, examples, edge cases, limitations, and tests. If another project description conflicts with it, follow the specification and update the other description as needed. Do not describe planned behavior as implemented or claim tests passed without running them.

## Project structure and file responsibilities

The repository is a single-page application with plain HTML, CSS, and JavaScript. These paths exist in the current project:

| Path | Responsibility |
| --- | --- |
| `README.md` | Public overview of the purpose, audience, current features, and limitations. |
| `AGENTS.md` | Project structure and working conventions for contributors and agents. |
| `docs/specificatie.md` | Detailed product and simulation specification. |
| `docs/beslissingen/` | Technical decision records for the 2D grid, JavaScript module boundaries, and browser storage. |
| `index.html` | Semantic markup for six navigation sections, the persistent resource bar, builder, results, saved satellites, orbital dashboard, Defense Center, and How to Play; loads `ui.js` as a module. |
| `style.css` | Responsive space-themed layout, 2D grid and component artwork, satellite previews, Earth and orbital animation, and reduced-motion styling. |
| `simulation.js` | Browser-independent component values, grid actions, triangle rotation, color mixing, logo file checks, satellite calculations, mission readiness, and fleet and threat rules. No DOM or browser storage access. |
| `storage.js` | Saved satellite validation, first-launch examples, and load/save/edit/delete operations using browser `localStorage` through a passed storage object. |
| `campaign.js` | Pure campaign prices, deployment, levels, repairs, and turn-based combat rules. No DOM or browser storage access. |
| `campaign-storage.js` | Validation and persistence of campaign progress under its own versioned storage key. Handles initialization, save failures, loading, and confirmed resets. |
| `ui.js` | DOM events and rendering for the builder, prices, persistent campaign resources, saved satellites, orbital dashboard, both Defense Center modes, and campaign battlefield; calls the simulation, campaign, and storage modules. |
| `tests/*.test.mjs` | Node unit tests for simulation, grid, structural modules, color, logos, storage, manual defense, campaign rules, and campaign persistence. |
| `LICENSE` | Repository license. |

## Coding conventions

- Use plain HTML, CSS, and JavaScript. Keep the project small enough for a beginner to read and run without a large build setup.
- Use clear names, small functions, and simple objects and arrays. Add comments where a rule is not obvious; avoid unnecessary abstraction.
- Keep simulation logic, user interface code, and storage code in their respective JavaScript files. Make business rules testable without a browser page.
- Keep campaign state transitions in `campaign.js` and campaign persistence in `campaign-storage.js`. The UI must save each successful action before showing its new state. Keep the saved-design storage key separate from the campaign key.
- Show Strategy Campaign by default while keeping Manual Simulator available. Keep resource displays synchronized with validated campaign state, and derive builder prices from `CONSTRUCTION_PRICES` rather than copying numbers into interface code.
- Keep operational status separate from specialization mission readiness. Recalculate both from components when displaying saved satellites or fleet roles.
- Use `textContent` when displaying user-provided text. Validate names, logos, grid actions, and stored data as required by the specification.
- Preserve the interactive 2D grid and drag and drop. Support click/tap placement and a responsive desktop and mobile layout.
- Write unit tests for every business rule, including normal, boundary, and edge cases specified in `docs/specificatie.md`. Run relevant tests with Node's test runner after behavior changes and report only results actually observed.
- Keep README and specification wording accurate as the project changes. State clearly what is planned and what is implemented.
