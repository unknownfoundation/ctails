// Read the delivered records once for both the page and its question parts. A record that fails its schema, and every record that refers to one that failed, is left out and named.
import { readDataFolder } from "../../../shared/build/places.mjs";
import { buildSourceFileReader } from "../../../shared/build/source-files.mjs";
import { join } from "node:path";
import { SOURCE_ROOT } from "../paths.mjs";
import { buildLeftOutReport } from "../../../shared/build/select-held-records.mjs";
import { selectHeldQuizRecords } from "./select-held-quiz-records.mjs";

const readQuizRecord = (name) =>
	JSON.parse(
		buildSourceFileReader(SOURCE_ROOT).read(
			join(SOURCE_ROOT, readDataFolder(), "cloudballoon", name + ".json"),
			"utf8",
		),
	);

export const leftOutReport = buildLeftOutReport("cloudballoon");
const held = selectHeldQuizRecords(readQuizRecord, { report: leftOutReport });

export const { catalogueRecord, aboutRecord, areaFiles } = held;
export const serviceGroupsById = Object.fromEntries(
	catalogueRecord.groups.map(({ id, ...group }) => [id, group]),
);
export const servicesByCardKey = Object.fromEntries(
	held.services.map(({ key, ...service }) => [key, service]),
);
export const catalogueLabels = catalogueRecord.labels;
