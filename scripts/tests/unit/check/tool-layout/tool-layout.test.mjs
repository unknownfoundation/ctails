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
	return [...entries.values()];
};

it("accepts a tool entry, supported test suffixes and the shared role helper, and refuses retired qualifiers", () => {
	const roles = buildLayout({
		"scripts/build/site/site.mjs": 'import "../pages/read-pages.mjs";',
		"scripts/build/preview.mjs":
			'import "./pages/read-pages.mjs"; import "../shared/delivery/read-assets.mjs";',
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
			"scripts/build/site/site.test.mjs": code,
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
	["scripts/build/Uppercase.mjs", "must be a named tool or helper"],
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
			"scripts/build/site/site.test.mjs": code,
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

it("accepts a listed system folder beside the roles and refuses an unlisted one", () => {
	const system = checkToolLayout(
		buildLayout({
			"scripts/build/site/site.mjs": code,
			"scripts/build/site/site.test.mjs": code,
			"scripts/design-system/design-system.mjs": code,
			"scripts/design-system/model/derive-catalogue.mjs": code,
		}),
	);
	assert.equal(system.code, 0, system.lines.join("\n"));
	const unlisted = checkToolLayout(
		buildLayout({
			"scripts/build/site/site.mjs": code,
			"scripts/build/site/site.test.mjs": code,
			"scripts/orchard-system/orchard-system.mjs": code,
		}),
	);
	assert.equal(unlisted.code, 1, unlisted.lines.join("\n"));
	assert.ok(
		unlisted.lines.some((line) =>
			line.includes("orchard-system must be one of the scripts roles"),
		),
		unlisted.lines.join("\n"),
	);
});

it("counts a helper importer only when it is a production tool of the same role", () => {
	const roles = buildLayout({
		"scripts/check/first/first.mjs": 'import "../records/read.mjs";',
		"scripts/check/first/first.test.mjs": 'import "../records/read.mjs";',
		"scripts/check/second/second.mjs": code,
		"scripts/check/second/second.test.mjs": 'import "../records/read.mjs";',
		"scripts/build/site.mjs": 'import "../check/records/read.mjs";',
		"scripts/check/records/read.mjs": code,
	});

	const result = checkToolLayout(roles);

	assert.equal(result.code, 1, result.lines.join("\n"));
	assert.deepEqual(result.lines, [
		"tool-layout: check/records needs a matching entry or two importing tools of its role",
		"tool-layout: 4 tool and helper folders read, 1 finding",
	]);
});

it("allows a check to import a build tool in the lower layer", () => {
	const roles = buildLayout({
		"scripts/build/site/site.mjs": code,
		"scripts/build/site/site.test.mjs": code,
		"scripts/check/first.mjs": 'import "../build/site/site.mjs";',
	});

	const result = checkToolLayout(roles);

	assert.equal(result.code, 0, result.lines.join("\n"));
	assert.deepEqual(result.lines, [
		"tool-layout: 2 tool and helper folders read, 0 findings",
	]);
});

it("admits unit and integration test levels without counting them as tool folders", () => {
	const roles = buildLayout({
		"scripts/check/probe.mjs": code,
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
		"scripts/check/first.mjs": 'import "./records/read.mjs";',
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

it("requires a sole tool entry to sit flat without a paired test", () => {
	const planted = checkToolLayout(
		buildLayout({ "scripts/check/sole/sole.mjs": code }),
	);
	assert.equal(planted.code, 1);
	assert.ok(
		planted.lines.includes(
			"tool-layout: check/sole must put its sole entry in check/sole.mjs",
		),
	);
	assert.equal(
		checkToolLayout(buildLayout({ "scripts/check/sole.mjs": code })).code,
		0,
	);
	assert.equal(
		checkToolLayout(
			buildLayout({
				"scripts/check/sole/sole.mjs": code,
				"scripts/check/sole/sole.test.mjs": code,
			}),
		).code,
		0,
	);
});
