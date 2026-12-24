// Validate the exported register files separately; their field references use a virtual register path.
import { basename, join } from "node:path";
import { buildSourceFileReader } from "../../../shared/build/source-files.mjs";
import {
	buildLeftOutReport,
	selectHeldFile,
	selectHeldRecords,
} from "../../../shared/build/select-held-records.mjs";
import { PRODUCT_ID } from "../../consts/register-vocabulary.mjs";
import { DATA_FOLDER, SOURCE_ROOT } from "../paths.mjs";

const leftOutReport = buildLeftOutReport(PRODUCT_ID);

// A record that fails its schema is left out and named; the register is built from the records that hold.
const entries = readHeldRecords("register/entries.json");
const versions = readHeldRecords("register/versions.json");
const renames = readHeldRecords("register/renames.json");
const schedules = readHeldRecords("register/schedules.json");
const heldRegisterIds = [...entries, ...versions, ...renames].map(
	({ id }) => id,
);
const {
	checkedOn: checkedDay,
	checkedField: checkedDayField,
	anchors,
} = readHeldAnchors("register/index.json", heldRegisterIds);
const entryIdsByAnchor = Object.fromEntries(
	anchors.map(({ anchor, id }) => [anchor, id]),
);
const aboutRecord = selectHeldFile({
	file: "about/site.json",
	schema: readJsonFile(join(DATA_FOLDER, resolveSchemaFile("about/site.json"))),
	value: readJsonFile(join(DATA_FOLDER, "about/site.json")),
	lists: { assets: ({ id }) => id },
	report: leftOutReport,
});

function readHeldRecords(file) {
	return selectHeldRecords({
		file,
		schema: readJsonFile(join(DATA_FOLDER, resolveSchemaFile(file))),
		value: readJsonFile(join(DATA_FOLDER, file)),
		identify: ({ id }) => id,
		report: leftOutReport,
	}).kept;
}

// An anchor that names a register record nothing holds is left out with it.
function readHeldAnchors(file, heldIds) {
	const index = readJsonFile(join(DATA_FOLDER, file));
	const { kept } = selectHeldRecords({
		file,
		schema: readJsonFile(join(DATA_FOLDER, resolveSchemaFile(file))),
		value: index,
		listPath: "anchors",
		identify: ({ anchor }) => anchor,
		references: ({ id }) => [id],
		knownIds: heldIds,
		report: leftOutReport,
	});
	return { ...index, anchors: kept };
}

// A file in the site's data folder has a schema of the same name in schemas/.
function readJsonFile(file) {
	return JSON.parse(buildSourceFileReader(SOURCE_ROOT).read(file, "utf8"));
}

function resolveSchemaFile(file) {
	return join("schemas", `${basename(file, ".json")}.schema.json`);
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
