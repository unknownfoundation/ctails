// Review builds use the optimization of the deliverable.
import { REPOSITORY_LAYOUT } from "./repository-layout.mjs";

// Pin the WebDX browser versions so a new date cannot change the delivered bytes.
const BROWSER_TARGETS = Object.freeze({
	esnext: "esnext",
	"baseline-widely-available": Object.freeze([
		"chrome125",
		"edge125",
		"firefox127",
		"safari17.5",
		"ios17.5",
	]),
});

/** @type {keyof typeof BROWSER_TARGETS} */
export const BROWSER_LEVEL = "esnext";

export const BUNDLE_SETTINGS = Object.freeze({
	minify: true,
	target: BROWSER_TARGETS[BROWSER_LEVEL],
	tokenSuffixes: Object.freeze([
		".tokens.mjs",
		"/styles/tokens.mjs",
		".tokens.json",
		"/styles/tokens.json",
	]),
	outputFolder: REPOSITORY_LAYOUT.distributionFolder,
	entryName: "page-entry.mjs",
	productKeys: REPOSITORY_LAYOUT.keyboardRegistry,
	familyKeys: REPOSITORY_LAYOUT.familyKeyboardRegistry,
});

export const requireBrowserLevel = (level) => {
	if (typeof level !== "string" || !Object.hasOwn(BROWSER_TARGETS, level))
		throw new Error(`unsupported browser level: ${JSON.stringify(level)}`);

	return level;
};
