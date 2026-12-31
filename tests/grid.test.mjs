import assert from "node:assert/strict";
import test from "node:test";
import {
  GRID_SIZE,
  CORE_CELLS,
  isInsideGrid,
  isCoreCell,
  validateGridDesign,
  placeComponent,
  moveComponent,
  removeComponent,
  calculateSatellite
} from "../simulation.js";

const cell = (row, column) => ({ row, column });
const part = (type, row, column) => ({ type, row, column });

function expectRejected(result, original, reason) {
  assert.equal(result.ok, false);
  assert.strictEqual(result.components, original);
  assert.match(result.reason, reason);
}

test("the 8x8 grid has a fixed 2x2 core at rows and columns 3 and 4", () => {
  assert.equal(GRID_SIZE, 8);
  assert.deepEqual(CORE_CELLS, [cell(3, 3), cell(3, 4), cell(4, 3), cell(4, 4)]);
  for (const coreCell of CORE_CELLS) {
    assert.equal(isCoreCell(coreCell.row, coreCell.column), true);
  }
  assert.equal(isCoreCell(2, 3), false);
  assert.equal(isInsideGrid(0, 0), true);
  assert.equal(isInsideGrid(7, 7), true);
  for (const [row, column] of [[-1, 0], [0, -1], [8, 0], [0, 8], [2.5, 3], [3, "4"]]) {
    assert.equal(isInsideGrid(row, column), false);
  }
  assert.deepEqual(validateGridDesign([]), { valid: true, reason: null });
});

test("placing parts connects through horizontal and vertical neighbors and updates calculations", () => {
  const first = placeComponent([], part("solar-panel", 2, 3));
  assert.equal(first.ok, true);
  const second = placeComponent(first.components, part("thruster", 1, 3));
  assert.equal(second.ok, true);
  const third = placeComponent(second.components, part("battery", 1, 4));
  assert.equal(third.ok, true);
  assert.deepEqual(third.components, [
    part("solar-panel", 2, 3), part("thruster", 1, 3), part("battery", 1, 4)
  ]);
  assert.deepEqual(validateGridDesign(third.components), { valid: true, reason: null });
  assert.equal(calculateSatellite(third.components).totalWeight, 147);
});

test("a connected chain can reach the top and right grid boundaries", () => {
  let design = [];
  for (const position of [cell(2, 3), cell(1, 3), cell(0, 3), cell(3, 5), cell(3, 6), cell(3, 7)]) {
    const result = placeComponent(design, { type: "camera", ...position });
    assert.equal(result.ok, true, result.reason);
    design = result.components;
  }
  assert.equal(design.some((item) => item.row === 0 && item.column === 3), true);
  assert.equal(design.some((item) => item.row === 3 && item.column === 7), true);
});

test("placement rejects invalid types, boundaries, core cells, occupied cells, and diagonal contact", () => {
  const design = [part("solar-panel", 2, 3)];
  const before = structuredClone(design);
  const cases = [
    [part("unknown", 1, 3), /valid component type/],
    [part("core", 1, 3), /valid component type/],
    [part("camera", -1, 3), /inside the 8x8 grid/],
    [part("camera", 8, 3), /inside the 8x8 grid/],
    [part("camera", 2.5, 3), /inside the 8x8 grid/],
    [part("camera", 3, 3), /core cell/],
    [part("camera", 2, 3), /already occupied/],
    [part("camera", 0, 0), /connect horizontally or vertically/]
  ];
  for (const [candidate, reason] of cases) {
    expectRejected(placeComponent(design, candidate), design, reason);
  }
  const empty = [];
  expectRejected(placeComponent(empty, part("camera", 2, 2)), empty, /connect horizontally or vertically/);
  assert.deepEqual(design, before);
});

test("a full grid has no free cell, but a corner component can still be removed", () => {
  const full = [];
  for (let row = 0; row < GRID_SIZE; row += 1) {
    for (let column = 0; column < GRID_SIZE; column += 1) {
      if (!isCoreCell(row, column)) full.push(part("camera", row, column));
    }
  }
  assert.equal(full.length, 60);
  assert.equal(validateGridDesign(full).valid, true);
  expectRejected(placeComponent(full, part("antenna", 0, 0)), full, /already occupied/);
  const removed = removeComponent(full, cell(0, 0));
  assert.equal(removed.ok, true);
  assert.equal(removed.components.length, 59);
});

test("moving a leaf to another connected cell preserves the input design", () => {
  const design = [part("thruster", 2, 3), part("battery", 1, 3)];
  const before = structuredClone(design);
  const result = moveComponent(design, cell(1, 3), cell(2, 4));
  assert.equal(result.ok, true);
  assert.deepEqual(result.components, [part("thruster", 2, 3), part("battery", 2, 4)]);
  assert.deepEqual(design, before);
  assert.notStrictEqual(result.components, design);
  assert.equal(validateGridDesign(result.components).valid, true);
});

test("moving a bridge is rejected when it strands another component", () => {
  const design = [part("thruster", 2, 3), part("battery", 1, 3)];
  const before = structuredClone(design);
  expectRejected(moveComponent(design, cell(2, 3), cell(3, 2)), design, /disconnected/);
  expectRejected(moveComponent(design, cell(2, 3), cell(2, 4)), design, /disconnected/);
  assert.deepEqual(design, before);
});

test("movement rejects bad sources and destinations with clear reasons", () => {
  const design = [part("thruster", 2, 3), part("battery", 1, 3)];
  const cases = [
    [cell(-1, 3), cell(3, 2), /inside the 8x8 grid/],
    [cell(2, 3), cell(8, 0), /inside the 8x8 grid/],
    [cell(3, 3), cell(3, 2), /core cannot be moved/],
    [cell(0, 0), cell(3, 2), /No component at the source/],
    [cell(2, 3), cell(2, 3), /different destination/],
    [cell(2, 3), cell(3, 3), /core cell/],
    [cell(2, 3), cell(1, 3), /already occupied/],
    [cell(1, 3), cell(0, 0), /disconnected/]
  ];
  for (const [from, to, reason] of cases) {
    expectRejected(moveComponent(design, from, to), design, reason);
  }
});

test("removing a leaf or final component succeeds; removing a bridge or core fails", () => {
  const design = [part("thruster", 2, 3), part("battery", 1, 3)];
  const before = structuredClone(design);
  expectRejected(removeComponent(design, cell(2, 3)), design, /disconnected/);
  expectRejected(removeComponent(design, cell(3, 3)), design, /core cannot be removed/);
  expectRejected(removeComponent(design, cell(0, 0)), design, /No component/);
  expectRejected(removeComponent(design, cell(8, 0)), design, /inside the 8x8 grid/);

  const leafRemoved = removeComponent(design, cell(1, 3));
  assert.equal(leafRemoved.ok, true);
  assert.deepEqual(leafRemoved.components, [part("thruster", 2, 3)]);
  const lastRemoved = removeComponent(leafRemoved.components, cell(2, 3));
  assert.equal(lastRemoved.ok, true);
  assert.deepEqual(lastRemoved.components, []);
  assert.deepEqual(design, before);
});

test("malformed existing layouts are rejected without changing them", () => {
  const layouts = [
    [null, /array/],
    [[part("core", 2, 3)], /invalid component type/],
    [[part("camera", 8, 0)], /outside the grid/],
    [[part("camera", 3, 3)], /on the core/],
    [[part("camera", 2, 3), part("antenna", 2, 3)], /overlapping/],
    [[part("camera", 0, 0)], /disconnected/]
  ];
  for (const [design, reason] of layouts) {
    assert.match(validateGridDesign(design).reason, reason);
    expectRejected(placeComponent(design, part("battery", 2, 3)), design, reason);
    expectRejected(moveComponent(design, cell(2, 3), cell(3, 2)), design, reason);
    expectRejected(removeComponent(design, cell(2, 3)), design, reason);
  }
});
