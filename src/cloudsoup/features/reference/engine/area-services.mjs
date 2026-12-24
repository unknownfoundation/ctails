// The first brief definition is open before a reader interacts with the area.
export function buildBriefServices(area) {
	return area.services.map((card, index) => ({ card, isOpen: index === 0 }));
}

export function selectGroupDescription(group) {
	return group.statement ?? group.question;
}

// The overview describes the whole service. Part retirements have their own entries on its card.
export function readWholeServiceStatus(card) {
	return card.notes[0]?.status ?? null;
}
