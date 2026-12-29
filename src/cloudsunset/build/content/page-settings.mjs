// What sets the page: config/site.mjs, read here alone.

import parameters from "../../parameters.mjs";
import { join } from "node:path";
import { buildSourceFileReader } from "../../../shared/build/source-files.mjs";
import { readSourceRecord } from "../../../shared/build/source-record.mjs";
import { configFolder, SOURCE_ROOT } from "../paths.mjs";

const readConfiguration = (name) =>
	readSourceRecord(
		buildSourceFileReader(SOURCE_ROOT).read(
			join(configFolder, `${name}.mjs`),
			"utf8",
		),
	);

const siteConfig = readConfiguration("site");

const readKeyedSettings = (file, key, value) => {
	const rows = readConfiguration(file);
	const settings = Object.fromEntries(
		rows.map((row) => [row[key], row[value]]),
	);
	if (
		Object.keys(settings).length !== rows.length ||
		rows.some((row) => !(row[key] && row[value]))
	) {
		throw new Error(`Invalid or duplicate entry in config/${file}.mjs`);
	}
	return settings;
};

const entryIconFiles = readKeyedSettings("entry-icon-files", "id", "file");

export { parameters, entryIconFiles, siteConfig };
