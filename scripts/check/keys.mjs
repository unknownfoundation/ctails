// Browser storage keys and their managers match the family registry and the registered areas.
// The keys check: what the browser keeps is the registry's (src/shared/storage-keys.json). The browser's store is touched
// only in a manager's own file. Each manager names its registered keys in that file or in its declared key file.
// A key is named `<product>.<kind>`, `<product>.<kind>.<area>` or, shared
// by the four, one word, and names a manager the registry holds; an area in a key, and every area a product keeps a
// key apart (Cloud Balloon's quizzes), is one of Cloud Soup's areas. The doc's tables are written from the registry
// (the docs check holds them). Its unit is a key of the registry, with the script files and the areas it is held
// against counted beside; a run that reads none of the three ends red.
//
//   node scripts/check/keys.mjs [--root=<folder>]
import { join } from "node:path";
import {
	pathExists,
	ROOT,
	ALL_APPS,
	read,
	rel,
	walk,
	report,
	walkAppCode,
} from "./lib.mjs";

const REGISTRY_PATH = "src/shared/storage-keys.json";
const REGISTRY = join(ROOT, REGISTRY_PATH);
// Cloud Soup's navigation area IDs.
const SOUP_INDEX = join(ROOT, "data/cloudsoup/index.json");
// The quiz area IDs in Balloon's catalogue.
const BALLOON_INDEX = join(ROOT, "data/cloudballoon/catalogue.json");
const ALL_AREAS = "all";
const AREA_SLOT = "<area>";
const GAME_SLOT = "<game>";
const FOREST_GAME_KEY =
	/^cloudforest\.(?:current-table-key|game\.current|(?:game|table-checkpoint)\.v[1-9]\d*\.(?:<game>|last-card|ladder|collect|flash))$/;
const FOREST_SETTINGS_KEY = /^cloudforest\.settings\.v[1-9]\d*$/;
const STORE = /\b(localStorage|sessionStorage|indexedDB|document\.cookie)\b/;
const STORED_KEY =
	/['"]((?:cloudforest\.(?:game|table-checkpoint|current-table-key|settings|answered)|cloudballoon\.answered)(?:[.a-z0-9-]*)|sound)['"]/g;
const STORE_CALL =
	/\b(?:localStorage|sessionStorage)\.(?:getItem|setItem|removeItem)\(\s*(?:['"]([^'"]+)['"]|([A-Za-z_$][\w$]*))/g;
const KEY_CONSTANT =
	/\b(?:const|var|let)\s+([A-Za-z_$][\w$]*)\s*=\s*['"]([^'"]+)['"]/g;
const findings = [];
const bare = (t) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");

// a file's JSON, or `fallback` where the file is not there (the run then reads none of its unit and ends red)
const json = (file, fallback) =>
	pathExists(file) ? JSON.parse(read(file)) : fallback;
const reg = json(REGISTRY, { managers: [], keys: [] });
const products = ALL_APPS.filter((a) => a.startsWith("cloud"));
const areas = new Set(json(SOUP_INDEX, { areas: [] }).areas);
const NAME = new RegExp(
	`^(?:(?:${products.join("|")})\\.[a-z]+(?:\\.${AREA_SLOT.replace(/[<>]/g, "\\$&")})?|[a-z]+)$`,
);
const asPattern = (k) =>
	new RegExp(
		"^" +
			k
				.replace(/[.]/g, "\\.")
				.replace(AREA_SLOT, "([a-z0-9-]+)")
				.replace(GAME_SLOT, "[a-z0-9-]+") +
			"$",
	);

// the registry's own form
const managers = new Map(reg.managers.map((m) => [m.manager, m]));
const keyFileOf = (manager) => manager?.keyFile ?? manager?.file;
for (const k of reg.keys) {
	if (
		!NAME.test(k.key) &&
		!FOREST_GAME_KEY.test(k.key) &&
		!FOREST_SETTINGS_KEY.test(k.key)
	)
		findings.push(
			`${REGISTRY_PATH}: the key "${k.key}" does not match a product, versioned Forest or shared key`,
		);
	if (!managers.has(k.manager))
		findings.push(
			`${REGISTRY_PATH}: the key "${k.key}" names the manager "${k.manager}", which the registry does not hold`,
		);
}

// Every browser entry and HTML generator is checked, including modules flattened into a bundle.
const files = new Set(
	reg.managers.filter((manager) => manager.file).map((manager) => manager.file),
);
const scripts = [
	...ALL_APPS.flatMap((app) =>
		walkAppCode(join(ROOT, "src", app), (file) => /\.m?js$/.test(file)),
	),
	...["src/shared"].flatMap((folder) =>
		walk(join(ROOT, folder), (file) => /\.m?js$/.test(file)),
	),
];
const ownedKeys = reg.keys.flatMap((row) => [
	row,
	...(row.retired ?? []).map((key) => ({ key, manager: row.manager })),
]);
const prefixes = ownedKeys.map((key) => ({
	...key,
	prefix: key.key.replace(/<(area|game)>$/, ""),
}));
for (const file of scripts) {
	const name = rel(file),
		source = bare(read(file));
	const constants = new Map(
		[...source.matchAll(KEY_CONSTANT)].map(([, name, value]) => [name, value]),
	);
	const called = [...source.matchAll(STORE_CALL)]
		.map(([, key, constant]) => key ?? constants.get(constant))
		.filter(Boolean);
	const named = [
		...new Set([
			...called,
			...[...source.matchAll(STORED_KEY)].map(([, key]) => key),
		]),
	];
	if (STORE.test(source) && !files.has(name)) {
		findings.push(
			`${name}: touches the browser's store; only a manager's file does (${REGISTRY_PATH})`,
		);
	}
	for (const key of named) {
		const registered = prefixes.find(
			(row) => row.prefix === key || asPattern(row.key).test(key),
		);
		if (!registered) {
			findings.push(
				`${name}: names the key "${key}", which ${REGISTRY_PATH} does not hold`,
			);
			continue;
		}
		if (
			keyFileOf(managers.get(registered.manager)) !== name &&
			key !== "sound"
		) {
			findings.push(
				`${name}: names the browser key "${key}", whose owner is ${registered.manager}`,
			);
		}
	}
	for (const key of prefixes.filter(
		(row) => keyFileOf(managers.get(row.manager)) === name,
	)) {
		if (!named.includes(key.prefix))
			findings.push(
				`${name}: does not name its registered browser key "${key.key}"`,
			);
	}
}
for (const file of files) {
	if (!scripts.some((script) => rel(script) === file))
		findings.push(`${file}: the registered browser store owner is missing`);
}

for (const { keyFile } of reg.managers) {
	if (keyFile && !scripts.some((script) => rel(script) === keyFile)) {
		findings.push(`${keyFile}: the registered browser key file is missing`);
	}
}

// the areas a product keeps a key apart: Cloud Balloon's quizzes, each one of Cloud Soup's areas
for (const area of new Set(json(BALLOON_INDEX, {}).areas ?? []))
	if (area !== ALL_AREAS && !areas.has(area))
		findings.push(
			`data/cloudballoon/catalogue.json: the quiz area "${area}" is no area of Cloud Soup's`,
		);

report("keys", findings, [
	[reg.keys.length, "registry keys", REGISTRY_PATH + " holds none"],
	[
		scripts.length,
		"script files",
		"no script file under an app or the shared folder",
	],
	[areas.size, "areas", "data/cloudsoup/index.json holds none"],
]);
