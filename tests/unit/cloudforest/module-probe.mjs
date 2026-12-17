// Exercise selected Forest managers with their real imports and the existing DOM and engine doubles.
import { BUNDLE_SETTINGS } from "../../../scripts/shared/config/bundles.mjs";
import {
	hasTableAddress,
	readReviewNormalization,
} from "../../../src/cloudforest/adapters/address.mjs";
import { ENDED_VISIT } from "../../../src/cloudforest/consts/table-address.mjs";
import {
	STATE_QUESTION,
	VERDICT_WRONG,
} from "../../../src/cloudforest/engine/game-vocabulary.mjs";
import {
	PARTS_DIRECTORY,
	TABLE_STYLE_FILE,
	DEFERRED_BOARD_FILE,
} from "../../../src/cloudforest/pages/resource-addresses.mjs";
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

const SITE = "src/cloudforest/";
const syntax = (text) =>
	parse(text, { sourceType: "module", ecmaVersion: "latest" });
const read = (file) => readFileSync(resolveSourceUrl(file), "utf8");
const logical = (name) =>
	name instanceof URL
		? relative(ROOT, fileURLToPath(name))
		: name.startsWith("src/")
			? name
			: SITE + name;
const probeName = "installProbeBindings";
const entryPath = SITE + "app.mjs";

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
				initialized: !!binding.init,
			}));
		return [];
	});
}

function connectorBindings(tree) {
	const connect = tree.body.find((node) =>
		node.declaration?.id?.name?.startsWith("connect"),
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
	const setter = writable ? ",set:value=>{" + name + "=value;}" : "";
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

function probeModule(text, tree) {
	const { connect, names } = connectorBindings(tree);
	const declarations = moduleDeclarations(tree);
	const properties = declarations
		.filter(({ name }) => !names.has(name))
		.map(exposeName);
	const initializer = declarations.find(({ name }) =>
		name?.startsWith("initialize"),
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
	const tree = syntax(read(entryPath));
	const start = tree.body.find(
		(node) => node.declaration?.id?.name === "startPage",
	).declaration;
	return new Map(
		start.body.body
			.filter((node) => node.expression?.callee?.name?.startsWith("connect"))
			.map(({ expression }) => {
				const args = expression.arguments[0].properties
					.map(({ key, value }) => {
						const binding =
							value.type === "ArrowFunctionExpression"
								? "()=>globalThis." + value.body.name
								: overrides.has(value.name)
									? "(...args)=>globalThis." + value.name + "(...args)"
									: "globalThis." + value.name;
						return key.name + ":" + binding;
					})
					.join(",");
				return [expression.callee.name, "{" + args + "}"];
			}),
	);
}

function write(root, file, text) {
	const path = join(root, file);
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, text);
}

function importDoubles(tree, file, selected, doubles) {
	for (const node of tree.body.filter(
		(node) => node.type === "ImportDeclaration",
	)) {
		const dependency = posix.join(posix.dirname(file), node.source.value);
		if (selected.has(dependency)) continue;
		if (!doubles.has(dependency)) doubles.set(dependency, new Set());
		for (const specifier of node.specifiers) {
			if (specifier.type !== "ImportSpecifier")
				throw Error("probe requires named dependency " + file);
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
	const assign = (field) => (value) => {
		sandbox[field] = value;
	};
	const clear = (field) => () => {
		sandbox[field] = null;
	};
	const defaults = {
		rememberBoardDetail: assign("boardDetail"),
		rememberBackCover: assign("backCover"),
		resetPreviousView: clear("previousView"),
		markTableLost: () => {
			sandbox.lostTable = true;
		},
		releaseTurnLight: () => {
			sandbox.holdTurnLight = false;
		},
		clearQuestionPhase: clear("questionPhase"),
		clearTablePauseFocus: clear("tablePauseFocus"),
		rememberTableScene: assign("tableScene"),
		rememberEndingFocus: (control) => {
			sandbox.tablePauseFocus = { control };
		},
		quietNextRulesReturn: () => {
			sandbox.quietRulesReturn = true;
		},
		orderSeatLights: assign("lightSeatOrder"),
		takeLostGame: () => {
			const game = sandbox.lostGame;
			sandbox.lostGame = null;
			return game;
		},
		setQuestionWindow: (element, timer) => {
			sandbox.questionWindow = element;
			sandbox.questionTimer = timer;
		},
		hasTableAddress,
		readReviewNormalization,
		ENDED_VISIT,
		STATE_QUESTION,
		VERDICT_WRONG,
		PARTS_DIRECTORY,
		TABLE_STYLE_FILE,
		DEFERRED_BOARD_FILE,
		normalizeReviewAddress: ({ invalidGame, state }) => {
			if (invalidGame) sandbox.address.delete(sandbox.PARAM.game);
			if (state !== undefined) sandbox.address.set(sandbox.PARAM.state, state);
		},
		mergeTableWords: (words) => Object.assign(sandbox.WORDS, words),
		setTableSeats: assign("seats"),
		setEndingDrawings: assign("endDrawings"),
		setEndingScreen: assign("end"),
		setSpokenWordField: assign("say"),
		setPauseControls: (lantern, tablePauseButton, lampB) =>
			Object.assign(sandbox, { lantern, tablePauseButton, lampB }),
	};
	for (const [name, value] of Object.entries(defaults))
		if (!Object.hasOwn(sandbox, name)) sandbox[name] = value;
}

function probeBundle(root, paths, skipInitializers, overrides) {
	const selected = new Set(paths.map(logical)),
		doubles = new Map();
	const imports = [],
		expose = [],
		connect = [],
		start = [];
	const callbacks = connectCalls(overrides);
	[...selected].forEach((file, index) => {
		const text = read(file),
			tree = syntax(text);
		const module = probeModule(text, tree);
		importDoubles(tree, file, selected, doubles);
		write(root, file, module.text);
		const bindings = [probeName + " as probe" + index];
		expose.push("probe" + index + "();");
		if (module.connect) {
			bindings.push(module.connect);
			connect.push(module.connect + "(" + callbacks.get(module.connect) + ");");
		}
		if (module.initializer && !skipInitializers.includes(file)) {
			start.push(
				"globalThis.moduleProbeResult=globalThis." + module.initializer + "();",
			);
		}
		imports.push("import {" + bindings.join(",") + '} from "./' + file + '";');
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
export function runForestModules(
	paths,
	source = "",
	sandbox = {},
	{ skipInitializers = [], before = "", beforeInitialize = "" } = {},
) {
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
		bundle = probeBundle(root, paths, skipInitializers.map(logical), overrides);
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
