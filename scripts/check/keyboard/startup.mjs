// Observe entry startup order with inert successful features, then execute the real initializer and
// keyboard functions with the current maps and refusing page inputs. The probe covers these refusal
// inputs, not all possible browser states; the graph scan checks registrations beyond this startup.
import { readFileSync } from "node:fs";
import { join, posix } from "node:path";
import { runInNewContext } from "node:vm";
import { parse } from "acorn";
import { build, transformSync } from "esbuild";
import { KEY_EVENTS } from "./events.mjs";

const TIMEOUT = 1000;

function pageStub(listen) {
	const stub = new Proxy(() => undefined, {
		get(_target, name) {
			if (name === Symbol.toPrimitive) return () => "";
			if (name === "then") return undefined;
			if (name === "addEventListener") return listen;
			return stub;
		},
	});
	return stub;
}

async function observeSuccessfulStartup({
	entry,
	source,
	core,
	initializer,
	returnsValue,
	manager,
	settings,
}) {
	const events = [];
	const keys = [];
	const listen = (type) => {
		if (KEY_EVENTS.has(type)) keys.push(type);
	};
	const stub = pageStub(listen);
	const imported = (path) => {
		const file = posix.join(posix.dirname(entry), path);
		const names =
			file === core
				? [initializer]
				: file === manager
					? ["bindKeyboard", "onKey"]
					: [];
		return new Proxy(
			Object.fromEntries(names.map((name) => [name, undefined])),
			{
				get(_target, name) {
					if (file === core && name === initializer)
						return () => {
							events.push(initializer);
							return returnsValue ? true : undefined;
						};
					if (file === manager && name === "bindKeyboard")
						return () => {
							events.push("bindKeyboard");
							listen("keydown");
						};
					if (file === manager && name === "onKey")
						return (action) => keys.push(action);
					// The imported value may be a function, page element or a callback passed on to a neighbour.
					return new Proxy(stub, {
						apply() {
							events.push(name);
							return undefined;
						},
					});
				},
			},
		);
	};
	const module = { exports: {} };
	let failure;
	try {
		const program = transformSync(source, { format: "cjs", loader: "js" }).code;
		await runInNewContext(
			program + "\nmodule.exports.startPage(settings);",
			{
				module,
				exports: module.exports,
				require: imported,
				settings: { ...settings, reviewQuery: new URLSearchParams() },
				document: stub,
				window: stub,
				addEventListener: listen,
				requestAnimationFrame: () => undefined,
				console,
			},
			{ timeout: TIMEOUT },
		);
	} catch (error) {
		failure = error;
	}
	return { events, keys, failure };
}

function observeFunctions(source, functions) {
	const ast = parse(source, { ecmaVersion: "latest", sourceType: "module" });
	const edits = ast.body.flatMap((statement) => {
		const node =
			statement.type === "ExportNamedDeclaration"
				? statement.declaration
				: statement;
		if (node?.type !== "FunctionDeclaration" || !functions.has(node.id.name))
			return [];
		return [
			{
				start: node.body.start + 1,
				end: node.body.start + 1,
				text: functions.get(node.id.name),
			},
		];
	});
	for (const { start, end, text } of edits.reverse())
		source = source.slice(0, start) + text + source.slice(end);
	return source;
}

// The refusing path runs the actual initializer. Missing page elements force the Forest guard
// and throw before void initializers can finish; the quiz's no-script address supplies its guard.
async function observeRefusedStartup({
	root,
	entry,
	core,
	initializer,
	returnsValue,
	manager,
	settings,
}) {
	const events = [];
	const keys = [];
	const refusal = new Error("refusing initializer");
	const listen = (type) => {
		if (KEY_EVENTS.has(type)) keys.push(type);
	};
	const stub = pageStub(listen);
	const element = () => {
		if (!returnsValue) throw refusal;
		return null;
	};
	const instrument = new Map([
		[
			join(root, core),
			new Map([[initializer, "globalThis.recordInitializer();"]]),
		],
		[
			join(root, manager),
			new Map(
				["bindKeyboard", "onKey"].map((name) => [
					name,
					"globalThis.recordKeyBinding();",
				]),
			),
		],
	]);
	const context = {
		settings: {
			...settings,
			reviewQuery: new URLSearchParams([
				[settings.params.state ?? "state", "noscript"],
			]),
		},
		document: {
			body: null,
			documentElement: {},
			getElementById: element,
			querySelector: element,
			addEventListener: listen,
		},
		main: null,
		performance: { getEntriesByType: () => [] },
		window: stub,
		addEventListener: listen,
		requestAnimationFrame: () => undefined,
		console,
		recordKeyBinding: () => keys.push("registration"),
		recordInitializer: () => events.push(initializer),
	};
	let failure;
	try {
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
						plugin.onLoad({ filter: /\.mjs$/ }, ({ path }) =>
							instrument.has(path)
								? {
										contents: observeFunctions(
											readFileSync(path, "utf8"),
											instrument.get(path),
										),
										loader: "js",
									}
								: undefined,
						);
					},
				},
			],
		});
		runInNewContext(result.outputFiles[0].text, context, { timeout: TIMEOUT });
		await context.finished;
	} catch (error) {
		failure = error;
	}
	return { events, keys, failure, refusal };
}

export async function keyboardStartup(input) {
	const accepted = await observeSuccessfulStartup(input);
	const refused = await observeRefusedStartup(input);
	const correctOrder =
		accepted.events[0] === input.initializer &&
		accepted.events[1] === "bindKeyboard" &&
		accepted.events.filter((name) => name === input.initializer).length === 1 &&
		accepted.events.filter((name) => name === "bindKeyboard").length === 1;
	const stopped =
		refused.events.filter((name) => name === input.initializer).length === 1 &&
		refused.keys.length === 0 &&
		(input.returnsValue
			? !refused.failure
			: refused.failure === refused.refusal);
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
}
