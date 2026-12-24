// What sets the page: config/site.mjs, read here alone (docs/cloudsunset/config.md names each key).
import { readSourceRecord } from "../../../shared/build/source-record.mjs";
import { buildSourceFileReader } from "../../../shared/build/source-files.mjs";
import { join } from "node:path";
import { SOURCE_ROOT, configFolder } from "../paths.mjs";

const readConfiguration = (name) =>
	readSourceRecord(
		buildSourceFileReader(SOURCE_ROOT).read(
			join(configFolder, name + ".mjs"),
			"utf8",
		),
	);
const siteConfig = readConfiguration("site");
const entryIconFiles = readEntryIconFiles();

function readEntryIconFiles() {
	// All mappings are checked when the page settings are read.
	readKeyedSettings("entry-icons", "id", "icon");
	const files = readKeyedSettings("entry-icon-files", "id", "file");
	readKeyedSettings("rename-anchors", "anchor", "id");
	return files;
}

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

export { siteConfig, entryIconFiles };
