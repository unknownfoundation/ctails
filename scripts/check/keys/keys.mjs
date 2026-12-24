// Storage keys need a registered owner so product managers keep their browser state separate.
// Usage: [--root=<folder>]
import {
	readSourceRecord,
	readProductRecordValue,
	resolveSourceRecordPath,
	resolveProductRecordPath,
} from "../../../src/shared/build/source-record.mjs";
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import {
	FOREST_GAME_KEY,
	FOREST_SETTINGS_KEY,
	STORED_KEY,
} from "./settings.mjs";
import { COMMAND_PATHS } from "../check-policies/settings.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { join } from "node:path";

const JAVASCRIPT_EXTENSION = /\.m?js$/;

const KEY_SCOPE_PLACEHOLDER = /<(area|game)>$/;

const ALL_AREAS = "all";

const AREA_SLOT = "<area>";

const GAME_SLOT = "<game>";

const STORE = /\b(localStorage|sessionStorage|indexedDB|document\.cookie)\b/;

const STORE_CALL =
	/\b(?:localStorage|sessionStorage)\.(?:getItem|setItem|removeItem)\(\s*(?:['"]([^'"]+)['"]|([A-Za-z_$][\w$]*))/g;

const KEY_CONSTANT =
	/\b(?:const|var|let)\s+([A-Za-z_$][\w$]*)\s*=\s*['"]([^'"]+)['"]/g;

const resolveUncommentedText = (text) =>
	text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");

const resolveKeyPattern = (key) =>
	new RegExp(
		"^" +
			key
				.replace(/[.]/g, "\\.")
				.replace(AREA_SLOT, "([a-z0-9-]+)")
				.replace(GAME_SLOT, "[a-z0-9-]+") +
			"$",
	);

const readManagerKeyFile = (manager) => manager?.keyFile ?? manager?.file;

const checkRegistryKeys = (
	{ keys, products, managers, registryPath },
	findings,
) => {
	const namePattern = new RegExp(
		`^(?:(?:${products.join("|")})\\.[a-z]+(?:\\.${AREA_SLOT.replace(/[<>]/g, "\\$&")})?|[a-z]+)$`,
	);
	for (const key of keys) {
		if (
			!(
				namePattern.test(key.key) ||
				FOREST_GAME_KEY.test(key.key) ||
				FOREST_SETTINGS_KEY.test(key.key)
			)
		)
			findings.push(
				`${registryPath}: the key "${key.key}" does not match a product, Forest or shared key`,
			);
		if (!managers.has(key.manager))
			findings.push(
				`${registryPath}: the key "${key.key}" names the manager "${key.manager}", which the registry does not hold`,
			);
	}
};

const readNamedKeys = (source) => {
	const constants = new Map(
		[...source.matchAll(KEY_CONSTANT)].map(([, constantName, value]) => [
			constantName,
			value,
		]),
	);
	const calledKeys = [...source.matchAll(STORE_CALL)]
		.map(([, key, constant]) => key ?? constants.get(constant))
		.filter(Boolean);
	return [
		...new Set([
			...calledKeys,
			...[...source.matchAll(STORED_KEY)].map(([, key]) => key),
		]),
	];
};

const checkStorageScript = (
	{ name, source },
	{ ownerFiles, prefixes, managers, registryPath },
	findings,
) => {
	const namedKeys = readNamedKeys(source);
	if (STORE.test(source) && !ownerFiles.has(name)) {
		findings.push(
			`${name}: touches the browser's store; only a manager's file does (${registryPath})`,
		);
	}
	for (const key of namedKeys) {
		const registered = prefixes.find(
			(row) => row.prefix === key || resolveKeyPattern(row.key).test(key),
		);
		if (!registered) {
			findings.push(
				`${name}: names the key "${key}", which ${registryPath} does not hold`,
			);
			continue;
		}
		if (
			readManagerKeyFile(managers.get(registered.manager)) !== name &&
			key !== "sound"
		) {
			findings.push(
				`${name}: names the browser key "${key}", whose owner is ${registered.manager}`,
			);
		}
	}
	for (const key of prefixes.filter(
		(row) => readManagerKeyFile(managers.get(row.manager)) === name,
	)) {
		if (!namedKeys.includes(key.prefix))
			findings.push(
				`${name}: does not name its registered browser key "${key.key}"`,
			);
	}
};

const checkOwnerFiles = (
	{ ownerFiles, managerRows, scripts },
	resolveRelativePath,
	findings,
) => {
	for (const file of ownerFiles) {
		if (!scripts.some((script) => resolveRelativePath(script) === file))
			findings.push(`${file}: the registered browser store owner is missing`);
	}

	for (const { keyFile } of managerRows) {
		if (
			keyFile &&
			!scripts.some((script) => resolveRelativePath(script) === keyFile)
		) {
			findings.push(`${keyFile}: the registered browser key file is missing`);
		}
	}
};

export const runKeys = ({
	root,
	hasPath,
	discoveredProducts,
	readFileText,
	resolveRelativePath,
	listCheckFiles,
	buildCheckReport,
	readProductCodePaths,
}) => {
	const registryPath = resolveSourceRecordPath(
		CHECK_CONTEXT.layout.storageKeys,
		(file) => hasPath(join(root, file)),
	);
	const registryFile = join(root, registryPath);
	const exists = (path) => hasPath(join(root, path));
	const soupIndex = resolveProductRecordPath(
		"cloudsoup",
		COMMAND_PATHS.indexFile,
		{ exists },
	);
	const balloonIndex = resolveProductRecordPath(
		"cloudballoon",
		COMMAND_PATHS.catalogueFile,
		{ exists },
	);
	const findings = [];
	const readJson = (path, fallback) => {
		const file = join(root, path);
		return hasPath(file)
			? readProductRecordValue(readFileText(file), file)
			: fallback;
	};
	const reg = hasPath(registryFile)
		? readSourceRecord(readFileText(registryFile))
		: { managers: [], keys: [] };
	const products = discoveredProducts.filter((product) =>
		product.startsWith("cloud"),
	);
	const areas = new Set(readJson(soupIndex, { areas: [] }).areas);
	const managers = new Map(
		reg.managers.map((manager) => [manager.manager, manager]),
	);
	checkRegistryKeys(
		{ keys: reg.keys, products, managers, registryPath },
		findings,
	);

	// Follow browser entries into their bundles so physical module boundaries cannot hide a storage read.
	const ownerFiles = new Set(
		reg.managers
			.filter((manager) => manager.file)
			.map((manager) => manager.file),
	);
	const scripts = [
		...discoveredProducts.flatMap((product) =>
			readProductCodePaths(
				join(root, CHECK_CONTEXT.layout.sourceFolder, product),
				(file) => JAVASCRIPT_EXTENSION.test(file),
			),
		),
		...[CHECK_CONTEXT.layout.familyFolder].flatMap((folder) =>
			listCheckFiles(join(root, folder), (file) =>
				JAVASCRIPT_EXTENSION.test(file),
			),
		),
	];
	const ownedKeys = reg.keys.flatMap((row) => [
		row,
		...(row.retired ?? []).map((key) => ({ key, manager: row.manager })),
	]);
	const prefixes = ownedKeys.map((key) => ({
		...key,
		prefix: key.key.replace(KEY_SCOPE_PLACEHOLDER, ""),
	}));
	const ownership = {
		ownerFiles,
		prefixes,
		managers,
		registryPath,
	};
	for (const file of scripts) {
		if (file === registryFile) continue;
		const name = resolveRelativePath(file);
		const source = resolveUncommentedText(readFileText(file));
		checkStorageScript({ name, source }, ownership, findings);
	}
	checkOwnerFiles(
		{ ownerFiles, managerRows: reg.managers, scripts },
		resolveRelativePath,
		findings,
	);

	for (const area of new Set(readJson(balloonIndex, {}).areas ?? []))
		if (area !== ALL_AREAS && !areas.has(area))
			findings.push(
				`${balloonIndex}: the quiz area "${area}" is no area of Cloud Soup's`,
			);
	return buildCheckReport("keys", findings, [
		[reg.keys.length, "registry keys", `${registryPath} holds none`],
		[
			scripts.length,
			"script files",
			"no script file under an app or the shared folder",
		],
		[areas.size, "areas", `${soupIndex} holds none`],
	]);
};

if (import.meta.main) {
	const context = buildCheckContext(process.argv.slice(2), CHECK_CONTEXT);
	process.exitCode = writeOutputReport(runKeys(context));
}
