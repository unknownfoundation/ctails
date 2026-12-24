import { runTexts } from "../../../check/texts/texts.mjs";
import { buildBuiltCheckValues } from "./built-check-values.mjs";

const FIELD =
	"cloudsoup/areas/storage.json#services[id=service-one].statements[id=definition-1].claim";

const soupRow = {
	site: "cloudsoup",
	files: ["cloudsoup/index.html"],
	element: "i.sep",
	text: "·",
	why: "a separator",
};

const buildTreeWithRecords = (
	pageText,
	words = { a: { b: "Title" } },
	more = {},
) => ({
	"src/cloudsoup/config/records/index.schema.json": {
		type: "object",
		required: ["areas"],
	},
	"data/cloudsoup/schemas/area.schema.json": {
		type: "object",
		required: ["name"],
	},
	"data/cloudsoup/schemas/cards.schema.json": { type: "array" },
	"src/cloudsoup/config/records/search/uncovered.schema.json": {
		type: "array",
	},
	"src/cloudsoup/config/records/index.mjs": { areas: ["storage"] },
	"data/cloudsoup/areas/storage.json": {
		name: { ref: "cloudsoup/areas/storage.json#name", text: "Storage" },
	},
	"data/cloudsoup/cards/storage.json": [
		{
			name: {
				ref: "cloudsoup/areas/storage.json#services[id=service-one].name",
				text: "One",
			},
			definitions: [{ claim: { ref: FIELD, text: "One is a store" } }],
		},
	],
	"src/cloudsoup/config/records/search/uncovered.mjs": [],
	"dist/cloudsoup/index.html": pageText,
	"src/cloudsoup/build/config.mjs": {},
	"src/cloudsoup/locales/a.json": words.a,
	"scripts/check/texts/settings.mjs": [soupRow],
	...more,
});

export { buildTreeWithRecords, FIELD, soupRow };

export const inspectTextMarkings = (
	files,
	{ args = [], checkOptions: { defaults = true } = {} } = {},
) => {
	const prepared = defaults
		? { "scripts/check/texts/settings.mjs": [], ...files }
		: files;
	const { context, readers } = buildBuiltCheckValues(prepared, { args });
	const result = runTexts(context, readers);
	return { ...result, last: result.lines.at(-1), stderr: "" };
};
