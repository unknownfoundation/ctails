// Validate the exported register files separately; their field references use a virtual register path.
import { basename, join } from "node:path";
import { buildSourceFileReader } from "../../../shared/build/source-files.mjs";
import { checkRecord } from "../../../shared/build/schema.mjs";
import { DATA_FOLDER, SOURCE_ROOT } from "../paths.mjs";

const {
	checkedOn: checkedDay,
	checkedField: checkedDayField,
	anchors,
} = readCheckedRecord("register/index.json");
const entryIdsByAnchor = Object.fromEntries(
	anchors.map(({ anchor, id }) => [anchor, id]),
);
const entries = readCheckedRecord("register/entries.json");
const versions = readCheckedRecord("register/versions.json");
const renames = readCheckedRecord("register/renames.json");
const schedules = readCheckedRecord("register/schedules.json");
const aboutRecord = readCheckedRecord("about/site.json");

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
	const findings = checkRecord(schema, value, { root: file });
	if (findings.length) throw new Error(findings.join("\n"));
	return value;
}

export {
	entryIdsByAnchor,
	checkedDay,
	checkedDayField,
	entries,
	renames,
	schedules,
	aboutRecord,
	versions,
};
