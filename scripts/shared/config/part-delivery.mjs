// The build and its readers use the same loader indexes and bounded evaluator.
import { partNamePattern } from "../../../src/shared/build/places.mjs";

export const MAX_PART_BYTES = 16 * 1024 * 1024;

export const PART_DELIVERY = Object.freeze({
	jsonIndex: "parts.json",
	scriptIndex: "parts.js",
	evaluateTimeout: 1000,
	namePattern: partNamePattern,
	jsonIndent: 2,
});
