// What sets the page: config/site.mjs, read here alone (docs/cloudsunset/config.md names each key).
import { readSourceRecord } from "../../shared/build/source-record.mjs";
import { buildSourceFileReader } from "../../shared/build/source-files.mjs";
import { join } from "node:path";
import { SOURCE_ROOT, CONFIG_FOLDER } from "./paths.mjs";

const readConfiguration = (name) =>
	readSourceRecord(
		buildSourceFileReader(SOURCE_ROOT).read(
			join(CONFIG_FOLDER, name + ".mjs"),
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
		throw new Error("Invalid or duplicate entry in config/" + file + ".mjs");
	}
	return settings;
}

export { SITE_CONFIG, ENTRY_ICONS, ENTRY_ICON_FILES, RENAME_ANCHORS };
