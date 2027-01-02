import assert from "node:assert/strict";
import test from "node:test";
import {
  CAMPAIGN_THREAT_TYPES,
  CONSTRUCTION_PRICES,
  calculateConstructionCost,
  calculateRepairCost,
  calculateThreatForLevel,
  createCampaignState,
  deploySatellite,
  repairEarth
} from "../campaign.js";
import { calculateSatellite } from "../simulation.js";

const part = (type, row, column) => ({ type, row, column });
const workingParts = [
  part("solar-panel", 2, 3), part("solar-panel", 2, 4),
  part("thruster", 3, 2), part("thruster", 3, 5),
  part("battery", 4, 2), part("antenna", 4, 5)
];
const missionExtras = {
  Communication: [part("antenna", 5, 4)],
  Reconnaissance: [part("camera", 5, 3)],
  Scientific: [part("camera", 5, 3), part("camera", 5, 4)],
  Protection: [part("battery", 5, 3)],
  Attack: [part("thruster", 5, 3)]
};

function savedDesign(id, specialization) {
  return {
    id,
    name: `${specialization} One`,
    specialization,
    components: [...workingParts, ...missionExtras[specialization]].map((item) => ({ ...item })),
    firstColor: "#112233",
    secondColor: "#AABBCC",
    mixPercentage: 50,
    logo: null
  };
}

test("construction prices include the fixed core and every placed component", () => {
  assert.deepEqual(CONSTRUCTION_PRICES, {
    core: 20, "solar-panel": 4, thruster: 6, battery: 5,
    antenna: 3, camera: 5, "square-hull": 2, "triangular-hull": 3
  });
  assert.equal(calculateConstructionCost([]), 20);
  for (const [type, price] of Object.entries(CONSTRUCTION_PRICES)) {
    if (type !== "core") {
      assert.equal(calculateConstructionCost([{ type }]), 20 + price, type);
    }
  }
  assert.equal(calculateConstructionCost([
    { type: "square-hull" }, { type: "square-hull" },
    { type: "triangular-hull", rotation: 270 }
  ]), 27);
  assert.throws(() => calculateConstructionCost([{ type: "core" }]), TypeError);
  assert.throws(() => calculateConstructionCost([{ type: "unknown" }]), TypeError);
  assert.throws(() => calculateConstructionCost(null), TypeError);
});

test("worked designs have the specified costs without changing satellite simulation", () => {
  assert.equal(calculateConstructionCost(workingParts), 48);
  assert.deepEqual([
    calculateConstructionCost(savedDesign("r", "Reconnaissance").components),
    calculateConstructionCost(savedDesign("a", "Attack").components),
    calculateConstructionCost(savedDesign("p", "Protection").components)
  ], [53, 54, 53]);
  const before = calculateSatellite(workingParts);
  calculateConstructionCost(workingParts);
  assert.deepEqual(calculateSatellite(workingParts), before);
  assert.deepEqual([before.totalWeight, before.propulsionCapacity,
    before.energyProduction, before.energyConsumption], [184, 200, 20, 11]);
});

test("a new campaign has the specified resources and no deployed examples", () => {
  assert.deepEqual(createCampaignState(), {
    credits: 200, earthHealth: 100, level: 1, phase: "between-battles",
    lastRewardedLevel: 0, deployedSatellites: [], nextDeploymentNumber: 1,
    activeThreat: null, turnNumber: 0, usedDeploymentIds: [], combatHistory: []
  });
  assert.notStrictEqual(createCampaignState().deployedSatellites,
    createCampaignState().deployedSatellites);
});

test("deploying the worked fleet deducts credits once per independent copy", () => {
  const reconnaissance = savedDesign("r", "Reconnaissance");
  const attack = savedDesign("a", "Attack");
  const protection = savedDesign("p", "Protection");
  const initial = createCampaignState();
  const first = deploySatellite(initial, reconnaissance);
  const second = deploySatellite(first.state, attack);
  const third = deploySatellite(second.state, protection);
  assert.deepEqual([first.cost, second.cost, third.cost], [53, 54, 53]);
  assert.deepEqual([first.state.credits, second.state.credits, third.state.credits], [147, 93, 40]);
  assert.equal(initial.credits, 200);
  assert.deepEqual(initial.deployedSatellites, []);
  assert.deepEqual(third.state.deployedSatellites.map((item) => item.id), [
    "deployment-1", "deployment-2", "deployment-3"
  ]);
  assert.deepEqual(third.state.deployedSatellites.map((item) => item.sourceDesignId), ["r", "a", "p"]);
  assert.notStrictEqual(first.deployment.components, reconnaissance.components);

  reconnaissance.name = "Edited after purchase";
  reconnaissance.components[0].row = 0;
  assert.equal(first.deployment.name, "Reconnaissance One");
  assert.equal(first.deployment.components[0].row, 2);
  assert.equal(first.deployment.firstColor, "#112233");
});

test("deploying one saved design twice charges twice and creates distinct snapshots", () => {
  const design = savedDesign("same-source", "Attack");
  const first = deploySatellite(createCampaignState(), design);
  const second = deploySatellite(first.state, design);
  assert.equal(second.state.credits, 92);
  assert.notEqual(first.deployment.id, second.deployment.id);
  assert.notStrictEqual(first.deployment.components, second.deployment.components);
  assert.deepEqual(first.deployment.components, second.deployment.components);
  assert.equal(second.state.nextDeploymentNumber, 3);
});

test("editing a saved design changes only a later paid deployment", () => {
  const design = savedDesign("attack-design", "Attack");
  const first = deploySatellite(createCampaignState(), design);
  const edited = {
    ...design,
    name: "Attack Two",
    components: [...design.components, part("square-hull", 5, 4)]
  };
  const second = deploySatellite(first.state, edited);
  assert.equal(first.cost, 54);
  assert.equal(second.cost, 56);
  assert.equal(second.state.credits, 90);
  assert.equal(first.deployment.name, "Attack One");
  assert.equal(first.deployment.components.length, design.components.length);
  assert.equal(second.deployment.name, "Attack Two");
  assert.equal(second.deployment.components.length, design.components.length + 1);
});

test("deployment accepts exact credits and rejects insufficient credits without changes", () => {
  const design = savedDesign("r", "Reconnaissance");
  const exact = { ...createCampaignState(), credits: 53 };
  assert.equal(deploySatellite(exact, design).state.credits, 0);
  const short = { ...createCampaignState(), credits: 52 };
  const rejected = deploySatellite(short, design);
  assert.equal(rejected.ok, false);
  assert.match(rejected.reason, /Insufficient/);
  assert.strictEqual(rejected.state, short);
  assert.deepEqual(short.deployedSatellites, []);
});

test("deployment rejects invalid, non-operational, and non-ready saved designs", () => {
  const valid = savedDesign("r", "Reconnaissance");
  const cases = [
    { ...valid, id: "" },
    { ...valid, specialization: "Unknown" },
    { ...valid, components: [part("camera", 0, 0)] },
    { ...valid, components: valid.components.filter((item) => item.type !== "solar-panel") },
    { ...valid, components: workingParts.map((item) => ({ ...item })) }
  ];
  for (const design of cases) {
    const state = createCampaignState();
    const result = deploySatellite(state, design);
    assert.equal(result.ok, false);
    assert.strictEqual(result.state, state);
    assert.equal(state.credits, 200);
  }
  assert.match(deploySatellite(createCampaignState(), cases[3]).reason, /not operational/);
  assert.match(deploySatellite(createCampaignState(), cases[4]).reason, /not mission-ready/);
});

test("deployment is unavailable during combat or after defeat", () => {
  for (const phase of ["combat", "defeated"]) {
    const state = { ...createCampaignState(), phase };
    const result = deploySatellite(state, savedDesign("a", "Attack"));
    assert.equal(result.ok, false);
    assert.strictEqual(result.state, state);
  }
});

test("threat types rotate while resistance, damage, and rewards rise by level", () => {
  assert.deepEqual(CAMPAIGN_THREAT_TYPES, [
    "Meteorite", "Alien Probe", "Raider Ship", "Alien Swarm",
    "Solar Storm", "Alien Mothership"
  ]);
  const expected = [
    [1, "Meteorite", 20, 8, 30],
    [2, "Alien Probe", 32, 12, 40],
    [3, "Raider Ship", 44, 16, 50],
    [4, "Alien Swarm", 56, 20, 60],
    [5, "Solar Storm", 68, 24, 70],
    [6, "Alien Mothership", 80, 28, 80],
    [7, "Meteorite", 92, 32, 90]
  ];
  for (const [level, type, resistance, incomingDamage, reward] of expected) {
    assert.deepEqual(calculateThreatForLevel(level), { type, resistance, incomingDamage, reward });
  }
  assert.deepEqual(calculateThreatForLevel(13), {
    type: "Meteorite", resistance: 164, incomingDamage: 56, reward: 150
  });
  for (const level of [0, -1, 1.5, "2", null, Number.MAX_SAFE_INTEGER]) {
    assert.throws(() => calculateThreatForLevel(level), RangeError);
  }
});

test("repair costs round up for one, two, and twelve health points", () => {
  assert.equal(calculateRepairCost(1), 1);
  assert.equal(calculateRepairCost(2), 1);
  assert.equal(calculateRepairCost(3), 2);
  assert.equal(calculateRepairCost(12), 6);
  for (const amount of [0, -1, 1.5, "12", null]) {
    assert.throws(() => calculateRepairCost(amount), RangeError);
  }
});

test("the worked Earth repair spends six credits and preserves the earlier state", () => {
  const before = { ...createCampaignState(), credits: 110, earthHealth: 88, level: 3 };
  const result = repairEarth(before, 12);
  assert.equal(result.ok, true);
  assert.equal(result.cost, 6);
  assert.equal(result.state.credits, 104);
  assert.equal(result.state.earthHealth, 100);
  assert.equal(result.state.level, 3);
  assert.equal(before.earthHealth, 88);
  assert.equal(before.credits, 110);
  const exact = repairEarth({ ...before, credits: 6 }, 12);
  assert.equal(exact.ok, true);
  assert.equal(exact.state.credits, 0);
});

test("repairs reject invalid amounts, full health, insufficient credits, and wrong phases", () => {
  const damaged = { ...createCampaignState(), credits: 5, earthHealth: 88 };
  for (const amount of [0, -1, 1.5, 13, "2", null]) {
    const result = repairEarth(damaged, amount);
    assert.equal(result.ok, false);
    assert.strictEqual(result.state, damaged);
  }
  const insufficient = repairEarth(damaged, 12);
  assert.equal(insufficient.ok, false);
  assert.match(insufficient.reason, /Insufficient/);
  assert.strictEqual(insufficient.state, damaged);
  const one = repairEarth(damaged, 1);
  assert.equal(one.state.earthHealth, 89);
  assert.equal(one.state.credits, 4);
  const two = repairEarth(damaged, 2);
  assert.equal(two.state.earthHealth, 90);
  assert.equal(two.state.credits, 4);
  assert.equal(repairEarth(createCampaignState(), 1).ok, false);
  for (const phase of ["combat", "defeated"]) {
    const state = { ...damaged, phase };
    assert.strictEqual(repairEarth(state, 1).state, state);
  }
  const defeated = { ...damaged, earthHealth: 0, phase: "defeated" };
  assert.equal(repairEarth(defeated, 12).ok, false);
});
