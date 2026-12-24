// Soup's page data. The index orders the areas, and each area's cards are in page order.
import { readDataFolder } from "../../../shared/build/places.mjs";
import {
	buildSourceFileReader,
	ROOT,
} from "../../../shared/build/source-files.mjs";
import { join } from "node:path";
import { buildLeftOutReport } from "../../../shared/build/select-held-records.mjs";
import { requireServiceIconAsset } from "../../../shared/build/service-icon.mjs";

import { SOURCE_ROOT } from "../paths.mjs";
import { siteConfig } from "./page-settings.mjs";
import { selectHeldReference } from "./select-held-reference.mjs";

const data = join(SOURCE_ROOT, readDataFolder(), "cloudsoup");
const readJson = (name) =>
	JSON.parse(buildSourceFileReader(SOURCE_ROOT).read(join(data, name), "utf8"));
// A record that fails its schema, and every record that refers to one left out, is left out and named; the site is built from the records that hold.
const held = selectHeldReference(readJson, {
	report: buildLeftOutReport("cloudsoup"),
});
const {
	site: siteIdentity,
	aws: awsAddresses,
	assets: bundledAssets,
} = held.index;
const uncoveredEntries = held.uncovered;
// A group that holds no card is left out of the area tiles; it is set aside and named, so the
// data side hears of it instead of the site drawing "0 services".
const buildGroupPartitions = (groups) => ({
	shown: groups.filter((group) => group.services.length),
	empty: groups.filter((group) => !group.services.length),
});
const emptyGroups = [];
const areas = held.areas.map(({ area, cards }) =>
	buildReferenceArea(area, cards),
);
const areaById = new Map(areas.map((area) => [area.id, area]));
const cardById = new Map(
	areas.flatMap((area) => area.services.map((card) => [card.id, card])),
);
const groupById = new Map(
	areas.flatMap((area) => area.groups.map((group) => [group.id, group])),
);
const homeArea = areaById.get(siteConfig.area);
if (!homeArea)
	throw new Error(`config/site.mjs: unknown area ${siteConfig.area}`);

function buildReferenceServiceGroups(groupRecords, services) {
	const groups = groupRecords.map((group) => ({ ...group, services: [] }));
	const byGroup = new Map(groups.map((group) => [group.id, group]));
	for (const card of services) byGroup.get(card.group).services.push(card);
	return buildGroupPartitions(groups);
}

function buildReferenceArea(area, services) {
	const { shown, empty } = buildReferenceServiceGroups(area.groups, services);
	emptyGroups.push(...empty.map((group) => `${area.id}/${group.id}`));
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
