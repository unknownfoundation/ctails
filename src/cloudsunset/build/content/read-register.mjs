// Validate the exported register files separately; their field references use a virtual register path.
import {
	readProductRecordValue,
	resolveProductRecordPath,
} from "../../../shared/build/source-record.mjs";
import { basename } from "node:path";
import {
	selectHeldFile,
	selectHeldRecords,
} from "../../../shared/build/select-held-records.mjs";
import { buildLeftOutReport } from "../../../shared/build/left-out-report.mjs";
import { buildSourceFileReader } from "../../../shared/build/source-files.mjs";
import { resolveSourcePageAddress } from "../../../shared/sources/source-addresses.mjs";
import { buildBundledAssetCredits } from "../../../shared/windows/bundled-credits.mjs";
import {
	FIELD_NAME,
	FIELD_NEW_NAME,
	FIELD_OLD_NAME,
	FIELD_REPLACEMENT,
	PRODUCT_ID,
} from "../../consts/register-vocabulary.mjs";
import {
	buildReplacement,
	resolveKeyDay,
	resolveStatusOnDay,
} from "../../features/register/register.mjs";
import { SOURCE_ROOT } from "../paths.mjs";

const leftOutReport = buildLeftOutReport(PRODUCT_ID);

const readRecord = (file, schemaName) => {
	const sources = buildSourceFileReader(SOURCE_ROOT);
	const path = resolveProductRecordPath(PRODUCT_ID, file, {
		exists: sources.exists,
		schemaName,
	});
	return readProductRecordValue(sources.read(path, "utf8"), path);
};

const readSchema = (file) => readRecord(file, basename(file, ".json"));

/** @param {string} file @param {string} [nameField] */
const readHeldRecords = (file, nameField) => {
	const { kept } = selectHeldRecords({
		file,
		schema: readSchema(file),
		value: readRecord(file),
		identify: ({ id }) => id,
		report: leftOutReport,
	});
	if (nameField)
		for (const entry of /** @type {Record<string, any>[]} */ (kept)) {
			const { id, record } = entry;
			if (!record[nameField].trim())
				leftOutReport.leftOut.push({
					file: `${file}.record.${nameField}`,
					id,
					error:
						"Empty entry name; Search the web link and citation name context left out",
				});
			if (buildReplacement(entry) === null)
				leftOutReport.leftOut.push({
					file: `${file}.record.${nameField === FIELD_OLD_NAME ? FIELD_NEW_NAME : FIELD_REPLACEMENT}`,
					id,
					error: "Missing or inconsistent replacement",
				});
			if (resolveKeyDay(entry) === null)
				leftOutReport.leftOut.push({
					file: `${file}.record.key_day`,
					id,
					error: "Inconsistent key day",
				});
		}
	return /** @type {Record<string, any>[]} */ (kept);
};

// A record that fails its schema is left out and named; the register is built from the records that hold.
const entries = readHeldRecords("register/entries.json", FIELD_NAME);

const versions = readHeldRecords("register/versions.json", FIELD_NAME);

const renames = readHeldRecords("register/renames.json", FIELD_OLD_NAME);

const schedules = readHeldRecords("register/schedules.json").map(
	(schedule) => ({
		...schedule,
		address: resolveSourcePageAddress(schedule.address),
	}),
);

const heldRegisterIds = [...entries, ...versions, ...renames].map(
	({ id }) => id,
);

// An anchor that names a register record nothing holds is left out with it.
const readHeldAnchors = (file, heldIds) => {
	const index = readRecord(file);
	const { kept } = selectHeldRecords({
		file,
		schema: readSchema(file),
		value: index,
		listPath: "anchors",
		identify: ({ anchor }) => anchor,
		references: ({ id }) => [id],
		knownIds: heldIds,
		report: leftOutReport,
	});
	return { ...index, anchors: kept };
};

const {
	checkedOn: checkedDay,
	checkedField: checkedDayField,
	anchors,
} = readHeldAnchors("register/index.json", heldRegisterIds);

// A conflicting recorded status is left out while the held end day still determines the group.
for (const [file, records] of [
	["register/entries.json", entries],
	["register/versions.json", versions],
]) {
	for (const { id, record } of records) {
		const state = resolveStatusOnDay(record, checkedDay);
		if (state !== record.status)
			leftOutReport.leftOut.push({
				file: `${file}.record.status`,
				id,
				error: `Recorded status ${record.status} differs from date-derived status ${state}`,
			});
	}
}

const entryIdsByAnchor = Object.fromEntries(
	anchors.map(({ anchor, id }) => [anchor, id]),
);

const aboutRecord = selectHeldFile({
	file: "about/site.json",
	schema: readSchema("about/site.json"),
	value: readRecord("about/site.json"),
	lists: { assets: ({ id }) => id },
	report: leftOutReport,
});

const bundledAssetCredits = buildBundledAssetCredits(
	aboutRecord.assets,
	aboutRecord.aws,
);

export {
	aboutRecord,
	bundledAssetCredits,
	checkedDay,
	checkedDayField,
	entries,
	entryIdsByAnchor,
	renames,
	schedules,
	versions,
};
