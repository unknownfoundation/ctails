import { FAMILY_ENTRIES, SITES } from "./src/sites.mjs";
import { resolveDistSource } from "./scripts/build/distribution/find-distribution-source.mjs";
import { DELIVERY } from "./scripts/build/site/settings.mjs";
import { FAMILY_ASSET_PATHS } from "./scripts/shared/config/asset-paths.mjs";
import { DELIVERY_SUPPORT } from "./scripts/shared/config/delivery-support.mjs";
import { FAMILY_OUTPUT_FOLDER } from "./src/shared/build/places.mjs";
import { ROOT } from "./src/shared/build/source-files.mjs";
import { listCheckEntries } from "./scripts/shared/repository/list-check-entries.mjs";
import { CHECK_CATALOGUE } from "./scripts/shared/config/check-catalogue.mjs";
import { readFileSync } from "node:fs";
import { COMMAND_REGISTRY } from "./scripts/run/gates/settings.mjs";
import { buildRepositoryCommands } from "./scripts/run/gates/build-repository-commands.mjs";
import { relative } from "node:path";
import { BUILD_STAGES } from "./scripts/build/site/list-build-stages.mjs";

import { COMMAND_PATHS as RUNNER_PATHS } from "./scripts/shared/config/runner-paths.mjs";

const SCRIPT_EXTENSION_PATTERN = /\.(?:mjs|js)$/;

const manifest = JSON.parse(
	readFileSync(new URL(COMMAND_REGISTRY.manifest, import.meta.url), "utf8"),
);
const directCommands = Object.values(
	buildRepositoryCommands(manifest, COMMAND_REGISTRY),
)
	.flatMap((entries) => entries.map(([path]) => path))
	.filter((path) => path.endsWith(".mjs"));
const checkEntries = listCheckEntries(
	new URL(`${CHECK_CATALOGUE.folder}/`, import.meta.url),
	CHECK_CATALOGUE,
);
const copiedScripts = Object.entries(SITES).flatMap(([site, { config }]) => {
	const sourceOf = resolveDistSource(ROOT, site, {
		assets: FAMILY_ASSET_PATHS,
		delivery: DELIVERY,
		familyOutput: FAMILY_OUTPUT_FOLDER,
	});
	const generated = new Set([
		config.scripts.out,
		config.scripts.deferred?.out,
		DELIVERY_SUPPORT.loader.at,
		DELIVERY_SUPPORT.press.at,
	]);
	return (config.dist?.files ?? [])
		.filter(
			(path) => SCRIPT_EXTENSION_PATTERN.test(path) && !generated.has(path),
		)
		.map((path) => sourceOf(path))
		.filter((path) => path !== null)
		.map((path) => relative(ROOT, path));
});

export default {
	// The dedicated imports gate judges dependency-cruiser rules; Knip follows the same entry registry.
	"dependency-cruiser": false,
	"github-actions": true,
	playwright: {
		config: ["playwright.config.mjs"],
	},
	includeEntryExports: true,
	entry: [
		...Object.values(SITES).flatMap(({ scripts }) => [
			scripts.entry,
			...(scripts.deferred ? [scripts.deferred.entry] : []),
		]),
		FAMILY_ENTRIES.partsLoader,
		FAMILY_ENTRIES.soundPreference,
		FAMILY_ENTRIES.pressSound,
		"scripts/check/all.mjs",
		...checkEntries.map(({ file }) => `${CHECK_CATALOGUE.folder}/${file}`),
		"tests/**/*.test.mjs",
		"scripts/**/*.test.mjs",
		...directCommands,
		...Object.values(BUILD_STAGES).filter((path) => path.endsWith(".mjs")),
		...COMMAND_REGISTRY.standalone,
		RUNNER_PATHS.runnersMutateModule,
		...copiedScripts,
	],
	project: ["{scripts,tests,src}/**/*.{js,mjs}"],
	// These source records are read by path by the build rather than imported.
	ignoreFiles: [
		"src/**/{assets,locales,registries}/**",
		"src/**/config/records/**",
		"scripts/design-system/samples/**",
		// Product keyboard maps are loaded by the keyboard check.
		"src/cloudballoon/config/keyboard.mjs",
		"src/cloudforest/config/keyboard.mjs",
		"src/cloudsunset/config/keyboard.mjs",
		// Page settings records are read by path by the product builds.
		"src/cloudballoon/config/site.mjs",
		"src/cloudsoup/config/site.mjs",
		"src/cloudballoon/features/quiz/config/review.mjs",
		"src/cloudforest/config/screen-classes.mjs",
		"src/cloudsunset/config/entry-icon-files.mjs",
		// The sound script builder reads the quiz cue record by path.
		"src/cloudballoon/config/sounds.mjs",
		// Settings schemas are read by path for validation.
		"src/cloudballoon/features/quiz/config/quiz-rules-schema.mjs",
		"src/cloudforest/config/site-schema.mjs",
		// The stylesheet builder reads named screen conditions by path.
		"src/cloudforest/config/conditions.mjs",
		"src/cloudsoup/config/conditions.mjs",
		// The rule book reader loads each game's rule record by path.
		"src/cloudforest/config/rules/collect.mjs",
		"src/cloudforest/config/rules/flash.mjs",
		"src/cloudforest/config/rules/ladder.mjs",
		"src/cloudforest/config/rules/last-card.mjs",
		// The layout settings reader loads each game's layout record by path.
		"src/cloudforest/config/table-layout/collect.mjs",
		"src/cloudforest/config/table-layout/flash.mjs",
		"src/cloudforest/config/table-layout/ladder.mjs",
		"src/cloudforest/config/table-layout/last-card.mjs",
		// Family metadata and robots generation read the admitted crawler record.
		"src/shared/config/robots-agents.mjs",
		"src/**/*.tokens.mjs",
		"src/**/{page-registry,parameters,tokens}.mjs",
	],
	include: ["exports", "files", "nsExports"],
};
