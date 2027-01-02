// Fictional values per component. The core is always present once.
export const COMPONENT_VALUES = Object.freeze({
  core: Object.freeze({ weight: 100, energyProduction: 0, energyConsumption: 2, propulsionCapacity: 0, storedEnergyCapacity: 0 }),
  "solar-panel": Object.freeze({ weight: 12, energyProduction: 10, energyConsumption: 0, propulsionCapacity: 0, storedEnergyCapacity: 0 }),
  thruster: Object.freeze({ weight: 20, energyProduction: 0, energyConsumption: 3, propulsionCapacity: 100, storedEnergyCapacity: 0 }),
  battery: Object.freeze({ weight: 15, energyProduction: 0, energyConsumption: 1, propulsionCapacity: 0, storedEnergyCapacity: 20 }),
  antenna: Object.freeze({ weight: 5, energyProduction: 0, energyConsumption: 2, propulsionCapacity: 0, storedEnergyCapacity: 0 }),
  camera: Object.freeze({ weight: 8, energyProduction: 0, energyConsumption: 2, propulsionCapacity: 0, storedEnergyCapacity: 0 }),
  "square-hull": Object.freeze({ weight: 20, energyProduction: 0, energyConsumption: 0, propulsionCapacity: 0, storedEnergyCapacity: 0 }),
  "triangular-hull": Object.freeze({ weight: 10, energyProduction: 0, energyConsumption: 0, propulsionCapacity: 0, storedEnergyCapacity: 0 })
});

// Each placed component is an object with a type, such as { type: "thruster" }.
// Its grid position may also be present, but positions do not affect these totals.
export function countComponents(components) {
  if (!Array.isArray(components)) {
    throw new TypeError("Components must be an array");
  }

  const counts = {
    core: 1,
    "solar-panel": 0,
    thruster: 0,
    battery: 0,
    antenna: 0,
    camera: 0,
    "square-hull": 0,
    "triangular-hull": 0
  };

  for (const component of components) {
    const type = component?.type;
    if (type === "core" || !Object.hasOwn(COMPONENT_VALUES, type)) {
      throw new TypeError(`Invalid placed component type: ${String(type)}`);
    }
    counts[type] += 1;
  }

  return counts;
}

export function calculateSatellite(components) {
  const counts = countComponents(components);
  const totals = {
    totalWeight: 0,
    propulsionCapacity: 0,
    energyProduction: 0,
    energyConsumption: 0,
    storedEnergyCapacity: 0
  };

  for (const [type, values] of Object.entries(COMPONENT_VALUES)) {
    const count = counts[type];
    totals.totalWeight += count * values.weight;
    totals.propulsionCapacity += count * values.propulsionCapacity;
    totals.energyProduction += count * values.energyProduction;
    totals.energyConsumption += count * values.energyConsumption;
    totals.storedEnergyCapacity += count * values.storedEnergyCapacity;
  }

  const failureReasons = [];
  if (counts["solar-panel"] === 0) failureReasons.push("Missing solar panel");
  if (counts.thruster === 0) failureReasons.push("Missing thruster");
  if (counts.battery === 0) failureReasons.push("Missing battery");
  if (counts.antenna === 0) failureReasons.push("Missing antenna");
  if (totals.energyProduction < totals.energyConsumption) {
    failureReasons.push("Insufficient energy production");
  }
  if (totals.propulsionCapacity < totals.totalWeight) {
    failureReasons.push("Insufficient propulsion capacity");
  }

  return {
    counts,
    ...totals,
    operational: failureReasons.length === 0,
    failureReasons
  };
}

// Grid coordinates use zero-based rows and columns: 0 through 7.
export const GRID_SIZE = 8;
export const CORE_CELLS = Object.freeze([
  Object.freeze({ row: 3, column: 3 }),
  Object.freeze({ row: 3, column: 4 }),
  Object.freeze({ row: 4, column: 3 }),
  Object.freeze({ row: 4, column: 4 })
]);
export const TRIANGLE_ROTATIONS = Object.freeze([0, 90, 180, 270]);

export const MAX_LOGO_SIZE_BYTES = 256000;
export const SPECIALIZATIONS = Object.freeze([
  "Communication", "Reconnaissance", "Scientific", "Protection", "Attack"
]);
export const MISSION_REQUIREMENTS = Object.freeze({
  Communication: Object.freeze({ type: "antenna", minimum: 2 }),
  Reconnaissance: Object.freeze({ type: "camera", minimum: 1 }),
  Scientific: Object.freeze({ type: "camera", minimum: 2 }),
  Protection: Object.freeze({ type: "battery", minimum: 2 }),
  Attack: Object.freeze({ type: "thruster", minimum: 3 })
});

export function calculateMissionReadiness(components, specialization) {
  if (!Object.hasOwn(MISSION_REQUIREMENTS, specialization)) {
    throw new TypeError("Choose a valid specialization");
  }
  const requirement = MISSION_REQUIREMENTS[specialization];
  const installed = countComponents(components)[requirement.type];
  const missing = Math.max(0, requirement.minimum - installed);
  return {
    missionReady: missing === 0,
    missingComponents: missing === 0 ? [] : [{
      type: requirement.type,
      required: requirement.minimum,
      installed,
      missing
    }]
  };
}

// A logo changes appearance only. Keep validation independent of the page.
export function validateLogoFile(file) {
  if (!file) return { valid: false, reason: "Choose a PNG or JPEG image" };
  if (file.type !== "image/png" && file.type !== "image/jpeg") {
    return { valid: false, reason: "Logo must be a PNG or JPEG image" };
  }
  if (!Number.isInteger(file.size) || file.size <= 0) {
    return { valid: false, reason: "Logo image must not be empty" };
  }
  if (file.size > MAX_LOGO_SIZE_BYTES) {
    return { valid: false, reason: "Logo image must be 250 KB (256,000 bytes) or smaller" };
  }
  return { valid: true, reason: null };
}

// Mix two HTML color input values channel by channel.
export function mixColors(firstColor, secondColor, percentage) {
  const hexColor = /^#[0-9a-fA-F]{6}$/;
  if (!hexColor.test(firstColor) || !hexColor.test(secondColor) ||
      !Number.isInteger(percentage) || percentage < 0 || percentage > 100) {
    throw new TypeError("Choose two hex colors and a percentage from 0 to 100");
  }

  const channels = [1, 3, 5].map((start) => {
    const first = Number.parseInt(firstColor.slice(start, start + 2), 16);
    const second = Number.parseInt(secondColor.slice(start, start + 2), 16);
    return Math.round(first * (1 - percentage / 100) + second * percentage / 100)
      .toString(16).padStart(2, "0");
  });
  return `#${channels.join("")}`.toUpperCase();
}

export function isInsideGrid(row, column) {
  return Number.isInteger(row) && Number.isInteger(column) &&
    row >= 0 && row < GRID_SIZE && column >= 0 && column < GRID_SIZE;
}

export function isCoreCell(row, column) {
  return CORE_CELLS.some((cell) => cell.row === row && cell.column === column);
}

function cellKey(row, column) {
  return `${row},${column}`;
}

function isPlacedComponentType(type) {
  return type !== "core" && Object.hasOwn(COMPONENT_VALUES, type);
}

function isValidTriangleRotation(rotation) {
  return TRIANGLE_ROTATIONS.includes(rotation);
}

// Check a complete layout, including connection through other components.
export function validateGridDesign(components) {
  if (!Array.isArray(components)) {
    return { valid: false, reason: "Design must be an array of components" };
  }

  const occupied = new Set(CORE_CELLS.map((cell) => cellKey(cell.row, cell.column)));
  for (const component of components) {
    if (!isPlacedComponentType(component?.type)) {
      return { valid: false, reason: "Design contains an invalid component type" };
    }
    if (!isInsideGrid(component.row, component.column)) {
      return { valid: false, reason: "Design contains a component outside the grid" };
    }
    if (isCoreCell(component.row, component.column)) {
      return { valid: false, reason: "Design contains a component on the core" };
    }
    if (component.type === "triangular-hull" &&
        component.rotation !== undefined && !isValidTriangleRotation(component.rotation)) {
      return { valid: false, reason: "Design contains an invalid triangle rotation" };
    }

    const key = cellKey(component.row, component.column);
    if (occupied.has(key)) {
      return { valid: false, reason: "Design contains overlapping components" };
    }
    occupied.add(key);
  }

  const connected = new Set(CORE_CELLS.map((cell) => cellKey(cell.row, cell.column)));
  const queue = [...CORE_CELLS];
  for (let index = 0; index < queue.length; index += 1) {
    const { row, column } = queue[index];
    const neighbors = [
      { row: row - 1, column },
      { row: row + 1, column },
      { row, column: column - 1 },
      { row, column: column + 1 }
    ];
    for (const neighbor of neighbors) {
      const key = cellKey(neighbor.row, neighbor.column);
      if (occupied.has(key) && !connected.has(key)) {
        connected.add(key);
        queue.push(neighbor);
      }
    }
  }

  if (connected.size !== occupied.size) {
    return { valid: false, reason: "A component is disconnected from the core" };
  }
  return { valid: true, reason: null };
}

function rejectAction(components, reason) {
  return { ok: false, components, reason };
}

function acceptAction(components) {
  return { ok: true, components, reason: null };
}

function hasComponentAt(components, row, column) {
  return components.some((component) => component.row === row && component.column === column);
}

// Actions never change the input array. A rejected action returns it unchanged.
export function placeComponent(components, component) {
  const current = validateGridDesign(components);
  if (!current.valid) return rejectAction(components, current.reason);
  if (!isPlacedComponentType(component?.type)) {
    return rejectAction(components, "Choose a valid component type");
  }
  if (component.type === "triangular-hull" &&
      component.rotation !== undefined && !isValidTriangleRotation(component.rotation)) {
    return rejectAction(components, "Triangle rotation must be 0, 90, 180, or 270 degrees");
  }
  if (!isInsideGrid(component.row, component.column)) {
    return rejectAction(components, "Choose a cell inside the 8x8 grid");
  }
  if (isCoreCell(component.row, component.column)) {
    return rejectAction(components, "The core cell is already occupied");
  }
  if (hasComponentAt(components, component.row, component.column)) {
    return rejectAction(components, "The cell is already occupied");
  }

  const placed = { type: component.type, row: component.row, column: component.column };
  if (component.type === "triangular-hull") placed.rotation = component.rotation ?? 0;
  const next = [...components.map((part) => ({ ...part })), placed];
  if (!validateGridDesign(next).valid) {
    return rejectAction(components, "Placement must connect horizontally or vertically to the core");
  }
  return acceptAction(next);
}

export function moveComponent(components, from, to) {
  const current = validateGridDesign(components);
  if (!current.valid) return rejectAction(components, current.reason);
  if (!isInsideGrid(from?.row, from?.column) || !isInsideGrid(to?.row, to?.column)) {
    return rejectAction(components, "Choose source and destination cells inside the 8x8 grid");
  }
  if (isCoreCell(from.row, from.column)) {
    return rejectAction(components, "The core cannot be moved");
  }
  const sourceIndex = components.findIndex((part) => part.row === from.row && part.column === from.column);
  if (sourceIndex === -1) {
    return rejectAction(components, "No component at the source cell");
  }
  if (from.row === to.row && from.column === to.column) {
    return rejectAction(components, "Choose a different destination cell");
  }
  if (isCoreCell(to.row, to.column)) {
    return rejectAction(components, "The core cell is already occupied");
  }
  if (hasComponentAt(components, to.row, to.column)) {
    return rejectAction(components, "The destination cell is already occupied");
  }

  const moved = { ...components[sourceIndex], row: to.row, column: to.column };
  if (moved.type === "triangular-hull") moved.rotation ??= 0;
  const next = components.map((part, index) => index === sourceIndex ? moved : { ...part });
  if (!validateGridDesign(next).valid) {
    return rejectAction(components, "Move would leave a component disconnected from the core");
  }
  return acceptAction(next);
}

export function removeComponent(components, cell) {
  const current = validateGridDesign(components);
  if (!current.valid) return rejectAction(components, current.reason);
  if (!isInsideGrid(cell?.row, cell?.column)) {
    return rejectAction(components, "Choose a cell inside the 8x8 grid");
  }
  if (isCoreCell(cell.row, cell.column)) {
    return rejectAction(components, "The core cannot be removed");
  }
  if (!hasComponentAt(components, cell.row, cell.column)) {
    return rejectAction(components, "No component at the selected cell");
  }

  const next = components
    .filter((part) => part.row !== cell.row || part.column !== cell.column)
    .map((part) => ({ ...part }));
  if (!validateGridDesign(next).valid) {
    return rejectAction(components, "Removal would leave a component disconnected from the core");
  }
  return acceptAction(next);
}

// With no angle supplied, rotate one clockwise step. An explicit angle must be valid.
export function rotateTriangle(components, cell, angle) {
  const current = validateGridDesign(components);
  if (!current.valid) return rejectAction(components, current.reason);
  if (!isInsideGrid(cell?.row, cell?.column)) {
    return rejectAction(components, "Choose a cell inside the 8x8 grid");
  }
  if (isCoreCell(cell.row, cell.column)) {
    return rejectAction(components, "The core cannot be rotated");
  }
  const index = components.findIndex((part) => part.row === cell.row && part.column === cell.column);
  if (index === -1) {
    return rejectAction(components, "No component at the selected cell");
  }
  if (components[index].type !== "triangular-hull") {
    return rejectAction(components, "Only triangular hull modules can be rotated");
  }

  const nextRotation = angle === undefined
    ? ((components[index].rotation ?? 0) + 90) % 360
    : angle;
  if (!isValidTriangleRotation(nextRotation)) {
    return rejectAction(components, "Triangle rotation must be 0, 90, 180, or 270 degrees");
  }

  const next = components.map((part, partIndex) => partIndex === index
    ? { ...part, rotation: nextRotation }
    : { ...part });
  return acceptAction(next);
}

// Fictional fleet rules. These values do not change a satellite's own simulation.
export const THREATS = Object.freeze([
  Object.freeze({ name: "Unknown Probe", impact: 20, durability: 40 }),
  Object.freeze({ name: "Raider Craft", impact: 60, durability: 80 }),
  Object.freeze({ name: "Alien Swarm", impact: 90, durability: 120 })
]);

export function calculateFleetCapabilities(satellites) {
  if (!Array.isArray(satellites)) throw new TypeError("Saved satellites must be an array");
  const capabilities = {
    reconnaissanceCount: 0,
    communicationCount: 0,
    scientificCount: 0,
    baseDefensePoints: 0,
    baseAttackPoints: 0,
    defenseBonus: 0,
    attackBonus: 0,
    defensePoints: 0,
    attackPoints: 0,
    scientificReduction: 0
  };
  const seenIds = new Set();
  for (const satellite of satellites) {
    if (typeof satellite?.id !== "string" || !satellite.id.trim() ||
        seenIds.has(satellite.id) || !SPECIALIZATIONS.includes(satellite.specialization) ||
        !validateGridDesign(satellite.components).valid) continue;
    seenIds.add(satellite.id);
    if (!calculateSatellite(satellite.components).operational ||
        !calculateMissionReadiness(satellite.components, satellite.specialization).missionReady) continue;

    if (satellite.specialization === "Reconnaissance") capabilities.reconnaissanceCount += 1;
    if (satellite.specialization === "Communication") capabilities.communicationCount += 1;
    if (satellite.specialization === "Scientific") capabilities.scientificCount += 1;
    if (satellite.specialization === "Protection") capabilities.baseDefensePoints += 30;
    if (satellite.specialization === "Attack") capabilities.baseAttackPoints += 40;
  }
  if (capabilities.communicationCount > 0) {
    if (capabilities.baseDefensePoints > 0) capabilities.defenseBonus = 10;
    if (capabilities.baseAttackPoints > 0) capabilities.attackBonus = 10;
  }
  capabilities.defensePoints = capabilities.baseDefensePoints + capabilities.defenseBonus;
  capabilities.attackPoints = capabilities.baseAttackPoints + capabilities.attackBonus;
  capabilities.scientificReduction = Math.min(30, capabilities.scientificCount * 10);
  return capabilities;
}

export function createDefenseState() {
  return { nextThreatIndex: 0, detectedThreat: null, response: null };
}

export function scanForThreat(state, satellites) {
  const capabilities = calculateFleetCapabilities(satellites);
  if (capabilities.reconnaissanceCount === 0) {
    return { ok: false, state,
      reason: "An operational, mission-ready Reconnaissance satellite is required to scan" };
  }
  const threat = THREATS[state.nextThreatIndex];
  return {
    ok: true,
    state: {
      nextThreatIndex: (state.nextThreatIndex + 1) % THREATS.length,
      detectedThreat: threat,
      response: null
    },
    reason: null
  };
}

export function respondToThreat(state, satellites) {
  if (!state.detectedThreat) {
    return { ok: false, state, reason: "Scan for a threat before responding" };
  }
  if (state.response) {
    return { ok: false, state, reason: "This threat already has a response; scan again" };
  }
  const capabilities = calculateFleetCapabilities(satellites);
  const { impact, durability } = state.detectedThreat;
  const effectiveDurability = Math.max(10, durability - capabilities.scientificReduction);
  const defenseEnough = capabilities.defensePoints >= impact;
  const attackEnough = capabilities.attackPoints >= effectiveDurability;
  const response = {
    baseDefensePoints: capabilities.baseDefensePoints,
    baseAttackPoints: capabilities.baseAttackPoints,
    defenseBonus: capabilities.defenseBonus,
    attackBonus: capabilities.attackBonus,
    defensePoints: capabilities.defensePoints,
    attackPoints: capabilities.attackPoints,
    originalDurability: durability,
    scientificReduction: durability - effectiveDurability,
    effectiveDurability,
    defenseEnough,
    attackEnough,
    success: defenseEnough && attackEnough
  };
  return { ok: true, state: { ...state, response }, reason: null };
}
