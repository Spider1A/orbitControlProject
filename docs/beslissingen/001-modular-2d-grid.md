# Decision: Use a modular 2D grid

## Context

OrbitControl is a beginner-friendly, browser-based satellite builder. The specification fixes an 8 × 8 construction grid and a central 2 × 2 core. Each added component occupies one cell and must remain connected to the core through horizontal or vertical neighbors. The orbital view is also entirely 2D. The interface must support drag and drop, click or tap placement, and mobile screens using plain HTML, CSS, and JavaScript.

## Alternatives

- A 3D builder with depth, camera controls, and a 3D rendering library.
- A free-form 2D canvas without grid cells or fixed adjacency rules.
- A modular 2D grid with CSS-drawn components and explicit cell coordinates.

## Chosen solution

Use the specified modular 2D grid. Keep the core fixed, place one-cell components at row and column coordinates, and validate orthogonal connections in `simulation.js`. Render the assembled satellite as 2D HTML and CSS in the builder and in saved and orbital previews. Triangle rotation changes its appearance in 90-degree steps without changing its occupied cell.

## Advantages

- Cell coordinates make placement, occupancy, connection, movement, and removal rules clear and testable.
- The same assembled design can be displayed in the builder, saved list, and orbital dashboard.
- CSS shapes and gradients provide recognizable spacecraft parts without a 3D engine or complex controls.
- Click and tap placement and a responsive grid remain practical on small screens.

## Limitations

- The fixed grid and one-cell components limit shapes and placement freedom.
- The visual has no depth, free-angle rotation, or physical assembly model.
- Orbital motion is decorative; it does not simulate real orbits or collisions.
