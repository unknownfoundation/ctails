// A hook repeated in live script must be distinguishable from a mention in a comment.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { runHooks } from "../../../../check/hooks/hooks.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";
import {
	buildModuleValues,
	readFixtureScriptPaths,
} from "../../../../shared/testing/fixtures/browser-module-tree.mjs";
import { buildSettingsReader } from "../../../../shared/testing/fixtures/build-settings-reader.mjs";

const inspectHooks = (files) => {
	const context = buildCheckValues(files);
	const report = runHooks(context, {
		readSettings: buildSettingsReader(context),
		listParts: readFixtureScriptPaths(context),
	});
	return { ...report, last: report.lines.at(-1) };
};

const BUILD = { scripts: { entry: "src/soup/features/find.mjs" } };
const buildFeatureTree = (source) =>
	'import "./core.mjs"; export function startPage() {' + source + "}";
const buildTree = (changes = {}) => ({
	"src/soup/build/config.mjs": BUILD,
	"src/soup/features/core.mjs":
		"export function core() { const find = $('#find'); }",
	"src/soup/features/find.mjs": buildFeatureTree("const panel = $('.panel');"),
	...changes,
});

describe("hooks check", () => {
	const check = (definition) =>
		inspectHooks(
			buildTree({
				"src/soup/features/find.mjs": buildFeatureTree(
					"// A comment also says $('#find').\n" + definition,
				),
			}),
		);

	it("counts a repeated hook once and ignores its spelling in a comment", () => {
		const planted = check("const again = $('#find');\n");

		assert.equal(planted.code, 1);
		assert.deepEqual(
			planted.lines.filter((line) => line.startsWith("hooks: soup:")),
			[
				'hooks: soup: the hook "#find" is written 2 times (core.mjs, find.mjs): one constant in the core part',
			],
		);
		assert.ok(
			planted.lines.includes(
				"hooks: 2 script parts read, 1 hooks read, 1 finding",
			),
		);
	});

	it("counts one live hook after removing the repeated definition", () => {
		const lawful = check("const ready = true;\n");

		assert.equal(lawful.code, 0, lawful.lines.join("\n"));
		assert.ok(
			lawful.lines.includes(
				"hooks: 2 script parts read, 1 hooks read, 0 findings",
			),
		);
	});

	it("ends green where each hook is written once, naming the parts and hooks read", () => {
		const result = inspectHooks(buildTree());

		assert.equal(result.code, 0);
		assert.equal(
			result.last,
			"hooks: 2 script parts read, 2 hooks read, 0 findings",
		);
	});

	it("ends red, naming the reason, where no build/config.mjs lists a script part", () => {
		const result = inspectHooks({ "src/soup/build/config.mjs": {} });

		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"hooks: read no script parts: no build/config.mjs lists a script part",
			),
		);
	});

	it("finds a hook written in two parts", () => {
		const result = inspectHooks(
			buildTree({
				"src/soup/features/find.mjs": buildFeatureTree(
					"const again = $('#find');",
				),
			}),
		);

		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				'hooks: soup: the hook "#find" is written 2 times (core.mjs, find.mjs): one constant in the core part',
			),
		);
	});

	it("does not count a hook a comment names", () => {
		const result = inspectHooks(
			buildTree({
				"src/soup/features/find.mjs": buildFeatureTree(
					"// the #find hook is in $('#find') above\nconst panel = $('.panel');",
				),
			}),
		);

		assert.equal(result.code, 0);
	});

	it("keeps a URL selector and the next query on the same line", () => {
		const queries = `$("a[href^='https://example.test']"); document.querySelector("#find");`;
		const planted = inspectHooks(
			buildTree({
				"src/soup/features/find.mjs": buildFeatureTree(queries),
			}),
		);

		assert.equal(planted.code, 1);
		assert.deepEqual(planted.lines, [
			'hooks: soup: the hook "#find" is written 2 times (core.mjs, find.mjs): one constant in the core part',
			"hooks: 2 script parts read, 2 hooks read, 1 finding",
		]);

		const lawful = inspectHooks(
			buildTree({
				"src/soup/features/find.mjs": buildFeatureTree(
					queries.replace(
						'querySelector("#find");',
						'querySelector("#other");',
					) + ' /* querySelector("#find"); */ // querySelector("#find");\n',
				),
			}),
		);
		assert.equal(lawful.code, 0);
		assert.deepEqual(lawful.lines, [
			"hooks: 2 script parts read, 3 hooks read, 0 findings",
		]);
	});

	it("counts each supported query and a held selector in the same part", () => {
		const result = inspectHooks(
			buildTree({
				"src/soup/features/find.mjs": buildFeatureTree(`
					const SELECTOR = ".target";
					$$(".target");
					document.querySelectorAll(".target");
					element.closest(".target");
					element.matches(".target");
					document.getElementById("panel");
					document.getElementById("panel");
					document.getElementById("#find");
					$("#");
					$(".prefix-");
					$('[name="');
				`),
			}),
		);

		assert.equal(result.code, 1);
		assert.deepEqual(result.lines, [
			'hooks: soup: the hook ".target" is written 5 times (find.mjs): one constant in the core part',
			'hooks: soup: the hook "panel" is written 2 times (find.mjs): one constant in the core part',
			"hooks: 2 script parts read, 3 hooks read, 2 findings",
		]);
	});
});

it("hooks reads the entry closure and diagnoses the same selector in two modules", () => {
	const clean = inspectHooks(buildModuleValues(""));

	assert.equal(clean.code, 0, clean.stderr);
	assert.equal(
		clean.last,
		"hooks: 4 script parts read, 1 hooks read, 0 findings",
	);

	const planted = inspectHooks(
		buildModuleValues('document.querySelector("#filter");'),
	);

	assert.equal(planted.code, 1);
	assert.ok(
		planted.lines.some((line) =>
			line.includes('the hook "#filter" is written 2 times'),
		),
	);
});
