// The page registry gives each product its source and output locations.
import { createRequire } from "node:module";
import { statSync } from "node:fs";
import { basename, dirname, isAbsolute, join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import {
	ROOT,
	findRelativeSourcePath,
	isRelativePath,
} from "./source-files.mjs";

export const SITE_REGISTRY_PATH = "src/sites.mjs";
const require = createRequire(import.meta.url);
export const readSiteRegistry = (root = ROOT) => {
	const file = join(root, SITE_REGISTRY_PATH);
	try {
		if (!statSync(file).isFile()) throw new Error("expected a file");
	} catch (error) {
		throw new Error(`${file}: cannot load site root: ${error.message}`, {
			cause: error,
		});
	}
	const registry = require(file);
	for (const name of ["SOURCE_FOLDER", "FAMILY_FOLDER"]) {
		if (typeof registry[name] !== "string" || !registry[name])
			throw new Error(`${file}: missing ${name} folder`);
	}
	for (const name of ["FAMILY_ENTRIES", "SITES"]) {
		const value = registry[name];
		if (!value || typeof value !== "object" || Array.isArray(value))
			throw new Error(`${file}: missing ${name} entries`);
	}

	return registry;
};

const CROSS_PRODUCT_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const CROSS_PRODUCT_OUTPUT = "shared";
export const readSourceFolder = () => readSiteRegistry().SOURCE_FOLDER;
export const readDataFolder = () => readSiteRegistry().DATA_FOLDER;
export const readLocaleNamespaceAliases = () =>
	readSiteRegistry().LOCALE_NAMESPACE_ALIASES;
export const listPublicProducts = () => Object.keys(readSiteRegistry().SITES);
export const listProducts = () => listPublicProducts().sort();
export const PART_NAME_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SOURCE_PATH = { type: "string", form: "source path" };
const REPOSITORY_SOURCE = { type: "string", form: "repository source path" };
const BROWSER_MODULE = { type: "string", form: "browser module path" };
const OUTPUT_PATH = { type: "string", form: "joined output path" };
const PRODUCT_OUTPUT = { type: "string", form: "product output path" };
const TEXT = { type: "string" };
const requiresScriptEntry = ({ registration, config }) => {
	return (
		Object.hasOwn(registration, "scripts") ||
		Object.hasOwn(config?.scripts ?? {}, "out")
	);
};

const requiresStylesheetEntry = ({ registration, config }) => {
	if (registration.styles === undefined)
		return Object.hasOwn(config?.styles ?? {}, "out");
	const styles = registration.styles ?? {};
	return !Object.hasOwn(styles, "out") || Object.hasOwn(styles, "entry");
};

const requiresDeferredEntry = (context) => {
	const { registration, config } = context;

	return (
		Object.hasOwn(registration.scripts ?? {}, "deferred") ||
		(requiresScriptEntry(context) &&
			Object.hasOwn(config?.scripts?.deferred ?? {}, "out"))
	);
};

const declaresScreenStyles = ({ settings }) => {
	return (
		isSettingsRecord(settings.screenStyles) &&
		Reflect.ownKeys(settings.screenStyles).length > 0
	);
};

const requiresStyleSettings = (context) => {
	return requiresStylesheetEntry(context) || declaresScreenStyles(context);
};

const isSettingsRecord = (value) => {
	if (value === null || typeof value !== "object") return false;
	const prototype = Object.getPrototypeOf(value);

	return prototype === Object.prototype || prototype === null;
};

export const SITE_BUILD_DESCRIPTION = {
	registration: { type: "object", required: true },
	config: { type: "object", required: true },
	DATA_FOLDER: { ...SOURCE_PATH, required: true },
	settings: {
		type: "object",
		fields: {
			parts: {
				type: "object",
				required: "requiresParts",
				fields: {
					out: { ...PRODUCT_OUTPUT, required: true },
					areaRecords: {
						type: "object",
						fields: {
							file: { ...TEXT, form: "area records path", required: true },
							list: TEXT,
							populated: TEXT,
							omit: TEXT,
							prefix: TEXT,
						},
					},
					files: {
						type: "array",
						members: {
							type: "object",
							required: true,
							fields: {
								name: { ...TEXT, form: "kebab-case name", required: true },
								source: { ...REPOSITORY_SOURCE, nullable: true },
							},
						},
					},
				},
			},
			distributionFolder: {
				...TEXT,
				form: "distribution folder",
				required: ({ settings }) =>
					settings.parts?.files?.some(({ source }) => source == null),
			},
			scripts: {
				type: "object",
				required: (context) =>
					requiresScriptEntry(context) ||
					context.requirements.requiresDeferredScript,
				fields: {
					entry: { ...BROWSER_MODULE, required: requiresScriptEntry },
					out: { ...PRODUCT_OUTPUT, required: requiresScriptEntry },
					parts: { type: "array", members: { ...TEXT, required: true } },
					deferred: {
						type: "object",
						required: (context) =>
							requiresDeferredEntry(context) ||
							context.requirements.requiresDeferredScript,
						fields: {
							entry: { ...BROWSER_MODULE, required: requiresDeferredEntry },
							out: { ...PRODUCT_OUTPUT, required: true },
						},
					},
				},
			},
			styles: {
				type: "object",
				required: requiresStyleSettings,
				fields: {
					entry: { ...REPOSITORY_SOURCE, required: requiresStylesheetEntry },
					out: { ...PRODUCT_OUTPUT, required: requiresStylesheetEntry },
					layer: {
						...TEXT,
						required: requiresStyleSettings,
					},
				},
			},
			dist: {
				type: "object",
				required: requiresDeferredEntry,
				fields: {
					sound: { ...OUTPUT_PATH },
					files: {
						type: "array",
						required: requiresDeferredEntry,
						members: { ...OUTPUT_PATH, required: true },
					},
					deferredFiles: {
						...OUTPUT_PATH,
						required: requiresDeferredEntry,
					},
				},
			},
			renderPages: {
				type: "function",
				required: (context) =>
					Object.hasOwn(context.registration, "renderPages") ||
					requiresScriptEntry(context) ||
					requiresStylesheetEntry(context),
			},
			pageRegistry: {
				...SOURCE_PATH,
				required: (context) =>
					requiresScriptEntry(context) || requiresStylesheetEntry(context),
			},
			screenStyles: {
				type: "object",
				keys: OUTPUT_PATH,
				members: { ...REPOSITORY_SOURCE, required: true },
			},
			supplements: { type: "array", members: { ...TEXT, required: true } },
		},
	},
};

const SETTINGS_TYPES = {
	object: [isSettingsRecord, "an object"],
	array: [Array.isArray, "an array"],
	string: [(value) => typeof value === "string", "a string"],
	function: [(value) => typeof value === "function", "a function"],
};
export const isBrowserModulePath = (
	path,
	sourceFolder = readSourceFolder(),
) => {
	const folder = `${sourceFolder}/`;
	const normalized = posix.normalize(path);

	return (
		path.startsWith(folder) &&
		path.endsWith(".mjs") &&
		normalized.startsWith(folder) &&
		isRelativePath(normalized)
	);
};

const isSettingsPath = (value) => {
	return (
		isRelativePath(value) && value.trim() === value && !/^[a-z]:/i.test(value)
	);
};

const isJoinedSettingsPath = (value) => {
	return !posix.isAbsolute(value) && isSettingsPath(posix.normalize(value));
};

const resolveAreaRecordsFile = (dataFolder, file) => {
	return file.startsWith(`${dataFolder}/`) ? file : join(dataFolder, file);
};

const SETTINGS_FORMS = {
	"source path": [isSettingsPath, "a relative source path"],
	"repository source path": [
		(value, { root }) => findRelativeSourcePath(root, value) !== undefined,
		"a source path inside the repository",
	],
	"browser module path": [
		(value, { sourceFolder }) => isBrowserModulePath(value, sourceFolder),
		"a relative path to an .mjs module under the source folder",
	],
	"area records path": [
		(value, { dataFolder }) =>
			isJoinedSettingsPath(value) &&
			isRelativePath(resolveAreaRecordsFile(dataFolder, value)),
		"a relative source path",
	],
	"distribution folder": [
		(value, { root }) =>
			isAbsolute(value)
				? findRelativeSourcePath(root, value) !== undefined
				: isJoinedSettingsPath(value),
		"a source path inside the repository",
	],
	"joined output path": [isJoinedSettingsPath, "a relative output path"],
	"product output path": [
		(value, { product }) =>
			isSettingsPath(value) && value.startsWith(`${product}/`),
		"a relative output path inside the product",
	],
	"kebab-case name": [
		(value) => PART_NAME_PATTERN.test(value),
		"a kebab-case name",
	],
};

export const readSiteBuildLayout = (root) => {
	const {
		SOURCE_FOLDER: sourceFolder,
		FAMILY_FOLDER: familyFolder,
		DATA_FOLDER: dataFolder,
		SITES: registrations,
	} = readSiteRegistry(root);

	return {
		sourceFolder,
		familyFolder,
		dataFolder,
		products: Object.keys(registrations),
	};
};

export const readPageSettings = (file, root = ROOT, distributionFolder) => {
	const product = basename(dirname(dirname(file)));
	const settings = readSiteBuild(product, root, distributionFolder);

	if (!settings)
		throw new Error(
			`${join(root, SITE_REGISTRY_PATH)}: no site named ${product}`,
		);

	return settings;
};

export const readSiteBuild = (product, root = ROOT, distributionFolder) => {
	const result = readSiteBuildSettings(product, root, distributionFolder);

	if ("settings" in result) return result.settings;
	if (result.failure.missing) return undefined;
	const { field, reason } = result.failure;
	throw new TypeError(`${product}: ${field} ${reason}`);
};

const findSettingsFieldsFailure = (value, fields, field, context) => {
	const prefix = field ? `${field}.` : "";

	for (const [key, child] of Object.entries(fields)) {
		const failure = findSettingsFailure(
			Object.hasOwn(value, key) ? value[key] : undefined,
			child,
			prefix + key,
			context,
		);

		if (failure) return failure;
	}
	for (const key of Reflect.ownKeys(value))
		if (!Object.hasOwn(fields, key))
			return [prefix + String(key), "has no build settings rule"];
};

const findSettingsMembersFailure = (
	value,
	{ keys, members },
	field,
	context,
) => {
	const array = Array.isArray(value);
	const entries = array
		? value.entries()
		: Reflect.ownKeys(value).map((key) => [key, value[key]]);

	for (const [key, member] of entries) {
		const path = array ? `${field}[${key}]` : `${field}.${String(key)}`;
		const failure =
			(keys ? findSettingsFailure(key, keys, path, context) : undefined) ??
			findSettingsFailure(member, members, path, context);

		if (failure) return failure;
	}
	if (array)
		for (const key of Reflect.ownKeys(value))
			if (key !== "length" && !isArrayIndex(key, value.length))
				return [`${field}.${String(key)}`, "has no build settings rule"];
};

const isArrayIndex = (key, length) => {
	return (
		typeof key === "string" &&
		/^(0|[1-9][0-9]*)$/.test(key) &&
		Number(key) < length
	);
};

const isSettingRequired = (required, context) => {
	if (typeof required === "function") return required(context);
	if (typeof required === "string")
		return Boolean(context.requirements[required]);

	return required === true;
};

const findSettingsFailure = (value, rule, field, context) => {
	const { type, required, form, nullable, fields, members } = rule;

	if (value === undefined && !isSettingRequired(required, context)) return;
	if (value === null && nullable) return;

	const [matchesType, typeDescription] = SETTINGS_TYPES[type];
	const [matchesForm, formDescription] = SETTINGS_FORMS[form] ?? [];

	if (!matchesType(value) || (matchesForm && !matchesForm(value, context)))
		return [field, `must be ${formDescription ?? typeDescription}`];
	if (fields) return findSettingsFieldsFailure(value, fields, field, context);
	if (members) return findSettingsMembersFailure(value, rule, field, context);
};

// Preserve a malformed layer so the description can report its field.
const mergeSettingsRecords = (configured, registered) => {
	if (configured === undefined) return registered;
	if (registered === undefined || !isSettingsRecord(configured))
		return configured;
	if (!isSettingsRecord(registered)) return registered;

	return { ...configured, ...registered };
};

export const readSiteBuildSettings = (
	product,
	root = ROOT,
	distributionFolder,
	requirements = {},
) =>
	validateSiteBuildSettings(readSiteRegistry(root), {
		product,
		root,
		distributionFolder,
		requirements,
	});

export const validateSiteBuildSettings = (
	registry,
	{ product, root, distributionFolder, requirements = {} },
) => {
	const refuse = ([field, reason]) => ({ failure: { product, field, reason } });
	const {
		SOURCE_FOLDER: sourceFolder,
		DATA_FOLDER: dataFolder,
		SITES: registrationsByProduct,
	} = registry;
	if (!Object.hasOwn(registrationsByProduct, product))
		return {
			failure: {
				product,
				field: "registration",
				reason: "is missing from the site registry",
				missing: true,
			},
		};
	const registration = registrationsByProduct[product];
	const { config, scripts, styles, renderPages, pageRegistry, screenStyles } =
		registration ?? {};
	const mergedScripts = mergeSettingsRecords(config?.scripts, scripts);
	const deferred = mergeSettingsRecords(
		config?.scripts?.deferred,
		scripts?.deferred,
	);
	const settings = {
		...config,
		distributionFolder,
		renderPages,
		pageRegistry,
		scripts:
			isSettingsRecord(mergedScripts) && deferred !== undefined
				? { ...mergedScripts, deferred }
				: mergedScripts,
		styles: mergeSettingsRecords(config?.styles, styles),
		screenStyles,
	};
	const context = {
		root,
		sourceFolder,
		dataFolder,
		product,
		registration,
		config,
		requirements,
		settings,
	};
	const inputs = { registration, config, DATA_FOLDER: dataFolder, settings };
	for (const [key, rule] of Object.entries(SITE_BUILD_DESCRIPTION)) {
		const failure = findSettingsFailure(
			inputs[key],
			rule,
			key === "settings" ? "" : key,
			context,
		);
		if (failure) return refuse(failure);
	}

	return {
		settings: {
			...settings,
			...(config.parts && {
				parts: {
					...config.parts,
					...(config.parts.areaRecords && {
						areaRecords: {
							...config.parts.areaRecords,
							file: resolveAreaRecordsFile(
								dataFolder,
								config.parts.areaRecords.file,
							),
						},
					}),
					...(config.parts.files && {
						files: config.parts.files.map(({ name, source }) => ({
							name,
							source:
								source ??
								join(distributionFolder, config.parts.out, `${name}.js`),
						})),
					}),
				},
			}),
			styles: styles && settings.styles,
		},
	};
};

export { CROSS_PRODUCT_ROOT, CROSS_PRODUCT_OUTPUT };
