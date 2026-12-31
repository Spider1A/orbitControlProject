# Project guidance for agents

## Source of truth

Read and follow [docs/specificatie.md](docs/specificatie.md) before changing this project. It defines the required behavior, fictional values, examples, edge cases, limitations, and tests. If another project description conflicts with it, follow the specification and update the other description as needed. Do not describe planned behavior as implemented or claim tests passed without running them.

## Project structure and file responsibilities

The repository currently has documentation only. The application files below are planned by the specification; do not treat them as existing until they are created.

| Path | Responsibility |
| --- | --- |
| `README.md` | Brief public overview, intended users, and planned features. |
| `AGENTS.md` | Working instructions for future contributors and agents. |
| `docs/specificatie.md` | Detailed product and simulation specification. |
| `index.html` (planned) | Builder controls, results, and dashboard markup. |
| `style.css` (planned) | Responsive layout, grid, component visuals, color preview, and dashboard styling. |
| `simulation.js` (planned) | Component values, placement rules, color mixing, calculations, and operational checks; no DOM or storage access. |
| `storage.js` (planned) | First-launch examples and browser storage operations, including save, load, update, and delete. |
| `ui.js` (planned) | Drag and drop, click/tap placement, form controls, screen updates, and dashboard rendering. |
| `tests/` (planned) | Unit tests for every business rule, including boundaries and edge cases. |

## Coding conventions for future implementation

- Use plain HTML, CSS, and JavaScript. Keep the project small enough for a beginner to read and run without a large build setup.
- Use clear names, small functions, and simple objects and arrays. Add comments where a rule is not obvious; avoid unnecessary abstraction.
- Keep simulation logic, user interface code, and storage code in their respective JavaScript files. Make business rules testable without a browser page.
- Use `textContent` when displaying user-provided text. Validate names, logos, grid actions, and stored data as required by the specification.
- Preserve the interactive 2D grid and drag and drop. Support click/tap placement and a responsive desktop and mobile layout.
- Write unit tests for every business rule, including normal, boundary, and edge cases specified in `docs/specificatie.md`. Run relevant tests after changes and report only results actually observed.
- Keep README and specification wording accurate as the project changes. State clearly what is planned and what is implemented.
