// The registry's declared build settings and their conditional requirements.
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

export const isSettingsRecord = (value) => {
	if (value === null || typeof value !== "object") return false;
	const prototype = Object.getPrototypeOf(value);
	return prototype === Object.prototype || prototype === null;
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

export const siteBuildDescription = {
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
					settings.parts?.files?.some(
						({ source }) => source === null || source === undefined,
					),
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
