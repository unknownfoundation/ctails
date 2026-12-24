// Read the delivered records once for both the page and its question parts.
import { readDataFolder } from "../../shared/build/places.mjs";
import { buildSourceFileReader } from "../../shared/build/source-files.mjs";
import { join } from "node:path";
import { SOURCE_ROOT } from "./paths.mjs";

const readQuizRecord = (name) =>
	JSON.parse(
		buildSourceFileReader(SOURCE_ROOT).read(
			join(SOURCE_ROOT, readDataFolder(), "cloudballoon", name + ".json"),
			"utf8",
		),
	);
export const catalogue = readQuizRecord("catalogue");
export const ABOUT_RECORD = readQuizRecord("about");
export const areaFiles = catalogue.areas.map((id) =>
	readQuizRecord("areas/" + id),
);
export const SERVICE_GROUPS_BY_ID = Object.fromEntries(
	catalogue.groups.map(({ id, ...group }) => [id, group]),
);
export const SERVICES_BY_CARD_KEY = Object.fromEntries(
	readQuizRecord("cards/services").map(({ key, ...service }) => [key, service]),
);
export const CATALOGUE_LABELS = catalogue.labels;
