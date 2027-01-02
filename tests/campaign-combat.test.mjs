import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateEffectiveAttack,
  createCampaignState,
  deploySatellite,
  endTurn,
  repairEarth,
  selectDeployedSatellite,
  startBattle,
  useSatelliteAction
} from "../campaign.js";
import { calculateMissionReadiness, calculateSatellite, validateGridDesign } from "../simulation.js";

const part = (type, row, column) => ({ type, row, column });
const workingParts = [
  part("solar-panel", 2, 3), part("solar-panel", 2, 4),
  part("thruster", 3, 2), part("thruster", 3, 5),
  part("battery", 4, 2), part("antenna", 4, 5)
];
const roleParts = {
  Communication: [part("antenna", 5, 4)],
  Reconnaissance: [part("camera", 5, 3)],
  Scientific: [part("camera", 5, 3), part("camera", 5, 4)],
  Protection: [part("battery", 5, 3)],
  Attack: [part("thruster", 5, 3)]
};
const extraCells = {
  Communication: [[5, 3], [2, 5], [1, 3]],
  Reconnaissance: [[5, 4], [2, 5], [1, 3]],
  Scientific: [[2, 5], [1, 3], [1, 4]],
  Protection: [[5, 4], [2, 5], [1, 3]],
  Attack: [[5, 4], [2, 5], [1, 3]]
};
const roleComponent = {
  Communication: "antenna", Reconnaissance: "camera", Scientific: "camera",
  Protection: "battery", Attack: "thruster"
};

function design(id, role, extras = 0) {
  const components = [...workingParts, ...roleParts[role]].map((item) => ({ ...item }));
  for (const [row, column] of extraCells[role].slice(0, extras)) {
    components.push(part(roleComponent[role], row, column));
  }
  // Extra parts must still pass the original weight and energy rules.
  if (!calculateSatellite(components).operational) {
    if (role !== "Attack") components.push(part("thruster", 5, 5));
    const solarColumn = role === "Scientific" && extras === 3 ? 5 : 4;
    components.push(part("solar-panel", 1, solarColumn));
  }
  assert.equal(validateGridDesign(components).valid, true);
  assert.equal(calculateSatellite(components).operational, true);
  assert.equal(calculateMissionReadiness(components, role).missionReady, true);
  return {
    id, name: `${role} ${id}`, specialization: role, components,
    firstColor: "#112233", secondColor: "#AABBCC", mixPercentage: 50, logo: null
  };
}

function fleet(roles, level = 1, credits = 10000) {
  let state = { ...createCampaignState(), credits, level, lastRewardedLevel: level - 1 };
  roles.forEach((entry, index) => {
    const [role, extras = 0] = Array.isArray(entry) ? entry : [entry];
    const result = deploySatellite(state, design(`design-${index}`, role, extras));
    assert.equal(result.ok, true, result.reason);
    state = result.state;
  });
  return state;
}

function begin(roles, level = 1, credits = 10000) {
  const result = startBattle(fleet(roles, level, credits));
  assert.equal(result.ok, true, result.reason);
  return result.state;
}

function act(state, role, occurrence = 0) {
  const deployment = state.deployedSatellites.filter(
    (item) => item.specialization === role
  )[occurrence];
  assert.ok(deployment, `${role} deployment missing`);
  const result = useSatelliteAction(state, deployment.id);
  assert.equal(result.ok, true, result.reason);
  return result.state;
}

test("battle start requires an eligible Attack deployment and creates the current threat", () => {
  const empty = createCampaignState();
  assert.strictEqual(startBattle(empty).state, empty);
  const reconOnly = fleet(["Reconnaissance"]);
  assert.match(startBattle(reconOnly).reason, /Attack satellite/);
  const before = fleet(["Attack"]);
  const started = startBattle(before);
  assert.equal(started.ok, true);
  assert.equal(before.phase, "between-battles");
  assert.deepEqual(started.state.activeThreat, {
    type: "Meteorite", resistance: 20, incomingDamage: 8, reward: 30,
    remainingResistance: 20, revealed: false
  });
  assert.equal(started.state.turnNumber, 1);
  assert.deepEqual(started.state.usedDeploymentIds, []);
  assert.equal(started.state.combatHistory.at(-1).kind, "battle-start");
  assert.strictEqual(startBattle(started.state).state, started.state);
  const alreadyRewarded = { ...before, lastRewardedLevel: 1 };
  assert.strictEqual(startBattle(alreadyRewarded).state, alreadyRewarded);
  const skippedLevel = { ...before, level: 3, lastRewardedLevel: 0 };
  assert.strictEqual(startBattle(skippedLevel).state, skippedLevel);
});

test("individual selection and one action per deployment reject invalid attempts", () => {
  const state = begin(["Attack", "Reconnaissance"]);
  const attackId = state.deployedSatellites[0].id;
  assert.equal(selectDeployedSatellite(state, attackId).available, true);
  assert.strictEqual(selectDeployedSatellite(state, "missing").state, state);
  assert.strictEqual(useSatelliteAction(state, "missing").state, state);
  const used = useSatelliteAction(state, attackId);
  assert.equal(used.ok, true);
  assert.equal(state.usedDeploymentIds.length, 0);
  assert.deepEqual(used.state.usedDeploymentIds, [attackId]);
  assert.equal(selectDeployedSatellite(used.state, attackId).available, false);
  const duplicate = useSatelliteAction(used.state, attackId);
  assert.equal(duplicate.ok, false);
  assert.strictEqual(duplicate.state, used.state);
  assert.strictEqual(useSatelliteAction(createCampaignState(), attackId).state.phase, "between-battles");
  const damagedDeployment = {
    ...used.state.deployedSatellites[1], components: []
  };
  const damagedState = {
    ...state, deployedSatellites: [state.deployedSatellites[0], damagedDeployment]
  };
  assert.equal(selectDeployedSatellite(damagedState, damagedDeployment.id).available, false);
  assert.strictEqual(useSatelliteAction(damagedState, damagedDeployment.id).state, damagedState);
});

test("worked Meteorite victory rewards once and unlocks Alien Probe", () => {
  let state = begin(["Reconnaissance", "Attack", "Protection"], 1, 200);
  assert.equal(state.credits, 40);
  state = act(state, "Reconnaissance");
  assert.equal(state.activeThreat.revealed, true);
  state = act(state, "Attack");
  state = act(state, "Protection");
  const result = endTurn(state);
  assert.equal(result.ok, true);
  assert.deepEqual([
    result.summary.baseAttack, result.summary.trackingBonus,
    result.summary.preThreatAttack, result.summary.effectiveAttack,
    result.summary.remainingResistance, result.summary.earthDamage,
    result.summary.rewardGranted, result.summary.outcome
  ], [20, 3, 23, 23, 0, 0, 30, "victory"]);
  assert.deepEqual([result.state.credits, result.state.level, result.state.lastRewardedLevel,
    result.state.earthHealth, result.state.phase], [70, 2, 1, 100, "between-battles"]);
  assert.equal(result.state.activeThreat, null);
  assert.strictEqual(endTurn(result.state).state, result.state);
  assert.equal(startBattle(result.state).state.activeThreat.type, "Alien Probe");
});

test("worked Alien Probe battle halves unrevealed damage and retains Earth damage", () => {
  let state = begin(["Reconnaissance", "Attack", "Protection"], 2);
  state = act(state, "Attack");
  const first = endTurn(state);
  assert.deepEqual([
    first.summary.preThreatAttack, first.summary.effectiveAttack,
    first.summary.remainingResistance, first.summary.earthDamage,
    first.state.earthHealth, first.state.turnNumber
  ], [20, 10, 22, 12, 88, 2]);
  state = act(first.state, "Attack");
  state = act(state, "Reconnaissance"); // Reveal applies even after Attack selection.
  assert.equal(state.activeThreat.revealed, true);
  const second = endTurn(state);
  assert.deepEqual([second.summary.preThreatAttack, second.summary.effectiveAttack,
    second.summary.outcome, second.state.earthHealth, second.state.level],
  [23, 23, "victory", 88, 3]);
  assert.equal(second.state.credits, first.state.credits + 40);
  const repaired = repairEarth(second.state, 12);
  assert.equal(repaired.ok, true);
  assert.equal(repaired.state.earthHealth, 100);
});

test("role actions add their exact points and reset after an enemy response", () => {
  let state = begin(["Communication", "Reconnaissance", "Scientific", "Protection", "Attack"], 6);
  for (const role of ["Attack", "Protection", "Scientific", "Reconnaissance", "Communication"]) {
    state = act(state, role);
  }
  const result = endTurn(state);
  assert.deepEqual([
    result.summary.baseAttack, result.summary.coordinationBonus,
    result.summary.trackingBonus, result.summary.weaknessBonus,
    result.summary.shield, result.summary.preThreatAttack,
    result.summary.effectiveAttack, result.summary.earthDamage
  ], [20, 5, 3, 5, 12, 33, 33, 16]);
  assert.equal(result.state.earthHealth, 84);
  assert.equal(result.state.turnNumber, 2);
  assert.deepEqual(result.state.usedDeploymentIds, []);
  assert.equal(result.state.activeThreat.revealed, true);
  assert.equal(selectDeployedSatellite(result.state, result.state.deployedSatellites[0].id).available, true);
});

test("extra mission components raise each action only through the second extra", () => {
  const expectations = {
    Communication: [5, 7, 9, 9], Reconnaissance: [3, 4, 5, 5],
    Scientific: [5, 7, 9, 9], Protection: [12, 15, 18, 18],
    Attack: [20, 25, 30, 30]
  };
  for (const [role, points] of Object.entries(expectations)) {
    for (let extras = 0; extras <= 3; extras += 1) {
      const state = begin(role === "Attack" ? [[role, extras]] : ["Attack", [role, extras]], 7);
      const result = endTurn(act(state, role));
      const field = {
        Communication: "coordinationBonus", Reconnaissance: "trackingBonus",
        Scientific: "weaknessBonus", Protection: "shield", Attack: "baseAttack"
      }[role];
      assert.equal(result.summary[field], points[extras], `${role} with ${extras} extras`);
      if (role !== "Attack") assert.equal(result.summary.effectiveAttack, 0);
    }
  }
});

test("fleet bonuses cap at 15 coordination, 10 tracking, and 15 weakness", () => {
  const roles = ["Attack", ...Array.from({ length: 4 }, () => ["Communication", 2]),
    ...Array.from({ length: 3 }, () => ["Reconnaissance", 2]),
    ...Array.from({ length: 2 }, () => ["Scientific", 2])];
  let state = begin(roles, 7);
  for (const deployment of state.deployedSatellites) {
    state = useSatelliteAction(state, deployment.id).state;
  }
  const result = endTurn(state);
  assert.deepEqual([result.summary.baseAttack, result.summary.coordinationBonus,
    result.summary.trackingBonus, result.summary.weaknessBonus,
    result.summary.preThreatAttack, result.summary.effectiveAttack],
  [20, 15, 10, 15, 60, 60]);
});

test("actions resolve in any order and bonuses cannot damage without Attack", () => {
  const state = begin(["Attack", "Communication", "Reconnaissance", "Scientific"], 7);
  const ids = state.deployedSatellites.map((item) => item.id);
  const run = (order) => {
    let current = state;
    for (const id of order) current = useSatelliteAction(current, id).state;
    return endTurn(current);
  };
  assert.deepEqual(run(ids).summary, run([...ids].reverse()).summary);
  let noAttack = state;
  for (const role of ["Communication", "Reconnaissance", "Scientific"]) {
    noAttack = act(noAttack, role);
  }
  const result = endTurn(noAttack);
  assert.deepEqual([result.summary.baseAttack, result.summary.preThreatAttack,
    result.summary.effectiveAttack], [0, 0, 0]);
});

test("attack modifiers handle odd halving and Mothership absorption boundaries", () => {
  assert.equal(calculateEffectiveAttack("Meteorite", 25, false, false), 25);
  assert.equal(calculateEffectiveAttack("Alien Probe", 20, false, false), 10);
  assert.equal(calculateEffectiveAttack("Alien Probe", 25, false, false), 12);
  assert.equal(calculateEffectiveAttack("Alien Probe", 25, true, false), 25);
  assert.equal(calculateEffectiveAttack("Solar Storm", 25, false, false), 12);
  assert.equal(calculateEffectiveAttack("Solar Storm", 25, false, true), 25);
  for (const [attack, expected] of [[0, 0], [9, 0], [10, 0], [11, 1], [20, 10]]) {
    assert.equal(calculateEffectiveAttack("Alien Mothership", attack, false, false), expected);
  }
  assert.equal(calculateEffectiveAttack("Alien Mothership", 20, false, true), 20);
  for (const invalid of [-1, 1.5, "20"]) {
    assert.throws(() => calculateEffectiveAttack("Meteorite", invalid, false, false), TypeError);
  }
  assert.throws(() => calculateEffectiveAttack("Unknown", 20, false, false), TypeError);
});

test("Probe reveal persists but tracking is turn-only", () => {
  let state = begin(["Attack", "Reconnaissance"], 2);
  state = act(state, "Reconnaissance");
  const first = endTurn(state);
  assert.equal(first.summary.effectiveAttack, 0);
  assert.equal(first.state.activeThreat.revealed, true);
  const second = endTurn(act(first.state, "Attack"));
  assert.equal(second.summary.trackingBonus, 0);
  assert.equal(second.summary.effectiveAttack, 20);
  assert.equal(second.state.activeThreat.revealed, true);
});

test("unrevealed Probe halves role bonuses; Solar Storm needs Science each turn", () => {
  let probe = begin(["Attack", "Communication"], 2);
  probe = act(act(probe, "Attack"), "Communication");
  const probeTurn = endTurn(probe);
  assert.deepEqual([probeTurn.summary.preThreatAttack, probeTurn.summary.effectiveAttack,
    probeTurn.summary.remainingResistance], [25, 12, 20]);

  let storm = begin(["Attack", "Communication", "Scientific"], 5);
  storm = act(act(storm, "Attack"), "Communication");
  const first = endTurn(storm);
  assert.deepEqual([first.summary.preThreatAttack, first.summary.effectiveAttack], [25, 12]);
  let secondTurn = act(act(first.state, "Attack"), "Scientific");
  const second = endTurn(secondTurn);
  assert.deepEqual([second.summary.preThreatAttack, second.summary.effectiveAttack], [25, 25]);
  const third = endTurn(act(second.state, "Attack"));
  assert.equal(third.summary.effectiveAttack, 10);
});

test("Mothership absorbs ten each turn unless Science acts that turn", () => {
  let state = begin(["Attack", "Scientific"], 6);
  const first = endTurn(act(state, "Attack"));
  assert.deepEqual([first.summary.preThreatAttack, first.summary.effectiveAttack,
    first.summary.remainingResistance], [20, 10, 70]);
  state = act(act(first.state, "Attack"), "Scientific");
  const second = endTurn(state);
  assert.deepEqual([second.summary.preThreatAttack, second.summary.effectiveAttack,
    second.summary.remainingResistance], [25, 25, 45]);
  const third = endTurn(act(second.state, "Scientific"));
  assert.equal(third.summary.effectiveAttack, 0);
});

test("Raider penalty applies before shields and Protection prevents it for one turn", () => {
  const base = begin(["Attack", "Protection"], 3);
  const noProtection = endTurn(base);
  assert.deepEqual([noProtection.summary.baseIncomingDamage,
    noProtection.summary.incomingModifier, noProtection.summary.adjustedIncomingDamage,
    noProtection.summary.earthDamage, noProtection.state.earthHealth], [16, 5, 21, 21, 79]);
  const protectedTurn = endTurn(act(base, "Protection"));
  assert.deepEqual([protectedTurn.summary.incomingModifier,
    protectedTurn.summary.shield, protectedTurn.summary.earthDamage,
    protectedTurn.state.earthHealth], [0, 12, 4, 96]);
  const next = endTurn(protectedTurn.state);
  assert.equal(next.summary.incomingModifier, 5);
  assert.equal(next.summary.shield, 0);
  assert.equal(next.state.earthHealth, 75);
});

test("shields equal to or above incoming damage prevent Earth damage", () => {
  const equal = endTurn(act(begin(["Attack", "Protection"], 2), "Protection"));
  assert.deepEqual([equal.summary.adjustedIncomingDamage, equal.summary.shield,
    equal.summary.earthDamage, equal.state.earthHealth], [12, 12, 0, 100]);
  const above = endTurn(act(begin(["Attack", "Protection"]), "Protection"));
  assert.deepEqual([above.summary.adjustedIncomingDamage, above.summary.shield,
    above.summary.earthDamage, above.state.earthHealth], [8, 12, 0, 100]);
});

test("Swarm penalty is avoided by Communication even without an Attack action", () => {
  const base = begin(["Attack", "Communication"], 4);
  const without = endTurn(base);
  assert.deepEqual([without.summary.baseIncomingDamage, without.summary.incomingModifier,
    without.summary.earthDamage], [20, 5, 25]);
  const withCommunication = endTurn(act(base, "Communication"));
  assert.deepEqual([withCommunication.summary.preThreatAttack,
    withCommunication.summary.incomingModifier,
    withCommunication.summary.earthDamage], [0, 0, 20]);
  assert.equal(endTurn(withCommunication.state).summary.incomingModifier, 5);
});

test("victory happens before retaliation, including exact and excess damage", () => {
  const exact = endTurn(act(begin(["Attack"]), "Attack"));
  assert.equal(exact.summary.effectiveAttack, 20);
  assert.equal(exact.summary.outcome, "victory");
  assert.equal(exact.summary.baseIncomingDamage, null);
  assert.equal(exact.state.earthHealth, 100);
  const excess = endTurn(act(begin([["Attack", 1]]), "Attack"));
  assert.equal(excess.summary.effectiveAttack, 25);
  assert.equal(excess.summary.remainingResistance, 0);
  assert.equal(excess.state.earthHealth, 100);
  for (const level of [3, 4]) {
    let state = begin(["Attack", "Attack", "Attack"], level);
    for (const deployment of state.deployedSatellites) {
      state = useSatelliteAction(state, deployment.id).state;
    }
    const won = endTurn(state);
    assert.equal(won.summary.outcome, "victory");
    assert.equal(won.summary.incomingModifier, 0);
    assert.equal(won.summary.baseIncomingDamage, null);
    assert.equal(won.state.earthHealth, 100);
  }
});

test("Earth health stops at zero and defeat prevents later actions or rewards", () => {
  const started = begin(["Attack"], 6);
  const weakEarth = { ...started, earthHealth: 20 };
  const result = endTurn(weakEarth);
  assert.deepEqual([result.summary.earthDamage, result.state.earthHealth,
    result.state.phase, result.summary.outcome, result.state.level,
    result.state.lastRewardedLevel], [28, 0, "defeated", "defeat", 6, 5]);
  assert.strictEqual(endTurn(result.state).state, result.state);
  assert.strictEqual(useSatelliteAction(result.state, result.state.deployedSatellites[0].id).state,
    result.state);
  assert.strictEqual(startBattle(result.state).state, result.state);
  assert.equal(result.summary.rewardGranted, 0);
});

test("level six victory unlocks level seven with no duplicate reward", () => {
  let state = begin(Array.from({ length: 4 }, () => "Attack"), 6);
  for (const deployment of state.deployedSatellites) {
    state = useSatelliteAction(state, deployment.id).state;
  }
  const won = endTurn(state);
  assert.equal(won.summary.effectiveAttack, 70);
  assert.equal(won.summary.outcome, "ongoing");
  const next = endTurn(act(won.state, "Attack"));
  assert.equal(next.summary.outcome, "victory");
  assert.deepEqual([next.state.level, next.state.lastRewardedLevel,
    next.state.credits - won.state.credits], [7, 6, 80]);
  assert.strictEqual(endTurn(next.state).state, next.state);
  assert.deepEqual(startBattle(next.state).state.activeThreat, {
    type: "Meteorite", resistance: 92, incomingDamage: 32, reward: 90,
    remainingResistance: 92, revealed: false
  });
});

test("invalid combat state and duplicate used IDs leave the design unchanged", () => {
  const state = begin(["Attack"], 2);
  const badThreat = { ...state, activeThreat: { ...state.activeThreat, remainingResistance: 0 } };
  assert.strictEqual(endTurn(badThreat).state, badThreat);
  const id = state.deployedSatellites[0].id;
  const duplicate = { ...state, usedDeploymentIds: [id, id] };
  assert.strictEqual(endTurn(duplicate).state, duplicate);
  const paid = { ...state, lastRewardedLevel: 2 };
  assert.strictEqual(endTurn(paid).state, paid);
  const history = Array.from({ length: 50 }, (_, index) => ({ kind: "old", index }));
  const fresh = startBattle({ ...fleet(["Attack"]), combatHistory: history });
  assert.equal(fresh.state.combatHistory.length, 50);
  assert.equal(fresh.state.combatHistory.at(-1).kind, "battle-start");
});
