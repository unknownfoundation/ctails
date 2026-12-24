// What sets the page: config/site.mjs (the area it draws, its panels, the order of the sections of a card's Rules and
// Cost, the names allowed to hold a figure in a word).
import { readSourceRecord } from "../../../shared/build/source-record.mjs";
import { buildSourceFileReader } from "../../../shared/build/source-files.mjs";
import { join } from "node:path";
import { SOURCE_ROOT, siteSourceFolder } from "../paths.mjs";

const siteConfig = readSourceRecord(
	buildSourceFileReader(SOURCE_ROOT).read(
		join(siteSourceFolder, "config", "site.mjs"),
		"utf8",
	),
);

export { siteConfig };
