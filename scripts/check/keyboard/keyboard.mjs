// Checks key ownership and confirms that startup binds the keyboard only after a page initialises.
// Usage: [<site>] [--root=<folder>]

import { readFileSync, realpathSync } from "node:fs";
import { join, posix } from "node:path";
import { runInNewContext } from "node:vm";
import { parse } from "acorn";
import { build, transformSync } from "esbuild";
import { readRegisteredQueries } from "../../../src/shared/build/read-registered-queries.mjs";
import { readPageRegistry } from "../../../src/shared/build/read-page-registry.mjs";
import {
	readSourceRecord,
	resolveSourceRecordPath,
} from "../../../src/shared/build/source-record.mjs";
import { listBrowserScriptSourcePaths } from "../../shared/browser-bundles/list-browser-modules.mjs";
import { listSyntaxNodes } from "../../shared/browser-bundles/list-syntax-nodes.mjs";
import {
	buildModuleBindings,
	findImportedBinding,
	listConstantStrings,
	readMemberProperty,
} from "../../shared/browser-bundles/read-module-bindings.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import {
	buildSettingsFailureReport,
	readCheckBuildSettings,
} from "../build-settings/read-build-settings.mjs";
import {
	listCallableDeclarations,
	readKeyboardInitializer,
} from "./read-keyboard-initializer.mjs";
import {
	KEYBOARD_EXECUTION_MS,
	LISTENER_FILES,
	MANAGER,
	readKeyboardCorePath,
} from "./settings.mjs";

const CLASS_SEPARATOR = /\s+/;

const JAVASCRIPT_MODULE_EXTENSION = /\.mjs$/;

const KEYBOARD_EVENT_TYPES = new Set(["keydown", "keyup", "keypress"]);

const FAMILY_KEYBOARD_FILE = REPOSITORY_LAYOUT.familyKeyboardRegistry;

const parseModule = (source) =>
	parse(source, {
		ecmaVersion: "latest",
		sourceType: "module",
	});

const checkCoreBinding = async (
	{ entry, corePath, settings, parts },
	{ root, hasPath, readFileText },
	readStartup,
) => {
	if (!hasPath(join(root, corePath))) return `no core module ${corePath}`;

	const coreSource = readFileText(join(root, corePath));
	const initialization = readKeyboardInitializer(
		corePath,
		coreSource,
		(part) =>
			parts.includes(part) ? readFileText(join(root, part)) : undefined,
	);

	if (!initialization) return `${corePath} must export one initializer`;

	const {
		declaration,
		name: initializer,
		module: initializerModule,
	} = initialization;
	const returnsValue =
		declaration.body.type !== "BlockStatement" ||
		[
			...listSyntaxNodes(
				declaration.body,
				(node) => !node.type.includes("Function"),
			),
		].some((node) => node.type === "ReturnStatement" && node.argument);

	const startupFinding = await readStartup({
		root,
		entry,
		source: readFileText(join(root, entry)),
		core: corePath,
		coreSource,
		initializer,
		initializerModule,
		initializerDeclaration: declaration.id.name,
		returnsValue,
		manager: MANAGER,
		settings,
	});

	return startupFinding;
};

const readListenedKeys = (node, bindings, modules) => {
	if (
		node.type === "CallExpression" &&
		(node.callee.name === "addEventListener" ||
			readMemberProperty(node.callee) === "addEventListener")
	) {
		return listConstantStrings(node.arguments[0], bindings, modules);
	}
	if (node.type === "AssignmentExpression") {
		const property = readMemberProperty(node.left);
		if (typeof property === "string" && property.startsWith("on"))
			return [property.slice(2)];
	}

	return [];
};

const hasKeyRegistration = (callee, bindings) => {
	const direct = findImportedBinding(callee, bindings);
	const namespace = findImportedBinding(callee.object, bindings);

	return (
		(direct?.source === MANAGER && direct.name === "bindKeyAction") ||
		(namespace?.source === MANAGER &&
			namespace.name === "*" &&
			readMemberProperty(callee) === "bindKeyAction")
	);
};

const readBindings = (part, { said, modules }, findings) => {
	const bindings = modules.get(part);

	for (const node of listSyntaxNodes(bindings.module)) {
		for (const type of readListenedKeys(node, bindings, modules)) {
			if (
				KEYBOARD_EVENT_TYPES.has(type) &&
				part !== MANAGER &&
				!LISTENER_FILES.includes(part)
			)
				findings.push(
					`${part}: listens to ${type} itself; a key goes through the site's map and ${MANAGER}`,
				);
		}
		if (
			node.type === "CallExpression" &&
			hasKeyRegistration(node.callee, bindings)
		) {
			for (const action of new Set(
				listConstantStrings(node.arguments[0], bindings, modules),
			)) {
				said.set(action, [...(said.get(action) || []), part]);
			}
		}
	}
};

const buildPageStub = (listen) => {
	const stub = new Proxy(() => undefined, {
		get(_target, name) {
			if (name === Symbol.toPrimitive) return () => "";
			if (name === "then") return;
			if (name === "addEventListener") return listen;

			return stub;
		},
	});

	return stub;
};

const readCoreExportNames = async (source) => {
	const { metafile } = await build({
		stdin: { contents: source },
		format: "esm",
		write: false,
		metafile: true,
	});
	return Object.values(metafile.outputs).flatMap(({ exports }) => exports);
};

const compileKeyboardEntry = (source) =>
	transformSync(source, { format: "cjs", loader: "js" }).code;

const readSuccessfulStartup = async (
	{
		entry,
		source,
		core,
		coreSource,
		initializer,
		returnsValue,
		manager,
		settings,
	},
	{ readExports = readCoreExportNames, compileEntry = compileKeyboardEntry },
) => {
	const events = [];
	const keys = [];
	const onListenerRegistration = (type) => {
		if (KEYBOARD_EVENT_TYPES.has(type)) keys.push(type);
	};
	const stub = buildPageStub(onListenerRegistration);
	const buildImportStub = (path, coreExports) => {
		const file = posix.join(posix.dirname(entry), path);
		let names;
		if (file === core) {
			names = coreExports;
		} else {
			if (file === manager) {
				names = ["bindKeyboard", "bindKeyAction"];
			} else {
				names = [];
			}
		}

		const exports = Object.fromEntries(names.map((name) => [name, undefined]));
		if (file === core) Object.setPrototypeOf(exports, null);

		return new Proxy(exports, {
			get(_target, name) {
				if (file === core && name === initializer)
					return () => {
						events.push(initializer);

						return returnsValue ? true : undefined;
					};
				if (file === manager && name === "bindKeyboard")
					return () => {
						events.push("bindKeyboard");
						onListenerRegistration("keydown");
					};
				if (file === manager && name === "bindKeyAction")
					return (action) => keys.push(action);

				return new Proxy(stub, {
					apply() {
						events.push(name);
						return stub;
					},
				});
			},
		});
	};
	const module = { exports: {} };
	let failure;

	try {
		const coreExports = await readExports(coreSource);
		const program = compileEntry(source);
		await runInNewContext(
			`${program}\nmodule.exports.startPage(settings);`,
			{
				module,
				exports: module.exports,
				require: (path) => buildImportStub(path, coreExports),
				settings: { ...settings, reviewQuery: new URLSearchParams() },
				document: stub,
				window: stub,
				addEventListener: onListenerRegistration,
				requestAnimationFrame: () => undefined,
				console,
			},
			{ timeout: KEYBOARD_EXECUTION_MS },
		);
	} catch (error) {
		failure = error;
	}

	return { events, keys, failure };
};

const resolveInstrumentedSource = (source, functions) => {
	let editedSource = source;

	const ast = parse(editedSource, {
		ecmaVersion: "latest",
		sourceType: "module",
	});
	const edits = listCallableDeclarations(ast)
		.filter(({ id }) => functions.has(id.name))
		.map(({ id, body }) => {
			const instrument = functions.get(id.name);
			return body.type === "BlockStatement"
				? { start: body.start + 1, end: body.start + 1, text: instrument }
				: {
						start: body.start,
						end: body.end,
						text: `(${instrument.slice(0, -1)}, (${source.slice(body.start, body.end)}))`,
					};
		});

	for (const { start, end, text } of edits.reverse())
		editedSource =
			editedSource.slice(0, start) + text + editedSource.slice(end);

	return editedSource;
};

const compileRefusedKeyboard = async ({ root, entry, readInstrumented }) => {
	const result = await build({
		absWorkingDir: root,
		bundle: true,
		platform: "browser",
		format: "iife",
		write: false,
		stdin: {
			contents: `import { startPage } from "./${entry}"; globalThis.finished = startPage(settings);`,
			resolveDir: root,
		},
		plugins: [
			{
				name: "keyboard-startup-observer",
				setup(plugin) {
					plugin.onLoad({ filter: JAVASCRIPT_MODULE_EXTENSION }, ({ path }) => {
						const contents = readInstrumented(path);
						return contents === undefined
							? undefined
							: { contents, loader: "js" };
					});
				},
			},
		],
	});
	return result.outputFiles[0].text;
};

// Absent page elements exercise the Forest guard. The quiz’s no-script address exercises its guard.
const readRefusedStartup = async (
	{
		root,
		entry,
		core,
		initializer,
		initializerModule = core,
		initializerDeclaration = initializer,
		returnsValue,
		manager,
		settings,
	},
	{
		compileRefused = compileRefusedKeyboard,
		readFile = (file) => readFileSync(file, "utf8"),
	},
) => {
	const events = [];
	const keys = [];
	const callbacks = [];
	const refusal = new Error("refusing initializer");
	const onListenerRegistration = (type) => {
		callbacks.push(type);
		if (KEYBOARD_EVENT_TYPES.has(type)) keys.push(type);
	};
	const stub = buildPageStub(onListenerRegistration);
	const resolveMissingElement = () => {
		if (!returnsValue) throw refusal;

		return null;
	};
	const instrumentedModules = new Map([
		[
			join(root, initializerModule),
			new Map([[initializerDeclaration, "globalThis.writeInitializer();"]]),
		],
		[
			join(root, manager),
			new Map(
				["bindKeyboard", "bindKeyAction"].map((name) => [
					name,
					"globalThis.writeKeyBinding();",
				]),
			),
		],
	]);
	const context = {
		settings: {
			...settings,
			reviewQuery: new URLSearchParams([
				[settings.params.screen, "home"],
				[settings.params.script, "off"],
			]),
		},
		document: {
			body: null,
			documentElement: {},
			getElementById: resolveMissingElement,
			querySelector: resolveMissingElement,
			addEventListener: onListenerRegistration,
		},
		main: null,
		performance: { getEntriesByType: () => [] },
		window: stub,
		addEventListener: onListenerRegistration,
		requestAnimationFrame: () => {
			callbacks.push("animation");
		},
		console,
		writeKeyBinding: () => keys.push("registration"),
		writeInitializer: () => events.push(initializer),
	};
	let failure;

	try {
		const program = await compileRefused({
			root,
			entry,
			readInstrumented: (path) =>
				instrumentedModules.has(path)
					? resolveInstrumentedSource(
							readFile(path),
							instrumentedModules.get(path),
						)
					: undefined,
		});
		runInNewContext(program, context, {
			timeout: KEYBOARD_EXECUTION_MS,
		});
		await context.finished;
	} catch (error) {
		failure = error;
	}

	return {
		events,
		keys,
		callbacks,
		failure,
		refusal,
		showsNoScript: String(context.document.documentElement.className ?? "")
			.split(CLASS_SEPARATOR)
			.includes("script-not-ready"),
	};
};

const checkReservedKeys = ({ map, product, reservedKeys }, findings) => {
	for (const { keys = [], action } of map.keys) {
		for (const key of keys) {
			if (reservedKeys.has(key)) {
				findings.push(
					`FR.27 src/${product}: ${JSON.stringify(key)} belongs to the family action "${reservedKeys.get(key)}", but the product maps it to "${action}"`,
				);
			}
		}
	}
};

const checkKeyboardActions = (
	{ parts, map, pages, product },
	{ root, readFileText },
	findings,
) => {
	const describedActions = new Map();
	const modules = new Map(
		parts.map((part) => [
			part,
			buildModuleBindings(parseModule(readFileText(join(root, part))), part),
		]),
	);
	for (const part of parts)
		readBindings(part, { said: describedActions, modules }, findings);
	for (const key of [...map.keys, ...(map.browser || [])]) {
		if (key.page !== undefined && !Object.hasOwn(pages, key.page))
			findings.push(
				`src/${product}: the key of "${key.action ?? key.keys.join(" ")}" names the page ${key.page}, which page-registry.mjs does not describe`,
			);
	}
	const mappedActions = new Set(map.keys.map((key) => key.action));
	for (const key of map.keys) {
		const actionParts = describedActions.get(key.action) || [];
		if (!actionParts.length)
			findings.push(
				`src/${product}: the map's action "${key.action}" is said by no part (bindKeyAction)`,
			);
		if (actionParts.length > 1)
			findings.push(
				`src/${product}: the action "${key.action}" is said by ${actionParts.length} parts (${actionParts.join(", ")})`,
			);
	}
	for (const [action, sourceParts] of describedActions)
		if (!mappedActions.has(action))
			findings.push(
				`${sourceParts[0]}: says the action "${action}", which src/${product}'s map does not hold`,
			);
};

const checkProductKeyboard = async (
	{ product, scripts, family, map },
	context,
	{ findings, listParts, readStartup },
) => {
	const { root, hasPath, readFileText } = context;
	const parts = listParts(root, scripts);
	const corePath = readKeyboardCorePath(product);
	const pagesPath = resolveSourceRecordPath(
		join(
			root,
			REPOSITORY_LAYOUT.sourceFolder,
			product,
			REPOSITORY_LAYOUT.pageRegistry,
		),
		hasPath,
	);
	const pages = hasPath(pagesPath)
		? readPageRegistry(pagesPath, readFileText).pages
		: {};
	const params = hasPath(pagesPath)
		? [...readRegisteredQueries(pagesPath, readFileText).pageParameters]
		: [];
	const startupSettings = {
		familyBindings: family.keys.map(({ keys, action }) => ({ keys, action })),
		productBindings: map.keys.map(({ keys, action }) => ({ keys, action })),
		params: Object.fromEntries(params.map((name) => [name, name])),
	};
	const at = parts.indexOf(MANAGER),
		core = parts.indexOf(corePath);
	if (at < 0)
		findings.push(`src/${product}: build/config.mjs lists no ${MANAGER}`);
	if (core < 0)
		findings.push(`src/${product}: build/config.mjs lists no ${corePath}`);
	else {
		const finding = await checkCoreBinding(
			{ entry: scripts.entry, corePath, settings: startupSettings, parts },
			context,
			readStartup,
		);
		if (finding) findings.push(`${scripts.entry}: ${finding}`);
	}

	checkKeyboardActions({ parts, map, pages, product }, context, findings);
	return parts.length;
};

export const findKeyboardStartupFinding = async (input, compiler = {}) => {
	const accepted = await readSuccessfulStartup(input, compiler);
	const refused = await readRefusedStartup(input, compiler);
	const correctOrder =
		accepted.events[0] === input.initializer &&
		accepted.events[1] === "bindKeyboard" &&
		accepted.events.filter((name) => name === input.initializer).length === 1 &&
		accepted.events.filter((name) => name === "bindKeyboard").length === 1;
	const stopped =
		refused.events.filter((name) => name === input.initializer).length === 1 &&
		refused.keys.length === 0 &&
		(refused.failure === refused.refusal ||
			(!refused.failure &&
				refused.callbacks.length === 0 &&
				(input.returnsValue || refused.showsNoScript)));

	if (correctOrder && !accepted.failure && stopped) return null;

	return (
		"bindKeyboard must follow " +
		input.initializer +
		" exactly once; refusal must leave no key bound" +
		(accepted.failure
			? " (successful startup could not be inspected: " +
				accepted.failure.message +
				")"
			: "")
	);
};

const readStartupFromRoot = (input) =>
	findKeyboardStartupFinding({ ...input, root: realpathSync(input.root) });

export const runKeyboard = async (
	context,
	{
		readSettings,
		listParts = listBrowserScriptSourcePaths,
		readStartup = readStartupFromRoot,
	} = {},
) => {
	const buildSettingsResult = readCheckBuildSettings(context, { readSettings });
	if ("failure" in buildSettingsResult)
		return buildSettingsFailureReport("keyboard", buildSettingsResult.failure);
	const { settingsByProduct: buildSettings } = buildSettingsResult;
	const { root, hasPath, readFileText, selectedProducts, buildCheckReport } =
		context;
	const findings = [];
	let mapsRead = 0;
	let partsRead = 0;

	const familyPath = resolveSourceRecordPath(
		join(root, FAMILY_KEYBOARD_FILE),
		hasPath,
	);
	const family = hasPath(familyPath)
		? readSourceRecord(readFileText(familyPath))
		: { keys: [] };
	const reservedKeys = new Map(
		family.keys.flatMap(({ keys, action }) => keys.map((key) => [key, action])),
	);
	if (!reservedKeys.size)
		findings.push(`${FAMILY_KEYBOARD_FILE}: no family keys`);
	for (const product of selectedProducts) {
		const mapPath = resolveSourceRecordPath(
			join(
				root,
				REPOSITORY_LAYOUT.sourceFolder,
				product,
				REPOSITORY_LAYOUT.configurationFolder,
				REPOSITORY_LAYOUT.keyboardFile,
			),
			hasPath,
		);
		const scripts = buildSettings.get(product)?.scripts;
		const map = hasPath(mapPath)
			? readSourceRecord(readFileText(mapPath))
			: null;
		if (!map) {
			findings.push(
				`src/${product}: no config/keyboard.mjs (a site with no key of its own holds an empty map)`,
			);
			continue;
		}
		mapsRead++;
		checkReservedKeys({ map, product, reservedKeys }, findings);
		if (!scripts) {
			findings.push(`src/${product}: the family keys need a script`);
			continue;
		}
		partsRead += await checkProductKeyboard(
			{ product, scripts, family, map },
			context,
			{ findings, listParts, readStartup },
		);
	}
	return buildCheckReport("keyboard", findings, [
		[mapsRead, "key maps", "no site holds config/keyboard.mjs"],
		[partsRead, "script parts", "no site lists a script part"],
	]);
};

if (import.meta.main) {
	const context = buildCheckContext(process.argv.slice(2), CHECK_CONTEXT);
	process.exitCode = writeOutputReport(await runKeyboard(context));
}
