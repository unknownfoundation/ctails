// Map changed paths to the work they can affect, and render those same rules in the testing guide.
import { PUBLIC_PRODUCTS } from "../build/places.mjs";

const SITE = "[^/]+";
const CONTENT_CHECKS = [
	"web-search-links",
	"domains",
	"link-fragments",
	"links",
	"notices",
	"robots",
	"texts",
	"closed-words",
	"weight",
	"laws",
];
const SOURCE_CHECKS = ["domains", "layout", "magic", "leftovers", "locales"];
const VISUAL = ["frames", "geometry", "presses"];
const RUNTIME = ["frames", "motion", "presses"];
const MATCH = (pattern) => new RegExp(pattern.replaceAll("<site>", SITE));
export const SITE_FEATURE_VIEW = MATCH(
	"^src/(?:<site>/features/[^/]+/(?:views/|[^/]+-view\\.mjs$)|cloudforest/features/about/about\\.mjs$)",
);
const MARKUP_PATH = MATCH(
	"^(?:src/<site>/(?:build\\.mjs$|pages/|assets/|(?:components|views|styles|shared)/|(?:styles/)?[^/]+\\.?tokens\\.json$)|src/shared/assets/)",
);
const DOCUMENTATION_INPUT_PATH = MATCH(
	"^scripts/generate/|^scripts/test/|^src/<site>/(?:pages\\.json$|assets/assets\\.json$|(?:config|consts)/keyboard\\.json$|config/(?:rules/|quiz-rules\\.json$))|^tests/(?:presses|motion)/[^/]+\\.json$",
);

export const STYLESHEET_INPUT =
	/^(?:.*(?:\.css|\.tokens\.json|\/styles\/tokens\.json)|src\/cloudsoup\/config\/conditions\.json)$/;
export const PAGE_KEYBOARD = "src/shared/config/keyboard.json";
export const STORAGE_KEYS_PATH = "src/shared/storage-keys.json";
export const BUNDLE_TEST_PRODUCTS = Object.freeze([
	"cloudballoon",
	"cloudforest",
]);
export const LOADER_BUILDERS = new Set([
	"scripts/build/parts-loader.mjs",
	"scripts/build/browser-bundle.mjs",
	"scripts/build/bundle-settings.mjs",
	"scripts/build/dist.mjs",
]);
const LOADER_SOURCE = MATCH(
	"^(?:src/shared/features/loader\\.m?js$|scripts/build/parts\\.mjs$|src/<site>/(?:(?:lib|adapters)/load-areas\\.mjs$|(?:features/search/|engine/)(?:search-manager|search-results)\\.(?:js|mjs)$))",
);

export const SELECTION_RULES = Object.freeze([
	{
		change: "Documentation or a generated table",
		match: MATCH("^(?:docs/|(?:.*/)?README\\.md$)"),
		checks: ["docs", "docpaths"],
	},
	{
		change: "Prose, a source comment or a diagnostic",
		match: MATCH(
			"^(?!data/<site>/(?!schemas/)).*\\.(?:md|m?js|py|css|html|svg|json|ya?ml)$",
		),
		checks: ["mentions"],
	},
	{
		change: "A generator or a registry that feeds documentation",
		matchPath: (path) =>
			path === PAGE_KEYBOARD ||
			path === STORAGE_KEYS_PATH ||
			DOCUMENTATION_INPUT_PATH.test(path),
		checks: ["docs", "docpaths"],
		generate: "registry",
	},
	{
		change: "A check or its exceptions",
		match: MATCH("^scripts/check/"),
		checks: ["@check"],
		units: ["@check"],
		detail:
			"Plant the fault and confirm the count in the check before running it on the current tree.",
	},
	{
		change: "Generated records or other page content",
		match: MATCH(
			"^(?:data/<site>/|src/<site>/(?:supplements|locales)/|src/shared/locales/)",
		),
		checks: [...CONTENT_CHECKS, "pseudo-locale", "balloon-catalogue"],
		units: ["@built"],
		browser: VISUAL,
		views: "360",
		build: true,
	},
	{
		change: "Data used by the shared area check",
		match: MATCH(
			"^data/(?:cloudsoup/(?:index\\.json$|areas/|cards/)|cloudballoon/(?:catalogue\\.json$|areas/)|cloudforest/deck/cards\\.json$)",
		),
		checks: ["areas"],
	},
	{
		change: "Installed inputs to the product records check",
		match: MATCH(
			"^src/(?:" +
				PUBLIC_PRODUCTS.join("|") +
				")/(?:config/|pages\\.json$)" +
				"|^data/<site>/|^src/shared/assets/(?:icons/|fonts/fonts\\.css$)",
		),
		units: ["tests/integration/checks/product-records.test.mjs"],
	},
	{
		change: "A supplement or its task registry",
		match: MATCH(
			"^(?:src/<site>/supplements/|data/<site>/task-ids\\.json$|src/shared/supplements/)",
		),
		checks: ["supplements"],
	},
	{
		change: "A rule, engine or saved position",
		match: MATCH(
			"^src/<site>/(?:config/|(?:lib|engine|reference|chronology|consts)/)|^src/cloudsunset/adapters/register-page\\.mjs$",
		),
		checks: ["rules"],
		detail:
			"For game code, follow the importing tests, including the seeded legal plays when they import the changed module.",
	},
	{
		change: "A site content file or its schema",
		match: MATCH("^data/cloudforest/content/"),
		checks: ["schemas"],
	},
	{
		change: "A Cloud Forest played-game input",
		match: MATCH(
			"^src/cloudforest/(?:(?:build|pages)/rules\\.mjs$|engine/|config/(?:forest-runs\\.json|site\\.json|rules/))|^data/cloudforest/deck/(?:areas|cards)\\.json|^scripts/(?:lib/forest-run[^/]*|test/forest-runs)\\.mjs$",
		),
		units: [
			"tests/unit/scripts/forest-runs.test.mjs",
			"tests/unit/scripts/forest-run-report.test.mjs",
			"tests/unit/scripts/forest-run-game.test.mjs",
		],
		measure: "cloudforest",
	},
	{
		change: "A loader or a part",
		matchPath: (path) => LOADER_BUILDERS.has(path) || LOADER_SOURCE.test(path),
		units: ["tests/unit/loader/*.mjs"],
		checks: ["weight", "texts", "closed-words", "pseudo-locale"],
		browser: ["loader", "presses"],
		build: true,
	},
	{
		change: "A page, word or drawing",
		matchPath: (path) => MARKUP_PATH.test(path) || SITE_FEATURE_VIEW.test(path),
		when: "markup",
		checks: [...CONTENT_CHECKS, "assets", ...SOURCE_CHECKS],
		units: ["@built"],
		browser: VISUAL,
		build: true,
	},
	{
		change: "A state or address",
		match: MATCH(
			"^(?:src/<site>/(?:pages\\.json$|(?:consts|config)/)|src/shared/lib/addresses\\.mjs$)",
		),
		checks: ["pages", "params", "keyboard", "links"],
		browser: [...VISUAL, "motion"],
		build: true,
	},
	{
		change: "A script, sound or resource a page loads",
		match: MATCH(
			"^(?:src/<site>/(?:(?:components|views|styles)/|(?:consts|config)/|(?:features|managers|adapters|shared)/|(?:lib|engine|reference|chronology)/|(?:styles/)?[^/]+\\.?tokens\\.json$|pages/render-pages\\.mjs$|[^/]+\\.mjs$)|src/(?:family|shared)/|scripts/build/)",
		),
		when: "bundled",
		checks: [
			...SOURCE_CHECKS,
			"hooks",
			"keyboard",
			"keys",
			"laws",
			"params",
			"weight",
		],
		units: ["@page-scripts"],
		browser: RUNTIME,
		build: true,
		sound: true,
	},
	{
		change: "A build-time template, adapter or site setting",
		match: MATCH(
			"^(?:src/<site>/(?:config/|(?:lib|engine|reference|chronology|pages|adapters|consts)/)|src/(?:family|shared)/(?:components|views|config|lib)/|scripts/build/)",
		),
		when: "buildSource",
		checks: CONTENT_CHECKS,
		units: ["@built"],
		browser: VISUAL,
		build: true,
	},
	{
		change: "A stylesheet, component style or token",
		match: STYLESHEET_INPUT,
		when: "style",
		checks: [
			"assets",
			"laws",
			"magic",
			"weight",
			"window-shadow-token",
			"wrapped-paint",
		],
		browser: ["frames", "geometry", "motion"],
		build: true,
	},
	{
		change:
			"A public product’s source or registry, a shared file, or the address suite",
		match: MATCH(
			"^(?:data/<site>/|src/<site>/(?:(?:components|views|styles)/|(?:consts|config)/|(?:features|managers|adapters|shared)/|(?:lib|engine|reference|chronology)/|(?:styles/)?[^/]+\\.?tokens\\.json$|pages/|assets/|supplements/|locales/|(?:[^/]+\\.mjs|build\\.js|pages\\.json)$)|src/(?:family|shared)/|tests/addresses/(?!visibility/)|tests/lib/browser\\.mjs$|tests/(?:presses|motion)/cloudforest\\.json$|scripts/test/browser\\.mjs$)",
		),
		browser: ["addresses"],
		build: true,
	},
	{
		change: "The registered-state visibility gate or its proofs",
		match: MATCH(
			"^tests/(?:addresses/visibility/|unit/addresses/(?:visibility(?:-[a-z-]+)?|appearance|wrapped-paint)\\.test\\.mjs$)",
		),
		units: [
			"tests/unit/addresses/visibility.test.mjs",
			"tests/unit/addresses/visibility-kinds.test.mjs",
			"tests/unit/addresses/visibility-records.test.mjs",
			"tests/unit/addresses/visibility-registered.test.mjs",
			"tests/unit/addresses/visibility-visit.test.mjs",
			"tests/unit/addresses/appearance.test.mjs",
			"tests/unit/addresses/wrapped-paint.test.mjs",
		],
		browser: ["addresses"],
		build: true,
	},
	{
		change: "The build’s resource graph",
		match: MATCH("^scripts/lib/first-load\\.mjs$"),
		checks: ["weight"],
		build: true,
		units: [
			"tests/unit/checks/weight.test.mjs",
			"tests/unit/selection/changed-pages.test.mjs",
			"tests/unit/build/site.test.mjs",
		],
	},
	{
		change: "A browser runner, fixture or case registry",
		match: MATCH(
			"^tests/(?<runner>frames|geometry|loader|motion|presses|lib|pages)/",
		),
		browser: ["@runner"],
		generate: "browser",
	},
	{
		change: "The Forest browser table suite",
		match: MATCH("^tests/table/"),
		browser: ["table"],
		build: true,
		detail:
			"Run the table suite on the built Forest interface at phone and desktop widths.",
	},
	{
		change: "A move or rename",
		when: "rename",
		browser: ["frames", "presses", "motion"],
		build: true,
		compare: true,
		sound: true,
	},
	{
		change: "Assembly layout",
		match: MATCH("^scripts/build/site\\.mjs$"),
		units: ["tests/unit/build/site.test.mjs"],
		checks: ["@assembled-links"],
		assemble: true,
	},
]);

export function checkCommand({ name, site, assembled }) {
	const args = [site, assembled && "--assembled=dist"].filter(Boolean);
	return "npm run check -- " + [name, ...args].map(shellWord).join(" ");
}

export function shellWord(word) {
	return /^[\w./:=-]+$/.test(word)
		? word
		: "'" + word.replaceAll("'", "'\"'\"'") + "'";
}

export function selectionTable() {
	const names = (values) =>
		[...new Set(values)].map((name) => "`" + name + "`").join(", ");
	const describeUnits = (values) =>
		values
			.map((name) =>
				name === "@built"
					? "product build and page tests"
					: name === "@check"
						? "the check’s own unit files"
						: name === "@page-scripts"
							? "the product’s bundle test where required, or its build and page tests"
							: names([name]),
			)
			.join(", ");
	const describeChecks = (values) =>
		[...new Set(values)]
			.map((name) =>
				name === "@check"
					? "the changed or importing checks"
					: name === "@assembled-links"
						? names([checkCommand({ name: "links", assembled: true })])
						: names([name]),
			)
			.join(", ");
	const rows = SELECTION_RULES.map((rule) => {
		const actions = [
			rule.generate && "Refresh affected generated documents.",
			rule.measure &&
				"Consider [Cloud Forest played games](../cloudforest/played-games.md).",
			rule.build && "Build the affected sites.",
			rule.assemble && "Build and assemble the public sites.",
			rule.units && "Include " + describeUnits(rule.units) + ".",
			rule.checks && "Run " + describeChecks(rule.checks) + ".",
			rule.compare && "Compare built bytes first.",
			rule.browser?.includes("loader") && "Run the loader browser fixture.",
			rule.browser &&
				(rule.browser.includes("@runner")
					? "Run the affected browser runner."
					: rule.browser.includes("addresses")
						? "Run `addresses` at both widths for every registered address of each affected public product."
						: "Use " +
							names(rule.browser.filter((name) => name !== "loader")) +
							" on changed pages where applicable" +
							(rule.views ? " at " + rule.views + " px" : "") +
							(rule.sound ? ", with press sound" : "") +
							"."),
			rule.detail,
		].filter(Boolean);
		return "| " + rule.change + " | " + actions.join(" ") + " |";
	});
	return [
		"The selector follows imports from integration tests and the checks they run. The build and all suites run the tests under `tests/integration/` after the build.",
		"",
		"| Change | Proof |",
		"|---|---|",
		...rows,
	].join("\n");
}
