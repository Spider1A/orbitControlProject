# Decision: Separate simulation logic from the interface

## Context

OrbitControl calculates component totals, grid validity, operational status, mission readiness, and fictional fleet and threat outcomes. The same rules serve the builder, saved satellite views, orbital details, and Defense Center. The specification requires unit tests for business rules and a beginner-readable implementation without frameworks.

## Alternatives

- Put calculations and DOM event handling together in `ui.js`.
- Introduce a framework or state-management library for the interface and calculations.
- Keep business rules in `simulation.js`, browser rendering in `ui.js`, and persistence in `storage.js`.

## Chosen solution

Use three small JavaScript modules. `simulation.js` exports rule functions that receive data and return results without reading the page or browser storage. `ui.js` handles input events and displays those results. `storage.js` validates saved records and reads or writes `localStorage`. The HTML page loads `ui.js` as a module, which imports the other two modules.

## Advantages

- Business rules can be tested with Node without building a browser page.
- Builder and fleet views use the same calculations, reducing inconsistent results.
- Visual changes can be made without rewriting the simulation rules.
- Each file has a clear responsibility that a beginner can follow.

## Limitations

- Changes to shared data shapes or exported functions may require edits in more than one file.
- `ui.js` still coordinates state and redraws explicitly; there is no framework-managed update system.
- Unit tests of `simulation.js` do not by themselves verify pointer, keyboard, layout, or animation behavior in the browser.
