// Directory records expose the arrangement without creating a checkout.
import assert from "node:assert/strict";
import { it } from "node:test";
import { checkToolLayout as inspectToolLayout } from "../../../../check/tool-layout/tool-layout.mjs";

const checkToolLayout = (entries) => {
	let report;
	assert.doesNotThrow(() => {
		report = inspectToolLayout(entries);
	});
	return report;
};

const code = "export const result = 'found';";

const readme = (paths) => ({
	path: "README.md",
	kind: "file",
	source: paths
		.map((path) => `- [${path}](${path}/) — Runs the fixture.`)
		.join("\n"),
});
const buildLayout = (files) => {
	const entries = new Map();
	for (const [file, source] of Object.entries(files)) {
		const path = file.slice("scripts/".length);
		const segments = path.split("/");
		for (let length = 1; length < segments.length; length++) {
			const folder = segments.slice(0, length).join("/");
			entries.set(folder, { path: folder, kind: "directory" });
		}
		entries.set(path, { path, kind: "file", source });
	}
	const paths = [...entries.values()]
		.filter(
			({ kind, path }) => kind === "directory" && path.split("/").length === 2,
		)
		.map(({ path }) => path);
	return [...entries.values(), readme(paths)];
};

it("requires a README entry for each tool and helper folder", () => {
	const paths = buildLayout({
		"scripts/check/probe/probe.mjs": code,
		"scripts/shared/reader/read.mjs": code,
	});
	assert.equal(checkToolLayout(paths).code, 0);

	const entries = paths.filter(({ path }) => path !== "README.md");
	const partial = readme(["check/probe", "shared/reader-extra"]);
	assert.deepEqual(checkToolLayout([...entries, partial]), {
		code: 1,
		lines: [
			"tool-layout: scripts/README.md: list shared/reader",
			"tool-layout: 2 tool and helper folders read, 1 finding",
		],
	});
	assert.deepEqual(checkToolLayout(entries), {
		code: 1,
		lines: [
			"tool-layout: scripts/README.md: missing tool index",
			"tool-layout: 2 tool and helper folders read, 1 finding",
		],
	});
});

it("accepts a tool entry, supported test suffixes and the shared role helper, and refuses retired qualifiers", () => {
	const roles = buildLayout({
		"scripts/build/site/site.mjs": 'import "../pages/read-pages.mjs";',
		"scripts/build/preview/preview.mjs":
			'import "../pages/read-pages.mjs"; import "../../shared/delivery/read-assets.mjs";',
		"scripts/build/pages/read-pages.mjs": code,
		"scripts/shared/delivery/read-assets.mjs": code,
		"scripts/build/site/site.test.mjs": code,
		"scripts/build/site/site.browser.test.mjs": code,
		"scripts/build/site/fixtures/site-fixture.mjs": code,
	});
	const result = checkToolLayout(roles);
	assert.equal(result.code, 0, result.lines.join("\n"));
	const retired = checkToolLayout(
		buildLayout({
			"scripts/build/site/site.mjs": code,
			"scripts/build/site/site.git.test.mjs": code,
			"scripts/build/site/site.build.test.mjs": code,
		}),
	);
	assert.deepEqual(retired.lines, [
		"tool-layout: build/site/site.git.test.mjs must use a supported test level",
		"tool-layout: build/site/site.build.test.mjs must use a supported test level",
		"tool-layout: 1 tool and helper folders read, 2 findings",
	]);
	assert.equal(retired.code, 1);
});

for (const [file, problem] of [
	["scripts/misc/report.mjs", "must be one of the scripts roles"],
	["scripts/build/site.mjs", "must be a named tool or helper folder"],
	[
		"scripts/build/Uppercase/Uppercase.mjs",
		"must be a named tool or helper folder",
	],
	[
		"scripts/check/imports/import-boundaries.test.mjs",
		"check/imports needs a matching entry or two importing tools",
	],
	[
		"scripts/build/unowned/read-deck.mjs",
		"needs a matching entry or two importing tools",
	],
	[
		"scripts/build/site/site.remote.test.mjs",
		"must use a supported test level",
	],
	[
		"scripts/build/site/fixtures/site.test.mjs",
		"must sit beside the tool entry",
	],
	[
		"scripts/build/site/site-fixture.mjs",
		"must sit in the tool's fixtures folder",
	],
]) {
	it(`refuses ${file}`, () => {
		const roles = buildLayout({
			"scripts/build/site/site.mjs": code,
			[file]: code,
		});
		const result = checkToolLayout(roles);
		assert.equal(result.code, 1, result.lines.join("\n"));
		assert.ok(
			result.lines.some((line) => line.includes(problem)),
			result.lines.join("\n"),
		);
	});
}

it("counts a helper importer only when it is a production tool of the same role", () => {
	const roles = buildLayout({
		"scripts/check/first/first.mjs": 'import "../records/read.mjs";',
		"scripts/check/first/first.test.mjs": 'import "../records/read.mjs";',
		"scripts/check/second/second.mjs": code,
		"scripts/check/second/second.test.mjs": 'import "../records/read.mjs";',
		"scripts/build/site/site.mjs": 'import "../../check/records/read.mjs";',
		"scripts/check/records/read.mjs": code,
	});

	const result = checkToolLayout(roles);

	assert.equal(result.code, 1, result.lines.join("\n"));
	assert.deepEqual(result.lines, [
		"tool-layout: build/site/site.mjs imports check/records/read.mjs from another tool role; use scripts/shared",
		"tool-layout: check/records needs a matching entry or two importing tools of its role",
		"tool-layout: 4 tool and helper folders read, 2 findings",
	]);
});

it("refuses a check that imports a build tool", () => {
	const roles = buildLayout({
		"scripts/build/site/site.mjs": code,
		"scripts/check/first/first.mjs": 'import "../../build/site/site.mjs";',
	});

	const result = checkToolLayout(roles);

	assert.equal(result.code, 1, result.lines.join("\n"));
	assert.deepEqual(result.lines, [
		"tool-layout: check/first/first.mjs imports build/site/site.mjs from another tool role; use scripts/shared",
		"tool-layout: 2 tool and helper folders read, 1 finding",
	]);
});

it("admits unit and integration test levels without counting them as tool folders", () => {
	const roles = buildLayout({
		"scripts/check/probe/probe.mjs": code,
		"scripts/tests/unit/check/probe/probe.test.mjs": code,
		"scripts/tests/integration/run/gates/gates.test.mjs": code,
	});
	assert.deepEqual(checkToolLayout(roles), {
		code: 0,
		lines: ["tool-layout: 1 tool and helper folders read, 0 findings"],
	});
});

it("refuses an unrecognized level under the tool test directory", () => {
	const roles = buildLayout({
		"scripts/tests/browser/browser.test.mjs": code,
	});
	assert.deepEqual(checkToolLayout(roles), {
		code: 1,
		lines: [
			"tool-layout: tests/browser must be a tool test level",
			"tool-layout: 0 tool and helper folders read, 1 finding",
		],
	});
});

it("reports each relative cross-role import or re-export and keeps unrelated specifiers", () => {
	const roles = buildLayout({
		"scripts/build/site/site.mjs": code,
		"scripts/check/probe/probe.mjs": [
			'import "../probe/local.mjs";',
			'import "node:fs";',
			'export { build } from "../../build/site/site.mjs";',
			'export * from "../../build/site/entry.mjs";',
			'await import("../../build/site/dynamic.mjs");',
			'require("../../build/site/common.mjs");',
			'find("../../build/site/unrelated.mjs");',
			"import(variable);",
		].join("\n"),
	});

	assert.deepEqual(checkToolLayout(roles), {
		code: 1,
		lines: [
			"tool-layout: check/probe/probe.mjs imports build/site/site.mjs from another tool role; use scripts/shared",
			"tool-layout: check/probe/probe.mjs imports build/site/entry.mjs from another tool role; use scripts/shared",
			"tool-layout: check/probe/probe.mjs imports build/site/dynamic.mjs from another tool role; use scripts/shared",
			"tool-layout: check/probe/probe.mjs imports build/site/common.mjs from another tool role; use scripts/shared",
			"tool-layout: 2 tool and helper folders read, 4 findings",
		],
	});
});

it("requires the test levels to be directories", () => {
	assert.deepEqual(
		checkToolLayout(buildLayout({ "scripts/tests/unit": code })),
		{
			code: 1,
			lines: [
				"tool-layout: tests/unit must be a tool test level",
				"tool-layout: 0 tool and helper folders read, 1 finding",
			],
		},
	);
});

it("does not count a plain helper as a second tool importing a folder", () => {
	const roles = buildLayout({
		"scripts/check/first/first.mjs": 'import "../records/read.mjs";',
		"scripts/check/second/read.mjs": 'import "../records/read.mjs";',
		"scripts/check/records/read.mjs": code,
	});

	assert.deepEqual(checkToolLayout(roles), {
		code: 1,
		lines: [
			"tool-layout: check/second needs a matching entry or two importing tools of its role",
			"tool-layout: check/records needs a matching entry or two importing tools of its role",
			"tool-layout: 3 tool and helper folders read, 2 findings",
		],
	});
});

it("recognizes a usable linked entry without inspecting it as a source file", () => {
	const paths = buildLayout({ "scripts/check/links/proof.test.mjs": code });
	const link = { path: "check/links/links.mjs", kind: "other", exists: true };
	assert.equal(checkToolLayout([...paths, link]).code, 0);

	assert.deepEqual(checkToolLayout([...paths, { ...link, exists: false }]), {
		code: 1,
		lines: [
			"tool-layout: check/links needs a matching entry or two importing tools of its role",
			"tool-layout: 1 tool and helper folders read, 1 finding",
		],
	});
});
