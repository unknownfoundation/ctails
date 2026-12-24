import { BUNDLE_SETTINGS } from "../../../scripts/shared/config/bundles.mjs";
import { parse } from "acorn";
import { readFileSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { dirname, join, posix, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import {
	ROOT,
	resolveSourceUrl,
} from "../../../scripts/shared/testing/roots.mjs";
import { buildTestScratch } from "../../../scripts/shared/testing/test-scratch.mjs";
import { buildBrowserBundle } from "../../../scripts/shared/browser-bundles/build-browser-bundle.mjs";
import { readStateInputs } from "./probe-state-inputs.mjs";
import { readBrowserInputs } from "./probe-browser-inputs.mjs";
import { readDrawingInputs } from "./probe-drawing-inputs.mjs";

const SITE = "src/cloudforest/";
const syntax = (text) =>
	parse(text, { sourceType: "module", ecmaVersion: "latest" });
const read = (file) => readFileSync(resolveSourceUrl(file), "utf8");
const logical = (name) => {
	if (name instanceof URL) {
		return relative(ROOT, fileURLToPath(name));
	}
	if (name.startsWith("src/")) {
		return name;
	}
	return SITE + name;
};
const probeName = "installProbeBindings";
const entryPath = `${SITE}app.mjs`;
// These portions of the selected manager still run with its probe inputs.
const splitSubjects = {
	[`${SITE}adapters/parts.mjs`]: ["src/shared/logger.mjs"],
	[`${SITE}features/table/managers/table-session-actions.mjs`]: [
		"src/shared/logger.mjs",
	],
	"src/shared/windows/bind-notices.mjs": ["src/shared/logger.mjs"],
	[`${SITE}shared/collect-face.mjs`]: [
		`${SITE}shared/format-joker-art-key.mjs`,
	],
	[`${SITE}shared/last-card-face.mjs`]: [
		`${SITE}shared/format-joker-art-key.mjs`,
	],
	[`${SITE}features/table/managers/question-window.mjs`]: [
		`${SITE}features/table/managers/collect-face-markup.mjs`,
	],
	[`${SITE}features/table/managers/table-seat-painting.mjs`]: [
		`${SITE}features/table/managers/collect-face-markup.mjs`,
	],
	[`${SITE}features/table/managers/table-painting.mjs`]: [
		`${SITE}features/table/managers/table-seat-painting.mjs`,
		`${SITE}features/table/managers/collect-face-markup.mjs`,
		`${SITE}features/table/managers/table-open-position.mjs`,
		`${SITE}features/table/managers/table-transition-receipts.mjs`,
	],
	[`${SITE}features/table/managers/table-motion.mjs`]: [
		`${SITE}features/table/managers/start-pile-shuffle-motion.mjs`,
		`${SITE}features/table/managers/collect-face-markup.mjs`,
	],
};

function moduleDeclarations(tree) {
	return tree.body.flatMap((node) => {
		const declaration =
			node.type === "ExportNamedDeclaration" ? node.declaration : node;
		if (declaration?.type === "FunctionDeclaration")
			return [{ name: declaration.id.name, kind: "function" }];
		if (declaration?.type === "VariableDeclaration")
			return declaration.declarations.map((binding) => ({
				name: binding.id.name,
				kind: declaration.kind,
				initialized: Boolean(binding.init),
			}));
		return [];
	});
}

function connectorBindings(tree, callbacks) {
	const connect = tree.body.find((node) =>
		callbacks.has(node.declaration?.id?.name),
	)?.declaration;
	const names = new Set(
		connect?.body.body.map((node) => node.expression?.left?.name) ?? [],
	);
	return { connect: connect?.id.name, names };
}

function exposeName({ name, kind, initialized }) {
	const writable = kind !== "const";
	const seed =
		kind === "let" && !initialized
			? "if(Object.hasOwn(globalThis," +
				JSON.stringify(name) +
				")) " +
				name +
				"=globalThis[" +
				JSON.stringify(name) +
				"];"
			: "";
	const setter = writable ? `,set:value=>{${name}=value;}` : "";
	return (
		seed +
		"Object.defineProperty(globalThis," +
		JSON.stringify(name) +
		",{configurable:true,enumerable:true,get:()=>" +
		name +
		setter +
		"});"
	);
}

function probeModule({ text, tree, callbacks, initializerArguments }) {
	const { connect, names } = connectorBindings(tree, callbacks);
	const declarations = moduleDeclarations(tree);
	const properties = declarations
		.filter(({ name }) => !names.has(name))
		.map(exposeName);
	const initializer = declarations.find(({ name }) =>
		initializerArguments.has(name),
	)?.name;
	return {
		text:
			text +
			"\nexport function " +
			probeName +
			"(){\n" +
			properties.join("\n") +
			"\n}\n",
		connect,
		initializer,
	};
}

function connectCalls(overrides) {
	const text = read(entryPath);
	const tree = syntax(text);
	const connections = tree.body.filter(
		(node) =>
			node.type === "FunctionDeclaration" &&
			["bindOpeningFeatures", "bindPlayFeatures"].includes(node.id.name),
	);
	return new Map(
		connections
			.flatMap(({ body }) => body.body)
			.filter(
				(node) =>
					node.expression?.callee?.name?.startsWith("bind") &&
					node.expression.arguments[0]?.type === "ObjectExpression",
			)
			.map(({ expression }) => {
				const args = expression.arguments[0].properties
					.map(({ key, value }) => {
						const binding = (() => {
							if (value.type === "ArrowFunctionExpression") {
								return text.slice(value.start, value.end);
							}
							if (overrides.has(value.name)) {
								return `(...args)=>globalThis.${value.name}(...args)`;
							}
							return `globalThis.${value.name}`;
						})();
						return `${key.name}:${binding}`;
					})
					.join(",");
				return [expression.callee.name, `{${args}}`];
			}),
	);
}

function startArguments() {
	const text = read(entryPath);
	const start = syntax(text).body.find(
		(node) => node.declaration?.id?.name === "startPage",
	).declaration;
	return new Map(
		start.body.body
			.map(({ expression }) => expression)
			.filter((call) => call?.callee?.name?.startsWith("start"))
			.map(({ callee, arguments: args }) => [
				callee.name,
				args
					.map((arg) =>
						arg.type === "Identifier"
							? `globalThis.${arg.name}`
							: text.slice(arg.start, arg.end),
					)
					.join(","),
			]),
	);
}

function write(root, file, text) {
	const path = join(root, file);
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, text);
}

function importDoubles({ tree, file, selected, doubles }) {
	for (const node of tree.body.filter(
		(targetNode) => targetNode.type === "ImportDeclaration",
	)) {
		const dependency = posix.join(posix.dirname(file), node.source.value);
		if (selected.has(dependency)) continue;
		if (!doubles.has(dependency)) doubles.set(dependency, new Set());
		for (const specifier of node.specifiers) {
			if (specifier.type !== "ImportSpecifier")
				throw Error(`probe requires named dependency ${file}`);
			doubles.get(dependency).add(specifier.imported.name);
		}
	}
}

function doubleModule(names) {
	return [...names]
		.map(
			(name) =>
				"export let " +
				name +
				"=globalThis[" +
				JSON.stringify(name) +
				"];\n" +
				exposeName({ name, kind: "let", initialized: true }),
		)
		.join("\n");
}

// A probe that stops at a state owner's boundary still observes the old fixture field.
// These doubles apply exactly the ownership operations that replaced cross-fragment assignments.
function stateDoubles(sandbox) {
	const defaults = {
		...readStateInputs(sandbox),
		...readBrowserInputs(sandbox),
		...readDrawingInputs(sandbox),
	};
	for (const [name, value] of Object.entries(defaults))
		if (!Object.hasOwn(sandbox, name)) sandbox[name] = value;
}

function probeBundle({ root, paths, skipInitializers, overrides }) {
	const selected = new Set(
			paths
				.map(logical)
				.flatMap((file) => [file, ...(splitSubjects[file] ?? [])]),
		),
		doubles = new Map();
	const imports = [],
		expose = [],
		connect = [],
		start = [];
	const callbacks = connectCalls(overrides);
	const initializerArguments = startArguments();
	[...selected].forEach((file, index) => {
		const text = read(file),
			tree = syntax(text);
		const module = probeModule({ text, tree, callbacks, initializerArguments });
		importDoubles({ tree, file, selected, doubles });
		write(root, file, module.text);
		const bindings = [`${probeName} as probe${index}`];
		expose.push(`probe${index}();`);
		if (module.connect) {
			bindings.push(module.connect);
			connect.push(`${module.connect}(${callbacks.get(module.connect)});`);
		}
		if (module.initializer && !skipInitializers.includes(file)) {
			start.push(
				"globalThis.moduleProbeResult=globalThis." +
					module.initializer +
					"(" +
					(initializerArguments.get(module.initializer) ?? "") +
					");",
			);
		}
		imports.push(`import {${bindings.join(",")}} from "./${file}";`);
	});
	for (const [file, names] of doubles) write(root, file, doubleModule(names));
	const { text } = buildBrowserBundle(
		root,
		{
			contents: [...imports, ...expose, ...connect].join("\n"),
			output: "probe.js",
		},
		BUNDLE_SETTINGS,
	);
	return { text, start: start.join("\n") };
}

// The snippet observes the same scope as the old fragment probes, but module dependencies are linked by esbuild.
// Imports outside the explicitly named subject modules are the existing fixture's doubles.
export function runForestModules({
	paths,
	source = "",
	sandbox = {},
	options: { skipInitializers = [], before = "", beforeInitialize = "" } = {},
}) {
	const root = buildTestScratch("forest-probe-");
	let bundle;
	const overrides = new Set(
		[
			...String(source + beforeInitialize).matchAll(
				/\b([A-Za-z_$][\w$]*)\s*=(?!=|>)/g,
			),
		].map((match) => match[1]),
	);
	try {
		bundle = probeBundle({
			root,
			paths,
			skipInitializers: skipInitializers.map(logical),
			overrides,
		});
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
	stateDoubles(sandbox);
	if (before) runInNewContext(before, sandbox);
	runInNewContext(bundle.text, sandbox);
	if (beforeInitialize) runInNewContext(beforeInitialize, sandbox);
	if (bundle.start) runInNewContext(bundle.start, sandbox);
	return source ? runInNewContext(source, sandbox) : sandbox.moduleProbeResult;
}
