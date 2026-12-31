import assert from "node:assert/strict";
import test from "node:test";
import {
  TRIANGLE_ROTATIONS,
  calculateSatellite,
  countComponents,
  validateGridDesign,
  placeComponent,
  moveComponent,
  removeComponent,
  rotateTriangle
} from "../simulation.js";

const cell = (row, column) => ({ row, column });
const part = (type, row, column, rotation) => ({
  type, row, column, ...(rotation === undefined ? {} : { rotation })
});

function expectRejected(result, original, reason) {
  assert.equal(result.ok, false);
  assert.strictEqual(result.components, original);
  assert.match(result.reason, reason);
}

test("structural modules count separately and add only their specified weight", () => {
  const design = [
    part("square-hull", 2, 3), part("square-hull", 1, 3),
    part("triangular-hull", 2, 4, 270), part("triangular-hull", 1, 4, 90)
  ];
  const counts = countComponents(design);
  const result = calculateSatellite(design);
  assert.equal(counts["square-hull"], 2);
  assert.equal(counts["triangular-hull"], 2);
  assert.equal(result.totalWeight, 160);
  assert.equal(result.propulsionCapacity, 0);
  assert.equal(result.energyProduction, 0);
  assert.equal(result.energyConsumption, 2);
  assert.equal(result.storedEnergyCapacity, 0);
  assert.equal(result.operational, false);
});

test("both hull shapes place beside the core or another connected module", () => {
  const first = placeComponent([], part("square-hull", 2, 3));
  assert.equal(first.ok, true);
  const second = placeComponent(first.components, part("triangular-hull", 1, 3));
  assert.equal(second.ok, true);
  assert.deepEqual(second.components[1], part("triangular-hull", 1, 3, 0));
  assert.equal(validateGridDesign(second.components).valid, true);

  const reversed = placeComponent([], part("triangular-hull", 3, 2, 90));
  assert.equal(reversed.ok, true);
  assert.equal(placeComponent(reversed.components, part("square-hull", 3, 1)).ok, true);
});

test("hull placement uses the existing bounds, core, occupancy, and connection rules", () => {
  const design = [part("square-hull", 2, 3)];
  const before = structuredClone(design);
  for (const [candidate, reason] of [
    [part("triangular-hull", -1, 3), /inside the 8x8 grid/],
    [part("square-hull", 8, 3), /inside the 8x8 grid/],
    [part("triangular-hull", 3, 3), /core cell/],
    [part("square-hull", 2, 3), /already occupied/],
    [part("triangular-hull", 1, 4), /connect horizontally or vertically/]
  ]) {
    expectRejected(placeComponent(design, candidate), design, reason);
  }
  assert.deepEqual(design, before);
});

test("hull bridges cannot be moved or removed when they disconnect another part", () => {
  const design = [part("square-hull", 2, 3), part("camera", 1, 3)];
  const before = structuredClone(design);
  expectRejected(moveComponent(design, cell(2, 3), cell(3, 2)), design, /disconnected/);
  expectRejected(removeComponent(design, cell(2, 3)), design, /disconnected/);
  assert.deepEqual(design, before);

  const triangleBridge = [part("triangular-hull", 2, 3, 180), part("camera", 1, 3)];
  expectRejected(removeComponent(triangleBridge, cell(2, 3)), triangleBridge, /disconnected/);
});

test("moving and removing a triangle keeps or discards its orientation as appropriate", () => {
  const design = [part("triangular-hull", 2, 3, 270), part("square-hull", 3, 5)];
  const before = structuredClone(design);
  const moved = moveComponent(design, cell(2, 3), cell(2, 4));
  assert.equal(moved.ok, true);
  assert.deepEqual(moved.components[0], part("triangular-hull", 2, 4, 270));
  assert.deepEqual(design, before);
  const removed = removeComponent(moved.components, cell(2, 4));
  assert.equal(removed.ok, true);
  assert.equal(removed.components.some((item) => item.type === "triangular-hull"), false);
});

test("triangle rotation visits four orientations and wraps without changing calculations", () => {
  assert.deepEqual(TRIANGLE_ROTATIONS, [0, 90, 180, 270]);
  let design = placeComponent([], part("triangular-hull", 2, 3)).components;
  assert.equal(design[0].rotation, 0);
  const beforeTotals = calculateSatellite(design);
  for (const expected of [90, 180, 270, 0]) {
    const previous = design;
    const result = rotateTriangle(design, cell(2, 3));
    assert.equal(result.ok, true);
    assert.equal(result.components[0].rotation, expected);
    assert.notStrictEqual(result.components, previous);
    assert.equal(previous[0].rotation, expected === 0 ? 270 : expected - 90);
    assert.deepEqual(calculateSatellite(result.components), beforeTotals);
    assert.equal(validateGridDesign(result.components).valid, true);
    design = result.components;
  }
});

test("rotation changes appearance only, even when a triangle is a bridge", () => {
  const design = [part("triangular-hull", 2, 3, 0), part("camera", 1, 3)];
  const result = rotateTriangle(design, cell(2, 3), 270);
  assert.equal(result.ok, true);
  assert.equal(result.components[0].rotation, 270);
  assert.equal(validateGridDesign(result.components).valid, true);
  assert.deepEqual(calculateSatellite(result.components), calculateSatellite(design));
});

test("older triangles without rotation behave as 0 degrees", () => {
  const oldDesign = [part("triangular-hull", 2, 3)];
  assert.equal(validateGridDesign(oldDesign).valid, true);
  assert.equal(rotateTriangle(oldDesign, cell(2, 3)).components[0].rotation, 90);
  const moved = moveComponent(oldDesign, cell(2, 3), cell(3, 2));
  assert.equal(moved.ok, true);
  assert.equal(moved.components[0].rotation, 0);
});

test("invalid triangle angles and rotation targets are rejected without changes", () => {
  const design = [
    part("triangular-hull", 2, 3, 90),
    part("square-hull", 1, 3),
    part("solar-panel", 2, 4)
  ];
  const before = structuredClone(design);
  for (const angle of [-90, 45, 360, "90", null]) {
    expectRejected(rotateTriangle(design, cell(2, 3), angle), design, /0, 90, 180, or 270/);
  }
  expectRejected(rotateTriangle(design, cell(-1, 3)), design, /inside the 8x8 grid/);
  expectRejected(rotateTriangle(design, cell(3, 3)), design, /core cannot be rotated/);
  expectRejected(rotateTriangle(design, cell(0, 0)), design, /No component/);
  expectRejected(rotateTriangle(design, cell(1, 3)), design, /Only triangular hull/);
  expectRejected(rotateTriangle(design, cell(2, 4)), design, /Only triangular hull/);
  assert.deepEqual(design, before);
});

test("invalid placement rotation and malformed saved rotation are rejected", () => {
  const empty = [];
  expectRejected(placeComponent(empty, part("triangular-hull", 2, 3, 45)), empty, /0, 90, 180, or 270/);
  const oldDesign = [part("triangular-hull", 2, 3, 45)];
  assert.match(validateGridDesign(oldDesign).reason, /invalid triangle rotation/);
  expectRejected(moveComponent(oldDesign, cell(2, 3), cell(2, 4)), oldDesign, /invalid triangle rotation/);
  expectRejected(removeComponent(oldDesign, cell(2, 3)), oldDesign, /invalid triangle rotation/);
  expectRejected(rotateTriangle(oldDesign, cell(2, 3)), oldDesign, /invalid triangle rotation/);
});
