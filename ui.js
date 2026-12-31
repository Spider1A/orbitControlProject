import {
  GRID_SIZE,
  isCoreCell,
  calculateSatellite,
  placeComponent,
  moveComponent,
  removeComponent
} from "./simulation.js";

const grid = document.querySelector("#construction-grid");
const palette = document.querySelector("#component-selection");
const message = document.querySelector("#builder-message");
const removeButton = document.querySelector("#remove-selected");
const clearButton = document.querySelector("#clear-selection");

const componentNames = {
  "solar-panel": "Solar panel",
  thruster: "Thruster",
  battery: "Battery",
  antenna: "Antenna",
  camera: "Camera"
};

let components = [];
let selectedType = null;
let selectedCell = null;
let dragSource = null;
let dragTarget = null;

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
  return body;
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
        cell.dataset.facing = facingFromCore(row, column);
        addConnectors(cell, row, column);
        cell.append(makeIcon(part.type));
        cell.draggable = true;
        label = componentNames[part.type];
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

function useAction(result, successMessage, focusPosition = null) {
  if (!result.ok) {
    showMessage(result.reason, true);
    return;
  }
  components = result.components;
  selectedCell = null;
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
showMessage("Choose a component to start building.");
