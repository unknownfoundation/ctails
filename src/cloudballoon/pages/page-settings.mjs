// Page configuration supplies the quiz heading, review states and sound settings.
import { buildSourceFileReader } from "../../shared/build/source-files.mjs";
import { readSourceRecord } from "../../../src/shared/build/source-record.mjs";
import { join } from "node:path";
import { SOURCE_ROOT, SITE_SOURCE_FOLDER } from "./paths.mjs";

const readProductConfiguration = (...path) =>
	readSourceRecord(
		buildSourceFileReader(SOURCE_ROOT).read(
			join(SITE_SOURCE_FOLDER, "config", ...path),
			"utf8",
		),
	);
const SITE_CONFIG = readProductConfiguration("site.mjs");
const SOUND_CONFIG = readProductConfiguration("sounds.mjs");
const REVIEW_CONFIG = readProductConfiguration("review.mjs");

export { SITE_CONFIG, REVIEW_CONFIG, SOUND_CONFIG };
