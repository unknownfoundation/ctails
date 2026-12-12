// Select tests and checks for isolated source, registry and documentation changes.
import { initializePageInputs } from "../../../src/cloudforest/pages/page-inputs.mjs";
import { writeFixtureSiteRegistry } from "../../lib/site-registry.mjs";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { it } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

initializePageInputs();

const SCRIPT = fileURLToPath(
	new URL("../../../scripts/test/tests-for-change.mjs", import.meta.url),
);

function fixture(t, siteFolder = "", { engineBundled = true } = {}) {
	const root = mkdtempSync(join(tmpdir(), "test-selection-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	function writeAt(path, value) {
		const file = join(root, path);
		mkdirSync(dirname(file), { recursive: true });
		writeFileSync(
			file,
			path.endsWith("/pages/config.mjs")
				? "export const PAGE_CONFIG = " + value + ";\n"
				: value,
		);
	}
	const write = (path, value) => writeAt(join(siteFolder, path), value);
	const git = (...args) => {
		if (args[0] === "add" && args[1] === ".")
			writeFixtureSiteRegistry(join(root, siteFolder), { refresh: true });
		return execFileSync("git", ["-C", root, ...args], {
			encoding: "utf8",
		}).trim();
	};
	git("init", "-q");
	for (const site of ["cloudballoon", "cloudsoup"]) {
		const styles =
			site === "cloudballoon"
				? { entry: "src/cloudballoon/styles/app.css" }
				: undefined;
		if (styles) write(styles.entry, '@import "../../shared/page.css";');
		const entry = "src/" + site + "/app.mjs";
		const scripts = { entry };
		write(
			"src/" + site + "/pages/config.mjs",
			JSON.stringify({ styles, scripts }),
		);
		write("src/" + site + "/lib/engine.mjs", "export const draw = () => 1;");
		write(
			entry,
			engineBundled
				? 'import { draw } from "./lib/engine.mjs"; export function startPage() { return draw(); }'
				: "export function startPage() {}",
		);

		write(
			"tests/unit/" + site + "/state.mjs",
			"export { draw } from '../../../src/" + site + "/lib/engine.mjs';",
		);
		write(
			"tests/unit/" + site + "/advance.test.mjs",
			"import { draw } from './state.mjs';",
		);
		if (site === "cloudballoon")
			write(
				"tests/unit/" + site + "/bundle.test.mjs",
				"// Copy the browser bundle.",
			);
		write(
			"tests/unit/" + site + "/unrelated.test.mjs",
			"// A different subject.",
		);
	}
	write("src/shared/page.css", "p { color: red; }");
	write("docs/development/tests.md", "# Testing");
	for (const path of [
		"tests/integration/checks/product-records.test.mjs",
		"tests/unit/build/site.test.mjs",
		"tests/unit/cloudforest/bundle.test.mjs",
		"tests/unit/shared/keyboard.test.mjs",
		"tests/unit/shared/storage-ownership.test.mjs",
		"tests/unit/scripts/forest-run-game.test.mjs",
		"tests/unit/scripts/forest-run-report.test.mjs",
		"tests/unit/scripts/forest-runs.test.mjs",
	])
		write(path, "// Required by the selection rules.");
	git("add", ".");
	const tree = git("write-tree");
	const run = (...args) =>
		spawnSync(
			process.execPath,
			[SCRIPT, "--root=" + join(root, siteFolder), ...args],
			{ encoding: "utf8" },
		);
	return { git, root, run, tree, write, writeAt };
}

it("an engine change selects transitive consumers and the browser bundle for its own product", (t) => {
	const { run, tree, write } = fixture(t);
	write("src/cloudballoon/lib/engine.mjs", "export const draw = () => 2;");
	const result = run(tree, "--json");
	assert.equal(result.status, 0, result.stderr);
	const plan = JSON.parse(result.stdout);
	assert.deepEqual(plan.units, [
		"tests/unit/cloudballoon/advance.test.mjs",
		"tests/unit/cloudballoon/bundle.test.mjs",
	]);
	assert.deepEqual(plan.build, ["cloudballoon"]);
	assert.ok(
		plan.browser.some(
			(row) => row.runner === "presses" && row.site === "cloudballoon",
		),
	);
	assert.ok(plan.browser.every((row) => row.site === "cloudballoon"));
});

for (const [site, view, checks] of [
	["cloudsoup", "reference/views/overview", ["robots"]],
	["cloudforest", "rules/views/game-cards", ["assets"]],
	["cloudforest", "about/about", ["assets", "robots"]],
	["cloudballoon", "quiz/views/home", ["texts"]],
]) {
	it(`selects markup proof when ${site} changes only ${view}`, (t) => {
		const { git, run, write } = fixture(t);
		const subject = `src/${site}/features/${view}.mjs`;
		const proof = `tests/unit/${site}/render-page.build.mjs`;
		if (site === "cloudforest") write(`src/${site}/pages/config.mjs`, "{}");
		write(subject, 'export const page = "<main>Before</main>";');
		write(proof, "// A page-rendering test.");
		for (const check of checks)
			write(`scripts/check/${check}.mjs`, "// A content check.");
		git("add", ".");
		const tree = git("write-tree");
		write(subject, 'export const page = "<main>After</main>";');
		const result = run(tree, "--json");
		assert.equal(result.status, 0, result.stderr);
		const plan = JSON.parse(result.stdout);
		for (const name of checks)
			assert.ok(
				plan.checks.some((check) => check.name === name),
				name,
			);
		assert.ok(plan.units.includes(proof));
		assert.ok(
			plan.browser.some(
				(check) => check.runner === "geometry" && check.site === site,
			),
		);
	});
}

it("selects actual imports through a chain and ignores import lookalikes in comments", (t) => {
	const { git, run, write } = fixture(t);
	const source = "src/cloudballoon/lib/engine.mjs";
	const direct = "tests/unit/cloudballoon/direct.test.mjs";
	const decoy = "tests/unit/cloudballoon/decoy.test.mjs";
	write(
		direct,
		"import { draw } from '../../../src/cloudballoon/lib/engine.mjs';",
	);
	write(
		decoy,
		"// import { draw } from '../../../src/cloudballoon/lib/engine.mjs';",
	);
	git("add", ".");
	const tree = git("write-tree");
	write(source, "export const draw = () => 2;");
	const result = run(tree, "--json");
	assert.equal(result.status, 0, result.stderr);
	assert.deepEqual(JSON.parse(result.stdout).units, [
		"tests/unit/cloudballoon/advance.test.mjs",
		"tests/unit/cloudballoon/bundle.test.mjs",
		direct,
	]);
});

for (const [test, subject] of [
	["address", "adapters/address.mjs"],
	["browser-stores", "features/table/managers/table-opening.mjs"],
	["saved-game", "features/setup/managers/areas.mjs"],
	["sound", "features/table/managers/sound-cues.mjs"],
])
	it("selects the Forest " + test + " probe when its subject changes", (t) => {
		const { git, run, write } = fixture(t);
		const file = "src/cloudforest/" + subject;
		const proof = "tests/unit/cloudforest/" + test + ".test.mjs";
		write("src/cloudforest/pages/config.mjs", "{}");
		write(file, "export const ready = true;");
		write(
			"tests/unit/cloudforest/module-probe.mjs",
			readFileSync(
				new URL("../../unit/cloudforest/module-probe.mjs", import.meta.url),
				"utf8",
			),
		);
		write(
			proof,
			readFileSync(new URL("../../../" + proof, import.meta.url), "utf8"),
		);
		git("add", ".");
		const tree = git("write-tree");
		write(file, "export const ready = false;");
		const result = run(tree, "--json");
		assert.equal(result.status, 0, result.stderr);
		const plan = JSON.parse(result.stdout);
		assert.ok(plan.units.includes(proof), plan.units.join("\n"));
	});

for (const source of [
	"src/shared/interaction/window.mjs",
	"src/cloudsunset/app.mjs",
]) {
	it(
		"the Sunset entry graph selects its pages when " + source + " changes",
		(t) => {
			const { git, run, write } = fixture(t);
			const entry = "src/cloudsunset/app.mjs";
			const shared = "src/shared/interaction/window.mjs";
			const proof = "tests/unit/cloudsunset/page.build.mjs";
			write(
				"src/cloudsunset/pages/config.mjs",
				JSON.stringify({ scripts: { out: "cloudsunset/sunset.js", entry } }),
			);
			write(
				entry,
				'import { ready } from "../shared/interaction/window.mjs"; export function startPage() { return ready; }',
			);
			write(shared, "export const ready = true;");
			write(proof, "// The built page proof.");
			git("add", ".");
			const tree = git("write-tree");
			write(
				source,
				source === shared
					? "export const ready = false;"
					: "export function startPage() {}",
			);
			const result = run(tree, "--json");
			assert.equal(result.status, 0, result.stderr);
			const plan = JSON.parse(result.stdout);
			assert.ok(plan.build.includes("cloudsunset"));
			assert.ok(plan.units.includes(proof));
			assert.ok(
				plan.browser.some(
					(row) => row.site === "cloudsunset" && row.runner === "presses",
				),
			);
			assert.ok(
				plan.browser.some(
					(row) => row.site === "cloudsunset" && row.runner === "frames",
				),
			);
			assert.ok(
				plan.browser
					.filter((row) => ["frames", "presses", "motion"].includes(row.runner))
					.every((row) => row.site === "cloudsunset"),
			);
		},
	);
}

for (const [site, pageTest] of [
	["cloudsunset", "page.build.mjs"],
	["cloudsoup", "page-script.build.mjs"],
]) {
	it(`a page script change selects the existing page tests for ${site}`, (t) => {
		const { git, run, write } = fixture(t);
		const script = "src/" + site + "/features/page.mjs";
		const test = "tests/unit/" + site + "/" + pageTest;
		write(
			"src/" + site + "/pages/config.mjs",
			JSON.stringify({ scripts: { entry: script } }),
		);
		write(script, "export function startPage() { return 1; }");
		write(test, "// Exercises the built page script.");
		git("add", ".");
		const tree = git("write-tree");
		write(script, "export function startPage() { return 2; }");

		const result = run(tree, "--json");
		assert.equal(result.status, 0, result.stderr);
		assert.deepEqual(JSON.parse(result.stdout).units, [test]);
	});
}

it("a page script change fails when the product’s required bundle test is missing", (t) => {
	const { git, root, run, write } = fixture(t);
	const bundle = "tests/unit/cloudballoon/bundle.test.mjs";
	git("rm", "--cached", bundle);
	rmSync(join(root, bundle));
	const tree = git("write-tree");
	write("src/cloudballoon/lib/engine.mjs", "export const draw = () => 2;");

	const result = run(tree, "--json");
	assert.equal(result.status, 2, result.stderr + result.stdout);
	assert.equal(
		result.stderr.trim(),
		"tests-for-change: " + bundle + ": missing test file",
	);
	assert.equal(result.stdout, "");
});

it("N012 selects the nested test that reaches a changed shared builder through a second builder", (t) => {
	const { git, run, write } = fixture(t);
	write("scripts/build/page-content.mjs", 'export const title = "Before";');
	write(
		"scripts/build/render-page.mjs",
		`import { createRequire } from 'node:module';
    const require = createRequire(import.meta.url);
    export const title = require('./page-content.mjs').title;`,
	);
	const consumer = "tests/unit/cloudballoon/nested/render.test.mjs";
	write(
		consumer,
		"import { title } from '../../../../scripts/build/render-page.mjs';",
	);
	write(
		"tests/unit/cloudsoup/nested/render.test.mjs",
		"import { draw } from '../state.mjs';",
	);
	git("add", ".");
	const tree = git("write-tree");
	write("scripts/build/page-content.mjs", 'export const title = "After";');

	const result = run(tree, "--json");
	assert.equal(result.status, 0, result.stderr);
	assert.deepEqual(JSON.parse(result.stdout).units, [consumer]);
});

it("selects a nested integration test for a change reached through its imports", (t) => {
	const { git, run, write } = fixture(t);
	const test = "tests/integration/build/nested/records.test.mjs";
	const subject = "scripts/build/records.mjs";
	write(subject, "export const records = [];");
	write(
		"tests/integration/build/records.mjs",
		"export { records } from '../../../scripts/build/records.mjs';",
	);
	write(test, "import { records } from '../records.mjs';");
	write(
		"tests/integration/build/nested/unrelated.test.mjs",
		"// A different build.",
	);
	git("add", ".");
	const tree = git("write-tree");
	write(subject, "export const records = [null];");

	const result = run(tree, "--json");
	assert.equal(result.status, 0, result.stderr);
	assert.deepEqual(JSON.parse(result.stdout).units, [test]);
});

it("SC.02 refuses a missing test named by a selection rule", (t) => {
	const { git, root, run, write } = fixture(t);
	const path = "tests/integration/checks/product-records.test.mjs";
	git("rm", "--cached", path);
	rmSync(join(root, path));
	const tree = git("write-tree");
	write("data/cloudballoon/quiz.json", "{}");
	const missing = run(tree, "--json");
	assert.equal(missing.status, 2, missing.stderr + missing.stdout);
	assert.ok(
		missing.stderr.includes(path + ": missing test file"),
		missing.stderr,
	);
	assert.equal(missing.stdout, "");

	write(path, "// Checks every product record.");
	const present = run(tree, "--json");
	assert.equal(present.status, 0, present.stderr);
	assert.deepEqual(JSON.parse(present.stdout).units, [path]);
});

it("SC.02 names a tracked test missing from the working tree even when other tests are present", (t) => {
	const { root, run, tree } = fixture(t);
	const path = "tests/unit/cloudsoup/advance.test.mjs";
	rmSync(join(root, path));
	const missing = run(tree, "--json");
	assert.equal(missing.status, 2, missing.stderr + missing.stdout);
	assert.ok(
		missing.stderr.includes(path + ": missing test file"),
		missing.stderr,
	);
});

it("SC.02 leaves removed source files and test helpers out of the missing-test check", (t) => {
	const { git, root, run, write } = fixture(t);
	const source = "src/cloudballoon/lib/obsolete.mjs";
	const helper = "tests/unit/cloudballoon/obsolete-fixture.mjs";
	for (const path of [source, helper]) write(path, "// Standalone fixture.");
	git("add", ".");
	const tree = git("write-tree");
	for (const path of [source, helper]) rmSync(join(root, path));

	const result = run(tree, "--json");
	assert.equal(result.status, 0, result.stderr);
	assert.deepEqual(JSON.parse(result.stdout).files, [source, helper]);
});

for (const input of [
	"scripts/check/product-records.mjs",
	"scripts/check/product-records/files.mjs",
	"scripts/check/all.mjs",
	"scripts/build/schema.mjs",
	"data/cloudballoon/areas/storage.json",
	"data/cloudsoup/schemas/area.schema.json",
	"data/cloudforest/content/seats.json",
	"src/cloudsunset/config/entry-icons.json",
	"src/cloudsoup/pages.json",
	"src/shared/assets/fonts/fonts.css",
	"src/shared/assets/icons/service.svg",
]) {
	it(
		"selects the product records integration test when " + input + " changes",
		(t) => {
			const { git, run, write } = fixture(t);
			const test = "tests/integration/checks/product-records.test.mjs";
			write(
				test,
				"new URL('../../../scripts/check/all.mjs', import.meta.url);",
			);
			write("tests/integration/checks/other.test.mjs", "// A different check.");
			write(
				"scripts/check/product-records.mjs",
				"import './product-records/files.mjs';",
			);
			write(
				"scripts/check/product-records/files.mjs",
				"import '../../build/schema.mjs';",
			);
			write("scripts/check/all.mjs", "// Runs each requested check.");
			if (!input.startsWith("scripts/check/")) write(input, "{}");
			git("add", ".");
			const tree = git("write-tree");
			write(input, "// Changed");

			const result = run(tree, "--json");
			assert.equal(result.status, 0, result.stderr);
			const expected = [test];
			assert.deepEqual(JSON.parse(result.stdout).units, expected);

			const commands = run(tree);
			assert.equal(commands.status, 0, commands.stderr);
			assert.ok(
				commands.stdout
					.split("\n")
					.includes(
						"node scripts/build/node-version.mjs && node --test " +
							expected.join(" "),
					),
				commands.stdout,
			);
		},
	);
}

it("a shared stylesheet selects whole-product address checks and visual runs for manifest consumers", (t) => {
	const { git, run, tree, write } = fixture(t);
	write("src/shared/page.css", "p { color: blue; }");
	git("add", ".");
	const end = git("write-tree");
	write("docs/development/tests.md", "# Changed in the working tree");
	const result = run(tree + ".." + end, "--json");
	assert.equal(result.status, 0, result.stderr);
	const plan = JSON.parse(result.stdout);
	assert.deepEqual(plan.files, ["src/shared/page.css"]);
	assert.deepEqual(plan.build, ["cloudballoon", "cloudsoup"]);
	assert.deepEqual(plan.units, []);
	assert.deepEqual(plan.browser, [
		{ runner: "addresses", site: "cloudballoon" },
		{ runner: "addresses", site: "cloudsoup" },
		...["frames", "geometry", "motion"].map((runner) => ({
			runner,
			site: "cloudballoon",
		})),
	]);
});

it("a README edit selects the documentation and mentions checks and no site work", (t) => {
	const { run, tree, write } = fixture(t);
	write("README.md", "# Run only what the change touches");
	const result = run(tree, "--json");
	assert.equal(result.status, 0, result.stderr);
	const plan = JSON.parse(result.stdout);
	assert.deepEqual(plan.checks, [
		{ name: "docpaths" },
		{ name: "docs" },
		{ name: "mentions" },
	]);
	assert.deepEqual(plan.build, []);
	assert.deepEqual(plan.units, []);
	assert.deepEqual(plan.browser, []);
});

for (const [path, generators] of [
	["src/shared/config/keyboard.json", ["cloudballoon", "cloudsoup"]],
	["src/shared/storage-keys.json", ["family"]],
]) {
	it(`F-11 selects docs and docpaths when only ${path} changes`, (t) => {
		const { git, run, write } = fixture(t);
		write(path, "{}");
		git("add", ".");
		const tree = git("write-tree");
		write(path, "{\n}");

		const result = run(tree, "--json");
		assert.equal(result.status, 0, result.stderr);
		const plan = JSON.parse(result.stdout);
		assert.deepEqual(plan.files, [path]);
		assert.deepEqual(plan.generate, generators);
		assert.deepEqual(
			plan.checks.filter(({ name }) => name === "docs" || name === "docpaths"),
			[{ name: "docpaths" }, { name: "docs" }],
		);
	});
}

it("selects the mentions check for source, schema and fixture comments", (t) => {
	for (const [path, comment] of [
		["scripts/build/entries.mjs", "// Entry points"],
		[
			"data/cloudsoup/schemas/fixture.schema.json",
			'{"$comment":"Test records"}',
		],
		["tests/geometry/fixtures/dist/marker.html", "<!-- Marker -->"],
	]) {
		const { run, tree, write } = fixture(t);
		write(path, comment);
		const result = run(tree, "--json");
		assert.equal(result.status, 0, result.stderr);
		assert.ok(
			JSON.parse(result.stdout).checks.some((row) => row.name === "mentions"),
			path,
		);
	}
});

it("RP.01 selects changed-address reports and uses them for browser runs at 360 px", (t) => {
	const { run, tree, write } = fixture(t);
	write("data/cloudballoon/quiz.json", "{}");
	write("src/cloudsoup/locales/site.json", "{}");
	const result = run(tree);
	assert.equal(result.status, 0, result.stderr);
	const commands = result.stdout.trim().split("\n");
	assert.ok(
		commands.includes(
			'node scripts/test/changed-pages.mjs cloudballoon --against="$REFERENCE" --list=reports/addresses/changed-cloudballoon.txt',
		),
	);
	assert.deepEqual(
		commands.filter((line) =>
			/^node tests\/(?:addresses|frames|geometry|presses)\//.test(line),
		),
		[
			"node tests/addresses/run.mjs cloudballoon",
			"node tests/addresses/run.mjs cloudsoup",
			'node tests/frames/run.mjs cloudballoon --all --only=reports/addresses/changed-cloudballoon.txt --against="$REFERENCE" --views=360',
			'node tests/frames/run.mjs cloudsoup --all --only=reports/addresses/changed-cloudsoup.txt --against="$REFERENCE" --views=360',
			"node tests/geometry/run.mjs cloudballoon --only=reports/addresses/changed-cloudballoon.txt --views=360",
			"node tests/geometry/run.mjs cloudsoup --only=reports/addresses/changed-cloudsoup.txt --views=360",
			'node tests/presses/run.mjs cloudballoon --only=reports/addresses/changed-cloudballoon.txt --against="$REFERENCE" --views=360',
			'node tests/presses/run.mjs cloudsoup --only=reports/addresses/changed-cloudsoup.txt --against="$REFERENCE" --views=360',
		],
	);
});

it("generated quiz data selects local build, test and check commands", (t) => {
	const { run, tree, write } = fixture(t);
	write("data/cloudballoon/quiz.json", "{}");
	write("tests/unit/cloudballoon/page-build.build.mjs", "// The built quiz.");
	const result = run(tree);
	assert.equal(result.status, 0, result.stderr);
	const commands = result.stdout.trim().split("\n");
	assert.ok(commands.includes("node scripts/build/build.mjs cloudballoon"));
	assert.ok(
		commands.includes(
			"node scripts/build/node-version.mjs && node --test tests/integration/checks/product-records.test.mjs tests/unit/cloudballoon/page-build.build.mjs",
		),
	);
	assert.ok(
		commands.includes("npm run check -- balloon-catalogue cloudballoon"),
	);
	assert.ok(commands.includes("npm run check -- texts cloudballoon"));
	assert.deepEqual(Object.keys(JSON.parse(run(tree, "--json").stdout)).sort(), [
		"assemble",
		"browser",
		"build",
		"checks",
		"compare",
		"files",
		"generate",
		"measure",
		"units",
	]);
});

it("prints the prerequisites before test paths and quotes path arguments for the shell", (t) => {
	const { git, run, write } = fixture(t);
	write(
		"tests/unit/cloudballoon/area checks/quiz.build.mjs",
		"// The built quiz.",
	);
	git("add", ".");
	const tree = git("write-tree");
	write("data/cloudballoon/quiz.json", "{}");
	const result = run(tree);
	assert.equal(result.status, 0, result.stderr);
	const commands = result.stdout.trim().split("\n");
	const test =
		"node scripts/build/node-version.mjs && node --test tests/integration/checks/product-records.test.mjs 'tests/unit/cloudballoon/area checks/quiz.build.mjs'";
	assert.ok(commands.includes(test), result.stdout);
	assert.ok(
		commands.indexOf("node scripts/build/build.mjs cloudballoon") <
			commands.indexOf(test),
	);
	const list =
		'node scripts/test/changed-pages.mjs cloudballoon --against="$REFERENCE" --list=reports/addresses/changed-cloudballoon.txt';
	assert.ok(commands.includes(list), result.stdout);
	assert.ok(
		commands.indexOf(list) <
			commands.findIndex((command) => command.startsWith("node tests/")),
	);
});

it("changes to area names and task IDs select the checks that read those records", (t) => {
	const { run, tree, write } = fixture(t);
	write("data/cloudballoon/areas/fixture.json", "{}");
	write("data/cloudballoon/task-ids.json", "[]");
	const result = run(tree);
	assert.equal(result.status, 0, result.stderr);
	const commands = result.stdout.trim().split("\n");
	assert.ok(commands.includes("npm run check -- areas"));
	assert.ok(commands.includes("npm run check -- supplements cloudballoon"));
});

it("limits changed paths to the site inside a larger checkout", (t) => {
	const { run, tree, write, writeAt } = fixture(t, "products/site");
	const path = "src/cloudballoon/lib/engine.mjs";
	write(path, "export const draw = () => 2;");
	writeAt("data/cloudsoup/example.json", "{}");
	writeAt("scripts/build/site.mjs", "// Sibling assembly.");
	const result = run(tree, "--json");
	assert.equal(result.status, 0, result.stderr);
	const plan = JSON.parse(result.stdout);
	assert.deepEqual(plan.files, [path]);
	assert.equal(plan.assemble, false);
});

it("selects local test import chains without following imports outside the site", (t) => {
	const { git, root, run, write, writeAt } = fixture(t, "products/site");
	const path = "src/cloudballoon/lib/engine.mjs";
	writeAt("outside.mjs", "import './" + path + "';");
	symlinkSync("../../outside.mjs", join(root, "products/site/bridge.mjs"));
	write(
		"tests/unit/cloudballoon/outside.test.mjs",
		"import '../../../bridge.mjs';",
	);
	git("add", ".");
	const tree = git("write-tree");
	write(path, "export const draw = () => 2;");
	const result = run(tree, "--json");
	assert.equal(result.status, 0, result.stderr);
	assert.deepEqual(JSON.parse(result.stdout).units, [
		"tests/unit/cloudballoon/advance.test.mjs",
		"tests/unit/cloudballoon/bundle.test.mjs",
	]);
});

it("builds the public products before assembly and checks the assembled links", (t) => {
	const { git, run, write } = fixture(t);
	for (const site of ["cloudforest", "cloudsunset"])
		write("src/" + site + "/pages/config.mjs", "{}");
	git("add", ".");
	const tree = git("write-tree");
	write("scripts/build/site.mjs", "// Assemble the app builds.");
	const result = run(tree);
	assert.equal(result.status, 0, result.stderr);
	const commands = result.stdout
		.trim()
		.split("\n")
		.filter(
			(command) =>
				command.split(" && ").at(-1).startsWith("node scripts/build/") ||
				command.startsWith("npm run check -- links"),
		);
	assert.deepEqual(commands, [
		"node scripts/build/build.mjs cloudballoon",
		"node scripts/build/build.mjs cloudforest",
		"node scripts/build/build.mjs cloudsoup",
		"node scripts/build/build.mjs cloudsunset",
		"node scripts/build/site.mjs",
		"npm run check -- links --assembled=dist",
	]);
});

it("a renamed app source prints the byte comparison from the site root", (t) => {
	const { git, run, tree } = fixture(t, "", { engineBundled: false });
	git(
		"mv",
		"src/cloudballoon/lib/engine.mjs",
		"src/cloudballoon/lib/render.mjs",
	);
	const result = run(tree);
	assert.equal(result.status, 0, result.stderr);
	assert.ok(
		result.stdout
			.trim()
			.split("\n")
			.includes(
				'node tests/pages/run.mjs cloudballoon --against="$REFERENCE" --strict',
			),
	);
});

it("C08 credits a cross-product rename to both names and keeps adds and deletes distinct", (t) => {
	const { git, root, run, tree, write } = fixture(t, "", {
		engineBundled: false,
	});
	const oldPath = "src/cloudballoon/lib/engine.mjs";
	const newPath = "src/cloudsoup/lib/balloon-engine.mjs";
	const compare = () => {
		const result = run(tree);
		assert.equal(result.status, 0, result.stderr);
		return result.stdout
			.trim()
			.split("\n")
			.filter((command) => command.startsWith("node tests/pages/run.mjs "));
	};
	git("mv", oldPath, newPath);
	assert.deepEqual(compare(), [
		'node tests/pages/run.mjs cloudballoon --against="$REFERENCE" --strict',
		'node tests/pages/run.mjs cloudsoup --against="$REFERENCE" --strict',
	]);

	rmSync(join(root, newPath));
	write(newPath, "export const resize = (width) => width + 1234567890;");
	git("add", "--", newPath);
	assert.deepEqual(compare(), []);
});

it("a Forest interface change selects its table suite once as a browser run", (t) => {
	const { git, run, write } = fixture(t);
	write("src/cloudforest/pages/config.mjs", "{}");
	write("tests/table/nested/setup.test.mjs", "// The built table in Chrome");
	git("add", ".");
	const tree = git("write-tree");
	write("src/cloudforest/features/table.js", "// Table controls");
	write(
		"src/cloudforest/components/table/table.css",
		"button { color: blue; }",
	);
	write(
		"src/cloudsoup/features/search/search-manager.js",
		"// Search controls",
	);
	const result = run(tree, "--json");
	assert.equal(result.status, 0, result.stderr);
	const plan = JSON.parse(result.stdout);
	assert.deepEqual(
		plan.browser.filter((row) => row.runner === "table"),
		[{ runner: "table", site: "cloudforest" }],
	);
	assert.ok(!plan.units.includes("tests/table/nested/setup.test.mjs"));

	const commands = run(tree).stdout.trim().split("\n");
	assert.equal(
		commands.filter(
			(command) => command === "node scripts/test/browser.mjs table",
		).length,
		1,
	);
});

for (const [path, measures] of [
	["src/cloudforest/adapters/checkpoint-store.mjs", []],
	["src/cloudforest/pages/rules.mjs", ["cloudforest"]],
	["data/cloudforest/deck/cards.json", ["cloudforest"]],
	["data/cloudforest/deck/areas.json", ["cloudforest"]],
	["data/cloudforest/deck/pages.json", []],
	["src/cloudforest/config/rules/ladder.json", ["cloudforest"]],
	["src/cloudforest/engine/games/game-ladder.mjs", ["cloudforest"]],
	["src/cloudforest/engine/games/game-flash.mjs", ["cloudforest"]],
	["scripts/lib/forest-run-game.mjs", ["cloudforest"]],
]) {
	it(`CB.13 recommends played games for a runner input (${path})`, (t) => {
		const { git, run, write } = fixture(t);
		write("src/cloudforest/pages/config.mjs", "{}");
		if (path.endsWith(".mjs") && measures.length) {
			write("scripts/test/forest-runs.mjs", 'import "../../' + path + '";');
		}
		git("add", ".");
		const tree = git("write-tree");
		write(path, "{}");
		const result = run(tree, "--json");
		assert.equal(result.status, 0, result.stderr);
		assert.deepEqual(JSON.parse(result.stdout).measure, measures);
		const commands = run(tree);
		assert.equal(commands.status, 0, commands.stderr);
		assert.equal(
			commands.stdout.includes(
				"# Optional played games: node scripts/test/forest-runs.mjs",
			),
			Boolean(measures.length),
		);
		assert.doesNotMatch(
			commands.stdout,
			/^node scripts\/test\/forest-runs\.mjs/m,
		);
	});
}

for (const path of [
	"src/cloudballoon/app.mjs",
	"src/cloudballoon/pages/page.mjs",
	"src/cloudballoon/styles/page.css",
	"data/cloudballoon/quiz.json",
	"src/cloudballoon/pages.json",
]) {
	it("selects every address of the affected product for " + path, (t) => {
		const { run, tree, write } = fixture(t);
		write(
			path,
			path.endsWith(".mjs") ? "export function startPage() {}" : "{}",
		);
		const result = run(tree, "--json");
		assert.equal(result.status, 0, result.stderr);
		const plan = JSON.parse(result.stdout);
		assert.deepEqual(
			plan.browser.filter((row) => row.runner === "addresses"),
			[{ runner: "addresses", site: "cloudballoon" }],
		);
		assert.ok(plan.build.includes("cloudballoon"));
		const commands = run(tree).stdout.trim().split("\n");
		assert.ok(commands.includes("node tests/addresses/run.mjs cloudballoon"));
	});
}

it("a shared stylesheet selects the address gate of every public product", (t) => {
	const { git, run, write } = fixture(t);
	for (const site of ["cloudforest", "cloudsunset"])
		write("src/" + site + "/pages/config.mjs", "{}");
	git("add", ".");
	const tree = git("write-tree");
	write("src/shared/page.css", "p { color: blue; }");
	const result = run(tree, "--json");
	assert.equal(result.status, 0, result.stderr);
	const plan = JSON.parse(result.stdout);
	const products = ["cloudballoon", "cloudforest", "cloudsoup", "cloudsunset"];
	assert.deepEqual(
		plan.browser
			.filter((row) => row.runner === "addresses")
			.map((row) => row.site),
		products,
	);
	assert.deepEqual(plan.build, products);
});

for (const [command, look] of [
	["button-registry", true],
	["button-padding-and-forest", false],
]) {
	it("selects the fixture proof that runs " + command, (t) => {
		const { git, run, write } = fixture(t);
		const path = "scripts/test/" + command + ".mjs";
		const unit = "tests/unit/test/button-review.test.mjs";
		const browser = "tests/look/button-registry.test.mjs";
		for (const test of [unit, browser])
			write(
				test,
				readFileSync(new URL("../../../" + test, import.meta.url), "utf8"),
			);
		write(path, "export const probe = 'before';");
		git("add", ".");
		const base = git("write-tree");
		write(path, "export const probe = 'after';");
		const result = run(base, "--json");
		assert.equal(result.status, 0, result.stderr);
		const plan = JSON.parse(result.stdout);
		assert.deepEqual(plan.units, [unit]);
		assert.deepEqual(plan.browser, look ? [{ runner: "look" }] : []);
	});
}

for (const [document, ...proofs] of [
	["development/commands.md", "checks/repository-docs.test.mjs"],
	[
		"development/tests.md",
		"checks/command-groups.test.mjs",
		"checks/repository-docs.test.mjs",
	],
	["family/locales.md", "checks/interface-word-gates.test.mjs"],
	["family/acceptance.md", "build/product-guides.test.mjs"],
	["cloudballoon/rules/quiz.md", "build/product-guides.test.mjs"],
	[
		"cloudforest/states.md",
		"cloudforest/board-references.test.mjs",
		"cloudforest/pages.build.mjs",
	],
	...[
		"config",
		"rules/last-card",
		"rules/ladder",
		"rules/collect",
		"rules/flash",
	].map((name) => [
		"cloudforest/" + name + ".md",
		"cloudforest/shared-rules.test.mjs",
	]),
]) {
	it("selects the test files that read docs/" + document, (t) => {
		const { git, run, write } = fixture(t);
		const path = "docs/" + document;
		const files = proofs.map((proof) => "tests/unit/" + proof);
		write("src/cloudforest/pages/config.mjs", "{}");
		write(path, "# Before");
		for (const file of files)
			write(
				file,
				readFileSync(new URL("../../../" + file, import.meta.url), "utf8"),
			);
		git("add", ".");
		const base = git("write-tree");
		write(path, "# After");
		const result = run(base, "--json");
		assert.equal(result.status, 0, result.stderr);
		const plan = JSON.parse(result.stdout);
		assert.deepEqual(plan.files, [path]);
		assert.deepEqual(plan.units, files);
		assert.deepEqual(
			plan.build,
			document === "cloudforest/states.md" ? ["cloudforest"] : [],
		);
	});
}

it("SC.03 shared acceptance and loader changes select addresses for all public products", (t) => {
	const { git, run, write } = fixture(t);
	for (const site of ["cloudforest", "cloudsunset"])
		write("src/" + site + "/pages/config.mjs", "{}");
	for (const path of ["scripts/test/accept.mjs", "tests/loader/run.mjs"]) {
		git("add", ".");
		const tree = git("write-tree");
		write(path, "{}\n");
		const result = run(tree, "--json");
		assert.equal(result.status, 0, result.stderr);
		const plan = JSON.parse(result.stdout);
		const publicProducts = [
			"cloudballoon",
			"cloudforest",
			"cloudsoup",
			"cloudsunset",
		];
		assert.deepEqual(
			plan.browser
				.filter((row) => row.runner === "addresses")
				.map((row) => row.site),
			publicProducts,
		);
		assert.deepEqual(plan.build, publicProducts);
	}
});

it("a new synthesis dependency ships in the sound bundle and selects every sound consumer", async (t) => {
	const { root, git, run, write } = fixture(t);
	symlinkSync(
		fileURLToPath(new URL("../../../node_modules", import.meta.url)),
		join(root, "node_modules"),
		"dir",
	);
	const source = "src/shared/lib/synthesis-rate.mjs";
	const synthesis = "src/shared/sound/sound-synthesis.mjs";
	for (const path of [
		"scripts/repository/source-files.mjs",
		"scripts/build/places.mjs",
		"scripts/build/sound.mjs",
		"scripts/build/browser-bundle.mjs",
		"scripts/build/bundle-settings.mjs",
		"scripts/build/review-addresses.mjs",
		"scripts/build/module-syntax.mjs",
		"scripts/build/module-bindings.mjs",
		"src/shared/sound/sound-preference.mjs",
		"src/shared/sound/sound-player.mjs",
		synthesis,
		"src/shared/press-sound.mjs",
	]) {
		write(
			path,
			readFileSync(new URL("../../../" + path, import.meta.url), "utf8"),
		);
	}
	const synthesisCode = readFileSync(join(root, synthesis), "utf8");
	write(
		synthesis,
		'import { synthesisRate } from "../lib/synthesis-rate.mjs";\n' +
			synthesisCode.replace(
				"MS_PER_SECOND = 1000",
				"MS_PER_SECOND = synthesisRate",
			),
	);
	write(source, "export const synthesisRate = 1000;");
	git("add", ".");
	const tree = git("write-tree");
	const { soundScript, soundModulePaths } = await import(
		pathToFileURL(join(root, "scripts/build/sound.mjs")).href
	);
	const options = {
		title: "Fixture sound",
		settings: { sounds: {} },
		api: "fixtureSound",
	};
	const previous = soundScript(options);
	assert.doesNotMatch(previous, /\b2468\b/);
	write(source, "export const synthesisRate = 2468;");
	const shipped = soundScript(options);
	assert.match(shipped, /\b2468\b/);
	const result = run(tree, "--json");
	assert.equal(result.status, 0, result.stderr);
	const plan = JSON.parse(result.stdout);
	assert.deepEqual(
		plan.browser
			.filter((row) => row.runner === "presses" && row.sound)
			.map((row) => row.site),
		["cloudballoon", "cloudsoup"],
	);
	assert.ok(soundModulePaths().includes(source));
});

it("a transitive standalone search-loader dependency selects Soup and the loader proof", (t) => {
	const { git, run, write } = fixture(t);
	const entry = "src/shared/features/loader.mjs";
	const imported = "src/shared/features/part-state.mjs";
	write(
		"src/cloudsoup/pages/config.mjs",
		JSON.stringify({
			scripts: { entry: "src/cloudsoup/app.mjs" },
			dist: { files: ["shared/features/loader.js"] },
		}),
	);
	write(
		entry,
		'import { state } from "./part-state.mjs"; export function registerPartsLoader() { return state; }',
	);
	write(imported, "export const state = 1;");
	write("tests/unit/loader/loader.test.mjs", "// Loader proof.");
	git("add", ".");
	const tree = git("write-tree");
	write(imported, "export const state = 2;");
	const result = run(tree, "--json");
	assert.equal(result.status, 0, result.stderr);
	const plan = JSON.parse(result.stdout);
	assert.ok(plan.browser.some((row) => row.runner === "loader"));
	assert.ok(plan.units.includes("tests/unit/loader/loader.test.mjs"));
	assert.deepEqual(
		plan.browser
			.filter((row) => row.runner === "presses")
			.map((row) => row.site),
		["cloudsoup"],
	);
});

function planForBuilder({ git, run, write }, builder) {
	const path = "scripts/build/" + builder;
	write(path, "// Before.");
	git("add", ".");
	const baseline = git("write-tree");
	write(path, "// After.");
	const { status, stderr, stdout } = run(baseline, "--json");
	assert.equal(status, 0, stderr);
	const plan = JSON.parse(stdout);
	assert.deepEqual(plan.files, [path]);
	return plan;
}

for (const builder of [
	"parts-loader.mjs",
	"browser-bundle.mjs",
	"bundle-settings.mjs",
	"dist.mjs",
]) {
	it(
		"a standalone loader builder change selects the loader fixture: " + builder,
		(t) => {
			const prepared = fixture(t);
			const { write } = prepared;
			const proof = "tests/unit/loader/loader.test.mjs";
			write(
				"src/cloudsoup/pages/config.mjs",
				JSON.stringify({
					scripts: { entry: "src/cloudsoup/app.mjs" },
					dist: { files: ["shared/features/loader.js"] },
				}),
			);
			write(
				"src/shared/features/loader.mjs",
				"export function registerPartsLoader() {}",
			);
			write(proof, "// Loader proof.");
			const plan = planForBuilder(prepared, builder);
			assert.ok(plan.browser.some((row) => row.runner === "loader"));
			assert.ok(plan.units.includes(proof));
			assert.ok(plan.build.includes("cloudsoup"));
		},
	);
}

it("a sound builder change selects the sound press proof for scripts", (t) => {
	const plan = planForBuilder(fixture(t), "sound.mjs");
	assert.deepEqual(
		plan.browser
			.filter((row) => row.runner === "presses" && row.sound)
			.map((row) => row.site),
		["cloudballoon", "cloudsoup"],
	);
});
