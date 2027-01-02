# OrbitControl

OrbitControl is a fictional satellite builder and defense simulator. Its goal is to let people design a satellite, see how fictional component choices affect weight, propulsion, and energy, view a fleet around Earth, and respond manually to extraterrestrial threats.

## Who it is for

OrbitControl is intended for curious beginners and space enthusiasts who want a simple, visual way to experiment with satellite designs and fleet roles. The simulation is for exploration and learning, not real aerospace design.

## Current features

- The current interactive 2D grid supports drag and drop and click/tap placement of solar panels, thrusters, batteries, antennas, cameras, square hulls, and triangular hulls. The grid and immediate visual feedback are the project's main visual strength.
- The builder shows each component's credit price, the total construction cost, and the player's available credits. Designing, editing, and saving are free; deploying a valid design costs credits.
- Square and triangular hull modules support modular construction. Both add weight and use the satellite's mixed color; selected triangles can be rotated in four directions.
- Two color inputs and a mixing slider update the hull and core preview. Users can add, replace, or remove a PNG or JPEG logo up to 250 KB; it appears on the central body.
- The current builder calculates fictional weight, propulsion, energy, and operational status. It also shows separate mission readiness and missing components for the selected specialization.
- Satellites can be named, saved in the current browser, edited, and deleted. Saved designs keep their components, colors, logos, and one of five specializations; two fictional examples appear on first launch.
- The 2D Orbital Dashboard shows each saved satellite's assembled design moving around a detailed Earth. Selecting a marker or its text entry shows the satellite's specialization, operational status, and mission readiness.
- The Defense Center lets users scan for a fixed sequence of fictional threats and respond once to each detection. Only saved satellites that are both operational and mission-ready contribute: Reconnaissance enables scans, Protection and Attack provide points, Communication adds a one-time coordination bonus to nonzero totals, and Scientific reduces enemy durability within the specified cap.
- The Defense Center also has a separate strategy campaign. Players spend orbital credits to deploy snapshots of saved designs, select each deployed satellite for one role action per turn, defend Earth's persistent health, repair between battles, and unlock stronger threats after victories. Credits, level, deployments, combat progress, and history persist in the current browser. Restarting the campaign requires confirmation and leaves saved designs untouched.
- A persistent resource bar shows campaign level, orbital credits, and Earth health across the page. Strategy Campaign opens by default in the Defense Center; Manual Simulator remains one click away.
- A How to Play section uses short cards to explain construction, roles, turns, all six campaign threats, and progression.
- The interface has six sections: Overview, Satellite Builder, Orbital Dashboard, My Satellites, Defense Center, and How to Play.

The repository currently has an HTML and CSS interface, an interactive component grid with hull modules, local satellite storage, an animated 2D orbital dashboard, and a manual fictional defense simulation. See [the specification](docs/specificatie.md) for the detailed rules, examples, edge cases, and limitations. The application uses plain HTML, CSS, and JavaScript without frameworks.

## Strategy campaign

Open the Defense Center to play **Strategy Campaign**. Saved designs show their construction prices and deployment readiness. Deploy a mission-ready Attack satellite to start a battle; other roles provide coordination, detection, analysis, and shields. The campaign has a responsive 2D battlefield, Earth and enemy health indicators, a selectable fleet, and combat history. Choose **Manual Simulator** to use the original session-only mode.

Campaign progress uses a separate versioned `localStorage` key. A malformed campaign record is reported instead of silently resetting credits; a confirmed restart creates a fresh campaign. This is a fictional single-browser game with no account sync, multiplayer, or real orbital physics.
