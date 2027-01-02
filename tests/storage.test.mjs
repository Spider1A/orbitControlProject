import assert from "node:assert/strict";
import test from "node:test";
import { calculateSatellite } from "../simulation.js";
import {
  STORAGE_KEY,
  validateLogoData,
  validateSatelliteDraft,
  validateSavedSatellite,
  loadSatellites,
  saveSatellite,
  deleteSatellite
} from "../storage.js";

function memoryStorage(initial) {
  const data = new Map(initial === undefined ? [] : [[STORAGE_KEY, initial]]);
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    raw: () => data.get(STORAGE_KEY)
  };
}

function idFactory() {
  let number = 0;
  return () => `sat-${++number}`;
}

// Real 1x1 images. Short slices are deliberately incomplete for rejection tests.
const PNG_IMAGE = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAANSURBVBhXY2Bg+P8fAAMCAf/Jsq3uAAAAAElFTkSuQmCC",
  "base64"
);
const JPEG_IMAGE = Buffer.from(
  "/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wAARCAABAAEDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD896KKK/1TPhz/2Q==",
  "base64"
);

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

const pngData = (size = PNG_IMAGE.length) => {
  let bytes = PNG_IMAGE.subarray(0, size);
  if (size > PNG_IMAGE.length) {
    // Insert a valid ancillary text chunk before IEND to reach the size boundary.
    const chunk = Buffer.alloc(size - PNG_IMAGE.length);
    chunk.writeUInt32BE(chunk.length - 12, 0);
    chunk.write("tEXt", 4);
    chunk.write("Comment\0", 8);
    chunk.fill(32, 16, chunk.length - 4);
    chunk.writeUInt32BE(crc32(chunk.subarray(4, -4)), chunk.length - 4);
    bytes = Buffer.concat([PNG_IMAGE.subarray(0, -12), chunk, PNG_IMAGE.subarray(-12)]);
  }
  return `data:image/png;base64,${bytes.toString("base64")}`;
};

const jpegData = (size = JPEG_IMAGE.length) => {
  let bytes = JPEG_IMAGE.subarray(0, size);
  if (size > JPEG_IMAGE.length) {
    // JPEG APP segments can pad a valid image without changing its pixels.
    const segments = [];
    let remaining = size - JPEG_IMAGE.length;
    while (remaining > 0) {
      let payload = Math.min(65533, remaining - 4);
      const leftover = remaining - payload - 4;
      if (leftover > 0 && leftover < 4) payload -= 4 - leftover;
      const segment = Buffer.alloc(payload + 4);
      segment[0] = 255;
      segment[1] = 239;
      segment.writeUInt16BE(payload + 2, 2);
      segments.push(segment);
      remaining -= segment.length;
    }
    bytes = Buffer.concat([JPEG_IMAGE.subarray(0, 2), ...segments, JPEG_IMAGE.subarray(2)]);
  }
  return `data:image/jpeg;base64,${bytes.toString("base64")}`;
};
const part = (type, row, column, rotation) => ({
  type, row, column, ...(rotation === undefined ? {} : { rotation })
});
const draft = (overrides = {}) => ({
  name: " Test Satellite ",
  components: [part("triangular-hull", 2, 3, 270), part("square-hull", 1, 3)],
  firstColor: "#112233",
  secondColor: "#AABBCC",
  mixPercentage: 100,
  logo: pngData(),
  specialization: "Protection",
  ...overrides
});

test("first launch adds the two specified examples once", () => {
  const storage = memoryStorage();
  const ids = idFactory();
  const loaded = loadSatellites(storage, ids);
  assert.equal(loaded.ok, true);
  assert.deepEqual(loaded.satellites.map((item) => item.name), ["Relay One", "Scout One"]);
  assert.notEqual(loaded.satellites[0].id, loaded.satellites[1].id);
  assert.equal(loaded.satellites[0].specialization, "Communication");
  assert.equal(loaded.satellites[1].specialization, "Reconnaissance");
  const relay = calculateSatellite(loaded.satellites[0].components);
  const scout = calculateSatellite(loaded.satellites[1].components);
  assert.equal(relay.totalWeight, 192);
  assert.equal(relay.operational, true);
  assert.equal(scout.totalWeight, 172);
  assert.equal(scout.operational, false);
  assert.deepEqual(scout.failureReasons, ["Insufficient energy production"]);
  assert.deepEqual(loadSatellites(storage, ids).satellites, loaded.satellites);
  storage.setItem(STORAGE_KEY, "[]");
  assert.deepEqual(loadSatellites(storage, ids).satellites, []);
});

test("save, refresh, edit, and delete preserve one ID and all design fields", () => {
  const storage = memoryStorage("[]");
  const ids = idFactory();
  const first = saveSatellite(storage, draft(), null, ids);
  assert.equal(first.ok, true);
  assert.equal(first.satellite.name, "Test Satellite");
  assert.deepEqual(first.satellite.components, draft().components);
  assert.equal(first.satellite.logo, pngData());
  assert.equal(first.satellite.mixPercentage, 100);
  assert.equal(first.satellite.specialization, "Protection");
  assert.deepEqual(loadSatellites(storage).satellites[0], first.satellite);

  const edited = saveSatellite(storage, draft({
    name: "  Updated  ", logo: jpegData(), mixPercentage: 0,
    specialization: "Attack",
    components: [part("triangular-hull", 2, 3, 90)]
  }), first.satellite.id, ids);
  assert.equal(edited.ok, true);
  assert.equal(edited.satellites.length, 1);
  assert.equal(edited.satellite.id, first.satellite.id);
  assert.equal(edited.satellite.name, "Updated");
  assert.equal(edited.satellite.components[0].rotation, 90);
  assert.equal(edited.satellite.logo, jpegData());
  assert.deepEqual(loadSatellites(storage).satellites, edited.satellites);
  assert.equal(deleteSatellite(storage, first.satellite.id).ok, true);
  assert.deepEqual(loadSatellites(storage).satellites, []);
});

test("duplicate names get distinct IDs and missing edit/delete targets fail", () => {
  const storage = memoryStorage("[]");
  const ids = idFactory();
  const first = saveSatellite(storage, draft(), null, ids);
  const second = saveSatellite(storage, draft(), null, ids);
  assert.equal(first.ok, true);
  assert.equal(second.ok, true);
  assert.equal(second.satellites.length, 2);
  assert.notEqual(first.satellite.id, second.satellite.id);
  assert.equal(saveSatellite(storage, draft(), "missing", ids).ok, false);
  assert.equal(deleteSatellite(storage, "missing").ok, false);
  assert.equal(loadSatellites(storage).satellites.length, 2);
});

test("generated ID collisions are retried and untrusted totals are ignored", () => {
  const storage = memoryStorage("[]");
  const first = saveSatellite(storage, draft(), null, () => "same-id");
  assert.equal(first.ok, true);
  let attempts = 0;
  const second = saveSatellite(storage, draft(), null, () => ++attempts < 3 ? "same-id" : "new-id");
  assert.equal(second.ok, true);
  assert.equal(second.satellite.id, "new-id");
  assert.equal(saveSatellite(storage, draft(), null, () => "same-id").ok, false);

  const poisoned = { ...first.satellite, totalWeight: 999, operational: true };
  storage.setItem(STORAGE_KEY, JSON.stringify([poisoned]));
  const loaded = loadSatellites(storage).satellites[0];
  assert.equal(Object.hasOwn(loaded, "totalWeight"), false);
  assert.equal(Object.hasOwn(loaded, "operational"), false);
  assert.equal(calculateSatellite(loaded.components).totalWeight, 130);
});

test("draft validation covers names, roles, colors, layout, and triangle rotation", () => {
  for (const candidate of [
    draft({ name: "  " }),
    draft({ specialization: "Unknown" }),
    draft({ firstColor: "red" }),
    draft({ mixPercentage: 101 }),
    draft({ components: [part("square-hull", 0, 0)] }),
    draft({ components: [part("triangular-hull", 2, 3, 45)] }),
    draft({ logo: "blob:temporary" })
  ]) {
    assert.equal(validateSatelliteDraft(candidate).valid, false);
  }
  for (const specialization of ["Communication", "Reconnaissance", "Scientific", "Protection", "Attack"]) {
    assert.equal(validateSatelliteDraft(draft({ specialization })).valid, true);
  }
});

test("legacy saved entries default specialization and triangle rotation", () => {
  const legacy = draft({ components: [part("triangular-hull", 2, 3)] });
  delete legacy.specialization;
  const checked = validateSavedSatellite({ ...legacy, id: "legacy" });
  assert.equal(checked.valid, true);
  assert.equal(checked.satellite.specialization, "Communication");
  assert.equal(checked.satellite.components[0].rotation, 0);
  assert.equal(validateSatelliteDraft(legacy).valid, false);
});

test("malformed entries are skipped without breaking valid saved satellites", () => {
  const valid = { ...draft(), id: "one" };
  const entries = [
    valid,
    { ...draft(), id: "one" },
    { ...draft(), id: "bad-role", specialization: "Unknown" },
    { ...draft(), id: "bad-rotation", components: [part("triangular-hull", 2, 3, 30)] },
    { ...draft(), id: "bad-logo", logo: "blob:temporary" },
    { ...draft(), id: "bad-grid", components: [part("camera", 0, 0)] },
    { ...draft(), id: "" }
  ];
  const storage = memoryStorage(JSON.stringify(entries));
  const loaded = loadSatellites(storage);
  assert.equal(loaded.ok, true);
  assert.equal(loaded.skipped, 6);
  assert.deepEqual(loaded.satellites.map((item) => item.id), ["one"]);
  assert.equal(JSON.parse(storage.raw()).length, 7);
  assert.equal(loadSatellites(memoryStorage("{bad json")).ok, false);
  assert.equal(loadSatellites(memoryStorage("{} ")).ok, false);
});

test("logo data accepts PNG/JPEG boundaries and rejects malformed or oversized data", () => {
  for (const data of [pngData(), pngData(256000), jpegData(), jpegData(256000)]) {
    assert.equal(validateLogoData(data).valid, true);
  }
  for (const data of [
    pngData(256001), jpegData(256001),
    "blob:temporary", "data:image/svg+xml;base64,PHN2Zz4=",
    "data:image/png;base64,not base64!", "data:image/png;base64,AAAA",
    `data:image/jpeg;base64,${Buffer.from("not jpeg").toString("base64")}`
  ]) {
    assert.equal(validateLogoData(data).valid, false);
  }
  assert.equal(validateLogoData(null).valid, true);
});

test("logo data rejects clearly truncated PNG and JPEG files", () => {
  assert.equal(validateLogoData(pngData(PNG_IMAGE.length - 1)).valid, false);
  assert.equal(validateLogoData(jpegData(JPEG_IMAGE.length - 1)).valid, false);
});

test("storage read and write failures do not claim saves or deletes succeeded", () => {
  const unavailable = {
    getItem: () => { throw new Error("denied"); },
    setItem: () => { throw new Error("denied"); }
  };
  assert.equal(loadSatellites(unavailable).ok, false);
  assert.equal(saveSatellite(unavailable, draft()).ok, false);
  const full = memoryStorage("[]");
  full.setItem = () => { throw new Error("quota"); };
  assert.equal(saveSatellite(full, draft(), null, idFactory()).ok, false);
  const existing = memoryStorage(JSON.stringify([{ ...draft(), id: "existing" }]));
  existing.setItem = () => { throw new Error("quota"); };
  assert.equal(deleteSatellite(existing, "existing").ok, false);
  assert.equal(loadSatellites(existing).satellites.length, 1);
  const seeded = memoryStorage();
  seeded.setItem = () => { throw new Error("quota"); };
  assert.equal(loadSatellites(seeded, idFactory()).ok, false);
  assert.equal(seeded.raw(), undefined);
});

test("signature-only PNG and JPEG logo data is rejected", async (t) => {
  await t.test("PNG with only its eight-byte signature", () => {
    assert.equal(validateLogoData(pngData(8)).valid, false);
  });

  await t.test("JPEG with only its three-byte signature", () => {
    assert.equal(validateLogoData(jpegData(3)).valid, false);
  });
});
