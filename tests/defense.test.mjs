import assert from "node:assert/strict";
import test from "node:test";
import {
  THREATS,
  calculateFleetCapabilities,
  createDefenseState,
  scanForThreat,
  respondToThreat
} from "../simulation.js";

const part = (type, row, column) => ({ type, row, column });
const workingParts = [
  part("solar-panel", 2, 3), part("solar-panel", 2, 4),
  part("thruster", 3, 2), part("thruster", 3, 5),
  part("battery", 4, 2), part("antenna", 4, 5)
];
const shortOnEnergy = workingParts.slice(1);
const satellite = (id, specialization, components = workingParts) => ({
  id, specialization, components: components.map((item) => ({ ...item }))
});
const fleet = (reconnaissance = 0, protection = 0, attack = 0) => [
  ...Array.from({ length: reconnaissance }, (_, index) => satellite(`r${index}`, "Reconnaissance")),
  ...Array.from({ length: protection }, (_, index) => satellite(`p${index}`, "Protection")),
  ...Array.from({ length: attack }, (_, index) => satellite(`a${index}`, "Attack"))
];

function scanTo(state, satellites, number) {
  let current = state;
  for (let index = 0; index < number; index += 1) {
    const scan = scanForThreat(current, satellites);
    assert.equal(scan.ok, true);
    current = scan.state;
  }
  return current;
}

test("only saved operational satellites provide their specified fleet roles", () => {
  const saved = [
    ...fleet(2, 2, 3),
    satellite("comm", "Communication"), satellite("science", "Scientific"),
    satellite("bad-recon", "Reconnaissance", shortOnEnergy),
    satellite("bad-protect", "Protection", shortOnEnergy),
    satellite("bad-attack", "Attack", shortOnEnergy),
    { specialization: "Attack", components: workingParts },
    satellite("invalid-role", "Unknown"),
    satellite("invalid-layout", "Protection", [part("camera", 0, 0)]),
    satellite("a0", "Attack")
  ];
  assert.deepEqual(calculateFleetCapabilities(saved), {
    reconnaissanceCount: 2, defensePoints: 60, attackPoints: 120
  });
  assert.deepEqual(calculateFleetCapabilities([]), {
    reconnaissanceCount: 0, defensePoints: 0, attackPoints: 0
  });
  assert.throws(() => calculateFleetCapabilities(null), TypeError);
});

test("components do not multiply a satellite's specialization points", () => {
  const extraThruster = [...workingParts, part("thruster", 5, 3)];
  assert.deepEqual(calculateFleetCapabilities([
    satellite("p", "Protection", extraThruster),
    satellite("a", "Attack", extraThruster)
  ]), { reconnaissanceCount: 0, defensePoints: 30, attackPoints: 40 });
});

test("a failed scan needs operational reconnaissance and leaves state untouched", () => {
  const state = createDefenseState();
  for (const saved of [[], [satellite("r", "Reconnaissance", shortOnEnergy)],
    [satellite("c", "Communication")]]) {
    const failed = scanForThreat(state, saved);
    assert.equal(failed.ok, false);
    assert.strictEqual(failed.state, state);
    assert.match(failed.reason, /operational Reconnaissance/);
  }
  assert.deepEqual(state, { nextThreatIndex: 0, detectedThreat: null, response: null });
  assert.equal(scanForThreat(state, fleet(1)).state.detectedThreat.name, "Unknown Probe");
});

test("successful scans follow the fixed threat sequence and wrap", () => {
  assert.deepEqual(THREATS.map((threat) => [threat.name, threat.impact, threat.durability]), [
    ["Unknown Probe", 20, 40], ["Raider Craft", 60, 80], ["Alien Swarm", 90, 120]
  ]);
  let state = createDefenseState();
  const names = [];
  for (let index = 0; index < 4; index += 1) {
    state = scanForThreat(state, fleet(1)).state;
    names.push(state.detectedThreat.name);
  }
  assert.deepEqual(names, ["Unknown Probe", "Raider Craft", "Alien Swarm", "Unknown Probe"]);
  assert.equal(state.nextThreatIndex, 1);
});

test("failed scans preserve an earlier threat, response, and sequence position", () => {
  const detected = scanForThreat(createDefenseState(), fleet(1)).state;
  const answered = respondToThreat(detected, fleet(1, 1, 1)).state;
  const failed = scanForThreat(answered, []);
  assert.equal(failed.ok, false);
  assert.strictEqual(failed.state, answered);
  assert.equal(failed.state.detectedThreat.name, "Unknown Probe");
  assert.equal(failed.state.response.success, true);
  assert.equal(failed.state.nextThreatIndex, 1);
  const next = scanForThreat(answered, fleet(1)).state;
  assert.equal(next.detectedThreat.name, "Raider Craft");
  assert.equal(next.response, null);
});

test("respond requires a detected threat and permits only one response per scan", () => {
  const fresh = createDefenseState();
  const premature = respondToThreat(fresh, fleet(1, 1, 1));
  assert.equal(premature.ok, false);
  assert.strictEqual(premature.state, fresh);
  const detected = scanForThreat(fresh, fleet(1)).state;
  const answered = respondToThreat(detected, fleet(1, 1, 1));
  assert.equal(answered.ok, true);
  const repeated = respondToThreat(answered.state, fleet(1, 3, 3));
  assert.equal(repeated.ok, false);
  assert.strictEqual(repeated.state, answered.state);
  assert.equal(repeated.state.response.defensePoints, 30);
});

test("the worked example passes with 30 defense and exactly 40 attack", () => {
  const detected = scanForThreat(createDefenseState(), fleet(1, 1, 1)).state;
  const response = respondToThreat(detected, fleet(1, 1, 1)).state.response;
  assert.deepEqual(response, {
    defensePoints: 30, attackPoints: 40,
    defenseEnough: true, attackEnough: true, success: true
  });
  const noProtection = respondToThreat(detected, [
    satellite("r", "Reconnaissance"),
    satellite("p", "Protection", shortOnEnergy),
    satellite("a", "Attack")
  ]).state.response;
  assert.equal(noProtection.defensePoints, 0);
  assert.equal(noProtection.attackPoints, 40);
  assert.equal(noProtection.success, false);
});

test("defense and attack are each checked below, at, and above thresholds", () => {
  const raider = scanTo(createDefenseState(), fleet(1), 2);
  const belowDefense = respondToThreat(raider, fleet(1, 1, 2)).state.response;
  assert.deepEqual([belowDefense.defenseEnough, belowDefense.attackEnough, belowDefense.success],
    [false, true, false]);
  const belowAttack = respondToThreat(raider, fleet(1, 2, 1)).state.response;
  assert.deepEqual([belowAttack.defenseEnough, belowAttack.attackEnough, belowAttack.success],
    [true, false, false]);
  const exact = respondToThreat(raider, fleet(1, 2, 2)).state.response;
  assert.deepEqual([exact.defensePoints, exact.attackPoints, exact.success], [60, 80, true]);
  const above = respondToThreat(raider, fleet(1, 3, 3)).state.response;
  assert.deepEqual([above.defensePoints, above.attackPoints, above.success], [90, 120, true]);
  const neither = respondToThreat(raider, fleet(1)).state.response;
  assert.deepEqual([neither.defenseEnough, neither.attackEnough, neither.success],
    [false, false, false]);
  const swarm = scanTo(createDefenseState(), fleet(1), 3);
  assert.equal(respondToThreat(swarm, fleet(1, 2, 2)).state.response.success, false);
  assert.deepEqual(respondToThreat(swarm, fleet(1, 3, 3)).state.response,
    { defensePoints: 90, attackPoints: 120,
      defenseEnough: true, attackEnough: true, success: true });
});

test("fleet edits or deletion between scan and response change current points", () => {
  const original = fleet(1, 1, 1);
  const detected = scanForThreat(createDefenseState(), original).state;
  const edited = [original[0], satellite("p0", "Protection", shortOnEnergy), original[2]];
  const afterEdit = respondToThreat(detected, edited).state.response;
  assert.equal(afterEdit.defensePoints, 0);
  assert.equal(afterEdit.success, false);
  const afterDelete = respondToThreat(detected, [original[0], original[1]]).state.response;
  assert.equal(afterDelete.attackPoints, 0);
  assert.equal(afterDelete.success, false);
  const noReconNow = respondToThreat(detected, [original[1], original[2]]).state.response;
  assert.equal(noReconNow.success, true);
});

test("a new session resets threat progress without changing the saved fleet", () => {
  const saved = fleet(1, 1, 1);
  const advanced = scanTo(createDefenseState(), saved, 3);
  assert.equal(advanced.nextThreatIndex, 0);
  const fresh = createDefenseState();
  assert.deepEqual(fresh, { nextThreatIndex: 0, detectedThreat: null, response: null });
  assert.equal(scanForThreat(fresh, saved).state.detectedThreat.name, "Unknown Probe");
  assert.deepEqual(calculateFleetCapabilities(saved), {
    reconnaissanceCount: 1, defensePoints: 30, attackPoints: 40
  });
});
