import {
  MAX_LOGO_SIZE_BYTES,
  SPECIALIZATIONS,
  mixColors,
  validateGridDesign
} from "./simulation.js";

export const STORAGE_KEY = "orbitcontrol.satellites.v1";

function defaultId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
const defaultAppearance = {
  firstColor: "#FF0000",
  secondColor: "#0000FF",
  mixPercentage: 50,
  logo: null
};

function readUint32(bytes, offset) {
  return ((bytes.charCodeAt(offset) * 0x1000000) +
    (bytes.charCodeAt(offset + 1) << 16) +
    (bytes.charCodeAt(offset + 2) << 8) + bytes.charCodeAt(offset + 3)) >>> 0;
}

// PNG chunks contain a length, four-letter type, data, and a four-byte CRC.
function hasCompletePngStructure(bytes) {
  if (!bytes.startsWith("\x89PNG\r\n\x1a\n")) return false;
  let offset = 8;
  let sawHeader = false;
  let sawImageData = false;
  while (offset + 12 <= bytes.length) {
    const length = readUint32(bytes, offset);
    if (length > bytes.length - offset - 12) return false;
    const type = bytes.slice(offset + 4, offset + 8);
    if (!sawHeader) {
      if (type !== "IHDR" || length !== 13) return false;
      const width = readUint32(bytes, offset + 8);
      const height = readUint32(bytes, offset + 12);
      if (width === 0 || height === 0) return false;
      sawHeader = true;
    } else if (type === "IHDR") {
      return false;
    }
    if (type === "IDAT") sawImageData = sawImageData || length > 0;
    offset += length + 12;
    if (type === "IEND") return length === 0 && sawImageData && offset === bytes.length;
  }
  return false;
}

// Walk JPEG segments and scan data; a matching start and end alone is not enough.
function hasCompleteJpegStructure(bytes) {
  if (bytes.length < 4 || bytes.charCodeAt(0) !== 255 || bytes.charCodeAt(1) !== 216) {
    return false;
  }
  let offset = 2;
  let sawFrame = false;
  let sawScan = false;
  while (offset < bytes.length) {
    if (bytes.charCodeAt(offset) !== 255) return false;
    while (offset < bytes.length && bytes.charCodeAt(offset) === 255) offset += 1;
    if (offset >= bytes.length) return false;
    const marker = bytes.charCodeAt(offset++);
    if (marker === 217) return sawFrame && sawScan && offset === bytes.length; // EOI
    if (marker === 0 || marker === 216 || (marker >= 208 && marker <= 215)) return false;
    if (marker === 1) continue; // Standalone TEM marker
    if (offset + 2 > bytes.length) return false;
    const length = bytes.charCodeAt(offset) * 256 + bytes.charCodeAt(offset + 1);
    if (length < 2 || length > bytes.length - offset) return false;
    const isFrame = marker >= 192 && marker <= 207 && ![196, 200, 204].includes(marker);
    if (isFrame) {
      if (length < 8 ||
          bytes.charCodeAt(offset + 3) * 256 + bytes.charCodeAt(offset + 4) === 0 ||
          bytes.charCodeAt(offset + 5) * 256 + bytes.charCodeAt(offset + 6) === 0) return false;
      sawFrame = true;
    }
    if (marker === 218 && (!sawFrame || length < 6)) return false; // SOS
    offset += length;
    if (marker === 218) {
      sawScan = true;
      let hasScanData = false;
      while (offset < bytes.length) {
        if (bytes.charCodeAt(offset) !== 255) {
          hasScanData = true;
          offset += 1;
          continue;
        }
        let next = offset + 1;
        while (next < bytes.length && bytes.charCodeAt(next) === 255) next += 1;
        if (next >= bytes.length) return false;
        const code = bytes.charCodeAt(next);
        if (code !== 0 && (code < 208 || code > 215)) break;
        offset = next + 1; // Escaped 0xFF byte or restart marker in scan data
      }
      if (!hasScanData) return false;
    }
  }
  return false;
}

// Persist image bytes, never a temporary blob: URL.
export function validateLogoData(logo) {
  if (logo === null || logo === undefined) return { valid: true, reason: null };
  if (typeof logo !== "string") return { valid: false, reason: "Logo data is invalid" };
  const match = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(logo);
  if (!match) return { valid: false, reason: "Logo must contain PNG or JPEG image data" };

  let bytes;
  try {
    bytes = atob(match[2]);
  } catch {
    return { valid: false, reason: "Logo image data is malformed" };
  }
  if (bytes.length === 0 || bytes.length > MAX_LOGO_SIZE_BYTES) {
    return { valid: false, reason: "Logo image must be 250 KB or smaller" };
  }
  const complete = match[1] === "png"
    ? hasCompletePngStructure(bytes) : hasCompleteJpegStructure(bytes);
  if (!complete) {
    return { valid: false, reason: "Logo image data is incomplete or does not match its format" };
  }
  return { valid: true, reason: null };
}

function normalizeSatellite(candidate, saved) {
  if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) {
    return { valid: false, reason: "Satellite data is invalid" };
  }
  const name = typeof candidate.name === "string" ? candidate.name.trim() : "";
  if (!name) return { valid: false, reason: "Enter a satellite name" };
  if (saved && (typeof candidate.id !== "string" || !candidate.id.trim())) {
    return { valid: false, reason: "Satellite ID is invalid" };
  }
  const layout = validateGridDesign(candidate.components);
  if (!layout.valid) return { valid: false, reason: layout.reason };

  const specialization = saved && candidate.specialization === undefined
    ? "Communication" : candidate.specialization;
  if (!SPECIALIZATIONS.includes(specialization)) {
    return { valid: false, reason: "Choose a valid specialization" };
  }
  try {
    mixColors(candidate.firstColor, candidate.secondColor, candidate.mixPercentage);
  } catch {
    return { valid: false, reason: "Choose valid colors and a mix from 0 to 100" };
  }
  const logo = candidate.logo ?? null;
  const logoCheck = validateLogoData(logo);
  if (!logoCheck.valid) return logoCheck;

  const components = candidate.components.map((part) => ({
    type: part.type,
    row: part.row,
    column: part.column,
    ...(part.type === "triangular-hull" ? { rotation: part.rotation ?? 0 } : {})
  }));
  return {
    valid: true,
    reason: null,
    satellite: {
      ...(saved ? { id: candidate.id.trim() } : {}),
      name,
      components,
      firstColor: candidate.firstColor.toUpperCase(),
      secondColor: candidate.secondColor.toUpperCase(),
      mixPercentage: candidate.mixPercentage,
      logo,
      specialization
    }
  };
}

export function validateSatelliteDraft(candidate) {
  return normalizeSatellite(candidate, false);
}

export function validateSavedSatellite(candidate) {
  return normalizeSatellite(candidate, true);
}

function uniqueId(satellites, makeId) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const candidate = makeId();
    const id = typeof candidate === "string" ? candidate.trim() : "";
    if (id && !satellites.some((item) => item.id === id)) {
      return id;
    }
  }
  throw new Error("Could not create a unique satellite ID");
}

function exampleSatellites(makeId) {
  const part = (type, row, column) => ({ type, row, column });
  const relay = {
    id: uniqueId([], makeId), name: "Relay One", specialization: "Communication",
    ...defaultAppearance,
    components: [
      part("solar-panel", 2, 3), part("solar-panel", 2, 4),
      part("thruster", 3, 2), part("thruster", 3, 5),
      part("battery", 4, 2), part("antenna", 4, 5), part("camera", 5, 3)
    ]
  };
  const scout = {
    id: uniqueId([relay], makeId), name: "Scout One", specialization: "Reconnaissance",
    ...defaultAppearance,
    components: [
      part("solar-panel", 2, 3), part("thruster", 3, 2),
      part("thruster", 3, 5), part("battery", 4, 2), part("antenna", 4, 5)
    ]
  };
  return [relay, scout];
}

export function loadSatellites(storage, makeId = defaultId) {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw === null) {
      const examples = exampleSatellites(makeId);
      storage.setItem(STORAGE_KEY, JSON.stringify(examples));
      return { ok: true, satellites: examples, skipped: 0, reason: null };
    }
    const entries = JSON.parse(raw);
    if (!Array.isArray(entries)) throw new Error("Saved satellite data is malformed");
    const satellites = [];
    let skipped = 0;
    for (const entry of entries) {
      const result = validateSavedSatellite(entry);
      if (!result.valid || satellites.some((item) => item.id === result.satellite.id)) {
        skipped += 1;
      } else {
        satellites.push(result.satellite);
      }
    }
    return { ok: true, satellites, skipped, reason: null };
  } catch (error) {
    return { ok: false, satellites: [], skipped: 0,
      reason: error instanceof SyntaxError ? "Saved satellite data is malformed" :
        error?.message === "Saved satellite data is malformed" ? error.message :
          "Browser storage is unavailable or full" };
  }
}

function writeSatellites(storage, satellites) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(satellites));
    return { ok: true, satellites, reason: null };
  } catch {
    return { ok: false, satellites: null, reason: "Browser storage is unavailable or full" };
  }
}

export function saveSatellite(storage, draft, editingId = null, makeId = defaultId) {
  const checked = validateSatelliteDraft(draft);
  if (!checked.valid) return { ok: false, reason: checked.reason };
  const loaded = loadSatellites(storage, makeId);
  if (!loaded.ok) return { ok: false, reason: loaded.reason };

  let satellite;
  let next;
  if (editingId !== null) {
    if (!loaded.satellites.some((item) => item.id === editingId)) {
      return { ok: false, reason: "Saved satellite was not found" };
    }
    satellite = { ...checked.satellite, id: editingId };
    next = loaded.satellites.map((item) => item.id === editingId ? satellite : item);
  } else {
    try {
      satellite = { ...checked.satellite, id: uniqueId(loaded.satellites, makeId) };
    } catch {
      return { ok: false, reason: "Could not create a unique satellite ID" };
    }
    next = [...loaded.satellites, satellite];
  }
  const written = writeSatellites(storage, next);
  return written.ok ? { ...written, satellite } : written;
}

export function deleteSatellite(storage, id) {
  const loaded = loadSatellites(storage);
  if (!loaded.ok) return { ok: false, reason: loaded.reason };
  if (!loaded.satellites.some((item) => item.id === id)) {
    return { ok: false, reason: "Saved satellite was not found" };
  }
  return writeSatellites(storage, loaded.satellites.filter((item) => item.id !== id));
}
