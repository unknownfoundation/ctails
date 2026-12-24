import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildModuleBindings,
	findImportedBinding,
	listConstantStrings,
	listInlineReaderSites,
	readMemberProperty,
} from "../../../../shared/browser-bundles/read-module-bindings.mjs";
import {
	parseScript,
	readScriptNodes,
} from "../../../../shared/syntax/read-program.mjs";

for (const [expression, expected, declaration = ""] of [
	['["script"].includes(node.parent?.name)', true],
	['new Set(["script", "style"]).has(node.name)', true],
	['["stylesheet"].includes(node.name)', false],
	['["scripture"].includes(node.name)', false],
	["tags.has(node.name)", true, 'const tags = new Set(["script"]);'],
	["tags.includes(node.name)", true, 'const tags = ["script"];'],
	["headers.has(node.name)", true, 'const headers = new Map([["script", 1]]);'],
	[
		"tags.has(node.name)",
		true,
		'const headers = new Map([["script", 1]]); const tags = new Set(headers.keys());',
	],
	[
		"headers.has(node.name)",
		false,
		'const headers = new Map([["title", "script"]]);',
	],
]) {
	it(
		"the script body reader inventory classifies " + declaration + expression,
		() => {
			const source =
				declaration +
				"function read(node) { if (" +
				expression +
				") return node.text; }";
			const program = parseScript(source, "reader.mjs");

			assert.equal(
				listInlineReaderSites(program, "reader.mjs").has("read"),
				expected,
			);
		},
	);
}

const bindModule = (source, path) => {
	const program = parseScript(source, path);
	let bindings;
	assert.doesNotThrow(() => {
		bindings = buildModuleBindings(program, path);
	});
	assert.ok(bindings?.imports instanceof Map);
	return bindings;
};

const readStrings = (node, bindings, modules = new Map()) => {
	let strings;
	assert.doesNotThrow(() => {
		strings = listConstantStrings(node, bindings, modules);
	});
	assert.ok(Array.isArray(strings));
	return strings;
};

const listCallArguments = (module, name) =>
	[...readScriptNodes(module)].flatMap(({ node }) =>
		node.type === "CallExpression" && node.callee.name === name
			? node.arguments
			: [],
	);

it("resolves default, named and namespace imports until a local binding shadows them", () => {
	const bindings = bindModule(
		`
		import label, { title as heading } from "./words.mjs";
		import * as keys from "catalogue";
		inspect(label, heading, keys);
		function render({ heading }, ...keys) {
			inspect(heading, keys);
		}
		try {} catch (label) { inspect(label); }
		{
			function label() {}
			class heading {}
			inspect(label, heading);
		}
	`,
		"lib/page.mjs",
	);
	const [label, heading, keys, ...shadowed] = listCallArguments(
		bindings.module,
		"inspect",
	);

	assert.deepEqual(findImportedBinding(label, bindings), {
		source: "lib/words.mjs",
		name: "default",
	});
	assert.deepEqual(findImportedBinding(heading, bindings), {
		source: "lib/words.mjs",
		name: "title",
	});
	assert.deepEqual(findImportedBinding(keys, bindings), {
		source: "catalogue",
		name: "*",
	});
	assert.deepEqual(
		shadowed.map((node) => findImportedBinding(node, bindings)),
		[undefined, undefined, undefined, undefined, undefined],
	);
});

it("reads literal member keys and follows conditional strings through local and imported constants", () => {
	const words = bindModule(
		'export const welcome = "Welcome";',
		"lib/words.mjs",
	);
	const bindings = bindModule(
		`
		import * as words from "./words.mjs";
		const labels = Object.freeze({ local: "Locally", ["local"]: "Here", other: "Elsewhere" });
		const greeting = active ? words["welcome"] : labels.local;
		const ignored = Object.seal({ local: "Opaque" });
		inspect(greeting, words["welcome"], labels.local, labels[dynamic], "literal", ignored.local, 15);
	`,
		"lib/page.mjs",
	);
	const [greeting, imported, local, dynamic, literal, ignored, number] =
		listCallArguments(bindings.module, "inspect");
	const modules = new Map([["lib/words.mjs", words]]);

	assert.deepEqual(readStrings(greeting, bindings, modules), [
		"Welcome",
		"Here",
	]);
	assert.deepEqual(readStrings(ignored, bindings, modules), []);
	assert.deepEqual(readStrings(number, bindings, modules), []);
	assert.deepEqual(
		[imported, local, dynamic, literal].map(readMemberProperty),
		["welcome", "local", undefined, undefined],
	);
	assert.equal(bindings.constants.isModuleBinding(greeting), true);
	assert.equal(bindings.constants.findBindingScope(greeting), bindings.module);
});

it("keeps local block and function bindings out of the module constant scope", () => {
	const bindings = bindModule(
		`
		const label = "Outer";
		function render() {
			{ var label = "Mutable"; }
			const alias = "Local";
			inspect(label, alias);
			{ const label = "Inner"; inspect(label); }
		}
		inspect(label);
	`,
		"lib/page.mjs",
	);
	const [mutable, alias, inner, outer] = listCallArguments(
		bindings.module,
		"inspect",
	);
	assert.deepEqual(
		[mutable, alias, inner, outer].map((node) => readStrings(node, bindings)),
		[[], ["Local"], ["Inner"], ["Outer"]],
	);
	assert.equal(
		bindings.constants.findBindingScope(mutable).type,
		"FunctionDeclaration",
	);
	assert.equal(
		bindings.constants.findBindingScope(inner).type,
		"BlockStatement",
	);
	assert.equal(bindings.constants.isModuleBinding(alias), false);
});

it("reports each inline reading owner once and respects a locally shadowed script collection", () => {
	const program = parseScript(
		`
		const readMarkup = (node) => node.name === "script" && readInlineScriptBody(node);
		const assign = (node) => node.attrs.type && node.querySelectorAll("SCRIPT.reader");
		function parseKeys() { return content.matchAll(KEY_IN_CODE); }
		function readRaw() { return text.matchAll(INLINE_SCRIPT); }
		function sliceNode(node) { return contents.slice(node.start, node.end); }
		function mapChildren(node) { return node.children.map(read); }
		const byPattern = (content) => /<script[> ]/.test(content);
		function checkDeliveredJson() { return parseLexemes(source); }
		function unrelated(node, Set) { return new Set(["script"]).has(node.name); }
	`,
		"lib/inspect.mjs",
	);

	assert.deepEqual(
		[...listInlineReaderSites(program, "lib/inspect.mjs")],
		[
			"readMarkup",
			"assign",
			"app keys",
			"readRaw",
			"sliceNode",
			"mapChildren",
			"byPattern",
			"checkDeliveredJson",
		],
	);
});
