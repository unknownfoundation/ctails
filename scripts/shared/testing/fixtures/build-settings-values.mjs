const MALFORMED_VALUES = [
	true,
	false,
	42,
	42n,
	"",
	null,
	{},
	[],
	new Map(),
	() => 0,
	Symbol("wrong type"),
];

const PATH_FORMS = {
	"relative source path": "",
	"source path inside the repository": "",
	"relative output path": "",
	"relative output path inside the product": "cloudforest/",
};

const FILE_SOURCE = ["parts", "files", 0, "source"];
const source = "relative source path";
const repositorySource = "source path inside the repository";
const browserModule = "relative path to an .mjs module under the source folder";
const output = "relative output path";
const productOutput = "relative output path inside the product";
const partName = "kebab-case name";

// Each case names its contract independently of the description it checks.
const resolveRegisteredField = (...path) => {
	return ["registration", ...path];
};

const resolveConfiguredField = (...path) => {
	return resolveRegisteredField("config", ...path);
};

const buildValidInputs = () => {
	const entry = "src/cloudforest/app.mjs";

	return {
		dataFolder: "data",
		registration: {
			config: {
				parts: {
					out: "cloudforest/parts",
					areaRecords: {
						file: "records/areas.json",
						list: "areas",
						populated: "cards",
						omit: "all",
						prefix: "deck-",
					},
					files: [{ name: "example", source: "parts/example.js" }],
				},
				dist: { deferredFiles: "files.json", files: ["shared/font.woff2"] },
				supplements: ["table"],
			},
			scripts: {
				entry,
				out: "cloudforest/app.js",
				parts: [entry],
				deferred: { entry, out: "cloudforest/board-views.js" },
			},
			styles: {
				entry: "src/styles.css",
				layer: "cloud",
				out: "cloudforest/style.css",
			},
			pageRegistry: "src/cloudforest/page-registry.json",
			renderPages: () => 0,
			screenStyles: { "screen.css": "src/screen.css" },
		},
	};
};

const writeField = (path, value) => {
	const inputs = buildValidInputs();
	const parent = path.slice(0, -1).reduce((record, key) => record[key], inputs);

	parent[path.at(-1)] = value;

	return inputs;
};

const fields = [
	["registration", ["registration"], "object", { required: true }],
	["config", resolveRegisteredField("config"), "object", { required: true }],
	["DATA_FOLDER", ["dataFolder"], "string", { required: true, form: source }],
	["parts", resolveConfiguredField("parts"), "object", { required: true }],
	[
		"parts.out",
		resolveConfiguredField("parts", "out"),
		"string",
		{ required: true, form: productOutput },
	],
	[
		"parts.areaRecords",
		resolveConfiguredField("parts", "areaRecords"),
		"object",
	],
	[
		"parts.areaRecords.file",
		resolveConfiguredField("parts", "areaRecords", "file"),
		"string",
		{ required: true, form: source, joinsPath: true },
	],
	[
		"parts.areaRecords.list",
		resolveConfiguredField("parts", "areaRecords", "list"),
		"string",
	],
	[
		"parts.areaRecords.populated",
		resolveConfiguredField("parts", "areaRecords", "populated"),
		"string",
	],
	[
		"parts.areaRecords.omit",
		resolveConfiguredField("parts", "areaRecords", "omit"),
		"string",
	],
	[
		"parts.areaRecords.prefix",
		resolveConfiguredField("parts", "areaRecords", "prefix"),
		"string",
	],
	["parts.files", resolveConfiguredField("parts", "files"), "array"],
	[
		"parts.files[0]",
		resolveConfiguredField("parts", "files", 0),
		"object",
		{ required: true },
	],
	[
		"parts.files[0].name",
		resolveConfiguredField("parts", "files", 0, "name"),
		"string",
		{ required: true, form: partName },
	],
	[
		"parts.files[0].source",
		resolveConfiguredField(...FILE_SOURCE),
		"string",
		{ form: repositorySource, nullable: true },
	],
	["scripts", resolveRegisteredField("scripts"), "object", { required: true }],
	[
		"scripts.entry",
		resolveRegisteredField("scripts", "entry"),
		"string",
		{ required: true, form: browserModule },
	],
	[
		"scripts.out",
		resolveRegisteredField("scripts", "out"),
		"string",
		{ required: true, form: productOutput },
	],
	["scripts.parts", resolveRegisteredField("scripts", "parts"), "array"],
	[
		"scripts.parts[0]",
		resolveRegisteredField("scripts", "parts", 0),
		"string",
		{ required: true },
	],
	[
		"scripts.deferred",
		resolveRegisteredField("scripts", "deferred"),
		"object",
		{ required: true },
	],
	[
		"scripts.deferred.entry",
		resolveRegisteredField("scripts", "deferred", "entry"),
		"string",
		{ required: true, form: browserModule },
	],
	[
		"scripts.deferred.out",
		resolveRegisteredField("scripts", "deferred", "out"),
		"string",
		{ required: true, form: productOutput },
	],
	["styles", resolveRegisteredField("styles"), "object", { required: true }],
	[
		"styles.entry",
		resolveRegisteredField("styles", "entry"),
		"string",
		{ required: true, form: repositorySource },
	],
	[
		"styles.out",
		resolveRegisteredField("styles", "out"),
		"string",
		{ required: true, form: productOutput },
	],
	[
		"styles.layer",
		resolveRegisteredField("styles", "layer"),
		"string",
		{ required: true },
	],
	["dist", resolveConfiguredField("dist"), "object", { required: true }],
	[
		"dist.files",
		resolveConfiguredField("dist", "files"),
		"array",
		{ required: true },
	],
	[
		"dist.files[0]",
		resolveConfiguredField("dist", "files", 0),
		"string",
		{ required: true, form: output },
	],
	[
		"dist.deferredFiles",
		resolveConfiguredField("dist", "deferredFiles"),
		"string",
		{ required: true, form: output },
	],
	[
		"renderPages",
		resolveRegisteredField("renderPages"),
		"function",
		{ required: true },
	],
	[
		"pageRegistry",
		resolveRegisteredField("pageRegistry"),
		"string",
		{ required: true, form: source },
	],
	["screenStyles", resolveRegisteredField("screenStyles"), "object"],
	[
		"screenStyles.screen.css",
		resolveRegisteredField("screenStyles", "screen.css"),
		"string",
		{ required: true, form: repositorySource },
	],
	["supplements", resolveConfiguredField("supplements"), "array"],
	[
		"supplements[0]",
		resolveConfiguredField("supplements", 0),
		"string",
		{ required: true },
	],
];

function* listMalformedValues(type, form, joinsPath = form === output) {
	for (const value of MALFORMED_VALUES) {
		const kind = Array.isArray(value) ? "array" : typeof value;
		if (value === null || value instanceof Map || kind !== type) yield value;
	}
	if (form === "kebab-case name") {
		yield* ["", "Wrong name", "name--part", "name_part"];
	} else if (form === browserModule) {
		yield* ["", "/src/page.mjs", "elsewhere/page.mjs", "src/page.js"];
	} else if (form) {
		const prefix = PATH_FORMS[form];

		yield* [
			"",
			".",
			"..",
			"/outside",
			"../outside",
			prefix + "nested\\file",
			prefix + "file/",
			prefix + "file\0",
			...(prefix ? ["another-site/file"] : []),
		];
		if (!joinsPath)
			yield* [
				prefix + "./file",
				prefix + "nested/../file",
				prefix + "nested//file",
			];
		if (form !== repositorySource)
			yield* [
				["C:", "outside"].join("/"),
				" " + prefix + "file",
				prefix + "file ",
			];
	}
}

export {
	browserModule,
	buildValidInputs,
	FILE_SOURCE,
	fields,
	listMalformedValues,
	output,
	repositorySource,
	resolveConfiguredField,
	resolveRegisteredField,
	writeField,
};
