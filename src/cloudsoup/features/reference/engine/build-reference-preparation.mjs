// The static page supplies its data and paths to the navigation and illustration rules.

import { PANEL_CHOOSE, PANEL_COST } from "../consts/record-kinds.mjs";
import { buildBowlLetters } from "./bowl-layout.mjs";
import { listUseRecords, buildServicePanels } from "./card-sections.mjs";
import { buildSideNavigation } from "./side-navigation.mjs";

export function buildReferencePreparation({
	listCardEvidenceAddresses,
	siteConfig,
	areas,
	buildAreaPagePath,
	buildCardPagePath,
	resolveAreaCycle,
}) {
	function buildReferenceNavigation(page) {
		return buildSideNavigation(page, areas, {
			buildAreaPagePath,
			buildCardPagePath,
			resolveAreaCycle,
		});
	}

	function buildBowl(card) {
		return {
			...buildBowlLetters(card),
			nameSource: card.name.ref.slice(0, -".name".length),
		};
	}

	function resolveServicePanels(card, group) {
		return buildServicePanels(card, group, siteConfig);
	}

	function buildServiceArticle(
		card,
		area,
		group = area.groups.find((candidate) => candidate.id === card.group),
	) {
		if (!group)
			throw new Error(`card ${card.id} names unknown group ${card.group}`);
		const present = resolveServicePanels(card, group);
		const choosing = present.find((entry) => entry.panelKind === PANEL_CHOOSE);
		const cost = present.find((entry) => entry.panelKind === PANEL_COST);
		const otherPanels = present.filter((entry) => entry !== cost);
		const pagesStoodOn = listCardEvidenceAddresses({
			card,
			uses: listUseRecords(card),
			otherPanels,
			cost,
		});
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

	return { buildReferenceNavigation, buildBowl, buildServiceArticle };
}
