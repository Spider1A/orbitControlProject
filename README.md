# OrbitControl

OrbitControl is a fictional satellite builder and defense simulator. Its goal is to let people design a satellite, see how fictional component choices affect weight, propulsion, and energy, view a fleet around Earth, and respond manually to extraterrestrial threats.

## Who it is for

OrbitControl is intended for curious beginners and space enthusiasts who want a simple, visual way to experiment with satellite designs and fleet roles. The simulation is for exploration and learning, not real aerospace design.

## Current features

- The current interactive 2D grid supports drag and drop and click/tap placement of solar panels, thrusters, batteries, antennas, cameras, square hulls, and triangular hulls. The grid and immediate visual feedback are the project's main visual strength.
- Square and triangular hull modules support modular construction. Both add weight and use the satellite's mixed color; selected triangles can be rotated in four directions.
- Two color inputs and a mixing slider update the hull and core preview. Users can add, replace, or remove a PNG or JPEG logo up to 250 KB; it appears on the central body.
- The current builder calculates fictional weight, propulsion, energy, and operational status. It also shows separate mission readiness and missing components for the selected specialization.
- Satellites can be named, saved in the current browser, edited, and deleted. Saved designs keep their components, colors, logos, and one of five specializations; two fictional examples appear on first launch.
- The 2D Orbital Dashboard shows each saved satellite's assembled design moving around a detailed Earth. Selecting a marker or its text entry shows the satellite's specialization, operational status, and mission readiness.
- The Defense Center lets users scan for a fixed sequence of fictional threats and respond once to each detection. Only saved satellites that are both operational and mission-ready contribute: Reconnaissance enables scans, Protection and Attack provide points, Communication adds a one-time coordination bonus to nonzero totals, and Scientific reduces enemy durability within the specified cap.
- The interface has five sections: Overview, Satellite Builder, Orbital Dashboard, My Satellites, and Defense Center.

The repository currently has an HTML and CSS interface, an interactive component grid with hull modules, local satellite storage, an animated 2D orbital dashboard, and a manual fictional defense simulation. See [the specification](docs/specificatie.md) for the detailed rules, examples, edge cases, and limitations. The application uses plain HTML, CSS, and JavaScript without frameworks.

## Planned: space strategy campaign

A future campaign will let players spend orbital credits to deploy copies of saved satellite designs, defend Earth in turn-based battles, and progress through increasingly difficult fictional threats. It will add distinct actions for Communication, Reconnaissance, Scientific, Protection, and Attack satellites, plus Earth repairs, persistent campaign state, and a responsive 2D battlefield. The current builder, saved designs, orbital dashboard, and manual Defense Center will remain separate from this planned mode. **The campaign is specified but not implemented yet.**
