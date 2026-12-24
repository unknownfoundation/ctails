// The first brief definition is open before a reader interacts with the area.

import { readFirstDefinition } from "../../../engine/read-first-definition.mjs";

export const buildBriefServices = (area) => {
	return area.services.map((card, index) => ({
		card,
		isOpen: index === 0,
		definition: readFirstDefinition(card),
	}));
};

export const selectGroupDescription = (group) => {
	return group.statement;
};

// The overview describes the whole service. Part retirements have their own entries on its card.
export const readWholeServiceStatus = (card) => {
	return card.notes[0]?.status ?? null;
};

export const buildOverviewGroups = (area) =>
	area.groups.map((group) => ({
		group,
		description: selectGroupDescription(group),
		services: group.services.map((card) => ({
			card,
			status: readWholeServiceStatus(card),
		})),
	}));
