import { calculateSatellite, calculateMissionReadiness, countComponents } from "./simulation.js";
import { validateSavedSatellite } from "./storage.js";

export const CONSTRUCTION_PRICES = Object.freeze({
  core: 20,
  "solar-panel": 4,
  thruster: 6,
  battery: 5,
  antenna: 3,
  camera: 5,
  "square-hull": 2,
  "triangular-hull": 3
});

export const CAMPAIGN_THREAT_TYPES = Object.freeze([
  "Meteorite", "Alien Probe", "Raider Ship", "Alien Swarm",
  "Solar Storm", "Alien Mothership"
]);

export function calculateConstructionCost(components) {
  const counts = countComponents(components);
  let cost = 0;
  for (const [type, count] of Object.entries(counts)) {
    if (!Object.hasOwn(CONSTRUCTION_PRICES, type)) {
      throw new TypeError(`Missing construction price for ${type}`);
    }
    cost += count * CONSTRUCTION_PRICES[type];
  }
  return cost;
}

export function createCampaignState() {
  return {
    credits: 200,
    earthHealth: 100,
    level: 1,
    phase: "between-battles",
    lastRewardedLevel: 0,
    deployedSatellites: [],
    nextDeploymentNumber: 1,
    activeThreat: null,
    turnNumber: 0,
    usedDeploymentIds: [],
    combatHistory: []
  };
}

function rejectAction(state, reason) {
  return { ok: false, state, reason };
}

function canChangeFleetOrRepair(state) {
  if (!state || typeof state !== "object") return "Campaign state is invalid";
  if (state.phase !== "between-battles") {
    return "Deploy and repair only between battles";
  }
  if (!Number.isSafeInteger(state.credits) || state.credits < 0 ||
      !Number.isSafeInteger(state.earthHealth) || state.earthHealth < 1 ||
      state.earthHealth > 100) {
    return "Campaign resources are invalid";
  }
  return null;
}

// A deployment is a paid copy, not a reference to an editable saved design.
export function deploySatellite(state, savedDesign) {
  const phaseError = canChangeFleetOrRepair(state);
  if (phaseError) return rejectAction(state, phaseError);
  if (!Array.isArray(state.deployedSatellites) ||
      !Number.isSafeInteger(state.nextDeploymentNumber) ||
      state.nextDeploymentNumber < 1) {
    return rejectAction(state, "Campaign fleet is invalid");
  }

  const checked = validateSavedSatellite(savedDesign);
  if (!checked.valid) return rejectAction(state, checked.reason);
  const design = checked.satellite;
  const simulation = calculateSatellite(design.components);
  if (!simulation.operational) {
    return rejectAction(state, `Satellite is not operational: ${simulation.failureReasons.join(", ")}`);
  }
  if (!calculateMissionReadiness(design.components, design.specialization).missionReady) {
    return rejectAction(state, "Satellite is not mission-ready");
  }

  const cost = calculateConstructionCost(design.components);
  if (state.credits < cost) return rejectAction(state, "Insufficient orbital credits");

  let number = state.nextDeploymentNumber;
  while (state.deployedSatellites.some((item) => item?.id === `deployment-${number}`)) {
    number += 1;
  }
  if (!Number.isSafeInteger(number + 1)) {
    return rejectAction(state, "Could not create a unique deployment ID");
  }
  const deployment = {
    id: `deployment-${number}`,
    sourceDesignId: design.id,
    name: design.name,
    components: design.components.map((part) => ({ ...part })),
    firstColor: design.firstColor,
    secondColor: design.secondColor,
    mixPercentage: design.mixPercentage,
    logo: design.logo,
    specialization: design.specialization
  };
  const next = {
    ...state,
    credits: state.credits - cost,
    deployedSatellites: [...state.deployedSatellites, deployment],
    nextDeploymentNumber: number + 1
  };
  return { ok: true, state: next, deployment, cost, reason: null };
}

export function calculateThreatForLevel(level) {
  if (!Number.isSafeInteger(level) || level < 1) {
    throw new RangeError("Campaign level must be a positive integer");
  }
  const steps = level - 1;
  const resistance = 20 + 12 * steps;
  const incomingDamage = 8 + 4 * steps;
  const reward = 30 + 10 * steps;
  if (![resistance, incomingDamage, reward].every(Number.isSafeInteger)) {
    throw new RangeError("Campaign level is too large");
  }
  return {
    type: CAMPAIGN_THREAT_TYPES[steps % CAMPAIGN_THREAT_TYPES.length],
    resistance,
    incomingDamage,
    reward
  };
}

export function calculateRepairCost(healthPoints) {
  if (!Number.isSafeInteger(healthPoints) || healthPoints < 1) {
    throw new RangeError("Repair amount must be a positive whole number");
  }
  return Math.ceil(healthPoints / 2);
}

export function repairEarth(state, healthPoints) {
  const phaseError = canChangeFleetOrRepair(state);
  if (phaseError) return rejectAction(state, phaseError);
  if (state.earthHealth === 100) return rejectAction(state, "Earth is already at full health");
  if (!Number.isSafeInteger(healthPoints) || healthPoints < 1 ||
      healthPoints > 100 - state.earthHealth) {
    return rejectAction(state, "Choose a whole number of health points Earth is missing");
  }
  const cost = calculateRepairCost(healthPoints);
  if (state.credits < cost) return rejectAction(state, "Insufficient orbital credits");
  return {
    ok: true,
    state: { ...state, credits: state.credits - cost, earthHealth: state.earthHealth + healthPoints },
    cost,
    reason: null
  };
}

function isEligible(deployment) {
  const checked = validateSavedSatellite(deployment);
  return checked.valid &&
    calculateSatellite(checked.satellite.components).operational &&
    calculateMissionReadiness(checked.satellite.components, checked.satellite.specialization).missionReady;
}

function addHistory(history, event) {
  return [...history, event].slice(-50);
}

function combatStateError(state) {
  if (!state || state.phase !== "combat" || !state.activeThreat) {
    return "Start a battle before using campaign actions";
  }
  if (!Array.isArray(state.deployedSatellites) || !Array.isArray(state.usedDeploymentIds) ||
      !Array.isArray(state.combatHistory) || !Number.isSafeInteger(state.turnNumber) ||
      state.turnNumber < 1 || !Number.isSafeInteger(state.earthHealth) ||
      state.earthHealth < 1 || state.earthHealth > 100) {
    return "Campaign combat state is invalid";
  }
  return null;
}

export function startBattle(state) {
  const phaseError = canChangeFleetOrRepair(state);
  if (phaseError) return rejectAction(state, phaseError);
  if (state.activeThreat !== null || !Array.isArray(state.deployedSatellites) ||
      !Array.isArray(state.combatHistory) || !Number.isSafeInteger(state.level) ||
      state.level < 1 || !Number.isSafeInteger(state.lastRewardedLevel) ||
      state.lastRewardedLevel !== state.level - 1) {
    return rejectAction(state, "Campaign progression is invalid");
  }
  if (!state.deployedSatellites.some((item) => item?.specialization === "Attack" && isEligible(item))) {
    return rejectAction(state, "Deploy an operational, mission-ready Attack satellite first");
  }

  let threat;
  try {
    threat = calculateThreatForLevel(state.level);
  } catch {
    return rejectAction(state, "Campaign level is invalid");
  }
  const activeThreat = { ...threat, remainingResistance: threat.resistance, revealed: false };
  return {
    ok: true,
    state: {
      ...state,
      phase: "combat",
      activeThreat,
      turnNumber: 1,
      usedDeploymentIds: [],
      combatHistory: addHistory(state.combatHistory, {
        kind: "battle-start", level: state.level, turn: 1, threatType: threat.type
      })
    },
    reason: null
  };
}

export function selectDeployedSatellite(state, deploymentId) {
  const error = combatStateError(state);
  if (error) return rejectAction(state, error);
  const deployment = state.deployedSatellites.find((item) => item?.id === deploymentId);
  if (!deployment || typeof deploymentId !== "string") {
    return rejectAction(state, "Deployed satellite was not found");
  }
  return {
    ok: true,
    state,
    deployment,
    available: isEligible(deployment) && !state.usedDeploymentIds.includes(deploymentId),
    reason: null
  };
}

export function useSatelliteAction(state, deploymentId) {
  const selected = selectDeployedSatellite(state, deploymentId);
  if (!selected.ok) return selected;
  if (!isEligible(selected.deployment)) {
    return rejectAction(state, "Satellite is not operational and mission-ready");
  }
  if (state.usedDeploymentIds.includes(deploymentId)) {
    return rejectAction(state, "Satellite already acted this turn");
  }

  const revealed = selected.deployment.specialization === "Reconnaissance";
  const nextThreat = revealed ? { ...state.activeThreat, revealed: true } : state.activeThreat;
  return {
    ok: true,
    state: {
      ...state,
      activeThreat: nextThreat,
      usedDeploymentIds: [...state.usedDeploymentIds, deploymentId],
      combatHistory: addHistory(state.combatHistory, {
        kind: "action", turn: state.turnNumber, deploymentId,
        specialization: selected.deployment.specialization
      })
    },
    reason: null
  };
}

function actionPoints(deployment) {
  const counts = countComponents(deployment.components);
  switch (deployment.specialization) {
    case "Communication": return 5 + 2 * Math.min(2, counts.antenna - 2);
    case "Reconnaissance": return 3 + Math.min(2, counts.camera - 1);
    case "Scientific": return 5 + 2 * Math.min(2, counts.camera - 2);
    case "Protection": return 12 + 3 * Math.min(2, counts.battery - 2);
    case "Attack": return 20 + 5 * Math.min(2, counts.thruster - 3);
    default: return 0;
  }
}

function turnActions(state) {
  const totals = {
    baseAttack: 0, coordination: 0, tracking: 0, weakness: 0, shield: 0,
    usedCommunication: false, usedProtection: false, usedScientific: false,
    usedReconnaissance: false
  };
  const seen = new Set();
  for (const id of state.usedDeploymentIds) {
    if (seen.has(id)) return null;
    seen.add(id);
    const deployment = state.deployedSatellites.find((item) => item?.id === id);
    if (!deployment || !isEligible(deployment)) return null;
    const points = actionPoints(deployment);
    switch (deployment.specialization) {
      case "Communication":
        totals.coordination += points;
        totals.usedCommunication = true;
        break;
      case "Reconnaissance":
        totals.tracking += points;
        totals.usedReconnaissance = true;
        break;
      case "Scientific":
        totals.weakness += points;
        totals.usedScientific = true;
        break;
      case "Protection":
        totals.shield += points;
        totals.usedProtection = true;
        break;
      case "Attack": totals.baseAttack += points; break;
    }
  }
  return totals;
}

export function calculateEffectiveAttack(threatType, preThreatAttack, revealed, scientificUsed) {
  if (!CAMPAIGN_THREAT_TYPES.includes(threatType) ||
      !Number.isSafeInteger(preThreatAttack) || preThreatAttack < 0 ||
      typeof revealed !== "boolean" || typeof scientificUsed !== "boolean") {
    throw new TypeError("Choose a threat and a valid attack amount");
  }
  if ((threatType === "Alien Probe" && !revealed) ||
      (threatType === "Solar Storm" && !scientificUsed)) {
    return Math.floor(preThreatAttack / 2);
  }
  if (threatType === "Alien Mothership" && !scientificUsed) {
    return Math.max(0, preThreatAttack - 10);
  }
  return preThreatAttack;
}

export function endTurn(state) {
  const error = combatStateError(state);
  if (error) return rejectAction(state, error);
  if (!Number.isSafeInteger(state.level) || state.level < 1 ||
      !Number.isSafeInteger(state.lastRewardedLevel) ||
      state.lastRewardedLevel !== state.level - 1 ||
      !Number.isSafeInteger(state.credits) || state.credits < 0) {
    return rejectAction(state, "Campaign progression is invalid");
  }
  let expected;
  try {
    expected = calculateThreatForLevel(state.level);
  } catch {
    return rejectAction(state, "Campaign level is invalid");
  }
  const threat = state.activeThreat;
  if (threat.type !== expected.type || threat.resistance !== expected.resistance ||
      threat.incomingDamage !== expected.incomingDamage || threat.reward !== expected.reward ||
      !Number.isSafeInteger(threat.remainingResistance) || threat.remainingResistance < 1 ||
      threat.remainingResistance > threat.resistance || typeof threat.revealed !== "boolean") {
    return rejectAction(state, "Active threat is invalid");
  }
  const actions = turnActions(state);
  if (!actions || (actions.usedReconnaissance && !threat.revealed)) {
    return rejectAction(state, "Campaign actions are invalid");
  }

  const coordinationBonus = Math.min(15, actions.coordination);
  const trackingBonus = Math.min(10, actions.tracking);
  const weaknessBonus = Math.min(15, actions.weakness);
  const preThreatAttack = actions.baseAttack === 0 ? 0 :
    actions.baseAttack + coordinationBonus + trackingBonus + weaknessBonus;
  const effectiveAttack = calculateEffectiveAttack(
    threat.type, preThreatAttack, threat.revealed, actions.usedScientific
  );
  const remainingResistance = Math.max(0, threat.remainingResistance - effectiveAttack);
  const summary = {
    kind: "turn", turn: state.turnNumber, threatType: threat.type,
    previousResistance: threat.remainingResistance, remainingResistance,
    baseAttack: actions.baseAttack, coordinationBonus, trackingBonus, weaknessBonus,
    preThreatAttack, effectiveAttack,
    baseIncomingDamage: null, incomingModifier: 0, adjustedIncomingDamage: null,
    shield: actions.shield, earthDamage: 0, earthHealth: state.earthHealth,
    rewardGranted: 0, outcome: "ongoing"
  };

  if (remainingResistance === 0) {
    if (!Number.isSafeInteger(state.credits + threat.reward) ||
        !Number.isSafeInteger(state.level + 1)) {
      return rejectAction(state, "Campaign reward or level is too large");
    }
    summary.rewardGranted = threat.reward;
    summary.outcome = "victory";
    return {
      ok: true,
      state: {
        ...state,
        credits: state.credits + threat.reward,
        level: state.level + 1,
        lastRewardedLevel: state.level,
        phase: "between-battles",
        activeThreat: null,
        turnNumber: 0,
        usedDeploymentIds: [],
        combatHistory: addHistory(state.combatHistory, summary)
      },
      summary,
      reason: null
    };
  }

  const incomingModifier =
    (threat.type === "Raider Ship" && !actions.usedProtection) ||
    (threat.type === "Alien Swarm" && !actions.usedCommunication) ? 5 : 0;
  const adjustedIncomingDamage = threat.incomingDamage + incomingModifier;
  const earthDamage = Math.max(0, adjustedIncomingDamage - actions.shield);
  const earthHealth = Math.max(0, state.earthHealth - earthDamage);
  summary.baseIncomingDamage = threat.incomingDamage;
  summary.incomingModifier = incomingModifier;
  summary.adjustedIncomingDamage = adjustedIncomingDamage;
  summary.earthDamage = earthDamage;
  summary.earthHealth = earthHealth;
  summary.outcome = earthHealth === 0 ? "defeat" : "ongoing";
  return {
    ok: true,
    state: {
      ...state,
      phase: earthHealth === 0 ? "defeated" : "combat",
      earthHealth,
      activeThreat: { ...threat, remainingResistance },
      turnNumber: earthHealth === 0 ? state.turnNumber : state.turnNumber + 1,
      usedDeploymentIds: earthHealth === 0 ? state.usedDeploymentIds : [],
      combatHistory: addHistory(state.combatHistory, summary)
    },
    summary,
    reason: null
  };
}
