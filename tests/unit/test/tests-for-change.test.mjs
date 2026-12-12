// A changed generator selects the product registries that belong to the source population.
// Equivalent forms: direct and transitive imports into the look and table browser suites.
import { SELECTION_RULES } from "../../../scripts/test/selection-map.mjs";
import { moduleImporters } from "../../../scripts/test/module-importers.mjs";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import { fixtureGit, makeTree, removeTrees } from "../checks/tree.mjs";
import { writeFixtureSiteRegistry } from "../../lib/site-registry.mjs";

function commitFixture(root) {
	writeFixtureSiteRegistry(root);
	fixtureGit(root, "init", "--quiet");
	fixtureGit(root, "add", "--", ".");
	fixtureGit(
		root,
		"-c",
		"user.name=Fixture",
		"-c",
		"user.email=fixture@example.com",
		"commit",
		"-qm",
		"Initial",
	);
}

function selectPlan(root) {
	const selector = new URL(
		"../../../scripts/test/tests-for-change.mjs",
		import.meta.url,
	).pathname;
	const result = spawnSync(
		process.execPath,
		[selector, "--root=" + root, "--json"],
		{ encoding: "utf8" },
	);
	assert.equal(result.status, 0, result.stderr);
	return JSON.parse(result.stdout);
}

for (const source of [
	'import manifest from "../../package.json" with { type: "json" }; void manifest;',
	'import { readFileSync } from "node:fs"; readFileSync(new URL("../../package.json", import.meta.url));',
])
	it("a root package change reaches the Look test via " + source, (t) => {
		t.after(removeTrees);
		const proof = "tests/look/project-about.test.mjs";
		const root = makeTree({
			"package.json": { version: "1.0.0" },
			[proof]: source,
		});
		assert.ok(moduleImporters(root)(["package.json"]).has(proof));
		commitFixture(root);
		writeFileSync(
			join(root, "package.json"),
			JSON.stringify({ version: "1.0.1" }),
		);
		assert.ok(selectPlan(root).browser.some((row) => row.runner === "look"));
	});

it("a package change reaches the real project About proof", () => {
	const root = new URL("../../../", import.meta.url).pathname;
	assert.ok(
		moduleImporters(root)(["package.json"]).has(
			"tests/look/project-about.test.mjs",
		),
	);
});

describe("tests for change", () => {
	after(removeTrees);

	for (const [name, ignored, targets] of [
		["ignored", true, ["soup", "family", "repository"]],
		["unignored", false, ["local", "soup", "family", "repository"]],
	])
		it(`selects generated guides only from the source population (${name} app)`, () => {
			const generator = "scripts/generate/docs.mjs";
			const root = makeTree({
				".gitignore": ignored ? "src/local/\n" : "",
				"src/soup/pages/config.mjs": {},
				"src/local/pages/config.mjs": {},
				[generator]: "// Render the guides.\n",
			});
			commitFixture(root);
			appendFileSync(join(root, generator), "// Read the registries.\n");
			const plan = selectPlan(root);
			assert.deepEqual(plan.files, [generator]);
			assert.deepEqual(plan.generate, targets);
		});

	it("selects stylesheet checks for a Cloud Soup condition-only change", () => {
		const conditions = "src/cloudsoup/config/conditions.json";
		const root = makeTree({
			"src/cloudsoup/pages/config.mjs": {},
			"tests/integration/checks/product-records.test.mjs": "",
			[conditions]: [{ name: "q-narrow", predicate: "(max-width: 63.99em)" }],
		});
		commitFixture(root);
		writeFileSync(
			join(root, conditions),
			JSON.stringify([{ name: "q-narrow", predicate: "(max-width: 62em)" }]),
		);
		const plan = selectPlan(root);
		assert.deepEqual(plan.files, [conditions]);
		const stylesheetChecks = [
			"assets",
			"magic",
			"window-shadow-token",
			"wrapped-paint",
		];
		assert.deepEqual(
			plan.checks.filter(({ name }) => stylesheetChecks.includes(name)),
			[
				{ name: "assets" },
				{ name: "magic", site: "cloudsoup" },
				{ name: "window-shadow-token", site: "cloudsoup" },
				{ name: "wrapped-paint", site: "cloudsoup" },
			],
		);
	});

	it("selects Forest runtime proof when its separate board-view builder changes", () => {
		const builder = "src/cloudforest/pages/render-pages.mjs";
		const entry = "src/cloudforest/app.mjs";
		const deferred = "src/cloudforest/features/table/board-views.mjs";
		const root = makeTree({
			"src/cloudforest/pages/config.mjs": {
				scripts: {
					entry,
					deferred: { entry: deferred, out: "cloudforest/board-views.js" },
				},
			},
			[entry]: "export function startPage() {}",
			[deferred]: "export function startBoardViews() {}",
			[builder]: "// Build the separate board views.",
			"tests/unit/cloudforest/bundle.test.mjs": "",
		});
		commitFixture(root);
		appendFileSync(join(root, builder), "\n// A changed board output.\n");
		const plan = selectPlan(root);
		assert.ok(plan.units.includes("tests/unit/cloudforest/bundle.test.mjs"));
		assert.deepEqual(
			plan.browser
				.filter((row) => ["frames", "presses", "motion"].includes(row.runner))
				.map((row) => row.runner),
			["frames", "motion", "presses"],
		);
		assert.deepEqual(plan.build, ["cloudforest"]);
	});
});

describe("browser suite import selection", () => {
	after(removeTrees);
	for (const suite of ["look", "table"]) {
		for (const transitive of [false, true])
			it(`schedules the ${suite} browser suite when its ${transitive ? "transitive" : "direct"} import changes`, () => {
				const source = "scripts/look/page.mjs";
				const proof =
					suite === "table"
						? "tests/table/cycle-presses.test.mjs"
						: "tests/look/capture.test.mjs";
				const root = makeTree({
					"src/cloudforest/pages/config.mjs": {},
					[source]: "export const page = 1;",
					"scripts/look/reader.mjs": 'export { page } from "./page.mjs";',
					[proof]: `import { page } from "../../scripts/look/${transitive ? "reader" : "page"}.mjs"; void page;`,
				});
				commitFixture(root);
				appendFileSync(join(root, source), "\n// A changed input.");
				const plan = selectPlan(root);
				assert.deepEqual(plan.files, [source]);
				assert.ok(
					plan.browser.some(
						(row) =>
							row.runner === suite &&
							(suite !== "table" || row.site === "cloudforest"),
					),
				);
				assert.ok(!plan.units.includes(proof));
			});
	}

	for (const runner of [
		"addresses",
		"frames",
		"geometry",
		"motion",
		"presses",
		"loader",
	]) {
		it(`schedules the ${runner} runner when its imported input changes`, () => {
			const input = "scripts/look/reader.mjs";
			const root = makeTree({
				"src/cloudforest/pages/config.mjs": {},
				[input]: "export const reader = 1;",
				["tests/" + runner + "/run.mjs"]:
					'import { reader } from "../../scripts/look/reader.mjs"; void reader;',
			});
			commitFixture(root);
			appendFileSync(join(root, input), "\n// A changed input.");
			const plan = selectPlan(root);
			assert.deepEqual(plan.files, [input]);
			assert.ok(plan.browser.some((row) => row.runner === runner));
		});
	}
});

it("a public product module entry selects its registered addresses", () => {
	const addressRule = SELECTION_RULES.find(
		(rule) =>
			rule.browser?.includes("addresses") &&
			rule.match?.test("src/cloudballoon/pages.json"),
	);
	assert.ok(addressRule.match.test("src/cloudballoon/app.mjs"));
	assert.ok(addressRule.match.test("src/cloudballoon/pages.json"));
	assert.equal(
		addressRule.match.test("tests/unit/cloudballoon/startup.test.mjs"),
		false,
	);
});

it("selects creature press proof when creature motion alone changes", (t) => {
	t.after(removeTrees);
	const motion = "src/cloudforest/features/table/managers/creature-motion.mjs";
	const proof = "tests/unit/cloudforest/creature-press.test.mjs";
	const entry = "src/cloudforest/app.mjs";
	const root = makeTree({
		"src/cloudforest/pages/config.mjs": { scripts: { entry } },
		[entry]: `import { bindCreatures } from "./features/table/managers/creature-motion.mjs"; export function startPage() { bindCreatures(); }`,
		[motion]: "export function bindCreatures() {}",
		[proof]: readFileSync(
			new URL("../cloudforest/creature-press.test.mjs", import.meta.url),
			"utf8",
		),
		"tests/unit/cloudforest/bundle.test.mjs": "",
	});
	commitFixture(root);
	appendFileSync(join(root, motion), "\n// Change creature motion.");
	const plan = selectPlan(root);
	assert.deepEqual(plan.files, [motion]);
	assert.ok(plan.units.includes(proof), plan.units.join("\n"));
});
