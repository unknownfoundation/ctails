// The site registry gives each product its source and output locations.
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
const FAMILY_SOURCE_PATH = dirname(dirname(fileURLToPath(import.meta.url)));
const FAMILY_OUTPUT_FOLDER = "shared";
export const FAMILY_ADDRESS = `../${FAMILY_OUTPUT_FOLDER}/`;
export const readSourceFolder = () => readSiteRegistry().SOURCE_FOLDER;
export const readDataFolder = () => readSiteRegistry().DATA_FOLDER;
export const readLocaleNamespaceAliases = () =>
	readSiteRegistry().LOCALE_NAMESPACE_ALIASES;
export const listProductsInBarOrder = () =>
	Object.keys(readSiteRegistry().SITES);
export const listProductsByName = () => listProductsInBarOrder().sort();
export const partNamePattern = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const sourcePath = { type: "string", form: "source path" };
const repositorySource = { type: "string", form: "repository source path" };
const browserModule = { type: "string", form: "browser module path" };
const outputPath = { type: "string", form: "joined output path" };
const productOutput = { type: "string", form: "product output path" };
const text = { type: "string" };
const isScriptEntryRequired = ({ registration, config }) => {
	return (
		Object.hasOwn(registration, "scripts") ||
		Object.hasOwn(config?.scripts ?? {}, "out")
	);
};

const isStylesheetEntryRequired = ({ registration, config }) => {
	if (registration.styles === undefined)
		return Object.hasOwn(config?.styles ?? {}, "out");
	const styles = registration.styles ?? {};
	return !Object.hasOwn(styles, "out") || Object.hasOwn(styles, "entry");
};

const isDeferredEntryRequired = (context) => {
	const { registration, config } = context;

	return (
		Object.hasOwn(registration.scripts ?? {}, "deferred") ||
		(isScriptEntryRequired(context) &&
			Object.hasOwn(config?.scripts?.deferred ?? {}, "out"))
	);
};

const hasScreenStyles = ({ settings }) => {
	return (
		isSettingsRecord(settings.screenStyles) &&
		Reflect.ownKeys(settings.screenStyles).length > 0
	);
};

const isStyleSettingsRequired = (context) => {
	return isStylesheetEntryRequired(context) || hasScreenStyles(context);
};

const isSettingsRecord = (value) => {
	if (value === null || typeof value !== "object") return false;
	const prototype = Object.getPrototypeOf(value);
	return prototype === Object.prototype || prototype === null;
};

const siteBuildDescription = {
	registration: { type: "object", required: true },
	config: { type: "object", required: true },
	DATA_FOLDER: { ...sourcePath, required: true },
	settings: {
		type: "object",
		fields: {
			parts: {
				type: "object",
				required: "requiresParts",
				fields: {
					out: { ...productOutput, required: true },
					areaRecords: {
						type: "object",
						fields: {
							file: { ...text, form: "area records path", required: true },
							list: text,
							populated: text,
							omit: text,
							prefix: text,
						},
					},
					files: {
						type: "array",
						members: {
							type: "object",
							required: true,
							fields: {
								name: { ...text, form: "kebab-case name", required: true },
								source: { ...repositorySource, nullable: true },
							},
						},
					},
				},
			},
			distributionFolder: {
				...text,
				form: "distribution folder",
				required: ({ settings }) =>
					settings.parts?.files?.some(({ source }) => source == null),
			},
			scripts: {
				type: "object",
				required: (context) =>
					isScriptEntryRequired(context) ||
					context.requirements.requiresDeferredScript,
				fields: {
					entry: { ...browserModule, required: isScriptEntryRequired },
					out: { ...productOutput, required: isScriptEntryRequired },
					parts: { type: "array", members: { ...text, required: true } },
					deferred: {
						type: "object",
						required: (context) =>
							isDeferredEntryRequired(context) ||
							context.requirements.requiresDeferredScript,
						fields: {
							entry: { ...browserModule, required: isDeferredEntryRequired },
							out: { ...productOutput, required: true },
						},
					},
				},
			},
			styles: {
				type: "object",
				required: isStyleSettingsRequired,
				fields: {
					entry: { ...repositorySource, required: isStylesheetEntryRequired },
					out: { ...productOutput, required: isStylesheetEntryRequired },
					layer: {
						...text,
						required: isStyleSettingsRequired,
					},
				},
			},
			dist: {
				type: "object",
				required: isDeferredEntryRequired,
				fields: {
					sound: { ...outputPath },
					files: {
						type: "array",
						required: isDeferredEntryRequired,
						members: { ...outputPath, required: true },
					},
					deferredFiles: {
						...outputPath,
						required: isDeferredEntryRequired,
					},
				},
			},
			renderPages: {
				type: "function",
				required: (context) =>
					Object.hasOwn(context.registration, "renderPages") ||
					isScriptEntryRequired(context) ||
					isStylesheetEntryRequired(context),
			},
			pageRegistry: {
				...sourcePath,
				required: (context) =>
					isScriptEntryRequired(context) || isStylesheetEntryRequired(context),
			},
			screenStyles: {
				type: "object",
				keys: outputPath,
				members: { ...repositorySource, required: true },
			},
			supplements: { type: "array", members: { ...text, required: true } },
		},
	},
};

const settingsTypes = {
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

const settingsForms = {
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
		(value) => partNamePattern.test(value),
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

	const [matchesType, typeDescription] = settingsTypes[type];
	const [matchesForm, formDescription] = settingsForms[form] ?? [];

	if (!matchesType(value) || (matchesForm && !matchesForm(value, context)))
		return [field, `must be ${formDescription ?? typeDescription}`];
	if (fields) return findSettingsFieldsFailure(value, fields, field, context);
	if (members) return findSettingsMembersFailure(value, rule, field, context);
};

// Preserve a malformed layer so the description can report its field.
const buildMergedSettingsRecords = (configured, registered) => {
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
	resolveSiteBuildSettings(readSiteRegistry(root), {
		product,
		root,
		distributionFolder,
		requirements,
	});

export const resolveSiteBuildSettings = (
	registry,
	{ product, root, distributionFolder, requirements = {} },
) => {
	const buildSettingsFailure = ([field, reason]) => ({
		failure: { product, field, reason },
	});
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
	const mergedScripts = buildMergedSettingsRecords(config?.scripts, scripts);
	const deferred = buildMergedSettingsRecords(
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
		styles: buildMergedSettingsRecords(config?.styles, styles),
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
	for (const [key, rule] of Object.entries(siteBuildDescription)) {
		const failure = findSettingsFailure(
			inputs[key],
			rule,
			key === "settings" ? "" : key,
			context,
		);
		if (failure) return buildSettingsFailure(failure);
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
export { FAMILY_SOURCE_PATH, FAMILY_OUTPUT_FOLDER };
