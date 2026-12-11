import { initialInputs, normalizeInputs } from "./fireEngine.js";
import { CURRENCIES } from "./formatters.js";

export const PLAN_FILE_SCHEMA_VERSION = 1;
export const PLAN_FILE_MAX_BYTES = 64 * 1024;

const INPUT_FIELDS = Object.keys(initialInputs);

function fail(code) {
  const error = new Error("方案檔案格式無效");
  error.code = code;
  throw error;
}

function hasExactFields(value, fields) {
  return value !== null
    && typeof value === "object"
    && Object.getPrototypeOf(value) === Object.prototype
    && Object.keys(value).length === fields.length
    && fields.every((field) => Object.hasOwn(value, field));
}

function validateInputs(inputs) {
  if (!hasExactFields(inputs, INPUT_FIELDS)) fail("fields");

  for (const field of INPUT_FIELDS) {
    const value = inputs[field];
    if (field === "currencyCode") {
      if (typeof value !== "string" || !Object.hasOwn(CURRENCIES, value)) fail("fields");
    } else if (typeof value !== "number" || !Number.isFinite(value)) {
      fail("fields");
    }
  }
}

function checkSize(text) {
  if (new TextEncoder().encode(text).byteLength > PLAN_FILE_MAX_BYTES) fail("size");
}

export function serializePlanFile(inputs = {}) {
  const projected = Object.fromEntries(
    INPUT_FIELDS.map((field) => [field, inputs[field]]),
  );
  const normalized = normalizeInputs(projected);
  validateInputs(normalized);
  const text = JSON.stringify({ schemaVersion: PLAN_FILE_SCHEMA_VERSION, inputs: normalized }, null, 2);
  checkSize(text);
  return text;
}

export function parsePlanFile(text) {
  if (typeof text !== "string") fail("json");
  checkSize(text);

  let envelope;
  try {
    envelope = JSON.parse(text);
  } catch {
    fail("json");
  }

  if (!hasExactFields(envelope, ["schemaVersion", "inputs"])) fail("fields");
  if (envelope.schemaVersion !== PLAN_FILE_SCHEMA_VERSION) fail("version");
  validateInputs(envelope.inputs);
  return normalizeInputs(envelope.inputs);
}
