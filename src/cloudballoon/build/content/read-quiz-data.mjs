// Read the delivered records once for both the page and its question parts. A record that fails its schema, and every record that refers to one that failed, is left out and named.

import {
	readProductRecordValue,
	resolveProductRecordPath,
} from "../../../shared/build/source-record.mjs";
import { buildLeftOutReport } from "../../../shared/build/left-out-report.mjs";
import { buildSourceFileReader } from "../../../shared/build/source-files.mjs";
import { PRODUCT_ID } from "../../consts/quiz-vocabulary.mjs";
import { SOURCE_ROOT } from "../paths.mjs";
import { selectHeldQuizRecords } from "./select-held-quiz-records.mjs";

export const leftOutReport = buildLeftOutReport(PRODUCT_ID);

const readQuizRecord = (name) => {
	const sources = buildSourceFileReader(SOURCE_ROOT);
	const schemaName = name.startsWith("schemas/")
		? name.slice("schemas/".length, -".schema".length)
		: undefined;
	const stem = schemaName === "cards" ? "cards/services" : (schemaName ?? name);
	const path = resolveProductRecordPath(PRODUCT_ID, `${stem}.json`, {
		exists: sources.exists,
		schemaName,
	});
	return readProductRecordValue(sources.read(path, "utf8"), path);
};

const held = selectHeldQuizRecords(readQuizRecord, { report: leftOutReport });

export const { catalogueRecord, aboutRecord, areaFiles } = held;

export const serviceGroupsById = Object.fromEntries(
	catalogueRecord.groups.map(({ id, ...group }) => [id, group]),
);

export const servicesByCardKey = Object.fromEntries(
	held.services.map(({ key, ...service }) => [key, service]),
);

export const catalogueLabels = catalogueRecord.labels;
