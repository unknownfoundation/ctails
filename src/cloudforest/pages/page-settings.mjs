// What sets the pages: config/site.json (the games in their order, the choices of "Set the table", the address of
// Cloud Soup, the names allowed to hold a figure in a word), config/deck.json (the suits, the ranks with their
// creature and band), and the sound's settings, config/sounds.json (the volume, the limiter, how each kind of sound is
// made, and each sound as its layers). The games' rules, config/rules/, are read by rules.mjs alone.
import { openSourceFiles } from "../../../scripts/repository/source-files.mjs";
import { join } from "node:path";
import { SOURCE_ROOT, APP } from "./paths.mjs";
import { validate } from "../../../scripts/build/schema.mjs";

const read = (...p) =>
	JSON.parse(
		openSourceFiles(SOURCE_ROOT).read(join(APP, "config", ...p), "utf8"),
	);
let CONFIG, DECK, SOUNDS, TABLE_LAYOUT, SCREEN_CLASSES;

export function initializePageSettings() {
	if (CONFIG) return;
	const config = read("site.json");
	if (
		!Number.isSafeInteger(config.pauseOwlLookMilliseconds) ||
		config.pauseOwlLookMilliseconds <= 0
	) {
		throw new Error(
			"config/site.json: pauseOwlLookMilliseconds must be a positive number of milliseconds",
		);
	}
	DECK = read("deck.json");
	SOUNDS = read("sounds.json");
	// Validate the layout before giving it to the table.
	const TABLE_LAYOUT_FILE = join(APP, "config", "table-layout.json");
	const layout = read("table-layout.json");
	const TABLE_LAYOUT_FINDINGS = validate(
		read("table-layout.schema.json"),
		layout,
		{ root: TABLE_LAYOUT_FILE },
	);
	if (TABLE_LAYOUT_FINDINGS.length)
		throw new Error(TABLE_LAYOUT_FINDINGS.join("\n"));

	const screenClasses = read("screen-classes.json");
	const classFindings = validate(
		read("screen-classes.schema.json"),
		screenClasses,
		{ root: "config/screen-classes.json" },
	);
	if (classFindings.length) throw new Error(classFindings.join("\n"));
	const classes = Object.fromEntries(
		screenClasses.map((screen) => [screen.name, screen]),
	);
	const { phone } = classes;
	const { narrowBelow } = phone.dialogs;
	const bounds = screenClasses.map((screen) => screen.below ?? Infinity);
	if (
		narrowBelow > phone.below ||
		bounds.some((bound, index) => index > 0 && bound <= bounds[index - 1])
	) {
		throw new Error(
			"config/screen-classes.json: dialog and screen bounds must increase",
		);
	}
	layout.screenBounds = classes;
	CONFIG = config;
	TABLE_LAYOUT = layout;
	SCREEN_CLASSES = classes;
}

export { SCREEN_CLASSES, CONFIG, DECK, SOUNDS, TABLE_LAYOUT };
