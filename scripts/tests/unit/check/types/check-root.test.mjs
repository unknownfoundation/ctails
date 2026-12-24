import assert from "node:assert/strict";
import { it } from "node:test";
import { checkRoot } from "../../../../check/types/check-root.mjs";
import TYPE_ROOTS from "../../../../check/types/type-roots.mjs";
import {
	buildTypeCheckValues,
	NODE_ROOT,
	TYPE_FUTURE,
	TYPE_PILOT,
	VALID_CALL,
	WRONG_CALL,
} from "../../../../shared/testing/fixtures/type-check-values.mjs";

const OUTSIDE_OR_UNOWNED_INPUT_ARCHIVE_ROUND_MJS_PATTERN =
	/outside or unowned input: archive\/round\.mjs/;

const WORDMARK_COMMAND = "scripts/build/wordmarks/wordmarks.mjs";

const WORDMARK_IMPORT =
	'import { readFont } from "harfbuzzjs";\nexport const font = readFont();\n';

const WORDMARK_DECLARATION = "node_modules/harfbuzzjs/index.d.mts";

const buildWordmarkValues = (files = {}) => {
	const root = TYPE_ROOTS.roots.find(({ name }) => name === "wordmarks-node");
	assert.ok(root);
	assert.ok(TYPE_ROOTS.active.includes(WORDMARK_COMMAND));
	return buildTypeCheckValues({
		config: {
			active: [TYPE_PILOT, WORDMARK_COMMAND],
			roots: [NODE_ROOT, root],
		},
		files: {
			[WORDMARK_COMMAND]: WORDMARK_IMPORT,
			"node_modules/@types/emscripten/index.d.ts":
				"interface EmscriptenModule { context: WebGLRenderingContext }\n",
			[WORDMARK_DECLARATION]: "export declare function readFont(): string;\n",
			...files,
		},
	});
};

const reason = (file, location, message) =>
	`${file}(${location}): error ${message}`;

const wrongArgument = (file) =>
	reason(
		file,
		"3,29",
		"TS2345: Argument of type 'string' is not assignable to parameter of type 'number'.",
	);

const diagnostics = (report) =>
	report.messages.flatMap(({ line }) => (line ? [JSON.parse(line)] : []));

const expectActiveFinding = (report, expectedFile, expectedCode) => {
	assert.equal(report.findings, 1);
	assert.deepEqual(
		diagnostics(report).map(({ file, code, disposition }) => [
			file,
			code,
			disposition,
		]),
		[[expectedFile, expectedCode, "active"]],
	);
};

it("preserves the wordmark declarations and refuses a document global", () => {
	const values = buildWordmarkValues();
	const clean = checkRoot(
		values.rootInputs("wordmarks-node", { extraFiles: [WORDMARK_DECLARATION] }),
	);
	assert.equal(clean.findings, 0);
	assert.deepEqual(values.checks[0].configuration.compilerOptions.lib, [
		"ES2025",
		"WebWorker",
	]);
	assert.deepEqual(values.checks[0].configuration.compilerOptions.types, [
		"node",
		"emscripten",
	]);

	const changed = buildWordmarkValues({
		[WORDMARK_COMMAND]: `${WORDMARK_IMPORT}document.body;\n`,
	});
	const report = checkRoot(
		changed.rootInputs("wordmarks-node", {
			extraFiles: [WORDMARK_DECLARATION],
			diagnostics: [
				reason(WORDMARK_COMMAND, "3,1", "TS2584: Cannot find name 'document'."),
			],
		}),
	);
	expectActiveFinding(report, WORDMARK_COMMAND, "TS2584");
});

it("refuses a harfbuzzjs import outside the wordmarks compiler root", () => {
	assert.equal(
		checkRoot(buildWordmarkValues().rootInputs("scripts-node")).findings,
		0,
	);
	const values = buildWordmarkValues({ [TYPE_FUTURE]: WORDMARK_IMPORT });
	const report = checkRoot(
		values.rootInputs("scripts-node", { extraFiles: [WORDMARK_DECLARATION] }),
	);

	assert.equal(report.findings, 1);
	assert.deepEqual(report.messages, [
		{
			problem:
				"scripts-node: Compiler read package harfbuzzjs outside its wordmarks-node root",
		},
	]);
});

it("reads Node and DOM imports through their own environments and counts a shared file once", () => {
	const shared = "src/shared/label.mjs";
	const browser = "src/shared/card.mjs";
	const values = buildTypeCheckValues({
		config: {
			active: [TYPE_PILOT],
			roots: [
				{ ...NODE_ROOT, files: [TYPE_PILOT, TYPE_FUTURE, shared] },
				{ name: "shared-dom", environment: "dom", files: [browser, shared] },
			],
		},
		files: {
			[TYPE_PILOT]:
				'import { basename } from "node:path";\nimport { label } from "../../../src/shared/label.mjs";\nexport const title = basename(label);\n',
			[TYPE_FUTURE]:
				'/** @type {keyof typeof globalThis} */\nexport const browserName = "document";\n',
			[shared]: 'export const label = "card";\n',
			[browser]:
				'import { label } from "./label.mjs";\nexport const title = document.createElement(label).tagName;\n/** @type {keyof typeof globalThis} */\nexport const nodeName = "process";\n',
		},
	});
	const node = checkRoot(
		values.rootInputs("scripts-node", {
			diagnostics: [
				reason(
					TYPE_FUTURE,
					"2,14",
					"TS2322: Type 'document' is not assignable.",
				),
			],
		}),
	);
	const dom = checkRoot(
		values.rootInputs("shared-dom", {
			diagnostics: [
				reason(browser, "4,14", "TS2322: Type 'process' is not assignable."),
			],
		}),
	);

	assert.equal(values.scope().count, 4);
	assert.equal(node.findings + dom.findings, 0);
	assert.deepEqual(
		diagnostics(node).map(({ owner, file, code }) => [owner, file, code]),
		[["scripts-node", TYPE_FUTURE, "TS2322"]],
	);
	assert.deepEqual(
		diagnostics(dom).map(({ owner, file, code }) => [owner, file, code]),
		[["shared-dom", browser, "TS2322"]],
	);
	assert.deepEqual(
		values.checks.map(
			({ configuration }) => configuration.compilerOptions.types,
		),
		[["node"], []],
	);
});

it("rejects a wrong argument in the active file and passes when its call is restored", () => {
	const poisoned = buildTypeCheckValues({
		files: { [TYPE_PILOT]: WRONG_CALL },
	});
	const report = checkRoot(
		poisoned.rootInputs("scripts-node", {
			diagnostics: [wrongArgument(TYPE_PILOT)],
		}),
	);
	expectActiveFinding(report, TYPE_PILOT, "TS2345");

	const restored = buildTypeCheckValues({
		files: { [TYPE_PILOT]: VALID_CALL },
	});
	assert.deepEqual(checkRoot(restored.rootInputs("scripts-node")), {
		findings: 0,
		messages: [],
	});
});

it("reports the same wrong argument in its future file without failing the gate", () => {
	const values = buildTypeCheckValues({ files: { [TYPE_FUTURE]: WRONG_CALL } });
	const report = checkRoot(
		values.rootInputs("scripts-node", {
			diagnostics: [wrongArgument(TYPE_FUTURE)],
		}),
	);

	assert.equal(report.findings, 0);
	assert.deepEqual(diagnostics(report), [
		{
			root: "scripts-node",
			owner: "scripts-node",
			file: TYPE_FUTURE,
			line: 3,
			column: 29,
			code: "TS2345",
			input: "source",
			disposition: "future",
			kind: "type",
		},
	]);
});

it("refuses an unresolved import from a future file", () => {
	const values = buildTypeCheckValues({
		files: {
			[TYPE_FUTURE]:
				'import { total } from "./missing.mjs";\nexport { total };\n',
		},
	});
	const report = checkRoot(
		values.rootInputs("scripts-node", {
			diagnostics: [
				reason(
					TYPE_FUTURE,
					"1,23",
					"TS2307: Cannot find module './missing.mjs'.",
				),
			],
		}),
	);

	assert.equal(report.findings, 1);
	assert.deepEqual(
		diagnostics(report).map(({ file, code, disposition, kind }) => [
			file,
			code,
			disposition,
			kind,
		]),
		[[TYPE_FUTURE, "TS2307", "future", "import"]],
	);
});

it("refuses an imported JavaScript file outside the owned inputs", () => {
	const archive = "archive/round.mjs";
	const values = buildTypeCheckValues({
		files: {
			[TYPE_FUTURE]: 'export { total } from "../archive/round.mjs";\n',
			[archive]: WRONG_CALL,
		},
	});
	const report = checkRoot(
		values.rootInputs("scripts-node", { extraFiles: [archive] }),
	);

	assert.equal(report.findings, 1);
	assert.match(
		report.messages[0].problem,
		OUTSIDE_OR_UNOWNED_INPUT_ARCHIVE_ROUND_MJS_PATTERN,
	);
});

for (const [name, stdout, diagnostic] of [
	["missing", "", /unrecognized line: \(empty output\)/],
	[
		"corrupt",
		"unrecognized compiler output\n",
		/unrecognized line: unrecognized compiler output/,
	],
]) {
	it(`refuses ${name} compiler evidence after a clean compiler run`, () => {
		const values = buildTypeCheckValues();

		assert.throws(
			() => checkRoot(values.rootInputs("scripts-node", { stdout, status: 0 })),
			diagnostic,
		);
	});
}
