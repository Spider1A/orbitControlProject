import assert from "node:assert/strict";
import test from "node:test";
import { mixColors } from "../simulation.js";

test("color mix respects both endpoints and the midpoint", () => {
  assert.equal(mixColors("#FF0000", "#0000FF", 0), "#FF0000");
  assert.equal(mixColors("#FF0000", "#0000FF", 50), "#800080");
  assert.equal(mixColors("#FF0000", "#0000FF", 100), "#0000FF");
});

test("color mix rounds channels and responds to changed colors", () => {
  assert.equal(mixColors("#000000", "#010101", 50), "#010101");
  assert.equal(mixColors("#00FF00", "#0000FF", 50), "#008080");
});

test("color mix rejects invalid colors and percentages", () => {
  for (const [first, second, percentage] of [
    ["red", "#0000FF", 50],
    ["#FF0000", "#0000", 50],
    ["#FF0000", "#0000FF", -1],
    ["#FF0000", "#0000FF", 101],
    ["#FF0000", "#0000FF", 50.5]
  ]) {
    assert.throws(() => mixColors(first, second, percentage), TypeError);
  }
});
