import { compareText } from "../../shared/compare-text.mjs";
export function listCollectIcons(questions) {
	return [
		...new Set(
			questions
				.filter((question) => question.hasServiceIcon)
				.map((question) => question.service),
		),
	].sort(compareText);
}

// Shuffling changes the names on the lists and spares, while every seat keeps the same eligibility counts.
export function buildCollectOpeningSupply({ icons, seats, entries, rule }) {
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
}

export function calculateCollectDeckCounts(rule, lists) {
	const entries = lists.flat();
	const listed = entries.length * rule.entryCopies + rule.jokerCount;
	const count = listed + lists.length * rule.spareCardsPerSeat;
	// Old saves can hold a whole spare hand per seat. Their cards stay in play until the game ends.
	if (!rule.restrictOpeningHand || new Set(entries).size === entries.length)
		return [count];
	const savedCount = listed + calculateSavedSpareCount(rule, lists.length);
	return isMoreSpareSupplyNeeded(rule, lists)
		? [savedCount]
		: [count, savedCount];
}

function isMoreSpareSupplyNeeded(rule, lists) {
	const entries = lists.flat();
	const spares = lists.length * rule.spareCardsPerSeat;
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
}

export function calculateSavedSpareCount(rule, seats) {
	return seats * Math.max(rule.spareCardsPerSeat, rule.handSize);
}
