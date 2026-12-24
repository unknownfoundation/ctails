// Read the delivered records once for both the page and its question parts.
import { readDataFolder } from "../../../shared/build/places.mjs";
import { buildSourceFileReader } from "../../../shared/build/source-files.mjs";
import { join } from "node:path";
import { SOURCE_ROOT } from "../paths.mjs";

const readQuizRecord = (name) =>
	JSON.parse(
		buildSourceFileReader(SOURCE_ROOT).read(
			join(SOURCE_ROOT, readDataFolder(), "cloudballoon", name + ".json"),
			"utf8",
		),
	);
export const catalogueRecord = readQuizRecord("catalogue");
export const aboutRecord = readQuizRecord("about");
export const areaFiles = catalogueRecord.areas.map((id) =>
	readQuizRecord("areas/" + id),
);
export const serviceGroupsById = Object.fromEntries(
	catalogueRecord.groups.map(({ id, ...group }) => [id, group]),
);
export const servicesByCardKey = Object.fromEntries(
	readQuizRecord("cards/services").map(({ key, ...service }) => [key, service]),
);
export const catalogueLabels = catalogueRecord.labels;
