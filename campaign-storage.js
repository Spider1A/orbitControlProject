import { CAMPAIGN_THREAT_TYPES, calculateThreatForLevel, createCampaignState } from "./campaign.js";
import { calculateMissionReadiness, calculateSatellite, SPECIALIZATIONS } from "./simulation.js";
import { validateSavedSatellite } from "./storage.js";

export const CAMPAIGN_STORAGE_KEY = "orbitcontrol.campaign.v1";

function wholeNumber(value, minimum = 0) {
  return Number.isSafeInteger(value) && value >= minimum;
}

function invalid(reason) {
  return { valid: false, state: null, reason: `Campaign data is malformed: ${reason}` };
}

function validHistoryEvent(event) {
  if (!event || typeof event !== "object" || !wholeNumber(event.turn, 1)) return false;
  if (event.kind === "battle-start") {
    return wholeNumber(event.level, 1) && CAMPAIGN_THREAT_TYPES.includes(event.threatType);
  }
  if (event.kind === "action") {
    return typeof event.deploymentId === "string" &&
      SPECIALIZATIONS.includes(event.specialization);
  }
  if (event.kind !== "turn" || !["ongoing", "victory", "defeat"].includes(event.outcome) ||
      !CAMPAIGN_THREAT_TYPES.includes(event.threatType)) return false;
  for (const field of [
    "previousResistance", "remainingResistance", "baseAttack", "coordinationBonus",
    "trackingBonus", "weaknessBonus", "preThreatAttack", "effectiveAttack",
    "incomingModifier", "shield", "earthDamage", "earthHealth", "rewardGranted"
  ]) {
    if (!wholeNumber(event[field])) return false;
  }
  return (event.baseIncomingDamage === null || wholeNumber(event.baseIncomingDamage)) &&
    (event.adjustedIncomingDamage === null || wholeNumber(event.adjustedIncomingDamage)) &&
    event.earthHealth <= 100;
}

// Validate the full saved state before it can affect credits or combat.
export function validateCampaignState(candidate) {
  if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) {
    return invalid("expected an object");
  }
  if (!wholeNumber(candidate.credits) || !wholeNumber(candidate.level, 1) ||
      !wholeNumber(candidate.lastRewardedLevel) ||
      candidate.lastRewardedLevel !== candidate.level - 1 ||
      !wholeNumber(candidate.earthHealth) || candidate.earthHealth > 100 ||
      !wholeNumber(candidate.nextDeploymentNumber, 1)) {
    return invalid("credits, level, health, or reward tracking is invalid");
  }
  if (!Array.isArray(candidate.deployedSatellites) ||
      !Array.isArray(candidate.usedDeploymentIds) || !Array.isArray(candidate.combatHistory) ||
      candidate.combatHistory.length > 50 ||
      !candidate.combatHistory.every(validHistoryEvent)) {
    return invalid("fleet, used actions, or combat history is invalid");
  }

  const deploymentIds = new Set();
  const deployments = [];
  for (const item of candidate.deployedSatellites) {
    const match = /^deployment-([1-9]\d*)$/.exec(item?.id);
    const number = match ? Number(match[1]) : NaN;
    if (!Number.isSafeInteger(number) || number >= candidate.nextDeploymentNumber ||
        deploymentIds.has(item.id) || typeof item.sourceDesignId !== "string" ||
        !item.sourceDesignId.trim() || !SPECIALIZATIONS.includes(item.specialization)) {
      return invalid("deployed satellite identity is invalid");
    }
    const checked = validateSavedSatellite(item);
    if (!checked.valid || !calculateSatellite(checked.satellite.components).operational ||
        !calculateMissionReadiness(checked.satellite.components, item.specialization).missionReady) {
      return invalid("deployed satellite design is invalid or not mission-ready");
    }
    deploymentIds.add(item.id);
    deployments.push({ ...checked.satellite, sourceDesignId: item.sourceDesignId });
  }

  const used = new Set();
  for (const id of candidate.usedDeploymentIds) {
    if (typeof id !== "string" || !deploymentIds.has(id) || used.has(id)) {
      return invalid("used satellite actions are invalid");
    }
    used.add(id);
  }
  if (!wholeNumber(candidate.turnNumber)) return invalid("turn number is invalid");
  if (!["between-battles", "combat", "defeated"].includes(candidate.phase)) {
    return invalid("campaign phase is invalid");
  }

  let threat = null;
  if (candidate.phase === "between-battles") {
    if (candidate.activeThreat !== null || candidate.turnNumber !== 0 || used.size !== 0 ||
        candidate.earthHealth === 0) {
      return invalid("between-battles state is inconsistent");
    }
  } else {
    let expected;
    try {
      expected = calculateThreatForLevel(candidate.level);
    } catch {
      return invalid("campaign level is too large");
    }
    threat = candidate.activeThreat;
    if (!threat || typeof threat !== "object" ||
        threat.type !== expected.type || threat.resistance !== expected.resistance ||
        threat.incomingDamage !== expected.incomingDamage || threat.reward !== expected.reward ||
        !wholeNumber(threat.remainingResistance, 1) ||
        threat.remainingResistance > threat.resistance || typeof threat.revealed !== "boolean" ||
        candidate.turnNumber < 1 ||
        (candidate.phase === "combat" && candidate.earthHealth === 0) ||
        (candidate.phase === "defeated" && candidate.earthHealth !== 0)) {
      return invalid("active threat or combat phase is inconsistent");
    }
    if (!deployments.some((item) => item.specialization === "Attack")) {
      return invalid("combat has no eligible Attack satellite");
    }
    if (candidate.usedDeploymentIds.some((id) =>
      deployments.find((item) => item.id === id)?.specialization === "Reconnaissance") &&
        !threat.revealed) {
      return invalid("Reconnaissance action did not reveal the threat");
    }
  }

  // Return fresh objects so callers cannot change the validated input through this result.
  return {
    valid: true,
    reason: null,
    state: {
      credits: candidate.credits,
      earthHealth: candidate.earthHealth,
      level: candidate.level,
      phase: candidate.phase,
      lastRewardedLevel: candidate.lastRewardedLevel,
      deployedSatellites: deployments,
      nextDeploymentNumber: candidate.nextDeploymentNumber,
      activeThreat: threat ? { ...expectedThreat(threat) } : null,
      turnNumber: candidate.turnNumber,
      usedDeploymentIds: [...candidate.usedDeploymentIds],
      combatHistory: candidate.combatHistory.map((event) => ({ ...event }))
    }
  };
}

function expectedThreat(threat) {
  return {
    type: threat.type, resistance: threat.resistance,
    incomingDamage: threat.incomingDamage, reward: threat.reward,
    remainingResistance: threat.remainingResistance, revealed: threat.revealed
  };
}

function storageFailure(state) {
  return { ok: false, state, reason: "Browser campaign storage is unavailable or full" };
}

export function loadCampaignState(storage) {
  let raw;
  try {
    raw = storage.getItem(CAMPAIGN_STORAGE_KEY);
  } catch {
    return storageFailure(null);
  }
  if (raw === null) {
    const state = createCampaignState();
    try {
      storage.setItem(CAMPAIGN_STORAGE_KEY, JSON.stringify(state));
      return { ok: true, state, created: true, reason: null };
    } catch {
      return storageFailure(null);
    }
  }
  let candidate;
  try {
    candidate = JSON.parse(raw);
  } catch {
    return { ok: false, state: null, reason: "Campaign data is malformed: invalid JSON" };
  }
  const checked = validateCampaignState(candidate);
  return checked.valid
    ? { ok: true, state: checked.state, created: false, reason: null }
    : { ok: false, state: null, reason: checked.reason };
}

// Keep using the returned state. A failed write returns the last saved state.
export function saveCampaignState(storage, previousState, nextState) {
  const previous = validateCampaignState(previousState);
  const next = validateCampaignState(nextState);
  if (!previous.valid || !next.valid) {
    return { ok: false, state: previousState,
      reason: next.valid ? previous.reason : next.reason };
  }
  let raw;
  try {
    raw = storage.getItem(CAMPAIGN_STORAGE_KEY);
  } catch {
    return storageFailure(previous.state);
  }
  if (raw === null) {
    return { ok: false, state: previous.state, reason: "Campaign has not been initialized" };
  }
  let current;
  try {
    current = validateCampaignState(JSON.parse(raw));
  } catch {
    return { ok: false, state: previous.state, reason: "Campaign data is malformed: invalid JSON" };
  }
  if (!current.valid) return { ok: false, state: previous.state, reason: current.reason };
  if (JSON.stringify(current.state) !== JSON.stringify(previous.state)) {
    return { ok: false, state: current.state,
      reason: "Campaign changed in storage; reload before saving" };
  }
  try {
    storage.setItem(CAMPAIGN_STORAGE_KEY, JSON.stringify(next.state));
    return { ok: true, state: next.state, reason: null };
  } catch {
    return storageFailure(previous.state);
  }
}

// The caller must obtain confirmation before requesting a reset.
export function resetCampaignState(storage, previousState, confirmed) {
  if (confirmed !== true) {
    return { ok: false, state: previousState, reason: "Campaign restart was canceled" };
  }
  const fresh = createCampaignState();
  try {
    storage.setItem(CAMPAIGN_STORAGE_KEY, JSON.stringify(fresh));
    return { ok: true, state: fresh, reason: null };
  } catch {
    return storageFailure(previousState);
  }
}
