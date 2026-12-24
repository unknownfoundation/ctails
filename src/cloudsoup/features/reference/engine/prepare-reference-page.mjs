// The static page supplies its data and paths to the navigation and illustration rules.

import { prepareBowlLetters } from "./bowl-layout.mjs";
import {
	KIND_CHOOSE,
	KIND_COST,
	listUseRecords,
	prepareServicePanels,
} from "./card-sections.mjs";
import { prepareSideNavigation } from "./side-navigation.mjs";

export function createReferencePreparation({
	cardEvidenceAddresses,
	CONFIG,
	areas,
	buildAreaPagePath,
	buildCardPagePath,
	resolveAreaCycle,
}) {
	function prepareReferenceNavigation(page) {
		return prepareSideNavigation(page, areas, {
			buildAreaPagePath,
			buildCardPagePath,
			resolveAreaCycle,
		});
	}

	function prepareBowl(card) {
		return {
			...prepareBowlLetters(card),
			nameSource: card.name.ref.slice(0, -".name".length),
		};
	}

	function resolveServicePanels(card, group) {
		return prepareServicePanels(card, group, CONFIG);
	}

	function prepareServiceArticle(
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

	return { prepareReferenceNavigation, prepareBowl, prepareServiceArticle };
}
