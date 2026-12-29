// Read the site's configured values once for the build's content and page renderers.

import parameters from "../../parameters.mjs";
import { join } from "node:path";
import { checkRecord } from "../../../shared/build/schema.mjs";
import { buildSourceFileReader } from "../../../shared/build/source-files.mjs";
import { readSourceRecord } from "../../../shared/build/source-record.mjs";
import { REPOSITORY_ROOT, siteSourceFolder } from "../paths.mjs";
import { readTableLayoutSettings } from "./read-table-layout-settings.mjs";

const sources = buildSourceFileReader(REPOSITORY_ROOT);

// The build's layout measurements use the standard browser default; the page uses the actual media conditions.
const CSS_PIXELS_PER_REM = 16;

const minWidthInRem = /^\(min-width: ([\d.]+)rem\)$/;

let config, deck, sounds, tableLayoutSettings, screenClasses, maximumSeats;

let screenConditions;

const read = (...pathSegments) =>
	readSourceRecord(
		sources.read(join(siteSourceFolder, "config", ...pathSegments), "utf8"),
	);

export const readPageSettings = () => {
	if (config) return;
	const siteSettings = read("site.mjs");
	if (
		!Number.isSafeInteger(siteSettings.pauseOwlLookMilliseconds) ||
		siteSettings.pauseOwlLookMilliseconds <= 0
	) {
		throw new Error(
			"config/site.mjs: pauseOwlLookMilliseconds must be a positive number of milliseconds",
		);
	}
	const printedDeck = read("deck.mjs");
	deck = {
		...printedDeck,
		deckSize: printedDeck.ranks.length * printedDeck.playSuits.length,
	};
	sounds = read("sounds.mjs");
	const screenClassRows = read("screen-classes.mjs");
	const classFindings = checkRecord(
		read("screen-classes.schema.json"),
		screenClassRows,
		{ root: "config/screen-classes.mjs" },
	);
	if (classFindings.length) throw new Error(classFindings.join("\n"));
	const conditionTokens = readSourceRecord(
		sources.read("src/shared/tokens/conditions.tokens.mjs", "utf8"),
	).items.flatMap(({ tokens }) => tokens);
	screenConditions = {};
	for (const screen of screenClassRows) {
		if (typeof screen.below !== "string") continue;
		const condition = conditionTokens.find(({ name }) => name === screen.below);
		const width = minWidthInRem.exec(condition?.$value ?? "");
		if (!width) throw new Error(`Invalid screen condition ${screen.below}`);
		screenConditions[screen.name] = {
			name: condition.name,
			$value: condition.$value,
		};
		screen.below = Number(width[1]) * CSS_PIXELS_PER_REM;
	}
	const classes = Object.fromEntries(
		screenClassRows.map((screen) => [screen.name, screen]),
	);
	const { phone } = classes;
	const { narrowBelow } = phone.dialogs;
	const bounds = screenClassRows.map((screen) => screen.below ?? Infinity);
	if (
		narrowBelow > phone.below ||
		bounds.some((bound, index) => index > 0 && bound <= bounds[index - 1])
	) {
		throw new Error(
			"config/screen-classes.mjs: dialog and screen bounds must increase",
		);
	}
	tableLayoutSettings = readTableLayoutSettings({
		sources,
		siteSourceFolder,
		games: siteSettings.games,
		handSize: siteSettings.handSize,
		screenBounds: classes,
	});
	config = siteSettings;
	maximumSeats = Number(config.seats.choices.at(-1));
	screenClasses = classes;
};

export {
	parameters,
	config,
	deck,
	maximumSeats,
	screenClasses,
	screenConditions,
	sounds,
	tableLayoutSettings,
};
