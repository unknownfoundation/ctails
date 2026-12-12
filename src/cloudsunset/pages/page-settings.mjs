// What sets the page: config/site.json, read here alone (docs/cloudsunset/config.md names each key).
import { openSourceFiles } from "../../../scripts/repository/source-files.mjs";
import { join } from "node:path";
import { SOURCE_ROOT, CONFIG_FOLDER } from "./paths.mjs";

const readConfiguration = (name) =>
	JSON.parse(
		openSourceFiles(SOURCE_ROOT).read(
			join(CONFIG_FOLDER, name + ".json"),
			"utf8",
		),
	);
const SITE_CONFIG = readConfiguration("site");
const ENTRY_ICONS = readKeyedSettings("entry-icons", "id", "icon");
const ENTRY_ICON_FILES = readKeyedSettings("entry-icon-files", "id", "file");
const RENAME_ANCHORS = readKeyedSettings("rename-anchors", "anchor", "id");

function readKeyedSettings(file, key, value) {
	const rows = readConfiguration(file);
	const settings = Object.fromEntries(
		rows.map((row) => [row[key], row[value]]),
	);
	if (
		Object.keys(settings).length !== rows.length ||
		rows.some((row) => !row[key] || !row[value])
	) {
		throw new Error("Invalid or duplicate entry in config/" + file + ".json");
	}
	return settings;
}

export { SITE_CONFIG, ENTRY_ICONS, ENTRY_ICON_FILES, RENAME_ANCHORS };
