// Read the site's configured values once for the build's content and page renderers.
import { buildSourceFileReader } from "../../../shared/build/source-files.mjs";
import { readSourceRecord } from "../../../shared/build/source-record.mjs";
import { join } from "node:path";
import { REPOSITORY_ROOT, siteSourceFolder } from "../paths.mjs";
import { checkRecord } from "../../../shared/build/schema.mjs";
import { readTableLayoutSettings } from "./read-table-layout-settings.mjs";

const sources = buildSourceFileReader(REPOSITORY_ROOT);
const read = (...pathSegments) =>
	readSourceRecord(
		sources.read(join(siteSourceFolder, "config", ...pathSegments), "utf8"),
	);
let config, deck, sounds, tableLayout, screenClasses;

export function startPageSettings() {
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
	deck = read("deck.mjs");
	sounds = read("sounds.mjs");
	const screenClassRows = read("screen-classes.mjs");
	const classFindings = checkRecord(
		read("screen-classes.schema.json"),
		screenClassRows,
		{ root: "config/screen-classes.mjs" },
	);
	if (classFindings.length) throw new Error(classFindings.join("\n"));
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
	tableLayout = readTableLayoutSettings({
		sources,
		siteSourceFolder,
		games: siteSettings.games,
		screenBounds: classes,
	});
	config = siteSettings;
	screenClasses = classes;
}

export { screenClasses, config, deck, sounds, tableLayout };
