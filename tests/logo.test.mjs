import assert from "node:assert/strict";
import test from "node:test";
import { MAX_LOGO_SIZE_BYTES, calculateSatellite, validateLogoFile } from "../simulation.js";

test("PNG and JPEG logos are accepted through the 250 KB boundary", () => {
  assert.equal(MAX_LOGO_SIZE_BYTES, 256000);
  for (const type of ["image/png", "image/jpeg"]) {
    assert.deepEqual(validateLogoFile({ type, size: 1 }), { valid: true, reason: null });
    assert.deepEqual(validateLogoFile({ type, size: 256000 }), { valid: true, reason: null });
  }
});

test("logos above 250 KB are rejected", () => {
  for (const type of ["image/png", "image/jpeg"]) {
    assert.match(validateLogoFile({ type, size: 256001 }).reason, /250 KB/);
  }
});

test("missing, unsupported, empty, and invalid-size logo files are rejected", () => {
  for (const file of [
    null,
    { type: "image/gif", size: 100 },
    { type: "image/svg+xml", size: 100 },
    { type: "", size: 100 },
    { type: "image/png", size: 0 },
    { type: "image/jpeg", size: -1 },
    { type: "image/png", size: 1.5 },
    { type: "image/png", size: "100" }
  ]) {
    assert.equal(validateLogoFile(file).valid, false);
  }
});

test("logo metadata does not change satellite calculations", () => {
  const design = [{ type: "solar-panel" }, { type: "thruster" }];
  assert.deepEqual(calculateSatellite(design), calculateSatellite(
    design.map((part) => ({ ...part, logo: "decorative image" }))
  ));
});
