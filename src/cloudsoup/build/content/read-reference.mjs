// Soup's page data. The index orders the areas, and each area's cards are in page order.
import { readDataFolder } from "../../../shared/build/places.mjs";
import {
	buildSourceFileReader,
	ROOT,
} from "../../../shared/build/source-files.mjs";
import { join } from "node:path";
import { checkRecord } from "../../../shared/build/schema.mjs";
import { requireServiceIconAsset } from "../../../shared/build/service-icon.mjs";

import { SOURCE_ROOT } from "../paths.mjs";
import { siteConfig } from "./page-settings.mjs";

const data = join(SOURCE_ROOT, readDataFolder(), "cloudsoup");
const schemas = new Map();
const readJson = (name) =>
	JSON.parse(buildSourceFileReader(SOURCE_ROOT).read(join(data, name), "utf8"));
const readCheckedRecord = (kind, path) => {
	if (!schemas.has(kind))
		schemas.set(kind, readJson("schemas/" + kind + ".schema.json"));
	const value = readJson(path);
	const findings = checkRecord(schemas.get(kind), value, { root: path });
	if (findings.length) throw new Error(findings.join("\n"));
	return value;
};
const {
	areas: areaIds,
	site: siteIdentity,
	aws: awsAddresses,
	assets: bundledAssets,
} = readCheckedRecord("index", "index.json");
const uncoveredEntries = readCheckedRecord(
	"uncovered",
	"search/uncovered.json",
);
// A group that holds no card is left out of the area tiles; it is set aside and named, so the
// data side hears of it instead of the site drawing "0 services".
const buildGroupPartitions = (groups) => ({
	shown: groups.filter((group) => group.services.length),
	empty: groups.filter((group) => !group.services.length),
});
const emptyGroups = [];
const areas = areaIds.map(readReferenceArea);
const areaById = new Map(areas.map((area) => [area.id, area]));
const cardById = new Map(
	areas.flatMap((area) => area.services.map((card) => [card.id, card])),
);
const groupById = new Map(
	areas.flatMap((area) => area.groups.map((group) => [group.id, group])),
);
const homeArea = areaById.get(siteConfig.area);
if (!homeArea)
	throw new Error("config/site.mjs: unknown area " + siteConfig.area);

function buildReferenceServiceGroups(groupRecords, services) {
	const groups = groupRecords.map((group) => ({ ...group, services: [] }));
	const byGroup = new Map(groups.map((group) => [group.id, group]));
	for (const card of services) byGroup.get(card.group).services.push(card);
	return buildGroupPartitions(groups);
}

function readReferenceArea(id) {
	const area = readCheckedRecord("area", "areas/" + id + ".json");
	const services = readCheckedRecord("cards", "cards/" + id + ".json");
	const knownGroups = new Set(area.groups.map((group) => group.id));
	for (const card of services) {
		if (!knownGroups.has(card.group))
			throw new Error(
				"cards/" +
					id +
					".json: " +
					card.id +
					" names unknown group " +
					card.group,
			);
	}
	const { shown, empty } = buildReferenceServiceGroups(area.groups, services);
	emptyGroups.push(...empty.map((group) => id + "/" + group.id));
	return { ...area, groups: shown, services };
}

export function requireReferenceIcons(iconFolder) {
	for (const { services } of areas)
		for (const card of services)
			if (card.icon !== null)
				requireServiceIconAsset(
					ROOT,
					{ file: card.icon, id: card.id },
					iconFolder,
				);
}

export {
	areas,
	bundledAssets,
	awsAddresses,
	emptyGroups,
	homeArea,
	siteIdentity,
	uncoveredEntries,
	areaById,
	cardById,
	groupById,
	buildGroupPartitions,
};
