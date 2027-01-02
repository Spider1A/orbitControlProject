import {
  GRID_SIZE,
  isCoreCell,
  calculateSatellite,
  calculateMissionReadiness,
  calculateFleetCapabilities,
  createDefenseState,
  scanForThreat,
  respondToThreat,
  mixColors,
  validateLogoFile,
  placeComponent,
  moveComponent,
  removeComponent,
  rotateTriangle
} from "./simulation.js";
import {
  loadSatellites,
  saveSatellite,
  deleteSatellite,
  validateLogoData
} from "./storage.js";
import {
  CONSTRUCTION_PRICES, calculateConstructionCost, calculateRepairCost, deploySatellite,
  endTurn, repairEarth, selectDeployedSatellite, startBattle, useSatelliteAction
} from "./campaign.js";
import { loadCampaignState, resetCampaignState, saveCampaignState } from "./campaign-storage.js";

const grid = document.querySelector("#construction-grid");
const palette = document.querySelector("#component-selection");
const message = document.querySelector("#builder-message");
const removeButton = document.querySelector("#remove-selected");
const rotateButton = document.querySelector("#rotate-selected");
const orientationOutput = document.querySelector("#triangle-orientation");
const clearButton = document.querySelector("#clear-selection");
const firstColor = document.querySelector("#first-color");
const secondColor = document.querySelector("#second-color");
const colorMix = document.querySelector("#color-mix");
const colorMixValue = document.querySelector("#color-mix-value");
const mixedColorValue = document.querySelector("#mixed-color-value");
const mixedColorSwatch = document.querySelector("#mixed-color-swatch");
const logoUpload = document.querySelector("#logo-upload");
const logoPreview = document.querySelector("#logo-preview");
const removeLogoButton = document.querySelector("#remove-logo");
const logoMessage = document.querySelector("#logo-message");
const nameInput = document.querySelector("#satellite-name");
const specializationInput = document.querySelector("#satellite-specialization");
const saveButton = document.querySelector("#save-satellite");
const newButton = document.querySelector("#new-satellite");
const storageMessage = document.querySelector("#storage-message");
const savedList = document.querySelector("#satellite-list");
const savedEmptyMessage = document.querySelector("#saved-empty-message");
const orbitalMarkers = document.querySelector("#orbital-markers");
const orbitalList = document.querySelector("#orbital-satellite-list");
const orbitalEmptyMessage = document.querySelector("#orbital-empty-message");
const markerTemplate = document.querySelector("#satellite-marker-template");
const infoEmptyMessage = document.querySelector("#satellite-info-empty");
const infoDetails = document.querySelector("#satellite-info-details");
const infoPreview = document.querySelector("#selected-satellite-preview");
const scanButton = document.querySelector("#scan-threats");
const respondButton = document.querySelector("#respond-threat");
const threatStatus = document.querySelector("#threat-status");
const responseComparison = document.querySelector("#response-comparison");
const responseResult = document.querySelector("#response-result");
const campaignMessage = document.querySelector("#campaign-message");
const campaignFleetList = document.querySelector("#campaign-fleet-list");
const campaignDesignList = document.querySelector("#campaign-design-list");
const campaignVisuals = document.querySelector("#campaign-battlefield-satellites");
const campaignHistory = document.querySelector("#campaign-history");
const repairAmount = document.querySelector("#campaign-repair-amount");
const confirmationDialog = document.querySelector("#confirmation-dialog");
const confirmationCancel = document.querySelector("#confirmation-cancel");
const confirmationConfirm = document.querySelector("#confirmation-confirm");

function confirmAction(title, details, confirmLabel) {
  if (confirmationDialog.open || typeof confirmationDialog.showModal !== "function") {
    return Promise.resolve(false);
  }
  const previousFocus = document.activeElement;
  document.querySelector("#confirmation-title").textContent = title;
  document.querySelector("#confirmation-details").textContent = details;
  confirmationConfirm.textContent = confirmLabel;
  confirmationDialog.returnValue = "";

  return new Promise((resolve) => {
    const finish = () => {
      confirmationDialog.removeEventListener("close", finish);
      if (previousFocus?.isConnected) previousFocus.focus();
      resolve(confirmationDialog.returnValue === "confirm");
    };
    confirmationDialog.addEventListener("close", finish);
    try {
      confirmationDialog.showModal();
      confirmationCancel.focus();
    } catch {
      confirmationDialog.removeEventListener("close", finish);
      if (previousFocus?.isConnected) previousFocus.focus();
      resolve(false);
    }
  });
}

confirmationCancel.addEventListener("click", () => confirmationDialog.close("cancel"));
confirmationConfirm.addEventListener("click", () => confirmationDialog.close("confirm"));
confirmationDialog.addEventListener("cancel", (event) => {
  event.preventDefault();
  confirmationDialog.close("cancel");
});

const componentNames = {
  "solar-panel": "Solar panel",
  thruster: "Thruster",
  battery: "Battery",
  antenna: "Antenna",
  camera: "Camera",
  "square-hull": "Square Hull",
  "triangular-hull": "Triangular Hull"
};
const missionPluralNames = {
  antenna: "antennas",
  camera: "cameras",
  battery: "batteries",
  thruster: "thrusters"
};

function missingMissionText(item) {
  const name = item.missing === 1 ? componentNames[item.type].toLowerCase() : missionPluralNames[item.type];
  return `Add ${item.missing} ${name} (${item.installed} of ${item.required} installed).`;
}

let components = [];
let selectedType = null;
let selectedCell = null;
let dragSource = null;
let dragTarget = null;
let logoDataUrl = null;
let logoRequestId = 0;
let logoImportPending = false;
let satellites = [];
let editingId = null;
let selectedSatelliteId = null;
let defenseState = createDefenseState();
let campaignState = null;
let selectedDeploymentId = null;
let browserStorage;
try {
  browserStorage = window.localStorage;
} catch {
  browserStorage = null;
}

function componentAt(row, column) {
  return components.find((part) => part.row === row && part.column === column);
}

function showMessage(text, isError = false) {
  message.textContent = text;
  message.classList.toggle("is-error", isError);
}

function makeIcon(type) {
  const icon = document.createElement("span");
  icon.className = `component-icon component-icon--${type}`;
  icon.setAttribute("aria-hidden", "true");
  return icon;
}

function makeLogoImage(className, alt, source) {
  const image = document.createElement("img");
  image.className = className;
  image.src = source;
  image.alt = alt;
  return image;
}

function makeSatelliteBody(logo = logoDataUrl) {
  const body = document.createElement("div");
  body.className = "satellite-body";
  body.setAttribute("aria-hidden", "true");
  for (const name of [
    "body-panel body-panel--left",
    "body-panel body-panel--right",
    "body-control",
    "body-screw body-screw--top-left",
    "body-screw body-screw--top-right",
    "body-screw body-screw--bottom-left",
    "body-screw body-screw--bottom-right"
  ]) {
    const detail = document.createElement("span");
    detail.className = name;
    body.append(detail);
  }
  if (logo) body.append(makeLogoImage("body-logo", "", logo));
  return body;
}

function renderLogo() {
  logoPreview.replaceChildren();
  if (logoDataUrl) logoPreview.append(makeLogoImage("logo-preview-image", "Selected satellite logo", logoDataUrl));
  removeLogoButton.disabled = !logoDataUrl;
  const body = grid.querySelector(".satellite-body");
  if (body) {
    body.querySelector(".body-logo")?.remove();
    if (logoDataUrl) body.append(makeLogoImage("body-logo", "", logoDataUrl));
  }
}

function showLogoMessage(text, isError = false) {
  logoMessage.textContent = text;
  logoMessage.classList.toggle("is-error", isError);
}

function addConnectors(cell, row, column, parts = components) {
  const neighbors = [
    { direction: "north", row: row - 1, column },
    { direction: "east", row, column: column + 1 },
    { direction: "south", row: row + 1, column },
    { direction: "west", row, column: column - 1 }
  ];
  for (const neighbor of neighbors) {
    if (isCoreCell(neighbor.row, neighbor.column) ||
        parts.some((part) => part.row === neighbor.row && part.column === neighbor.column)) {
      const connector = document.createElement("span");
      connector.className = `connector connector--${neighbor.direction}`;
      connector.setAttribute("aria-hidden", "true");
      cell.append(connector);
    }
  }
}

function facingFromCore(row, column) {
  const vertical = row - 3.5;
  const horizontal = column - 3.5;
  if (Math.abs(vertical) >= Math.abs(horizontal)) {
    return vertical < 0 ? "north" : "south";
  }
  return horizontal < 0 ? "west" : "east";
}

function updateSelection() {
  for (const button of palette.querySelectorAll("button[data-component]")) {
    button.setAttribute("aria-pressed", String(button.dataset.component === selectedType));
  }
  for (const cell of grid.querySelectorAll(".grid-cell")) {
    const selected = selectedCell?.row === Number(cell.dataset.row) &&
      selectedCell?.column === Number(cell.dataset.column);
    cell.classList.toggle("is-selected", Boolean(selected));
    cell.setAttribute("aria-selected", String(Boolean(selected)));
  }
  removeButton.disabled = selectedCell === null;
  const selectedPart = selectedCell && componentAt(selectedCell.row, selectedCell.column);
  const triangle = selectedPart?.type === "triangular-hull" ? selectedPart : null;
  rotateButton.disabled = !triangle;
  orientationOutput.textContent = triangle ? `${triangle.rotation ?? 0}°` : "—";
}

function renderGrid() {
  const rows = document.createDocumentFragment();
  for (let row = 0; row < GRID_SIZE; row += 1) {
    const rowElement = document.createElement("div");
    rowElement.className = "grid-row";
    rowElement.setAttribute("role", "row");

    for (let column = 0; column < GRID_SIZE; column += 1) {
      const cell = document.createElement("button");
      const part = componentAt(row, column);
      const core = isCoreCell(row, column);
      cell.type = "button";
      cell.className = "grid-cell";
      cell.dataset.row = String(row);
      cell.dataset.column = String(column);
      cell.setAttribute("role", "gridcell");

      let label = "Empty cell";
      if (core) {
        cell.classList.add("is-core");
        label = "Satellite core";
      } else if (part) {
        cell.classList.add("is-occupied");
        if (part.type === "square-hull" || part.type === "triangular-hull") {
          cell.classList.add("is-hull");
        }
        if (part.type === "triangular-hull") {
          cell.dataset.rotation = String(part.rotation ?? 0);
        }
        cell.dataset.facing = facingFromCore(row, column);
        addConnectors(cell, row, column);
        cell.append(makeIcon(part.type));
        cell.draggable = true;
        label = componentNames[part.type];
        if (part.type === "triangular-hull") label += `, ${part.rotation ?? 0} degrees`;
      }
      cell.setAttribute("aria-label", `${label}, row ${row + 1}, column ${column + 1}`);
      rowElement.append(cell);
    }
    rows.append(rowElement);
  }
  grid.replaceChildren(rows);
  grid.append(makeSatelliteBody());
  updateSelection();
}

function renderResults() {
  const result = calculateSatellite(components);
  const mission = calculateMissionReadiness(components, specializationInput.value);
  document.querySelector("#total-weight").textContent = `${result.totalWeight} kg`;
  document.querySelector("#propulsion-capacity").textContent = `${result.propulsionCapacity} kg`;
  document.querySelector("#energy-production").textContent = `${result.energyProduction} points`;
  document.querySelector("#energy-consumption").textContent = `${result.energyConsumption} points`;
  document.querySelector("#stored-energy").textContent = `${result.storedEnergyCapacity} points`;
  document.querySelector("#construction-cost").textContent = `${calculateConstructionCost(components)} credits`;
  const status = document.querySelector("#operational-status");
  status.textContent = result.operational ? "Operational" : "Not operational";
  status.dataset.state = result.operational ? "operational" : "not-operational";
  const missionStatus = document.querySelector("#mission-readiness");
  missionStatus.textContent = mission.missionReady ? "Mission-ready" : "Not mission-ready";
  missionStatus.dataset.state = mission.missionReady ? "ready" : "not-ready";

  const countList = document.querySelector("#component-counts");
  countList.replaceChildren();
  const coreCount = document.createElement("li");
  coreCount.textContent = `Core: ${result.counts.core}`;
  countList.append(coreCount);
  for (const [type, name] of Object.entries(componentNames)) {
    const item = document.createElement("li");
    item.textContent = `${name}: ${result.counts[type]}`;
    countList.append(item);
  }

  const reasons = document.querySelector("#status-reasons");
  reasons.replaceChildren();
  for (const reason of result.failureReasons) {
    const item = document.createElement("li");
    item.textContent = reason;
    reasons.append(item);
  }
  const missionReasons = document.querySelector("#mission-reasons");
  missionReasons.replaceChildren();
  for (const missing of mission.missingComponents) {
    const item = document.createElement("li");
    item.textContent = missingMissionText(missing);
    missionReasons.append(item);
  }
}

specializationInput.addEventListener("change", renderResults);

function focusCell(row, column) {
  grid.querySelector(`[data-row="${row}"][data-column="${column}"]`)?.focus();
}

function useAction(result, successMessage, focusPosition = null, keepSelection = false) {
  if (!result.ok) {
    showMessage(result.reason, true);
    return;
  }
  components = result.components;
  selectedCell = keepSelection ? focusPosition : null;
  renderGrid();
  renderResults();
  showMessage(successMessage);
  if (focusPosition) focusCell(focusPosition.row, focusPosition.column);
}

function gridCellFromEvent(event) {
  const cell = event.target.closest(".grid-cell");
  return cell && grid.contains(cell) ? cell : null;
}

function positionOf(cell) {
  return { row: Number(cell.dataset.row), column: Number(cell.dataset.column) };
}

palette.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-component]");
  if (!button) return;
  selectedType = selectedType === button.dataset.component ? null : button.dataset.component;
  selectedCell = null;
  updateSelection();
  showMessage(selectedType
    ? `${componentNames[selectedType]} selected. Click or tap an empty grid cell to place it.`
    : "Component selection cleared.");
});

grid.addEventListener("click", (event) => {
  const cell = gridCellFromEvent(event);
  if (!cell) return;
  const position = positionOf(cell);
  const part = componentAt(position.row, position.column);

  if (selectedType) {
    useAction(
      placeComponent(components, { type: selectedType, ...position }),
      `${componentNames[selectedType]} placed.`,
      position
    );
  } else if (selectedCell) {
    if (selectedCell.row === position.row && selectedCell.column === position.column) {
      selectedCell = null;
      updateSelection();
      showMessage("Component selection cleared.");
    } else if (part) {
      selectedCell = position;
      updateSelection();
      showMessage(`${componentNames[part.type]} selected. Choose an empty cell or remove it.`);
    } else {
      useAction(moveComponent(components, selectedCell, position), "Component moved.", position);
    }
  } else if (part) {
    selectedCell = position;
    updateSelection();
    showMessage(`${componentNames[part.type]} selected. Choose an empty cell or remove it.`);
  } else if (isCoreCell(position.row, position.column)) {
    showMessage("The core cannot be moved or removed.", true);
  } else {
    showMessage("Choose a component before selecting an empty cell.", true);
  }
});

removeButton.addEventListener("click", () => {
  if (!selectedCell) return;
  useAction(removeComponent(components, selectedCell), "Component removed.", selectedCell);
});

rotateButton.addEventListener("click", () => {
  if (!selectedCell) return;
  useAction(rotateTriangle(components, selectedCell), "Triangle rotated 90°.", selectedCell, true);
});

function updateMixedColor() {
  const percentage = Number(colorMix.value);
  const mixedColor = mixColors(firstColor.value, secondColor.value, percentage);
  colorMixValue.textContent = `${percentage}%`;
  mixedColorValue.textContent = mixedColor;
  mixedColorSwatch.style.backgroundColor = mixedColor;
  grid.style.setProperty("--hull-color", mixedColor);
}

for (const input of [firstColor, secondColor, colorMix]) {
  input.addEventListener("input", updateMixedColor);
}

logoUpload.addEventListener("change", () => {
  const file = logoUpload.files?.[0];
  if (!file) return;
  logoUpload.value = "";
  const requestId = ++logoRequestId;
  logoImportPending = false;
  saveButton.disabled = false;
  const validation = validateLogoFile(file);
  if (!validation.valid) {
    showLogoMessage(validation.reason, true);
    return;
  }
  logoImportPending = true;
  saveButton.disabled = true;
  showLogoMessage("Loading logo...");
  const reader = new FileReader();
  reader.onload = () => {
    if (requestId !== logoRequestId) return;
    const data = reader.result;
    const checked = validateLogoData(data);
    if (!checked.valid) {
      logoImportPending = false;
      saveButton.disabled = false;
      showLogoMessage(checked.reason, true);
      return;
    }
    const image = new Image();
    image.onload = () => {
      if (requestId !== logoRequestId) return;
      logoDataUrl = data;
      logoImportPending = false;
      saveButton.disabled = false;
      renderLogo();
      showLogoMessage("Logo added. Select another image to replace it.");
    };
    image.onerror = () => {
      if (requestId !== logoRequestId) return;
      logoImportPending = false;
      saveButton.disabled = false;
      showLogoMessage("The selected file is not a valid image.", true);
    };
    image.src = data;
  };
  reader.onerror = () => {
    if (requestId !== logoRequestId) return;
    logoImportPending = false;
    saveButton.disabled = false;
    showLogoMessage("Could not read the logo image.", true);
  };
  reader.readAsDataURL(file);
});

removeLogoButton.addEventListener("click", () => {
  ++logoRequestId;
  logoDataUrl = null;
  logoImportPending = false;
  saveButton.disabled = false;
  logoUpload.value = "";
  renderLogo();
  showLogoMessage("Logo removed.");
});

function showStorageMessage(text, isError = false) {
  storageMessage.textContent = text;
  storageMessage.classList.toggle("is-error", isError);
}

function makeSavedPreview(satellite) {
  const preview = document.createElement("div");
  preview.className = "saved-preview";
  preview.setAttribute("aria-hidden", "true");
  preview.style.setProperty("--hull-color", mixColors(
    satellite.firstColor, satellite.secondColor, satellite.mixPercentage
  ));
  for (const part of satellite.components) {
    const cell = document.createElement("span");
    cell.className = "saved-preview-cell";
    cell.style.gridRow = String(part.row + 1);
    cell.style.gridColumn = String(part.column + 1);
    if (part.type.endsWith("-hull")) cell.classList.add("is-hull");
    cell.dataset.facing = facingFromCore(part.row, part.column);
    if (part.type === "triangular-hull") cell.dataset.rotation = String(part.rotation ?? 0);
    addConnectors(cell, part.row, part.column, satellite.components);
    cell.append(makeIcon(part.type));
    preview.append(cell);
  }
  preview.append(makeSatelliteBody(satellite.logo));
  return preview;
}

function renderSavedSatellites() {
  savedList.replaceChildren();
  savedEmptyMessage.hidden = satellites.length > 0;
  document.querySelector("#fleet-count").textContent = String(satellites.length);
  document.querySelector("#operational-count").textContent = String(
    satellites.filter((satellite) => calculateSatellite(satellite.components).operational).length
  );

  for (const satellite of satellites) {
    const result = calculateSatellite(satellite.components);
    const mission = calculateMissionReadiness(satellite.components, satellite.specialization);
    const card = document.createElement("article");
    const heading = document.createElement("h3");
    heading.textContent = satellite.name;
    card.append(heading, makeSavedPreview(satellite));

    const details = document.createElement("p");
    details.textContent = `${satellite.specialization} · ${result.operational ? "Operational" : "Not operational"} · ${mission.missionReady ? "Mission-ready" : "Not mission-ready"}\n` +
      `${result.totalWeight} kg · Propulsion ${result.propulsionCapacity} kg\n` +
      `Energy ${result.energyProduction} produced / ${result.energyConsumption} consumed\n` +
      `Construction cost: ${calculateConstructionCost(satellite.components)} credits`;
    card.append(details);

    const actions = document.createElement("div");
    actions.className = "saved-actions";
    for (const [action, label] of [["edit", "Edit"], ["delete", "Delete"]]) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.action = action;
      button.dataset.id = satellite.id;
      button.textContent = `${label} ${satellite.name}`;
      actions.append(button);
    }
    card.append(actions);
    savedList.append(card);
  }
  renderOrbitalDashboard();
  renderDefenseCenter();
  renderCampaign();
}

function renderDefenseCenter() {
  const capabilities = calculateFleetCapabilities(satellites);
  document.querySelector("#reconnaissance-count").textContent = String(capabilities.reconnaissanceCount);
  document.querySelector("#communication-count").textContent = String(capabilities.communicationCount);
  document.querySelector("#scientific-count").textContent = String(capabilities.scientificCount);
  document.querySelector("#base-defense-points").textContent = String(capabilities.baseDefensePoints);
  document.querySelector("#base-attack-points").textContent = String(capabilities.baseAttackPoints);
  document.querySelector("#defense-bonus").textContent = String(capabilities.defenseBonus);
  document.querySelector("#attack-bonus").textContent = String(capabilities.attackBonus);
  document.querySelector("#defense-points").textContent = String(capabilities.defensePoints);
  document.querySelector("#attack-points").textContent = String(capabilities.attackPoints);
  document.querySelector("#scientific-reduction").textContent = String(capabilities.scientificReduction);

  const threat = defenseState.detectedThreat;
  threatStatus.textContent = threat ? `${threat.name} detected.` : "No threat detected.";
  threatStatus.classList.remove("is-error");
  document.querySelector("#threat-name").textContent = threat?.name ?? "—";
  document.querySelector("#threat-impact").textContent = threat ? String(threat.impact) : "—";
  document.querySelector("#threat-durability").textContent = threat ? String(threat.durability) : "—";
  respondButton.disabled = !threat || Boolean(defenseState.response);

  const response = defenseState.response;
  responseComparison.hidden = !response;
  if (response) {
    document.querySelector("#defense-comparison").textContent =
      `${response.baseDefensePoints} base + ${response.defenseBonus} coordination = ${response.defensePoints} / ${threat.impact} (${response.defenseEnough ? "met" : "short"})`;
    document.querySelector("#response-original-durability").textContent = String(response.originalDurability);
    document.querySelector("#response-scientific-reduction").textContent = String(response.scientificReduction);
    document.querySelector("#response-effective-durability").textContent = String(response.effectiveDurability);
    document.querySelector("#attack-comparison").textContent =
      `${response.baseAttackPoints} base + ${response.attackBonus} coordination = ${response.attackPoints} / ${response.effectiveDurability} (${response.attackEnough ? "met" : "short"})`;
    responseResult.textContent = response.success
      ? `Response successful against ${threat.name}.`
      : `Response failed against ${threat.name}. Scan again to try another threat.`;
    responseResult.dataset.state = response.success ? "success" : "failure";
  } else {
    responseResult.textContent = "";
    delete responseResult.dataset.state;
  }
}

scanButton.addEventListener("click", () => {
  const result = scanForThreat(defenseState, satellites);
  if (result.ok) defenseState = result.state;
  renderDefenseCenter();
  if (!result.ok) {
    threatStatus.textContent = result.reason;
    threatStatus.classList.add("is-error");
  }
});

respondButton.addEventListener("click", () => {
  const result = respondToThreat(defenseState, satellites);
  if (result.ok) defenseState = result.state;
  renderDefenseCenter();
  if (!result.ok) {
    responseResult.textContent = result.reason;
    responseResult.dataset.state = "failure";
  }
});

const campaignActionNames = {
  Communication: "Coordinate attacks",
  Reconnaissance: "Detect and track",
  Scientific: "Analyze weakness",
  Protection: "Shield Earth",
  Attack: "Strike threat"
};

function showCampaignMessage(text, isError = false) {
  campaignMessage.textContent = text;
  campaignMessage.classList.toggle("is-error", isError);
}

function campaignButton(label, action, id) {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.action = action;
  button.dataset.id = id;
  button.textContent = label;
  return button;
}

function renderCampaignFleet() {
  campaignFleetList.replaceChildren();
  campaignVisuals.replaceChildren();
  const fleet = campaignState?.deployedSatellites ?? [];
  document.querySelector("#campaign-fleet-empty").hidden = fleet.length > 0;
  if (!fleet.some((item) => item.id === selectedDeploymentId)) selectedDeploymentId = null;

  fleet.forEach((satellite, index) => {
    const used = campaignState.usedDeploymentIds.includes(satellite.id);
    const selected = satellite.id === selectedDeploymentId;
    const status = campaignState.phase === "combat"
      ? used ? "Used this turn" : "Available this turn" : "Standing by";
    const label = `${satellite.name}, ${satellite.specialization}, ${status}`;

    const marker = campaignButton(label, "select", satellite.id);
    marker.className = "campaign-satellite-marker";
    marker.setAttribute("aria-pressed", String(selected));
    marker.textContent = "";
    const accessibleName = document.createElement("span");
    accessibleName.className = "sr-only";
    accessibleName.textContent = label;
    marker.append(accessibleName);
    const ring = Math.floor(index / 10);
    const ringCount = Math.min(10, fleet.length - ring * 10);
    const angle = 2 * Math.PI * (index % 10) / ringCount - Math.PI / 2 + ring * 0.18;
    const radius = ring % 2 === 0 ? 34 : 43;
    marker.style.left = `${50 + radius * Math.cos(angle)}%`;
    marker.style.top = `${50 + radius * Math.sin(angle)}%`;
    const preview = makeSavedPreview(satellite);
    preview.classList.add("campaign-satellite-shape");
    marker.append(preview);
    campaignVisuals.append(marker);

    const item = document.createElement("li");
    const select = campaignButton(label, "select", satellite.id);
    select.setAttribute("aria-pressed", String(selected));
    const listPreview = makeSavedPreview(satellite);
    listPreview.classList.add("campaign-list-shape");
    select.prepend(listPreview);
    item.append(select);
    campaignFleetList.append(item);
  });

  const selected = fleet.find((item) => item.id === selectedDeploymentId);
  const availability = selected && campaignState.phase === "combat"
    ? selectDeployedSatellite(campaignState, selected.id) : null;
  const selection = document.querySelector("#campaign-selection");
  const useButton = document.querySelector("#campaign-use-action");
  if (selected) {
    const role = selected.specialization;
    selection.textContent = `${selected.name}: ${campaignActionNames[role]}. ` +
      (campaignState.phase === "combat"
        ? availability?.available ? "Available this turn." : "Already used this turn."
        : "Actions are available during combat.");
    useButton.textContent = campaignActionNames[role];
    useButton.disabled = !availability?.available;
  } else {
    selection.textContent = "Select a deployed satellite to see its action.";
    useButton.textContent = "Use selected action";
    useButton.disabled = true;
  }
}

function renderCampaignDesigns() {
  campaignDesignList.replaceChildren();
  document.querySelector("#campaign-design-empty").hidden = satellites.length > 0;
  for (const design of satellites) {
    const cost = calculateConstructionCost(design.components);
    const operational = calculateSatellite(design.components).operational;
    const ready = calculateMissionReadiness(design.components, design.specialization).missionReady;
    const canDeploy = campaignState?.phase === "between-battles" &&
      operational && ready && campaignState.credits >= cost;
    const reason = !campaignState ? "Campaign unavailable" :
      !operational ? "Not operational" : !ready ? "Not mission-ready" :
      campaignState?.phase !== "between-battles" ? "Available between battles" :
      campaignState.credits < cost ? "Insufficient credits" : "Ready to deploy";
    const item = document.createElement("li");
    const name = document.createElement("strong");
    name.textContent = design.name;
    const detail = document.createElement("span");
    detail.textContent = `${design.specialization} · ${cost} credits · ${reason}`;
    const button = campaignButton(`Deploy ${design.name} for ${cost} credits`, "deploy", design.id);
    button.disabled = !canDeploy;
    item.append(name, detail, button);
    campaignDesignList.append(item);
  }
}

function renderCampaignHistory() {
  campaignHistory.replaceChildren();
  const events = campaignState?.combatHistory ?? [];
  document.querySelector("#campaign-history-empty").hidden = events.length > 0;
  const groups = [];
  for (const event of events) {
    if (event.kind === "battle-start" || groups.length === 0) groups.push([]);
    groups.at(-1).push(event);
  }
  groups.forEach((group, groupIndex) => {
    const revealed = group.some((event) =>
      event.kind === "action" && event.specialization === "Reconnaissance") ||
      (groupIndex === groups.length - 1 && Boolean(campaignState.activeThreat?.revealed));
    for (const event of group) {
      const item = document.createElement("li");
      if (event.kind === "battle-start") {
        item.textContent = `Level ${event.level}: ${revealed ? event.threatType : "Unidentified contact"} appeared.`;
      } else if (event.kind === "action") {
        const name = campaignState.deployedSatellites.find((sat) =>
          sat.id === event.deploymentId)?.name ?? "Satellite";
        item.textContent = `Turn ${event.turn}: ${name} used ${campaignActionNames[event.specialization]}.`;
      } else {
        const result = event.outcome === "victory"
          ? ` Victory! +${event.rewardGranted} credits; next level unlocked.`
          : event.outcome === "defeat" ? " Earth has fallen." : "";
        item.textContent = revealed
          ? `Turn ${event.turn}: ${event.threatType} took ${event.effectiveAttack} damage; ` +
            `${event.remainingResistance} resistance left. Earth lost ${event.earthDamage} HP.` + result
          : `Turn ${event.turn}: Earth lost ${event.earthDamage} HP.` + result;
      }
      campaignHistory.append(item);
    }
  });
}

function renderRepairPrice() {
  const amount = repairAmount.valueAsNumber;
  const valid = Number.isSafeInteger(amount) && amount >= 1;
  const cost = valid ? calculateRepairCost(amount) : 0;
  document.querySelector("#campaign-repair-price").textContent = valid
    ? `Cost: ${cost} credits` +
      (campaignState?.phase === "between-battles" && campaignState.credits < cost
        ? " · Insufficient credits" : "")
    : "Enter a whole number of health points.";
  document.querySelector("#campaign-repair").disabled = !valid ||
    campaignState?.phase !== "between-battles" || campaignState.earthHealth === 100 ||
    amount > 100 - campaignState.earthHealth ||
    campaignState.credits < cost;
}

function renderCampaign() {
  const state = campaignState;
  document.querySelector("#resource-level").textContent = state ? String(state.level) : "—";
  document.querySelector("#resource-credits").textContent = state ? String(state.credits) : "—";
  const resourceHealth = document.querySelector("#resource-earth-health");
  resourceHealth.textContent = state ? `${state.earthHealth} / 100` : "—";
  resourceHealth.dataset.state = state && state.earthHealth <= 25 ? "critical" : "normal";
  document.querySelector("#builder-credits").textContent = state
    ? `${state.credits} credits` : "Unavailable";
  document.querySelector("#campaign-level").textContent = state ? String(state.level) : "—";
  document.querySelector("#campaign-credits").textContent = state ? String(state.credits) : "—";
  document.querySelector("#campaign-phase").textContent = state
    ? { "between-battles": "Between battles", combat: "Combat", defeated: "Defeated" }[state.phase]
    : "Unavailable";
  document.querySelector("#earth-health-text").textContent = state ? `${state.earthHealth} / 100` : "—";
  document.querySelector("#earth-health-bar").value = state?.earthHealth ?? 0;
  const threat = state?.activeThreat;
  const revealed = Boolean(threat?.revealed);
  const last = state?.combatHistory.at(-1);
  document.querySelector("#campaign-threat-status").textContent = !state
    ? "Campaign data is unavailable. Restart after confirming to create a new campaign."
    : state.phase === "defeated"
      ? `Earth has fallen to ${revealed ? threat.type : "an unidentified contact"}. Restart the campaign to play again.`
    : threat ? revealed
      ? `${threat.type} · ${threat.incomingDamage} incoming damage · ${threat.reward} credit reward`
      : "Unidentified contact. Use Reconnaissance to reveal its details."
    : last?.kind === "turn" && last.outcome === "victory"
      ? `Victory! Level ${state.level} unlocked. Earth health carries forward.`
      : "No active threat. Deploy an Attack satellite, then start a battle.";
  document.querySelector("#campaign-turn").textContent = state?.activeThreat
    ? `Turn ${state.turnNumber}` : "";
  document.querySelector("#campaign-resistance").hidden = !revealed;
  document.querySelector("#enemy-resistance-text").textContent = revealed
    ? `${threat.remainingResistance} / ${threat.resistance}` : "";
  document.querySelector("#enemy-resistance-bar").max = threat?.resistance ?? 1;
  document.querySelector("#enemy-resistance-bar").value = revealed ? threat.remainingResistance : 0;
  document.querySelector("#campaign-threat-marker").hidden = !threat;
  document.querySelector("#campaign-start").disabled = state?.phase !== "between-battles" ||
    !state.deployedSatellites.some((item) => item.specialization === "Attack");
  document.querySelector("#campaign-end-turn").disabled = state?.phase !== "combat";
  repairAmount.max = String(state ? 100 - state.earthHealth : 100);
  renderCampaignFleet();
  renderCampaignDesigns();
  renderCampaignHistory();
  renderRepairPrice();
}

function saveCampaignAction(result, successText) {
  if (!result.ok) {
    showCampaignMessage(result.reason, true);
    return;
  }
  const saved = saveCampaignState(browserStorage, campaignState, result.state);
  campaignState = saved.state;
  renderCampaign();
  showCampaignMessage(saved.ok ? successText : saved.reason, !saved.ok);
}

document.querySelector("#show-manual-mode").addEventListener("click", () => {
  document.querySelector("#manual-defense-mode").hidden = false;
  document.querySelector("#campaign-mode").hidden = true;
  document.querySelector("#show-manual-mode").setAttribute("aria-pressed", "true");
  document.querySelector("#show-campaign-mode").setAttribute("aria-pressed", "false");
});

document.querySelector("#show-campaign-mode").addEventListener("click", () => {
  document.querySelector("#manual-defense-mode").hidden = true;
  document.querySelector("#campaign-mode").hidden = false;
  document.querySelector("#show-manual-mode").setAttribute("aria-pressed", "false");
  document.querySelector("#show-campaign-mode").setAttribute("aria-pressed", "true");
});

campaignDesignList.addEventListener("click", (event) => {
  const button = event.target.closest('button[data-action="deploy"]');
  if (!button || !campaignState) return;
  const design = satellites.find((item) => item.id === button.dataset.id);
  if (design) saveCampaignAction(deploySatellite(campaignState, design), `${design.name} deployed.`);
});

function selectCampaignSatellite(event) {
  const button = event.target.closest('button[data-action="select"]');
  if (!button || !campaignState) return;
  const inBattlefield = campaignVisuals.contains(button);
  const satellite = campaignState.deployedSatellites.find((item) => item.id === button.dataset.id);
  if (!satellite) return showCampaignMessage("Deployed satellite was not found", true);
  selectedDeploymentId = button.dataset.id;
  renderCampaignFleet();
  const list = inBattlefield ? campaignVisuals : campaignFleetList;
  [...list.querySelectorAll('button[data-action="select"]')]
    .find((item) => item.dataset.id === selectedDeploymentId)?.focus();
  showCampaignMessage(`${satellite.name} selected.`);
}

campaignFleetList.addEventListener("click", selectCampaignSatellite);
campaignVisuals.addEventListener("click", selectCampaignSatellite);
document.querySelector("#campaign-use-action").addEventListener("click", () => {
  if (!campaignState || !selectedDeploymentId) return;
  const chosen = campaignState.deployedSatellites.find((item) => item.id === selectedDeploymentId);
  saveCampaignAction(useSatelliteAction(campaignState, selectedDeploymentId),
    `${chosen?.name ?? "Satellite"} used ${campaignActionNames[chosen?.specialization] ?? "its action"}.`);
});
document.querySelector("#campaign-start").addEventListener("click", () => {
  if (campaignState) saveCampaignAction(startBattle(campaignState), `Level ${campaignState.level} battle started.`);
});
document.querySelector("#campaign-end-turn").addEventListener("click", () => {
  if (!campaignState) return;
  const result = endTurn(campaignState);
  const text = result.summary?.outcome === "victory"
    ? `Victory! ${result.summary.rewardGranted} credits awarded. Level ${result.state.level} unlocked.`
    : result.summary?.outcome === "defeat" ? "Earth has fallen. Campaign defeated."
    : `Turn resolved. Earth lost ${result.summary?.earthDamage ?? 0} health.`;
  saveCampaignAction(result, text);
});
repairAmount.addEventListener("input", renderRepairPrice);
document.querySelector("#campaign-repair").addEventListener("click", () => {
  if (!campaignState) return;
  const amount = repairAmount.valueAsNumber;
  const result = repairEarth(campaignState, amount);
  saveCampaignAction(result, `Earth repaired by ${amount} health for ${result.cost} credits.`);
});
document.querySelector("#campaign-restart").addEventListener("click", async () => {
  const confirmed = await confirmAction(
    "Restart the campaign?",
    "This resets credits, level, Earth health, deployed satellites, the active battle, and combat history. Your saved satellite designs and Manual Simulator stay available.",
    "Restart campaign"
  );
  if (!confirmed) return;
  const result = resetCampaignState(browserStorage, campaignState, true);
  if (result.ok) {
    campaignState = result.state;
    selectedDeploymentId = null;
    renderCampaign();
  }
  showCampaignMessage(result.ok ? "Campaign restarted." : result.reason, !result.ok);
});

function selectOrbitalSatellite(id) {
  const satellite = satellites.find((item) => item.id === id);
  selectedSatelliteId = satellite?.id ?? null;
  for (const button of document.querySelectorAll("[data-orbit-id]")) {
    button.setAttribute("aria-pressed", String(button.dataset.orbitId === selectedSatelliteId));
  }
  infoDetails.hidden = !satellite;
  infoPreview.hidden = !satellite;
  infoEmptyMessage.hidden = Boolean(satellite);
  if (!satellite) {
    infoPreview.replaceChildren();
    infoEmptyMessage.textContent = satellites.length
      ? "Select a satellite marker to see its details."
      : "No saved satellites to inspect yet.";
    return;
  }

  const result = calculateSatellite(satellite.components);
  const mission = calculateMissionReadiness(satellite.components, satellite.specialization);
  infoPreview.replaceChildren(makeSavedPreview(satellite));
  document.querySelector("#selected-satellite-name").textContent = satellite.name;
  document.querySelector("#selected-satellite-specialization").textContent = satellite.specialization;
  const status = document.querySelector("#selected-satellite-status");
  status.textContent = result.operational ? "Operational" : "Not operational";
  status.dataset.state = result.operational ? "operational" : "not-operational";
  const missionStatus = document.querySelector("#selected-satellite-mission");
  missionStatus.textContent = mission.missionReady ? "Mission-ready" : "Not mission-ready";
  missionStatus.dataset.state = mission.missionReady ? "ready" : "not-ready";
  document.querySelector("#selected-satellite-weight").textContent = `${result.totalWeight} kg`;
  document.querySelector("#selected-satellite-propulsion").textContent = `${result.propulsionCapacity} kg`;
  document.querySelector("#selected-satellite-energy").textContent =
    `${result.energyProduction} / ${result.energyConsumption} points`;
}

function renderOrbitalDashboard() {
  orbitalMarkers.replaceChildren();
  orbitalList.replaceChildren();
  orbitalEmptyMessage.hidden = satellites.length > 0;
  const orbitSizes = ["58%", "68%", "76%"];

  satellites.forEach((satellite, index) => {
    const result = calculateSatellite(satellite.components);
    const mission = calculateMissionReadiness(satellite.components, satellite.specialization);
    const status = result.operational ? "Operational" : "Not operational";
    const readiness = mission.missionReady ? "Mission-ready" : "Not mission-ready";
    const description = `${satellite.name}, ${satellite.specialization}, ${status}, ${readiness}`;
    const ring = index % orbitSizes.length;
    const placeOnRing = Math.floor(index / orbitSizes.length);
    const countOnRing = Math.ceil((satellites.length - ring) / orbitSizes.length);
    const startAngle = ring * 110 + placeOnRing * 360 / countOnRing;

    const orbit = markerTemplate.content.firstElementChild.cloneNode(true);
    orbit.style.setProperty("--orbit-size", orbitSizes[ring]);
    orbit.style.setProperty("--orbit-start-angle", `${startAngle}deg`);
    orbit.style.setProperty("--orbit-duration", `${95 + ring * 35}s`);
    const marker = orbit.querySelector(".satellite-marker");
    marker.dataset.orbitId = satellite.id;
    marker.dataset.state = result.operational ? "operational" : "not-operational";
    marker.querySelector(".sr-only").textContent = description;
    const shape = makeSavedPreview(satellite);
    shape.classList.add("orbital-shape");
    marker.append(shape);
    orbitalMarkers.append(orbit);

    const listItem = document.createElement("li");
    const listButton = document.createElement("button");
    listButton.type = "button";
    listButton.dataset.orbitId = satellite.id;
    listButton.textContent = description;
    listItem.append(listButton);
    orbitalList.append(listItem);
  });
  selectOrbitalSatellite(selectedSatelliteId);
}

function chooseOrbitalSatellite(event) {
  const button = event.target.closest("button[data-orbit-id]");
  if (button) selectOrbitalSatellite(button.dataset.orbitId);
}

orbitalMarkers.addEventListener("click", chooseOrbitalSatellite);
orbitalList.addEventListener("click", chooseOrbitalSatellite);

function showSatelliteInBuilder(satellite = null) {
  ++logoRequestId;
  logoImportPending = false;
  saveButton.disabled = false;
  editingId = satellite?.id ?? null;
  components = satellite ? satellite.components.map((part) => ({ ...part })) : [];
  nameInput.value = satellite?.name ?? "";
  specializationInput.value = satellite?.specialization ?? "Communication";
  firstColor.value = satellite?.firstColor ?? firstColor.defaultValue;
  secondColor.value = satellite?.secondColor ?? secondColor.defaultValue;
  colorMix.value = String(satellite?.mixPercentage ?? colorMix.defaultValue);
  logoDataUrl = satellite?.logo ?? null;
  logoUpload.value = "";
  selectedType = null;
  selectedCell = null;
  saveButton.textContent = satellite ? "Save changes" : "Save satellite";
  renderGrid();
  renderResults();
  updateMixedColor();
  renderLogo();
  showLogoMessage("");
  showMessage(satellite ? `Editing ${satellite.name}.` : "New satellite ready.");
}

saveButton.addEventListener("click", () => {
  if (logoImportPending) return;
  const draft = {
    name: nameInput.value,
    components,
    firstColor: firstColor.value,
    secondColor: secondColor.value,
    mixPercentage: Number(colorMix.value),
    logo: logoDataUrl,
    specialization: specializationInput.value
  };
  const result = saveSatellite(browserStorage, draft, editingId);
  if (!result.ok) {
    showStorageMessage(result.reason, true);
    return;
  }
  satellites = result.satellites;
  editingId = result.satellite.id;
  saveButton.textContent = "Save changes";
  renderSavedSatellites();
  showStorageMessage(`${result.satellite.name} saved.`);
});

newButton.addEventListener("click", () => {
  showSatelliteInBuilder();
  showStorageMessage("");
  nameInput.focus();
});

savedList.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const satellite = satellites.find((item) => item.id === button.dataset.id);
  if (!satellite) return;
  if (button.dataset.action === "edit") {
    showSatelliteInBuilder(satellite);
    showStorageMessage("");
    window.location.hash = "builder";
    nameInput.focus();
  } else if (button.dataset.action === "delete") {
    const confirmed = await confirmAction(
      `Delete ${satellite.name}?`,
      `This permanently removes the saved design ${satellite.name} from My Satellites and the Orbital Dashboard. Existing deployed campaign copies stay in your fleet.`,
      "Delete satellite"
    );
    if (!confirmed) return;
    const result = deleteSatellite(browserStorage, satellite.id);
    if (!result.ok) {
      showStorageMessage(result.reason, true);
      return;
    }
    satellites = result.satellites;
    if (editingId === satellite.id) showSatelliteInBuilder();
    renderSavedSatellites();
    showStorageMessage(`${satellite.name} deleted.`);
    document.querySelector("#saved-heading").focus();
  }
});

clearButton.addEventListener("click", () => {
  selectedType = null;
  selectedCell = null;
  updateSelection();
  showMessage("Selection cleared.");
});

function startDrag(event, source) {
  dragSource = source;
  event.dataTransfer.effectAllowed = source.kind === "move" ? "move" : "copy";
  event.dataTransfer.setData("text/plain", source.kind);
}

palette.addEventListener("dragstart", (event) => {
  const button = event.target.closest("button[data-component]");
  if (button) startDrag(event, { kind: "new", type: button.dataset.component });
});

grid.addEventListener("dragstart", (event) => {
  const cell = gridCellFromEvent(event);
  if (cell && componentAt(Number(cell.dataset.row), Number(cell.dataset.column))) {
    startDrag(event, { kind: "move", from: positionOf(cell) });
  } else {
    event.preventDefault();
  }
});

grid.addEventListener("dragover", (event) => {
  if (!dragSource) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = dragSource.kind === "move" ? "move" : "copy";
  const cell = gridCellFromEvent(event);
  if (cell !== dragTarget) {
    dragTarget?.classList.remove("is-drop-target");
    dragTarget = cell;
    dragTarget?.classList.add("is-drop-target");
  }
});

grid.addEventListener("drop", (event) => {
  if (!dragSource) return;
  event.preventDefault();
  dragTarget?.classList.remove("is-drop-target");
  dragTarget = null;
  const cell = gridCellFromEvent(event);
  const source = dragSource;
  dragSource = null;
  if (!cell) {
    showMessage("Drop the component on a grid cell.", true);
    return;
  }
  const position = positionOf(cell);
  if (source.kind === "new") {
    useAction(
      placeComponent(components, { type: source.type, ...position }),
      `${componentNames[source.type]} placed.`,
      position
    );
  } else {
    useAction(moveComponent(components, source.from, position), "Component moved.", position);
  }
});

document.addEventListener("drop", (event) => {
  if (!dragSource) return;
  event.preventDefault();
  showMessage("Drop the component on a grid cell.", true);
  dragSource = null;
});

document.addEventListener("dragend", () => {
  dragTarget?.classList.remove("is-drop-target");
  dragTarget = null;
  if (dragSource) showMessage("Drop the component on a grid cell.", true);
  dragSource = null;
});

for (const button of palette.querySelectorAll("button[data-component]")) {
  button.draggable = true;
  button.prepend(makeIcon(button.dataset.component));
  const price = document.createElement("span");
  price.className = "component-price";
  price.textContent = `${CONSTRUCTION_PRICES[button.dataset.component]} credits`;
  button.append(price);
}
document.querySelector("#core-price").textContent = String(CONSTRUCTION_PRICES.core);

renderGrid();
renderResults();
updateMixedColor();
renderLogo();
const loaded = loadSatellites(browserStorage);
if (loaded.ok) {
  satellites = loaded.satellites;
  if (loaded.skipped) showStorageMessage(`Skipped ${loaded.skipped} invalid saved satellite(s).`, true);
} else {
  showStorageMessage(loaded.reason, true);
}
const loadedCampaign = loadCampaignState(browserStorage);
if (loadedCampaign.ok) campaignState = loadedCampaign.state;
renderSavedSatellites();
if (!loadedCampaign.ok) showCampaignMessage(loadedCampaign.reason, true);
showMessage("Choose a component to start building.");
