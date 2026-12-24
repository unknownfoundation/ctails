// Page configuration supplies the quiz heading, review states and sound settings.
import { buildSourceFileReader } from "../../../shared/build/source-files.mjs";
import { readSourceRecord } from "../../../shared/build/source-record.mjs";
import { join } from "node:path";
import { SOURCE_ROOT, siteSourceFolder } from "../paths.mjs";

const readProductConfiguration = (...path) =>
	readSourceRecord(
		buildSourceFileReader(SOURCE_ROOT).read(
			join(siteSourceFolder, ...path),
			"utf8",
		),
	);
const siteConfig = readProductConfiguration("config", "site.mjs");
const soundConfig = readProductConfiguration("config", "sounds.mjs");
const reviewConfig = readProductConfiguration(
	"features",
	"quiz",
	"config",
	"review.mjs",
);

export { siteConfig, reviewConfig, soundConfig };
