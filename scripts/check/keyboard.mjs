// Check the keyboard maps, reserved family keys, handler ownership and bundle order.
// The focus ring listens only to identify keyboard input. The dispatcher owns actions.
// A refusing initializer must return from startPage before the dispatcher binds any key.
// Read direct named and namespace registrations, literal or constant-valued actions and key events.
// The startup probe executes the real initializer with refusing page inputs and current maps.
// Static ownership does not infer aliases assigned from registration functions, computed members
// or eval; this is a source check, not a general JavaScript interpreter.
//   node scripts/check/keyboard.mjs [<site>] [--root=<folder>]
import { readPageSettings } from "../build/places.mjs";
import { join } from "node:path";
import { realpathSync } from "node:fs";
import { parse } from "acorn";
import { pathExists, ROOT, APPS, read, report } from "./lib.mjs";
import { browserScriptSourcePaths } from "../build/browser-bundle.mjs";
import { syntaxNodes } from "../build/module-syntax.mjs";
import {
	constantStrings,
	importedBinding,
	memberProperty,
	moduleBindings,
} from "../build/module-bindings.mjs";
import { readRegisteredQueries } from "../build/registered-queries.mjs";
import { keyboardStartup } from "./keyboard/startup.mjs";
import { KEY_EVENTS } from "./keyboard/events.mjs";

const MANAGER = "src/shared/interaction/keyboard.mjs";
const CORE = {
	cloudballoon: "adapters/core.mjs",
	cloudforest: "board-page.mjs",
	cloudsoup: "adapters/reference-page.mjs",
	cloudsunset: "adapters/register-page.mjs",
};
const LET_LISTEN = ["src/shared/interaction/focus-ring.mjs"];
const findings = [];
const SITE_MAP = "src/shared/config/keyboard.json";
const family = pathExists(join(ROOT, SITE_MAP))
	? JSON.parse(read(join(ROOT, SITE_MAP)))
	: { keys: [] };
const reserved = new Map(
	family.keys.flatMap(({ keys, action }) => keys.map((key) => [key, action])),
);
if (!reserved.size) findings.push(`${SITE_MAP}: no family keys`);
let mapsRead = 0;
let partsRead = 0;
const parseModule = (path) =>
	parse(read(join(ROOT, path)), {
		ecmaVersion: "latest",
		sourceType: "module",
	});

async function checkCoreBinding(entry, corePath, settings) {
	if (!pathExists(join(ROOT, corePath))) return "no core module " + corePath;
	const core = parseModule(corePath);
	const initializers = core.body.flatMap((node) =>
		node.type === "ExportNamedDeclaration" &&
		node.declaration?.type === "FunctionDeclaration" &&
		/^initialize[A-Z]/.test(node.declaration.id.name)
			? [node.declaration]
			: [],
	);
	if (initializers.length !== 1)
		return corePath + " must export one initializer";
	const [declaration] = initializers;
	const initializer = declaration.id.name;
	const returnsValue = [
		...syntaxNodes(declaration.body, (node) => !node.type.includes("Function")),
	].some((node) => node.type === "ReturnStatement" && node.argument);
	return keyboardStartup({
		root: realpathSync(ROOT),
		entry,
		source: read(join(ROOT, entry)),
		core: corePath,
		initializer,
		returnsValue,
		manager: MANAGER,
		settings,
	});
}

function listenedKeys(node, bindings, modules) {
	if (
		node.type === "CallExpression" &&
		(node.callee.name === "addEventListener" ||
			memberProperty(node.callee) === "addEventListener")
	) {
		return constantStrings(node.arguments[0], bindings, modules);
	}
	if (node.type === "AssignmentExpression") {
		const property = memberProperty(node.left);
		if (typeof property === "string" && property.startsWith("on"))
			return [property.slice(2)];
	}
	return [];
}

function registersKey(callee, bindings) {
	const direct = importedBinding(callee, bindings);
	const namespace = importedBinding(callee.object, bindings);
	return (
		(direct?.source === MANAGER && direct.name === "onKey") ||
		(namespace?.source === MANAGER &&
			namespace.name === "*" &&
			memberProperty(callee) === "onKey")
	);
}

function readBindings(part, said, modules) {
	const bindings = modules.get(part);
	for (const node of syntaxNodes(bindings.module)) {
		for (const type of listenedKeys(node, bindings, modules)) {
			if (
				KEY_EVENTS.has(type) &&
				part !== MANAGER &&
				!LET_LISTEN.includes(part)
			)
				findings.push(
					`${part}: listens to ${type} itself; a key goes through the site's map and ${MANAGER}`,
				);
		}
		if (node.type === "CallExpression" && registersKey(node.callee, bindings)) {
			for (const action of new Set(
				constantStrings(node.arguments[0], bindings, modules),
			)) {
				said.set(action, [...(said.get(action) || []), part]);
			}
		}
	}
}

for (const a of APPS) {
	const build = join(ROOT, "src", a, "pages/config.mjs"),
		mapPath = join(ROOT, "src", a, "config", "keyboard.json");
	const scripts = pathExists(build) && readPageSettings(build, ROOT).scripts;
	const map = pathExists(mapPath) ? JSON.parse(read(mapPath)) : null;
	if (!map) {
		findings.push(
			`src/${a}: no consts/keyboard.json (a site with no key of its own holds an empty map)`,
		);
		continue;
	}
	mapsRead++;
	for (const { keys = [], action } of map.keys) {
		for (const key of keys) {
			if (reserved.has(key)) {
				findings.push(
					`FR.27 src/${a}: ${JSON.stringify(key)} belongs to the family action "${reserved.get(key)}", but the product maps it to "${action}"`,
				);
			}
		}
	}
	if (!scripts) {
		findings.push(`src/${a}: the family keys need a script`);
		continue;
	}
	const parts = browserScriptSourcePaths(ROOT, scripts);
	partsRead += parts.length;
	const corePath = `src/${a}/${CORE[a] ?? "features/core.mjs"}`;
	const pagesPath = join(ROOT, "src", a, "pages.json");
	const pages = pathExists(pagesPath) ? JSON.parse(read(pagesPath)).pages : {};
	const params = pathExists(pagesPath)
		? [...readRegisteredQueries(pagesPath, read).pageParams]
		: [];
	const startupSettings = {
		familyBindings: family.keys.map(({ keys, action }) => ({ keys, action })),
		productBindings: map.keys.map(({ keys, action }) => ({ keys, action })),
		params: Object.fromEntries(params.map((name) => [name, name])),
	};
	const at = parts.indexOf(MANAGER),
		core = parts.indexOf(corePath);
	if (at < 0) findings.push(`src/${a}: pages/config.mjs lists no ${MANAGER}`);
	if (core < 0)
		findings.push(`src/${a}: pages/config.mjs lists no ${corePath}`);
	else {
		const finding = await checkCoreBinding(
			scripts.entry,
			corePath,
			startupSettings,
		);
		if (finding) findings.push(`${scripts.entry}: ${finding}`);
	}
	const said = new Map();
	const modules = new Map(
		parts.map((part) => [part, moduleBindings(parseModule(part), part)]),
	);
	for (const part of parts) readBindings(part, said, modules);
	// a key stands on the page it names, which the site's registry describes, or, naming none, on every page
	for (const k of [...map.keys, ...(map.browser || [])]) {
		if (k.page !== undefined && !Object.hasOwn(pages, k.page))
			findings.push(
				`src/${a}: the key of "${k.action ?? k.keys.join(" ")}" names the page ${k.page}, which pages.json does not describe`,
			);
	}
	const mapped = new Set(map.keys.map((k) => k.action));
	for (const k of map.keys) {
		const parts = said.get(k.action) || [];
		if (!parts.length)
			findings.push(
				`src/${a}: the map's action "${k.action}" is said by no part (onKey)`,
			);
		if (parts.length > 1)
			findings.push(
				`src/${a}: the action "${k.action}" is said by ${parts.length} parts (${parts.join(", ")})`,
			);
	}
	for (const [action, parts] of said)
		if (!mapped.has(action))
			findings.push(
				`${parts[0]}: says the action "${action}", which src/${a}'s map does not hold`,
			);
}
report("keyboard", findings, [
	[mapsRead, "key maps", "no site holds consts/keyboard.json"],
	[partsRead, "script parts", "no site lists a script part"],
]);
