// The area, panels and exceptions for numbers in words come from config/site.mjs.
import parameters from "../../parameters.mjs";
import { readSourceRecord } from "../../../shared/build/source-record.mjs";
import { buildSourceFileReader } from "../../../shared/build/source-files.mjs";
import { join } from "node:path";
import { SOURCE_ROOT, siteSourceFolder } from "../paths.mjs";

let siteConfig;

export const readPageSettings = () => {
	if (siteConfig) return;
	siteConfig = readSourceRecord(
		buildSourceFileReader(SOURCE_ROOT).read(
			join(siteSourceFolder, "config", "site.mjs"),
			"utf8",
		),
	);
};

export { parameters, siteConfig };
