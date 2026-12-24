// Validate the table settings and stump surface before supplying them to layout consumers.
import { join } from "node:path";
import { readSourceRecord } from "../../../shared/build/source-record.mjs";
import { checkRecord } from "../../../shared/build/schema.mjs";
import { readStumpSurface } from "./read-stump-surface.mjs";

const TABLE_FILE = "table.mjs";
const LAYOUT_FOLDER = "config/table-layout";
const arrangementSchema = { enum: ["stacked", "unfitted", "placed"] };

/** @typedef {{ properties?: Record<string, LayoutSchema>, [key: string]: unknown }} LayoutSchema */
/** @typedef {Pick<ReturnType<typeof import("../../../shared/build/source-files.mjs").buildSourceFileReader>, "read" | "exists" | "listGameRuleFiles">} LayoutSources */

/** @param {LayoutSchema} schema @param {unknown} value @param {string} file */
function checkLayoutRecord(schema, value, file) {
	const findings = checkRecord(schema, value, { root: file });
	if (findings.length) throw new Error(findings.join("\n"));
}

// A layer can override part of a record. Arrays replace whole and retain their item rules.
/** @param {LayoutSchema} schema @returns {LayoutSchema} */
function buildLayerSchema(schema) {
	if (!schema.properties) return schema;
	return {
		type: "object",
		additionalProperties: false,
		properties: Object.fromEntries(
			Object.entries(schema.properties).map(([key, propertySchema]) => [
				key,
				buildLayerSchema(propertySchema),
			]),
		),
	};
}

/** @param {Record<string, unknown>} layers @param {LayoutSchema} schema @param {Record<string, unknown>} screenBounds @param {string} file */
function checkScreenLayers({ layers, schema, screenBounds, file }) {
	for (const [screenClass, layer] of Object.entries(layers)) {
		const path = `${file}.screenClasses.${screenClass}`;
		if (!Object.hasOwn(screenBounds, screenClass))
			throw new Error(`${path}: unknown screen class`);
		checkLayoutRecord(schema, layer, path);
	}
}

/** @param {LayoutSources} sources @param {string} siteSourceFolder @param {string[]} games @param {Record<string, unknown>} screenBounds */
export function readTableLayoutSettings({
	sources,
	siteSourceFolder,
	games,
	screenBounds,
}) {
	const folder = join(siteSourceFolder, LAYOUT_FOLDER);
	/** @param {string} file */
	const read = (file) =>
		readSourceRecord(sources.read(join(folder, file), "utf8"));
	const tableFile = join(LAYOUT_FOLDER, TABLE_FILE);
	const tableSchema = read("table.schema.json");
	const table = read(TABLE_FILE);
	checkLayoutRecord(tableSchema, table, tableFile);
	const { screenClasses: _screenClasses, ...tableProperties } =
		tableSchema.properties;
	const tableLayer = buildLayerSchema({
		...tableSchema,
		properties: tableProperties,
	});
	for (const screenClass of Object.keys(screenBounds))
		if (!Object.hasOwn(table.screenClasses, screenClass))
			throw new Error(
				`${tableFile}.screenClasses.${screenClass}: missing class layer`,
			);
	checkScreenLayers({
		layers: table.screenClasses,
		schema: {
			...tableLayer,
			properties: { ...tableLayer.properties, arrangement: arrangementSchema },
			required: ["arrangement"],
		},
		screenBounds,
		file: tableFile,
	});

	const gameFiles = new Map(games.map((game) => [`${game}.mjs`, game]));
	for (const file of sources.listGameRuleFiles(folder))
		if (file !== TABLE_FILE && !gameFiles.has(file))
			throw new Error(
				`${join(LAYOUT_FOLDER, file)}: game not listed in config/site.mjs`,
			);

	const gameSchema = read("game.schema.json");
	// All games share the reach that the table chooses for the screen.
	const { reachShare: _reachShare, ...gameHand } =
		tableProperties.hand.properties;
	const gameTableProperties = {
		...tableProperties,
		hand: { ...tableProperties.hand, properties: gameHand },
	};
	const gameTableLayer = buildLayerSchema({
		...tableSchema,
		properties: gameTableProperties,
	});
	const gameLayers = Object.fromEntries(
		[...gameFiles].map(([file, game]) => {
			const path = join(LAYOUT_FOLDER, file);
			if (!sources.exists(join(folder, file)))
				throw new Error(
					`${path}: missing layout for game listed in config/site.mjs`,
				);
			const layer = read(file);
			checkLayoutRecord(
				{
					...gameSchema,
					properties: {
						...gameTableLayer.properties,
						...gameSchema.properties,
					},
				},
				layer,
				path,
			);
			if ((layer.middle === "board") !== Object.hasOwn(layer, "board"))
				throw new Error(
					`${path}.board: required for a board middle and refused for a heap`,
				);
			const { board, hasPlateBar } = gameSchema.properties;
			const properties = { ...gameTableProperties, hasPlateBar };
			if (layer.board) properties.board = board;
			checkScreenLayers({
				layers: layer.screenClasses ?? {},
				schema: buildLayerSchema({ ...tableSchema, properties }),
				screenBounds,
				file: path,
			});
			return [game, layer];
		}),
	);
	const surface = readStumpSurface((file) =>
		String(sources.read(join(siteSourceFolder, file), "utf8")),
	);
	return { ...table, surface, games: gameLayers, screenBounds };
}
