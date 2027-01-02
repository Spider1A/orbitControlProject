import assert from "node:assert/strict";
import test from "node:test";
import {
  MISSION_REQUIREMENTS,
  THREATS,
  calculateSatellite,
  calculateMissionReadiness,
  calculateFleetCapabilities,
  createDefenseState,
  scanForThreat,
  respondToThreat
} from "../simulation.js";
import { loadSatellites } from "../storage.js";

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
const readyParts = (role) => [...workingParts, ...missionExtras[role]];
const offlineParts = (role) => readyParts(role).filter(
  (item) => item.type !== "solar-panel" || item.column !== 4
);
const satellite = (id, specialization, components = readyParts(specialization)) => ({
  id, specialization, components: components.map((item) => ({ ...item }))
});
const fleet = (reconnaissance = 0, protection = 0, attack = 0) => [
  ...Array.from({ length: reconnaissance }, (_, index) => satellite(`r${index}`, "Reconnaissance")),
  ...Array.from({ length: protection }, (_, index) => satellite(`p${index}`, "Protection")),
  ...Array.from({ length: attack }, (_, index) => satellite(`a${index}`, "Attack"))
];
const scienceFleet = (count) => Array.from({ length: count }, (_, index) =>
  satellite(`s${index}`, "Scientific")
);

function scanTo(state, saved, count) {
  let current = state;
  for (let index = 0; index < count; index += 1) {
    const scan = scanForThreat(current, saved);
    assert.equal(scan.ok, true);
    current = scan.state;
  }
  return current;
}

test("each mission minimum distinguishes below, exact, and above", () => {
  for (const [role, requirement] of Object.entries(MISSION_REQUIREMENTS)) {
    const below = calculateMissionReadiness(readyParts(role).slice(0, -1), role);
    assert.equal(below.missionReady, false, role);
    assert.deepEqual(below.missingComponents, [{
      type: requirement.type,
      required: requirement.minimum,
      installed: requirement.minimum - 1,
      missing: 1
    }]);
    assert.equal(calculateMissionReadiness(readyParts(role), role).missionReady, true, role);
    assert.deepEqual(calculateMissionReadiness(readyParts(role), role).missingComponents, []);
    assert.equal(calculateMissionReadiness(
      [...readyParts(role), { type: requirement.type }], role
    ).missionReady, true, role);
  }
  assert.equal(calculateMissionReadiness(workingParts, "Scientific").missingComponents[0].missing, 2);
  assert.throws(() => calculateMissionReadiness([], "Unknown"), TypeError);
  assert.throws(() => calculateMissionReadiness([], "toString"), TypeError);
  assert.throws(() => calculateMissionReadiness([null], "Attack"), TypeError);
});

test("mission readiness and operational status remain separate", () => {
  assert.equal(calculateSatellite(workingParts).operational, true);
  assert.equal(calculateMissionReadiness(workingParts, "Communication").missionReady, false);
  assert.equal(calculateMissionReadiness(readyParts("Attack"), "Attack").missionReady, true);
  const offline = calculateSatellite(offlineParts("Attack"));
  assert.equal(offline.operational, false);
  assert.equal(calculateMissionReadiness(offlineParts("Attack"), "Attack").missionReady, true);
  assert.deepEqual(offline.failureReasons, ["Insufficient energy production"]);
  const before = calculateSatellite(workingParts);
  for (const role of Object.keys(MISSION_REQUIREMENTS)) {
    calculateMissionReadiness(workingParts, role);
    assert.deepEqual(calculateSatellite(workingParts), before);
  }
  const withOneCamera = readyParts("Reconnaissance");
  const unchanged = calculateSatellite(withOneCamera);
  assert.equal(calculateMissionReadiness(withOneCamera, "Reconnaissance").missionReady, true);
  assert.equal(calculateMissionReadiness(withOneCamera, "Scientific").missionReady, false);
  assert.deepEqual(calculateSatellite(withOneCamera), unchanged);
});

test("only saved operational and mission-ready satellites contribute", () => {
  const saved = [
    ...fleet(2, 2, 3), satellite("comm", "Communication"),
    ...scienceFleet(1),
    satellite("unready-r", "Reconnaissance", workingParts),
    satellite("unready-p", "Protection", workingParts),
    satellite("unready-a", "Attack", workingParts),
    satellite("offline-r", "Reconnaissance", offlineParts("Reconnaissance")),
    satellite("offline-s", "Scientific", offlineParts("Scientific")),
    satellite("ordinary", "Communication", workingParts),
    { specialization: "Attack", components: readyParts("Attack") },
    { id: "unknown", specialization: "Unknown", components: workingParts },
    satellite("invalid-layout", "Protection", [part("camera", 0, 0)]),
    satellite("a0", "Attack")
  ];
  assert.deepEqual(calculateFleetCapabilities(saved), {
    reconnaissanceCount: 2, communicationCount: 1, scientificCount: 1,
    baseDefensePoints: 60, baseAttackPoints: 120,
    defenseBonus: 10, attackBonus: 10,
    defensePoints: 70, attackPoints: 130,
    scientificReduction: 10
  });
  assert.equal(calculateFleetCapabilities([]).defensePoints, 0);
  assert.throws(() => calculateFleetCapabilities(null), TypeError);
});

test("extra qualifying components on one satellite do not multiply its role", () => {
  const extraAttack = [...readyParts("Attack"), part("thruster", 5, 4)];
  const extraCommunication = [...readyParts("Communication"), part("antenna", 5, 3)];
  assert.equal(calculateSatellite(extraAttack).operational, true);
  const totals = calculateFleetCapabilities([
    satellite("a", "Attack", extraAttack),
    satellite("c", "Communication", extraCommunication)
  ]);
  assert.equal(totals.baseAttackPoints, 40);
  assert.equal(totals.attackBonus, 10);
  assert.equal(totals.attackPoints, 50);
});

test("first-launch examples keep their outcomes but cannot contribute yet", () => {
  let nextId = 0;
  const storage = { getItem: () => null, setItem: () => {} };
  const examples = loadSatellites(storage, () => `example-${++nextId}`).satellites;
  assert.equal(calculateSatellite(examples[0].components).operational, true);
  assert.equal(calculateMissionReadiness(examples[0].components, "Communication").missionReady, false);
  assert.equal(calculateSatellite(examples[1].components).operational, false);
  assert.equal(calculateMissionReadiness(examples[1].components, "Reconnaissance").missionReady, false);
  assert.equal(calculateFleetCapabilities(examples).communicationCount, 0);
  assert.equal(scanForThreat(createDefenseState(), examples).ok, false);
});

test("scan requires a ready operational Reconnaissance satellite", () => {
  const state = createDefenseState();
  for (const saved of [[], [satellite("r", "Reconnaissance", workingParts)],
    [satellite("r", "Reconnaissance", offlineParts("Reconnaissance"))],
    [satellite("c", "Communication")]]) {
    const failed = scanForThreat(state, saved);
    assert.equal(failed.ok, false);
    assert.strictEqual(failed.state, state);
    assert.match(failed.reason, /mission-ready Reconnaissance/);
  }
  assert.equal(scanForThreat(state, fleet(1)).state.detectedThreat.name, "Unknown Probe");
});

test("successful scans retain sequence, replacement, wraparound, and one response", () => {
  assert.deepEqual(THREATS.map((threat) => [threat.name, threat.impact, threat.durability]), [
    ["Unknown Probe", 20, 40], ["Raider Craft", 60, 80], ["Alien Swarm", 90, 120]
  ]);
  const saved = fleet(1, 1, 1);
  const fresh = createDefenseState();
  assert.strictEqual(respondToThreat(fresh, saved).state, fresh);
  const first = scanForThreat(fresh, saved).state;
  const answered = respondToThreat(first, saved).state;
  assert.equal(answered.response.success, true);
  assert.strictEqual(respondToThreat(answered, saved).state, answered);
  assert.strictEqual(scanForThreat(answered, []).state, answered);
  const second = scanForThreat(answered, saved).state;
  assert.equal(second.detectedThreat.name, "Raider Craft");
  assert.equal(second.response, null);
  const third = scanForThreat(second, saved).state;
  assert.equal(third.detectedThreat.name, "Alien Swarm");
  const wrapped = scanForThreat(third, saved).state;
  assert.equal(wrapped.detectedThreat.name, "Unknown Probe");
  assert.equal(wrapped.nextThreatIndex, 1);
});

test("worked probe response uses unchanged impact and durability without modifiers", () => {
  const detected = scanForThreat(createDefenseState(), fleet(1, 1, 1)).state;
  assert.deepEqual(respondToThreat(detected, fleet(1, 1, 1)).state.response, {
    baseDefensePoints: 30, baseAttackPoints: 40,
    defenseBonus: 0, attackBonus: 0,
    defensePoints: 30, attackPoints: 40,
    originalDurability: 40, scientificReduction: 0, effectiveDurability: 40,
    defenseEnough: true, attackEnough: true, success: true
  });
  const unreadyProtection = respondToThreat(detected, [
    satellite("r", "Reconnaissance"),
    satellite("p", "Protection", workingParts),
    satellite("a", "Attack")
  ]).state.response;
  assert.equal(unreadyProtection.defensePoints, 0);
  assert.equal(unreadyProtection.success, false);
});

test("Communication adds 10 once to each nonzero base total", () => {
  const base = fleet(1, 1, 1);
  const one = calculateFleetCapabilities([...base, satellite("c1", "Communication")]);
  const two = calculateFleetCapabilities([
    ...base, satellite("c1", "Communication"), satellite("c2", "Communication")
  ]);
  assert.deepEqual([one.defensePoints, one.attackPoints], [40, 50]);
  assert.deepEqual([two.defensePoints, two.attackPoints], [40, 50]);
  assert.deepEqual([two.defenseBonus, two.attackBonus], [10, 10]);
  const defenseOnly = calculateFleetCapabilities([
    satellite("p", "Protection"), satellite("c", "Communication")
  ]);
  assert.deepEqual([defenseOnly.defensePoints, defenseOnly.attackPoints], [40, 0]);
  const attackOnly = calculateFleetCapabilities([
    satellite("a", "Attack"), satellite("c", "Communication")
  ]);
  assert.deepEqual([attackOnly.defensePoints, attackOnly.attackPoints], [0, 50]);
  const noBase = calculateFleetCapabilities([satellite("c", "Communication")]);
  assert.deepEqual([noBase.defensePoints, noBase.attackPoints], [0, 0]);
  const unready = calculateFleetCapabilities([...base, satellite("c", "Communication", workingParts)]);
  assert.deepEqual([unready.defenseBonus, unready.attackBonus], [0, 0]);
  const offline = calculateFleetCapabilities([...base, satellite("c", "Communication", offlineParts("Communication"))]);
  assert.deepEqual([offline.defenseBonus, offline.attackBonus], [0, 0]);
});

test("Scientific reduction is per eligible satellite, capped at 30, with a 10 floor", () => {
  const saved = fleet(1);
  const probe = scanForThreat(createDefenseState(), saved).state;
  const raider = scanTo(createDefenseState(), saved, 2);
  for (const [count, reduction, probeDurability, raiderDurability] of [
    [0, 0, 40, 80], [1, 10, 30, 70], [2, 20, 20, 60],
    [3, 30, 10, 50], [4, 30, 10, 50]
  ]) {
    const current = [...saved, ...scienceFleet(count)];
    assert.equal(calculateFleetCapabilities(current).scientificReduction, reduction);
    const probeResponse = respondToThreat(probe, current).state.response;
    const raiderResponse = respondToThreat(raider, current).state.response;
    assert.equal(probeResponse.effectiveDurability, probeDurability);
    assert.equal(raiderResponse.effectiveDurability, raiderDurability);
    assert.equal(probe.detectedThreat.durability, 40);
    assert.equal(raider.detectedThreat.durability, 80);
  }
  const ineligible = [
    satellite("not-ready", "Scientific", workingParts),
    satellite("offline", "Scientific", offlineParts("Scientific"))
  ];
  assert.equal(calculateFleetCapabilities(ineligible).scientificReduction, 0);
});

test("Raider response combines a one-time coordination bonus and science", () => {
  const raider = scanTo(createDefenseState(), fleet(1), 2);
  const base = [...fleet(1, 2, 1), ...scienceFleet(3)];
  const withoutCommunication = respondToThreat(raider, base).state.response;
  assert.deepEqual([withoutCommunication.defensePoints, withoutCommunication.attackPoints,
    withoutCommunication.effectiveDurability, withoutCommunication.success], [60, 40, 50, false]);
  const withCommunication = respondToThreat(raider, [...base, satellite("c", "Communication")]).state.response;
  assert.deepEqual([withCommunication.defensePoints, withCommunication.attackPoints,
    withCommunication.effectiveDurability, withCommunication.success], [70, 50, 50, true]);
  assert.equal(withCommunication.scientificReduction, 30);
});

test("both response thresholds still require below, equal, and above checks", () => {
  const raider = scanTo(createDefenseState(), fleet(1), 2);
  const response = (protection, attack) =>
    respondToThreat(raider, fleet(1, protection, attack)).state.response;
  assert.deepEqual([response(1, 2).defenseEnough, response(1, 2).attackEnough], [false, true]);
  assert.deepEqual([response(2, 1).defenseEnough, response(2, 1).attackEnough], [true, false]);
  assert.deepEqual([response(2, 2).defensePoints, response(2, 2).attackPoints,
    response(2, 2).success], [60, 80, true]);
  assert.deepEqual([response(3, 3).defensePoints, response(3, 3).attackPoints,
    response(3, 3).success], [90, 120, true]);
  assert.deepEqual([response(0, 0).defensePoints, response(0, 0).attackPoints,
    response(0, 0).success], [0, 0, false]);
  const swarm = scanTo(createDefenseState(), fleet(1), 3);
  assert.equal(respondToThreat(swarm, fleet(1, 2, 2)).state.response.success, false);
  assert.equal(respondToThreat(swarm, fleet(1, 3, 3)).state.response.success, true);
});

test("fleet edits and deletion between scan and response recalculate eligibility", () => {
  const original = [...fleet(1, 1, 1), satellite("c", "Communication"),
    satellite("s", "Scientific")];
  const detected = scanForThreat(createDefenseState(), original).state;
  const noProtection = original.map((item) => item.id === "p0"
    ? satellite("p0", "Protection", workingParts) : item);
  assert.equal(respondToThreat(detected, noProtection).state.response.defensePoints, 0);
  const noAttack = original.filter((item) => item.id !== "a0");
  assert.equal(respondToThreat(detected, noAttack).state.response.attackPoints, 0);
  const noScience = original.filter((item) => item.id !== "s");
  assert.equal(respondToThreat(detected, noScience).state.response.effectiveDurability, 40);
  const noCommunication = original.filter((item) => item.id !== "c");
  assert.equal(respondToThreat(detected, noCommunication).state.response.defenseBonus, 0);
  const noRecon = original.filter((item) => item.id !== "r0");
  assert.equal(respondToThreat(detected, noRecon).state.response.success, true);
});

test("a new session resets threat progress without changing the saved fleet", () => {
  const saved = fleet(1, 1, 1);
  const advanced = scanTo(createDefenseState(), saved, 3);
  assert.equal(advanced.nextThreatIndex, 0);
  const fresh = createDefenseState();
  assert.deepEqual(fresh, { nextThreatIndex: 0, detectedThreat: null, response: null });
  assert.equal(scanForThreat(fresh, saved).state.detectedThreat.name, "Unknown Probe");
  assert.equal(calculateFleetCapabilities(saved).defensePoints, 30);
});
