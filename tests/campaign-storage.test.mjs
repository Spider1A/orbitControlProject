import assert from "node:assert/strict";
import test from "node:test";
import {
  createCampaignState, deploySatellite, endTurn, startBattle, useSatelliteAction
} from "../campaign.js";
import {
  CAMPAIGN_STORAGE_KEY, loadCampaignState, resetCampaignState,
  saveCampaignState, validateCampaignState
} from "../campaign-storage.js";
import { STORAGE_KEY } from "../storage.js";

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    raw: (key) => data.get(key)
  };
}

const part = (type, row, column) => ({ type, row, column });
const workingParts = [
  part("solar-panel", 2, 3), part("solar-panel", 2, 4),
  part("thruster", 3, 2), part("thruster", 3, 5),
  part("battery", 4, 2), part("antenna", 4, 5)
];

function design(id, role) {
  const extra = role === "Attack" ? part("thruster", 5, 3) : part("camera", 5, 3);
  return {
    id, name: `${role} ${id}`, specialization: role,
    components: [...workingParts, extra],
    firstColor: "#112233", secondColor: "#AABBCC", mixPercentage: 50, logo: null
  };
}

function commit(storage, previous, next) {
  const saved = saveCampaignState(storage, previous, next);
  assert.equal(saved.ok, true, saved.reason);
  return saved.state;
}

test("first load creates a separate campaign once without touching saved designs", () => {
  const designs = '[{"id":"existing-design"}]';
  const storage = memoryStorage({ [STORAGE_KEY]: designs });
  const first = loadCampaignState(storage);
  assert.equal(first.ok, true);
  assert.equal(first.created, true);
  assert.deepEqual(first.state, createCampaignState());
  assert.equal(storage.raw(STORAGE_KEY), designs);
  assert.equal(CAMPAIGN_STORAGE_KEY, "orbitcontrol.campaign.v1");
  assert.notEqual(CAMPAIGN_STORAGE_KEY, STORAGE_KEY);
  const second = loadCampaignState(storage);
  assert.equal(second.created, false);
  assert.deepEqual(second.state, first.state);
  assert.equal(storage.raw(STORAGE_KEY), designs);
});

test("saving and reloading preserves credits, deployed snapshots, and unique IDs", () => {
  const storage = memoryStorage();
  let state = loadCampaignState(storage).state;
  const first = deploySatellite(state, design("attack", "Attack"));
  state = commit(storage, state, first.state);
  const second = deploySatellite(state, design("recon", "Reconnaissance"));
  state = commit(storage, state, second.state);
  const reloaded = loadCampaignState(storage);
  assert.deepEqual([reloaded.state.credits, reloaded.state.earthHealth,
    reloaded.state.level, reloaded.state.nextDeploymentNumber], [93, 100, 1, 3]);
  assert.deepEqual(reloaded.state.deployedSatellites.map((item) => item.id), [
    "deployment-1", "deployment-2"
  ]);
  assert.deepEqual(reloaded.state.deployedSatellites.map((item) => item.sourceDesignId), [
    "attack", "recon"
  ]);
  assert.notStrictEqual(reloaded.state.deployedSatellites[0], state.deployedSatellites[0]);
});

test("reload during combat preserves the threat, reveal, turn, and used actions", () => {
  const storage = memoryStorage();
  let state = loadCampaignState(storage).state;
  state = commit(storage, state, deploySatellite(state, design("attack", "Attack")).state);
  state = commit(storage, state, deploySatellite(state, design("recon", "Reconnaissance")).state);
  state = commit(storage, state, startBattle(state).state);
  const attackId = state.deployedSatellites[0].id;
  const reconId = state.deployedSatellites[1].id;
  state = commit(storage, state, useSatelliteAction(state, attackId).state);
  state = commit(storage, state, useSatelliteAction(state, reconId).state);
  const reloaded = loadCampaignState(storage).state;
  assert.equal(reloaded.phase, "combat");
  assert.equal(reloaded.activeThreat.type, "Meteorite");
  assert.equal(reloaded.activeThreat.remainingResistance, 20);
  assert.equal(reloaded.activeThreat.revealed, true);
  assert.equal(reloaded.turnNumber, 1);
  assert.deepEqual(reloaded.usedDeploymentIds, [attackId, reconId]);
  assert.deepEqual(reloaded.combatHistory.map((item) => item.kind), [
    "battle-start", "action", "action"
  ]);
  assert.equal(useSatelliteAction(reloaded, attackId).ok, false);
  const won = endTurn(reloaded);
  state = commit(storage, reloaded, won.state);
  assert.equal(state.level, 2);
  assert.equal(state.credits, 123);
  assert.equal(loadCampaignState(storage).state.lastRewardedLevel, 1);
});

test("a reloaded victory cannot be rewarded again", () => {
  const storage = memoryStorage();
  let state = loadCampaignState(storage).state;
  state = commit(storage, state, deploySatellite(state, design("attack", "Attack")).state);
  state = commit(storage, state, startBattle(state).state);
  state = commit(storage, state, useSatelliteAction(state, state.deployedSatellites[0].id).state);
  state = commit(storage, state, endTurn(state).state);
  const credits = state.credits;
  const reloaded = loadCampaignState(storage).state;
  assert.deepEqual([reloaded.level, reloaded.lastRewardedLevel,
    reloaded.credits, reloaded.phase], [2, 1, credits, "between-battles"]);
  assert.equal(endTurn(reloaded).ok, false);
  assert.equal(loadCampaignState(storage).state.credits, credits);
  assert.equal(startBattle(reloaded).state.activeThreat.type, "Alien Probe");
});

test("Earth damage and the active turn survive a reload", () => {
  const storage = memoryStorage();
  let state = loadCampaignState(storage).state;
  state = commit(storage, state, deploySatellite(state, design("attack", "Attack")).state);
  state = { ...state, level: 2, lastRewardedLevel: 1 };
  const previous = loadCampaignState(storage).state;
  state = commit(storage, previous, state);
  state = commit(storage, state, startBattle(state).state);
  state = commit(storage, state, useSatelliteAction(state, state.deployedSatellites[0].id).state);
  state = commit(storage, state, endTurn(state).state);
  const reloaded = loadCampaignState(storage).state;
  assert.deepEqual([reloaded.earthHealth, reloaded.turnNumber,
    reloaded.activeThreat.remainingResistance, reloaded.activeThreat.revealed],
  [88, 2, 22, false]);
  assert.deepEqual(reloaded.usedDeploymentIds, []);
  assert.equal(reloaded.combatHistory.at(-1).earthDamage, 12);
});

test("malformed campaign records are rejected without seeding free credits", () => {
  const storage = memoryStorage({ [CAMPAIGN_STORAGE_KEY]: "{invalid" });
  const raw = storage.raw(CAMPAIGN_STORAGE_KEY);
  const loaded = loadCampaignState(storage);
  assert.equal(loaded.ok, false);
  assert.match(loaded.reason, /malformed.*JSON/);
  assert.equal(loaded.state, null);
  assert.equal(storage.raw(CAMPAIGN_STORAGE_KEY), raw);

  for (const candidate of [null, [], {},
    { ...createCampaignState(), credits: -1 },
    { ...createCampaignState(), level: 3, lastRewardedLevel: 0 },
    { ...createCampaignState(), phase: "combat" },
    { ...createCampaignState(), earthHealth: 0 },
    { ...createCampaignState(), combatHistory: [{}] },
    { ...createCampaignState(), combatHistory: Array.from({ length: 51 }, () => ({ kind: "old" })) }
  ]) {
    storage.setItem(CAMPAIGN_STORAGE_KEY, JSON.stringify(candidate));
    const result = loadCampaignState(storage);
    assert.equal(result.ok, false);
    assert.match(result.reason, /Campaign data is malformed/);
    assert.equal(storage.raw(CAMPAIGN_STORAGE_KEY), JSON.stringify(candidate));
  }
});

test("invalid deployed designs, identities, threats, and used IDs are rejected", () => {
  const storage = memoryStorage();
  let state = loadCampaignState(storage).state;
  state = commit(storage, state, deploySatellite(state, design("a", "Attack")).state);
  const deployed = state.deployedSatellites[0];
  const badFleet = [
    { ...deployed, sourceDesignId: "" },
    { ...deployed, id: "wrong-id" },
    { ...deployed, components: [] },
    { ...deployed, specialization: "Unknown" }
  ];
  for (const bad of badFleet) {
    assert.equal(validateCampaignState({ ...state, deployedSatellites: [bad] }).valid, false);
  }
  assert.equal(validateCampaignState({ ...state, nextDeploymentNumber: 1 }).valid, false);
  assert.equal(validateCampaignState({ ...state,
    deployedSatellites: [deployed, deployed] }).valid, false);

  const combat = startBattle(state).state;
  assert.equal(validateCampaignState({ ...combat, usedDeploymentIds: ["missing"] }).valid, false);
  assert.equal(validateCampaignState({ ...combat,
    usedDeploymentIds: [deployed.id, deployed.id] }).valid, false);
  assert.equal(validateCampaignState({ ...combat,
    activeThreat: { ...combat.activeThreat, reward: 999 } }).valid, false);
  assert.equal(validateCampaignState({ ...combat,
    activeThreat: { ...combat.activeThreat, remainingResistance: 0 } }).valid, false);
  assert.equal(validateCampaignState({ ...combat, earthHealth: 0 }).valid, false);
});

test("unavailable or full storage keeps the previous campaign state", () => {
  const unavailable = {
    getItem: () => { throw new Error("denied"); },
    setItem: () => { throw new Error("denied"); }
  };
  assert.equal(loadCampaignState(unavailable).ok, false);
  const fullAtFirstLaunch = memoryStorage();
  fullAtFirstLaunch.setItem = () => { throw new Error("quota"); };
  assert.equal(loadCampaignState(fullAtFirstLaunch).ok, false);
  assert.equal(fullAtFirstLaunch.raw(CAMPAIGN_STORAGE_KEY), undefined);

  const storage = memoryStorage();
  const previous = loadCampaignState(storage).state;
  const next = deploySatellite(previous, design("a", "Attack")).state;
  const originalRaw = storage.raw(CAMPAIGN_STORAGE_KEY);
  storage.setItem = () => { throw new Error("quota"); };
  const failed = saveCampaignState(storage, previous, next);
  assert.equal(failed.ok, false);
  assert.deepEqual(failed.state, previous);
  assert.equal(storage.raw(CAMPAIGN_STORAGE_KEY), originalRaw);
  assert.equal(loadCampaignState(storage).state.credits, 200);
});

test("invalid updates and stale writes cannot replace the last saved state", () => {
  const storage = memoryStorage();
  const initial = loadCampaignState(storage).state;
  const invalid = saveCampaignState(storage, initial, { ...initial, credits: -10 });
  assert.equal(invalid.ok, false);
  assert.deepEqual(loadCampaignState(storage).state, initial);

  const first = commit(storage, initial, deploySatellite(initial, design("a", "Attack")).state);
  const stale = saveCampaignState(storage, initial,
    deploySatellite(initial, design("r", "Reconnaissance")).state);
  assert.equal(stale.ok, false);
  assert.match(stale.reason, /reload/);
  assert.deepEqual(stale.state, first);
  assert.deepEqual(loadCampaignState(storage).state, first);
  const corrupted = storage.raw(CAMPAIGN_STORAGE_KEY);
  storage.setItem(CAMPAIGN_STORAGE_KEY, "{bad json");
  const blocked = saveCampaignState(storage, first, startBattle(first).state);
  assert.equal(blocked.ok, false);
  assert.match(blocked.reason, /malformed/);
  assert.equal(storage.raw(CAMPAIGN_STORAGE_KEY), "{bad json");
  assert.notEqual(corrupted, storage.raw(CAMPAIGN_STORAGE_KEY));
});

test("confirmed reset clears only campaign data; cancel and failed reset do nothing", () => {
  const designs = '[{"id":"preserve-this-design"}]';
  const storage = memoryStorage({ [STORAGE_KEY]: designs });
  let state = loadCampaignState(storage).state;
  state = commit(storage, state, deploySatellite(state, design("a", "Attack")).state);
  state = commit(storage, state, startBattle(state).state);
  const raw = storage.raw(CAMPAIGN_STORAGE_KEY);
  const canceled = resetCampaignState(storage, state, false);
  assert.equal(canceled.ok, false);
  assert.strictEqual(canceled.state, state);
  assert.equal(storage.raw(CAMPAIGN_STORAGE_KEY), raw);

  const full = memoryStorage({ [CAMPAIGN_STORAGE_KEY]: raw, [STORAGE_KEY]: designs });
  full.setItem = () => { throw new Error("quota"); };
  const failed = resetCampaignState(full, state, true);
  assert.equal(failed.ok, false);
  assert.strictEqual(failed.state, state);
  assert.equal(full.raw(CAMPAIGN_STORAGE_KEY), raw);

  const reset = resetCampaignState(storage, state, true);
  assert.equal(reset.ok, true);
  assert.deepEqual(reset.state, createCampaignState());
  assert.deepEqual(loadCampaignState(storage).state, createCampaignState());
  assert.equal(storage.raw(STORAGE_KEY), designs);
});

test("confirmed reset can recover explicitly from corrupted campaign data", () => {
  const storage = memoryStorage({ [CAMPAIGN_STORAGE_KEY]: "broken" });
  assert.equal(loadCampaignState(storage).ok, false);
  const reset = resetCampaignState(storage, null, true);
  assert.equal(reset.ok, true);
  assert.deepEqual(loadCampaignState(storage).state, createCampaignState());
});

test("stored battle history rejects an unknown threat name", () => {
  let state = createCampaignState();
  state = deploySatellite(state, design("attack", "Attack")).state;
  state = startBattle(state).state;
  const malformed = {
    ...state,
    combatHistory: [{ ...state.combatHistory[0], threatType: "Bogus Threat" }]
  };
  const storage = memoryStorage({ [CAMPAIGN_STORAGE_KEY]: JSON.stringify(malformed) });

  const loaded = loadCampaignState(storage);
  assert.equal(loaded.ok, false);
  assert.equal(loaded.state, null);
  assert.match(loaded.reason, /malformed/i);
  assert.equal(storage.raw(CAMPAIGN_STORAGE_KEY), JSON.stringify(malformed));
});
