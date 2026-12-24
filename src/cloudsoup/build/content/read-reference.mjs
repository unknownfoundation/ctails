// Soup's page data. The index orders the areas, and each area's cards are in page order.
import {
	readProductRecordValue,
	resolveProductRecordPath,
} from "../../../shared/build/source-record.mjs";
import { buildLeftOutReport } from "../../../shared/build/left-out-report.mjs";
import { requireServiceIconAsset } from "../../../shared/build/service-icon.mjs";
import {
	buildSourceFileReader,
	ROOT,
} from "../../../shared/build/source-files.mjs";
import { buildBundledAssetCredits } from "../../../shared/windows/bundled-credits.mjs";
import { SOURCE_ROOT, siteFolder } from "../paths.mjs";
import { buildReferenceServiceGroups } from "./reference-area-groups.mjs";
import { siteConfig } from "./page-settings.mjs";
import { selectHeldReference } from "./select-held-reference.mjs";

let areas,
	awsAddresses,
	bundledAssetCredits,
	emptyGroups,
	groupById,
	homeArea,
	siteIdentity,
	uncoveredEntries;

const buildReferenceAssetCredits = (assets, aws) => {
	return buildBundledAssetCredits(
		assets.map((asset) => ({
			...asset,
			source_address: asset.sourceAddress,
			licence_address: asset.licenceAddress,
		})),
		aws,
	);
};

const buildReferenceArea = (area, services) => {
	const { shown, empty } = buildReferenceServiceGroups(area.groups, services);
	emptyGroups.push(...empty.map((group) => `${area.id}/${group.id}`));
	return { ...area, groups: shown, services };
};

export const readReference = () => {
	const sources = buildSourceFileReader(SOURCE_ROOT);
	const readJson = (name) => {
		const schemaName = name.startsWith("schemas/")
			? name.slice("schemas/".length, -".schema.json".length)
			: undefined;
		let file = name;
		if (schemaName === "uncovered") file = "search/uncovered.json";
		else if (schemaName !== undefined) file = `${schemaName}.json`;
		const path = resolveProductRecordPath(siteFolder, file, {
			exists: sources.exists,
			schemaName,
		});
		return readProductRecordValue(sources.read(path, "utf8"), path);
	};
	// A record that fails its schema, and every record that refers to one left out, is left out and named; the site is built from the records that hold.
	const leftOutReport = buildLeftOutReport(siteFolder);
	const held = selectHeldReference(readJson, { report: leftOutReport });
	({ site: siteIdentity, aws: awsAddresses } = held.index);
	bundledAssetCredits = buildReferenceAssetCredits(
		held.index.assets,
		awsAddresses,
	);
	uncoveredEntries = held.uncovered;
	emptyGroups = [];
	areas = held.areas.map(({ area, cards }) => buildReferenceArea(area, cards));
	const areaById = new Map(areas.map((area) => [area.id, area]));
	groupById = new Map(
		areas.flatMap((area) => area.groups.map((group) => [group.id, group])),
	);
	homeArea = areaById.get(siteConfig.area);
	if (!homeArea)
		throw new Error(`config/site.mjs: unknown area ${siteConfig.area}`);
};

export const requireReferenceIcons = (iconFolder) => {
	for (const { services } of areas)
		for (const card of services)
			if (card.icon !== null)
				requireServiceIconAsset(
					ROOT,
					{ file: card.icon, id: card.id },
					iconFolder,
				);
};

export {
	areas,
	awsAddresses,
	bundledAssetCredits,
	emptyGroups,
	groupById,
	homeArea,
	siteIdentity,
	uncoveredEntries,
};
