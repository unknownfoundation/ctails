// Commands that share an input use the same path.
import { RECORD_SCHEMA_SUFFIX } from "../../../src/shared/build/source-files.mjs";

export const SHARED_PATHS = Object.freeze({
	homeAddressSuffix: "/index.html",
	productSettingsFile: "config/site.mjs",
	schemaSuffix: RECORD_SCHEMA_SUFFIX,
	unitTestSuffix: ".test.mjs",
});
