// Folder boundaries use the existing command-line callers and the product homes.
import { readFileSync } from "node:fs";
import { builtinModules } from "node:module";
import { FAMILY_ENTRIES, SITES } from "./src/sites.mjs";

const PINNED_VERSION_PATTERN = /^\d+\.\d+\.\d+(?:-[\w.-]+)?$/;

const manifest = JSON.parse(
	readFileSync(new URL("./package.json", import.meta.url), "utf8"),
);
const buildSource = "^src/[^/]+/build/";
const pinnedDevelopment = Object.entries(manifest.devDependencies ?? {})
	.filter(
		([name, version]) =>
			PINNED_VERSION_PATTERN.test(version) &&
			!Object.hasOwn(manifest.dependencies ?? {}, name) &&
			!Object.hasOwn(manifest.optionalDependencies ?? {}, name) &&
			!Object.hasOwn(manifest.peerDependencies ?? {}, name),
	)
	.map(([name]) => RegExp.escape(name));
const permittedBuildTarget = [
	"^src/",
	...(pinnedDevelopment.length
		? [`^node_modules/(?:${pinnedDevelopment.join("|")})(?:/|$)`]
		: []),
].join("|");
const browserEntryPaths = [
	...Object.values(SITES).flatMap(({ scripts }) => [
		scripts?.entry,
		scripts?.deferred?.entry,
	]),
	FAMILY_ENTRIES.partsLoader,
	FAMILY_ENTRIES.soundPreference,
	FAMILY_ENTRIES.pressSound,
]
	.filter(Boolean)
	.map((path) => RegExp.escape(path))
	.join("|");
// Dependency Cruiser drops the protocol for built-ins that also have a bare name.
const coreTargets = builtinModules.map((name) => `^${RegExp.escape(name)}$`);
const scriptLayers = [
	["shared"],
	["design-system"],
	["build"],
	["check"],
	["run"],
	["report", "release", "serve"],
];
// Shared proof fixtures may invoke only the specific check entries whose inputs they prepare.
const proofCheckImports = {
	"scripts/shared/testing/fixtures/browser-source-delivery.mjs": [
		"scripts/check/built-evidence/settings.mjs",
		"scripts/check/source-links/render-browser-sources.mjs",
	],
	"scripts/shared/testing/fixtures/browser-source-inputs.mjs": [
		"scripts/check/built-evidence/settings.mjs",
	],
	"scripts/shared/testing/fixtures/built-check-values.mjs": [
		"scripts/check/built-evidence/settings.mjs",
	],
	"scripts/shared/testing/fixtures/check-selection-values.mjs": [
		"scripts/check/all.mjs",
	],
	"scripts/shared/testing/fixtures/installed-record-values.mjs": [
		"scripts/check/product-records/product-records.mjs",
	],
	"scripts/shared/testing/fixtures/number-check-values.mjs": [
		"scripts/check/bare-numbers/bare-numbers.mjs",
	],
	"scripts/shared/testing/fixtures/source-link-values.mjs": [
		"scripts/check/built-evidence/settings.mjs",
		"scripts/check/source-links/source-links.mjs",
	],
	"scripts/shared/testing/fixtures/text-marking-values.mjs": [
		"scripts/check/texts/texts.mjs",
	],
	"scripts/shared/testing/fixtures/type-check-values.mjs": [
		"scripts/check/check-policies/read-check-policy.mjs",
		"scripts/check/types/read-scope.mjs",
		"scripts/check/types/type-compiler.mjs",
		"scripts/check/types/types.mjs",
	],
};
// The design system's core reads only its own folder, built-ins and these pure leaf helpers.
const designSystemFolder = "^scripts/design-system/";
const designSystemLeafHelpers = [
	"scripts/shared/repository/calculate-text-order.mjs",
	"src/shared/markup/escape.mjs",
	"src/shared/build/packed-parts.mjs",
	"src/shared/build/format-script-json.mjs",
	"src/shared/adapters/packed-json.mjs",
]
	.map((path) => `^${RegExp.escape(path)}$`)
	.join("|");
const products = Object.keys(SITES);
const sitesWithFeatureBoundaries = products;
const forestBoardFactory = "^src/cloudforest/features/table/board-views[.]mjs$";
const forestDeferredEntry = `^${RegExp.escape(SITES.cloudforest.scripts.deferred.entry)}$`;
const feature = `^src/(${sitesWithFeatureBoundaries.join("|")})/features/([^/]+)/`;
const allowedFeatureEngineImports =
	"^src/(?:$1/(?:features/$2/(?:engine|consts)/|engine/|consts/)|shared/)";
// Feature folders preserve the same roles as the original site-wide shelves.
const views = [
	"^src/[^/]+/(?:views/|features/[^/]+/(?:views/|[^/]+-view[.]mjs$))",
	"^src/cloudforest/features/about/(?:about-view|face)[.]mjs$",
	"^src/cloudforest/build/templates/(?:body-opening|document-close|document-head|masthead)[.]mjs$",
	"^src/(?:cloudballoon|cloudsoup)/build/templates/page[.]mjs$",
].join("|");
const managers = [
	"^src/[^/]+/(?:managers/|features/[^/]+/(?:managers/|[^/]+-manager[.]mjs$))",
	"^src/cloudforest/features/about/about-sheet[.]mjs$",
].join("|");
const adapters =
	"^src/[^/]+/(?:adapters/|features/[^/]+/(?:adapters/|[^/]+-adapter[.]mjs$))";
export default {
	forbidden: [
		{
			name: "no-circular",
			severity: "error",
			comment:
				"Runtime imports must not make initialization depend on which module loads first.",
			from: {},
			to: { circular: true },
		},
		{
			name: "runner-code-stays-in-scripts",
			severity: "error",
			comment:
				"Runner source and proofs belong to scripts/run and scripts/tests.",
			from: { path: "^tests/(?:unit/|integration/)?runners/" },
			to: {},
		},
		...scriptLayers.flatMap((layer, index) => {
			const currentAndAbove = scriptLayers.slice(index).flat();
			return layer.flatMap((folder) => {
				const forbiddenTargets =
					"^scripts/(?:" +
					currentAndAbove.filter((peer) => peer !== folder).join("|") +
					")/";
				const proofs = Object.entries(proofCheckImports).filter(([path]) =>
					path.startsWith(`scripts/${folder}/`),
				);
				return [
					{
						name: `script-dependencies-point-down-from-${folder}`,
						severity: "error",
						comment:
							"Shared code and lower tool layers are available to callers.",
						from: {
							path: `^scripts/${folder}/`,
							...(proofs.length
								? {
										pathNot: proofs
											.map(([path]) => `^${RegExp.escape(path)}$`)
											.join("|"),
									}
								: {}),
						},
						to: { path: forbiddenTargets },
					},
					...proofs.map(([path, targets]) => ({
						name: `script-dependencies-point-down-from-${path.split("/").at(-1).replace(".mjs", "")}`,
						severity: "error",
						comment:
							"The proof fixture may only call its declared check inputs.",
						from: { path: `^${RegExp.escape(path)}$` },
						to: {
							path: forbiddenTargets,
							pathNot: targets
								.map((target) => `^${RegExp.escape(target)}$`)
								.join("|"),
						},
					})),
				];
			});
		}),
		{
			name: "design-system-core-reads-nothing-outside",
			severity: "error",
			comment:
				"The design system's model, view, reconcile and settings layers import their own system, built-ins and named pure helpers; only input reads other systems.",
			from: {
				path: `${designSystemFolder}(?:model|view|reconcile|settings)/`,
			},
			to: {
				pathNot: [designSystemFolder, designSystemLeafHelpers].join("|"),
				dependencyTypesNot: ["core"],
			},
		},
		{
			name: "design-system-input-does-not-use-its-results",
			severity: "error",
			comment:
				"Input readers hand records on and never import the layers that consume them.",
			from: { path: `${designSystemFolder}input/` },
			to: { path: `${designSystemFolder}(?:model|view|reconcile)/` },
		},
		{
			name: "design-system-view-and-reconcile-stay-apart",
			severity: "error",
			comment:
				"Drawing and comparison stay independent of input and of each other.",
			from: { path: `${designSystemFolder}(view|reconcile)/` },
			to: {
				path: `${designSystemFolder}(?:input|(?!$1/)(?:view|reconcile))/`,
			},
		},
		...products.map((product) => ({
			name: `${product}-owns-its-source`,
			severity: "error",
			comment:
				"A product uses its own source and the family, not another product.",
			from: { path: `^src/${product}/` },
			to: {
				path:
					"^src/(?:" +
					products.filter((other) => other !== product).join("|") +
					")/",
			},
		})),
		{
			name: "family-does-not-use-products",
			severity: "error",
			comment: "Family resources remain usable by every product.",
			from: { path: "^src/shared/" },
			to: { path: `^src/(?:${products.join("|")})/` },
		},
		{
			name: "source-imports-stay-in-source",
			severity: "error",
			comment: "The product source owns its entire file dependency graph.",
			from: { path: "^src/", pathNot: buildSource },
			to: { pathNot: "^src/", dependencyTypesNot: ["core"] },
		},
		{
			name: "source-build-imports-pinned-development-packages",
			severity: "error",
			comment: "Build source can import exact development dependencies.",
			from: { path: buildSource },
			to: { pathNot: permittedBuildTarget, dependencyTypesNot: ["core"] },
		},
		{
			name: "browser-entries-reach-no-development-packages",
			severity: "error",
			comment:
				"A browser entry and everything it reaches stay free of development dependencies.",
			from: { path: `^(?:${browserEntryPaths})$` },
			to: { path: "^node_modules/", reachable: true },
		},
		{
			name: "node-builtins-stay-in-build-code",
			severity: "error",
			comment: "Only the build trees may import the Node runtime.",
			from: {
				path: "^src/",
				pathNot: `^src/(?:shared/build|(?:${products.join("|")})/build)/`,
			},
			to: { dependencyTypes: ["core"] },
		},
		{
			name: "browser-entries-do-not-reach-node-builtins",
			severity: "error",
			comment:
				"A browser entry and its dependencies run without the Node runtime.",
			from: { path: `^(?:${browserEntryPaths})$` },
			to: { path: coreTargets, reachable: true },
		},
		{
			name: "cloudforest-deferred-table-factory-importer",
			severity: "error",
			comment:
				"The deferred Table loads on demand; this wrapper is the only path to its factory.",
			from: { pathNot: forestDeferredEntry },
			to: { path: forestBoardFactory },
		},
		...sitesWithFeatureBoundaries.flatMap((site) => {
			const sitePath = `^src/${site}/`;
			const featurePath = `${sitePath}features/`;
			const entryPaths = [`${featurePath}([^/]+)/\\1[.]mjs$`];
			if (site === "cloudforest") entryPaths.push(forestBoardFactory);
			return [
				{
					name: `${site}-uses-feature-entries`,
					severity: "error",
					comment: "Site code reaches a feature through its entries.",
					from: { path: sitePath, pathNot: featurePath },
					to: { path: `${featurePath}[^/]+/`, pathNot: entryPaths.join("|") },
				},
				{
					name: `${site}-feature-does-not-use-site-entries`,
					severity: "error",
					comment:
						"The site composes features through its application and page entries.",
					from: { path: `${featurePath}[^/]+/` },
					to: { path: `${sitePath}(?:build/|app[.]mjs$)` },
				},
			];
		}),
		{
			name: "feature-does-not-use-other-features",
			severity: "error",
			comment:
				"The site entry connects features without dependencies between them.",
			from: { path: feature },
			to: {
				path: "^src/$1/features/",
				pathNot: "^src/$1/features/$2/",
			},
		},
		{
			name: "feature-engine-imports-only-pure-code",
			severity: "error",
			comment:
				"Engine paths and constants are local to the feature or site. The layer check classifies family dependencies.",
			from: { path: `${feature}engine/` },
			to: { pathNot: allowedFeatureEngineImports },
		},
		{
			name: "view-does-not-use-manager",
			severity: "error",
			comment: "A view draws what its manager gives it; the manager decides.",
			from: { path: views },
			to: { path: managers },
		},
		{
			name: "adapter-does-not-use-manager-or-view",
			severity: "error",
			comment:
				"An adapter connects the engine to the browser for managers; it neither decides nor draws.",
			from: { path: adapters },
			to: { path: [managers, views].join("|") },
		},
		{
			name: "engine-uses-engine-only",
			severity: "error",
			comment:
				"Engine rules are pure: no manager, view or adapter reaches into them.",
			from: { path: "^src/[^/]+/engine/" },
			to: { path: [managers, views, adapters].join("|") },
		},
	],
	options: {
		doNotFollow: {
			path: "^(?!(?:scripts|tests|src)(?:/|$))|(^|/)(?:node_modules|data|dist|docs|[.]tmp|coverage|[.]cache|[.]claude|[.]codex|[.]agents|[.]gemini|__pycache__)(?:/|$)",
		},
		baseline: { staleEntriesSeverity: "error" },
		// Edges outside all declared rules need no additional analysis.
		skipAnalysisNotInRules: true,
	},
};
