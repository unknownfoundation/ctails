// Page configuration supplies the default area, review length and missed positions and sound settings.

import parameters from "../../parameters.mjs";
import { join } from "node:path";
import { buildSourceFileReader } from "../../../shared/build/source-files.mjs";
import { readSourceRecord } from "../../../shared/build/source-record.mjs";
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

export { parameters, reviewConfig, siteConfig, soundConfig };
