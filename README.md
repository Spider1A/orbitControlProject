# OrbitControl

OrbitControl is a fictional satellite builder and defense simulator. Its goal is to let people design a satellite, see how fictional component choices affect weight, propulsion, and energy, view a fleet around Earth, and respond manually to extraterrestrial threats.

## Who it is for

OrbitControl is intended for curious beginners and space enthusiasts who want a simple, visual way to experiment with satellite designs and fleet roles. The simulation is for exploration and learning, not real aerospace design.

## Planned features

- An interactive 2D satellite builder: drag and drop solar panels, thrusters, batteries, antennas, and cameras onto a grid. The grid and immediate visual feedback are the project's main visual strength.
- A click or tap placement option for users who cannot drag components.
- Two customizable colors with a mixing slider, plus an imported logo.
- Fictional calculations for total weight, propulsion capacity, energy production and consumption, and operational status.
- Five satellite specializations: Communication, Reconnaissance, Scientific, Protection, and Attack. Each design keeps its selected role when saved.
- Saving, editing, and deleting satellites in the browser, with fictional examples on first launch.
- Five navigation sections: Overview, Satellite Builder, Orbital Dashboard, My Satellites, and Defense Center.
- A large 2D orbital dashboard with Earth at the center and gently animated saved satellites around it, designed for desktop and mobile screens.
- A simple manual extraterrestrial threat simulation: operational Reconnaissance satellites detect threats, while operational Protection and Attack satellites provide points for a response.

The repository currently has an HTML and CSS interface scaffold. The interactive builder, storage, orbital animation, and defense simulation are planned and are not implemented yet. See [the specification](docs/specificatie.md) for the detailed rules, examples, edge cases, and limitations. The application uses plain HTML, CSS, and JavaScript without frameworks.
