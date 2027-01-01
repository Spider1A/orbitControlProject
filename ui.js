import {
  GRID_SIZE,
  isCoreCell,
  calculateSatellite,
  mixColors,
  validateLogoFile,
  placeComponent,
  moveComponent,
  removeComponent,
  rotateTriangle
} from "./simulation.js";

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

const componentNames = {
  "solar-panel": "Solar panel",
  thruster: "Thruster",
  battery: "Battery",
  antenna: "Antenna",
  camera: "Camera",
  "square-hull": "Square Hull",
  "triangular-hull": "Triangular Hull"
};

let components = [];
let selectedType = null;
let selectedCell = null;
let dragSource = null;
let dragTarget = null;
let logoUrl = null;
let logoRequestId = 0;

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

function makeLogoImage(className, alt) {
  const image = document.createElement("img");
  image.className = className;
  image.src = logoUrl;
  image.alt = alt;
  return image;
}

function makeSatelliteBody() {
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
  if (logoUrl) body.append(makeLogoImage("body-logo", ""));
  return body;
}

function renderLogo() {
  logoPreview.replaceChildren();
  if (logoUrl) logoPreview.append(makeLogoImage("logo-preview-image", "Selected satellite logo"));
  removeLogoButton.disabled = !logoUrl;
  const body = grid.querySelector(".satellite-body");
  if (body) {
    body.querySelector(".body-logo")?.remove();
    if (logoUrl) body.append(makeLogoImage("body-logo", ""));
  }
}

function showLogoMessage(text, isError = false) {
  logoMessage.textContent = text;
  logoMessage.classList.toggle("is-error", isError);
}

function addConnectors(cell, row, column) {
  const neighbors = [
    { direction: "north", row: row - 1, column },
    { direction: "east", row, column: column + 1 },
    { direction: "south", row: row + 1, column },
    { direction: "west", row, column: column - 1 }
  ];
  for (const neighbor of neighbors) {
    if (isCoreCell(neighbor.row, neighbor.column) || componentAt(neighbor.row, neighbor.column)) {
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
  document.querySelector("#total-weight").textContent = `${result.totalWeight} kg`;
  document.querySelector("#propulsion-capacity").textContent = `${result.propulsionCapacity} kg`;
  document.querySelector("#energy-production").textContent = `${result.energyProduction} points`;
  document.querySelector("#energy-consumption").textContent = `${result.energyConsumption} points`;
  document.querySelector("#stored-energy").textContent = `${result.storedEnergyCapacity} points`;
  const status = document.querySelector("#operational-status");
  status.textContent = result.operational ? "Operational" : "Not operational";
  status.dataset.state = result.operational ? "operational" : "not-operational";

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
}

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
  const validation = validateLogoFile(file);
  if (!validation.valid) {
    showLogoMessage(validation.reason, true);
    return;
  }

  const candidateUrl = URL.createObjectURL(file);
  const image = new Image();
  image.onload = () => {
    if (requestId !== logoRequestId) {
      URL.revokeObjectURL(candidateUrl);
      return;
    }
    const previousUrl = logoUrl;
    logoUrl = candidateUrl;
    renderLogo();
    if (previousUrl) URL.revokeObjectURL(previousUrl);
    showLogoMessage("Logo added. Select another image to replace it.");
  };
  image.onerror = () => {
    URL.revokeObjectURL(candidateUrl);
    if (requestId === logoRequestId) showLogoMessage("The selected file is not a valid image.", true);
  };
  image.src = candidateUrl;
});

removeLogoButton.addEventListener("click", () => {
  ++logoRequestId;
  const previousUrl = logoUrl;
  logoUrl = null;
  logoUpload.value = "";
  renderLogo();
  if (previousUrl) URL.revokeObjectURL(previousUrl);
  showLogoMessage("Logo removed.");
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
}

renderGrid();
renderResults();
updateMixedColor();
showMessage("Choose a component to start building.");
