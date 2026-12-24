import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildModuleBindings,
	findImportedBinding,
	listConstantStrings,
	readMemberProperty,
} from "../../../../shared/browser-bundles/read-module-bindings.mjs";
import {
	parseScript,
	readScriptNodes,
} from "../../../../shared/syntax/read-program.mjs";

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
