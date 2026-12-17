// Rooted input records share path and JSON validation.
import { readFileSync, realpathSync } from "node:fs";
import { isAbsolute, join, relative, sep } from "node:path";

export const JAVASCRIPT = /\.[cm]?js$/;

/** @param {unknown} value @returns {value is Record<string, unknown>} */
export const isRecord = (value) => {
	return value !== null && typeof value === "object" && !Array.isArray(value);
};

/** @param {string} path @param {(path: string) => string} [readText] */
export const readRecord = (path, readText = readFileText) => {
	/** @type {unknown} */
	let value;

	try {
		value = JSON.parse(readText(path));
	} catch (error) {
		throw new Error("Cannot read JSON at " + path + ": " + error, {
			cause: error,
		});
	}
	if (!isRecord(value)) throw new Error("Expected an object at " + path);

	return value;
};

/** @param {string} path */
const readFileText = (path) => readFileSync(path, "utf8");

/** @param {string} root @param {string} path */
export const readRootRecord = (
	root,
	path,
	{ realPath = realpathSync, readText = readFileText } = {},
) => {
	const file = join(root, path);

	if (realPath(file) !== file)
		throw new Error("Cannot read a linked root record: " + path);

	return readRecord(file, readText);
};

/** @param {string} parent @param {string} path */
export const resolveRelativePath = (parent, path) => {
	const fromParent = relative(parent, path);

	return isAbsolute(fromParent) ||
		fromParent === ".." ||
		fromParent.startsWith(".." + sep)
		? undefined
		: fromParent.split(sep).join("/");
};
