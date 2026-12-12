// The static page supplies its data and paths to the navigation and illustration rules.
import { cardEvidenceAddresses } from "./card-evidence.mjs";
import { CONFIG } from "./page-settings.mjs";
import {
	KIND_CHOOSE,
	KIND_COST,
	prepareServicePanels,
	listUseRecords,
} from "../reference/card-sections.mjs";
import { areas } from "./read-reference.mjs";
import { buildAreaPagePath, buildCardPagePath } from "./paths.mjs";
import { resolveAreaCycle } from "./plate-cycles.mjs";
import { prepareSideNavigation } from "../managers/navigation/side-navigation.mjs";
import { prepareBowlLetters } from "../managers/scene/bowl-layout.mjs";

export function prepareReferenceNavigation(page) {
	return prepareSideNavigation(page, areas, {
		buildAreaPagePath,
		buildCardPagePath,
		resolveAreaCycle,
	});
}

export function prepareBowl(card) {
	return {
		...prepareBowlLetters(card),
		nameSource: card.name.ref.slice(0, -".name".length),
	};
}

export function resolveServicePanels(card, group) {
	return prepareServicePanels(card, group, CONFIG);
}

export function prepareServiceArticle(
	card,
	area,
	group = area.groups.find((candidate) => candidate.id === card.group),
) {
	if (!group)
		throw new Error(`card ${card.id} names unknown group ${card.group}`);
	const present = resolveServicePanels(card, group);
	const choosing = present.find((entry) => entry.kind === KIND_CHOOSE);
	const cost = present.find((entry) => entry.kind === KIND_COST);
	const otherPanels = present.filter((entry) => entry !== cost);
	const pagesStoodOn = cardEvidenceAddresses(
		card,
		listUseRecords(card),
		otherPanels,
		cost,
	);
	return {
		group,
		present,
		choosing,
		cost,
		otherPanels,
		pagesStoodOn,
		costId: cost && !cost.records.length ? cost.id : null,
	};
}
