import { FAMILY_ENTRIES, SITES } from "./src/sites.mjs";

export default {
	"dependency-cruiser": false,
	"github-actions": true,
	includeEntryExports: true,
	entry: [
		...Object.values(SITES).flatMap(({ scripts }) => [
			scripts.entry,
			...(scripts.deferred ? [scripts.deferred.entry] : []),
		]),
		FAMILY_ENTRIES.partsLoader,
		FAMILY_ENTRIES.soundPreference,
		FAMILY_ENTRIES.pressSound,
		// The check and test runners discover files by folder and suffix.
		"scripts/check/*.mjs",
		"tests/**/*.{test,build}.mjs",
		// Copied scripts, embedded browser scripts and standalone review commands.
		"scripts/changes/journal-page.js",
		"tests/frames/compare-profiles.mjs",
		"tests/frames/same.mjs",
		"tests/loader/planted-page.js",
		"tests/pages/review-case-ids.mjs",
		"tests/unit/tests-lib/review-browser.mjs",
	],
	project: ["!src/*/data/**", "{scripts,tests,src}/**/*.{js,mjs}"],
	include: ["exports", "files", "nsExports"],
};
