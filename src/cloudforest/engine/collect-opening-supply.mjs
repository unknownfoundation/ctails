import { compareText } from "../../shared/compare-text.mjs";

export const listCollectIcons = (questions) => {
	return [
		...new Set(
			questions
				.filter((question) => question.hasServiceIcon)
				.map((question) => question.service),
		),
	].sort(compareText);
};

export const calculateCollectSpareCount = (rule, seats) => {
	return seats * rule.spareCardsPerSeat;
};

const isMoreSpareSupplyNeeded = (rule, lists) => {
	const entries = lists.flat();
	const spares = calculateCollectSpareCount(rule, lists.length);
	// Every earlier hand can take from this seat's eligible cards. The deal must work in any shuffled order.
	return (
		rule.restrictOpeningHand &&
		lists.some((list, seat) => {
			const otherCards =
				entries.filter((service) => !list.includes(service)).length *
				rule.entryCopies;
			return spares + otherCards < (seat + 1) * rule.handSize;
		})
	);
};

// Shuffling changes the names on the lists and spares, while every seat keeps the same eligibility counts.
export const buildCollectOpeningSupply = ({ icons, seats, entries, rule }) => {
	if (icons.length < entries) return null;
	const lists = Array.from({ length: seats }, (_value, seat) =>
		Array.from(
			{ length: entries },
			(_unusedEntry, entry) => icons[(seat * entries + entry) % icons.length],
		),
	);
	const spares = icons.filter(
		(service) => !lists.some((list) => list.includes(service)),
	);
	return {
		lists,
		spares,
		needsMoreSpares: isMoreSpareSupplyNeeded(rule, lists),
	};
};
