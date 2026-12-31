import assert from "node:assert/strict";
import test from "node:test";
import { COMPONENT_VALUES, countComponents, calculateSatellite } from "../simulation.js";

function placed(...types) {
  return types.map((type) => ({ type }));
}

const operationalParts = placed(
  "solar-panel", "solar-panel", "thruster", "thruster", "battery", "antenna"
);

test("component values match the fictional specification", () => {
  assert.deepEqual(COMPONENT_VALUES, {
    core: { weight: 100, energyProduction: 0, energyConsumption: 2, propulsionCapacity: 0, storedEnergyCapacity: 0 },
    "solar-panel": { weight: 12, energyProduction: 10, energyConsumption: 0, propulsionCapacity: 0, storedEnergyCapacity: 0 },
    thruster: { weight: 20, energyProduction: 0, energyConsumption: 3, propulsionCapacity: 100, storedEnergyCapacity: 0 },
    battery: { weight: 15, energyProduction: 0, energyConsumption: 1, propulsionCapacity: 0, storedEnergyCapacity: 20 },
    antenna: { weight: 5, energyProduction: 0, energyConsumption: 2, propulsionCapacity: 0, storedEnergyCapacity: 0 },
    camera: { weight: 8, energyProduction: 0, energyConsumption: 2, propulsionCapacity: 0, storedEnergyCapacity: 0 },
    "square-hull": { weight: 20, energyProduction: 0, energyConsumption: 0, propulsionCapacity: 0, storedEnergyCapacity: 0 },
    "triangular-hull": { weight: 10, energyProduction: 0, energyConsumption: 0, propulsionCapacity: 0, storedEnergyCapacity: 0 }
  });
});

test("an empty design has one core, zero placed parts, and every applicable failure", () => {
  assert.deepEqual(calculateSatellite([]), {
    counts: { core: 1, "solar-panel": 0, thruster: 0, battery: 0, antenna: 0, camera: 0, "square-hull": 0, "triangular-hull": 0 },
    totalWeight: 100,
    propulsionCapacity: 0,
    energyProduction: 0,
    energyConsumption: 2,
    storedEnergyCapacity: 0,
    operational: false,
    failureReasons: [
      "Missing solar panel",
      "Missing thruster",
      "Missing battery",
      "Missing antenna",
      "Insufficient energy production",
      "Insufficient propulsion capacity"
    ]
  });
});

test("each component contributes its own values and repeated parts add together", () => {
  for (const type of ["solar-panel", "thruster", "battery", "antenna", "camera", "square-hull", "triangular-hull"]) {
    const values = COMPONENT_VALUES[type];
    const result = calculateSatellite(placed(type));
    assert.equal(result.counts[type], 1, type);
    assert.equal(result.totalWeight, 100 + values.weight, type);
    assert.equal(result.propulsionCapacity, values.propulsionCapacity, type);
    assert.equal(result.energyProduction, values.energyProduction, type);
    assert.equal(result.energyConsumption, 2 + values.energyConsumption, type);
    assert.equal(result.storedEnergyCapacity, values.storedEnergyCapacity, type);
  }

  const repeated = calculateSatellite(placed("solar-panel", "solar-panel", "battery", "battery", "thruster", "thruster"));
  assert.equal(repeated.counts["solar-panel"], 2);
  assert.equal(repeated.counts.battery, 2);
  assert.equal(repeated.totalWeight, 194);
  assert.equal(repeated.propulsionCapacity, 200);
  assert.equal(repeated.energyProduction, 20);
  assert.equal(repeated.energyConsumption, 10);
  assert.equal(repeated.storedEnergyCapacity, 40);
});

test("all worked examples have their specified totals and outcomes", () => {
  const examples = [
    { parts: [...operationalParts, ...placed("camera")], weight: 192, propulsion: 200, produced: 20, consumed: 13, operational: true, reasons: [] },
    { parts: [...operationalParts, ...placed("camera", "camera")], weight: 200, propulsion: 200, produced: 20, consumed: 15, operational: true, reasons: [] },
    { parts: placed("solar-panel", "thruster", "thruster", "battery", "antenna"), weight: 172, propulsion: 200, produced: 10, consumed: 11, operational: false, reasons: ["Insufficient energy production"] },
    { parts: placed("solar-panel", "solar-panel", "thruster", "battery", "antenna"), weight: 164, propulsion: 100, produced: 20, consumed: 8, operational: false, reasons: ["Insufficient propulsion capacity"] },
    { parts: placed("solar-panel", "battery", "antenna"), weight: 132, propulsion: 0, produced: 10, consumed: 5, operational: false, reasons: ["Missing thruster", "Insufficient propulsion capacity"] },
    { parts: [...operationalParts, ...placed("triangular-hull")], weight: 194, propulsion: 200, produced: 20, consumed: 11, operational: true, reasons: [] },
    { parts: [...operationalParts, ...placed("triangular-hull", "square-hull")], weight: 214, propulsion: 200, produced: 20, consumed: 11, operational: false, reasons: ["Insufficient propulsion capacity"] }
  ];

  for (const example of examples) {
    const result = calculateSatellite(example.parts);
    assert.equal(result.totalWeight, example.weight);
    assert.equal(result.propulsionCapacity, example.propulsion);
    assert.equal(result.energyProduction, example.produced);
    assert.equal(result.energyConsumption, example.consumed);
    assert.equal(result.operational, example.operational);
    assert.deepEqual(result.failureReasons, example.reasons);
  }
});

test("energy equality passes, while propulsion below weight still fails", () => {
  const result = calculateSatellite(placed("solar-panel", "thruster", "battery", "antenna", "camera"));
  assert.equal(result.energyProduction, 10);
  assert.equal(result.energyConsumption, 10);
  assert.deepEqual(result.failureReasons, ["Insufficient propulsion capacity"]);
});

test("battery storage does not compensate for an energy shortfall", () => {
  const result = calculateSatellite(placed("solar-panel", "thruster", "thruster", "battery", "antenna"));
  assert.equal(result.storedEnergyCapacity, 20);
  assert.equal(result.energyProduction, 10);
  assert.equal(result.energyConsumption, 11);
  assert.deepEqual(result.failureReasons, ["Insufficient energy production"]);
});

test("each required component is checked separately, and a camera is optional", () => {
  assert.deepEqual(calculateSatellite(operationalParts).failureReasons, []);
  assert.deepEqual(calculateSatellite(operationalParts.filter((part) => part.type !== "solar-panel")).failureReasons, [
    "Missing solar panel", "Insufficient energy production"
  ]);
  assert.deepEqual(calculateSatellite(operationalParts.filter((part) => part.type !== "thruster")).failureReasons, [
    "Missing thruster", "Insufficient propulsion capacity"
  ]);
  assert.deepEqual(calculateSatellite(operationalParts.filter((part) => part.type !== "battery")).failureReasons, [
    "Missing battery"
  ]);
  assert.deepEqual(calculateSatellite(operationalParts.filter((part) => part.type !== "antenna")).failureReasons, [
    "Missing antenna"
  ]);
});

test("invalid placed components are rejected and inputs are not changed", () => {
  assert.throws(() => countComponents(null), TypeError);
  assert.throws(() => countComponents({}), TypeError);
  assert.throws(() => calculateSatellite(placed("core")), /Invalid placed component type/);
  assert.throws(() => calculateSatellite(placed("unknown")), /Invalid placed component type/);
  assert.throws(() => calculateSatellite([null]), /Invalid placed component type/);

  const input = [{ type: "solar-panel", row: 2, column: 3 }];
  const before = structuredClone(input);
  countComponents(input);
  calculateSatellite(input);
  assert.deepEqual(input, before);
});
