// The static page supplies its data and paths to the navigation and illustration rules.
import { buildNameExpansion } from "./name-expansion.mjs";
import { buildRetirementNotes } from "./retirement-notes.mjs";
import { buildCardNumbers } from "./build-card-numbers.mjs";
import { buildCardHeading } from "./card-heading.mjs";

import { PANEL_CHOOSE, PANEL_COST } from "../../../consts/record-kinds.mjs";
import { buildBowlLetters } from "./bowl-layout.mjs";
import {
	listUseRecords,
	buildServicePanels,
	buildPanelPresentation,
	buildSectionPresentation,
	selectLeadingUses,
} from "./card-sections.mjs";
import { buildSideNavigation } from "./side-navigation.mjs";

const buildBowl = (card) => {
	return {
		...buildBowlLetters(card),
		nameSource: card.name.ref.slice(0, -".name".length),
	};
};

export const buildReferencePreparation = ({
	listCardEvidenceAddresses,
	siteConfig,
	areas,
	buildAreaPagePath,
	buildCardPagePath,
	resolveAreaCycle,
}) => {
	const buildReferenceNavigation = (page) => {
		return buildSideNavigation(page, areas, {
			buildAreaPagePath,
			buildCardPagePath,
			resolveAreaCycle,
		});
	};

	const buildServiceArticle = (card, area, group) => {
		const present = buildServicePanels(card, group, siteConfig);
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
			heading: buildCardHeading(card, area),
			retirementNotes: buildRetirementNotes(card),
			numbers: buildCardNumbers(card),
			expansion: buildNameExpansion(card),
			present,
			useSections: selectLeadingUses(
				card,
				choosing,
				siteConfig.panelId.choose,
			).map(({ record, aliases }) =>
				buildSectionPresentation(record, card, { aliases }),
			),
			cost: cost?.records.length ? buildPanelPresentation(cost, card) : null,
			otherPanels: otherPanels.map((entry) =>
				buildPanelPresentation(entry, card),
			),
			pagesStoodOn,
			costId: cost && !cost.records.length ? cost.id : null,
		};
	};

	return { buildReferenceNavigation, buildBowl, buildServiceArticle };
};

export const buildStatementTargetAddress = (
	target,
	pagePath,
	{ buildDomId: buildTargetId, buildRelativeAddress, buildCardPagePath },
) => {
	if (target.service === undefined)
		return { address: `#${buildTargetId(target.part)}`, isLocal: true };
	const address = buildRelativeAddress(
		pagePath,
		buildCardPagePath(target.area, target.service),
		target.part ?? null,
	);
	return { address, isLocal: address.startsWith("#") };
};
