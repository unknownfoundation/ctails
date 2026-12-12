import { FAMILY_ENTRIES, SITES } from "./src/sites.mjs";
import { resolveDistSource } from "./scripts/build/dist-source.mjs";
import { PARTS_LOADER } from "./scripts/build/parts-loader.mjs";
import { PRESS } from "./scripts/build/sound.mjs";
import { ROOT } from "./scripts/build/places.mjs";
import { COMMANDS } from "./scripts/generate/repository-commands.mjs";
import { relative } from "node:path";

const directCommands = Object.values(COMMANDS)
	.flatMap((entries) => entries.map(([path]) => path))
	.filter((path) => path.endsWith(".mjs"));
const copiedScripts = Object.entries(SITES).flatMap(([site, { config }]) => {
	const sourceOf = resolveDistSource(ROOT, site);
	const generated = new Set([
		config.scripts.out,
		config.scripts.deferred?.out,
		PARTS_LOADER.at,
		PRESS.at,
	]);
	return (config.dist?.files ?? [])
		.filter((path) => /\.(?:mjs|js)$/.test(path) && !generated.has(path))
		.map((path) => sourceOf(path))
		.filter((path) => path !== null)
		.map((path) => relative(ROOT, path));
});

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
		...directCommands,
		...copiedScripts,
		// This command accepts external review sheets and has no in-repository runner.
		"tests/pages/review-case-ids.mjs",
	],
	project: ["!src/*/data/**", "{scripts,tests,src}/**/*.{js,mjs}"],
	include: ["exports", "files", "nsExports"],
};
