// The register and About credits as the site stores them, checked at the build's data boundary.
import { basename, join } from "node:path";
import { buildSourceFileReader } from "../../shared/build/source-files.mjs";
import { requireValidRecord } from "../../shared/build/schema.mjs";
import { DATA_FOLDER, SOURCE_ROOT } from "./paths.mjs";

const {
	checkedOn: CHECKED_DAY,
	checkedField: CHECKED_DAY_FIELD,
	anchors,
} = readCheckedRecord("register/index.json");
const ENTRY_IDS_BY_ANCHOR = Object.fromEntries(
	anchors.map(({ anchor, id }) => [anchor, id]),
);
const ENTRIES = readCheckedRecord("register/entries.json");
const VERSIONS = readCheckedRecord("register/versions.json");
const RENAMES = readCheckedRecord("register/renames.json");
const SCHEDULES = readCheckedRecord("register/schedules.json");
const ABOUT_RECORD = readCheckedRecord("about/site.json");

function readCheckedRecord(file) {
	return requireDataAgainstSchema(
		file,
		readJsonFile(join(DATA_FOLDER, file)),
		readJsonFile(join(DATA_FOLDER, resolveSchemaFile(file))),
	);
}

// A file in the site's data folder has a schema of the same name in schemas/.
function readJsonFile(file) {
	return JSON.parse(buildSourceFileReader(SOURCE_ROOT).read(file, "utf8"));
}

function resolveSchemaFile(file) {
	return join("schemas", basename(file, ".json") + ".schema.json");
}

function requireDataAgainstSchema(file, value, schema) {
	const findings = requireValidRecord(schema, value, { root: file });
	if (findings.length) throw new Error(findings.join("\n"));
	return value;
}

export {
	ENTRY_IDS_BY_ANCHOR,
	CHECKED_DAY,
	CHECKED_DAY_FIELD,
	ENTRIES,
	RENAMES,
	SCHEDULES,
	ABOUT_RECORD,
	VERSIONS,
};
