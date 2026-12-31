// Fictional values per component. The core is always present once.
export const COMPONENT_VALUES = Object.freeze({
  core: Object.freeze({ weight: 100, energyProduction: 0, energyConsumption: 2, propulsionCapacity: 0, storedEnergyCapacity: 0 }),
  "solar-panel": Object.freeze({ weight: 12, energyProduction: 10, energyConsumption: 0, propulsionCapacity: 0, storedEnergyCapacity: 0 }),
  thruster: Object.freeze({ weight: 20, energyProduction: 0, energyConsumption: 3, propulsionCapacity: 100, storedEnergyCapacity: 0 }),
  battery: Object.freeze({ weight: 15, energyProduction: 0, energyConsumption: 1, propulsionCapacity: 0, storedEnergyCapacity: 20 }),
  antenna: Object.freeze({ weight: 5, energyProduction: 0, energyConsumption: 2, propulsionCapacity: 0, storedEnergyCapacity: 0 }),
  camera: Object.freeze({ weight: 8, energyProduction: 0, energyConsumption: 2, propulsionCapacity: 0, storedEnergyCapacity: 0 })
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
    camera: 0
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
