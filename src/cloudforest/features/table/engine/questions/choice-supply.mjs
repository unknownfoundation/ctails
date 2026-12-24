export function requireWrongChoices(card, count) {
	if (!Number.isSafeInteger(count) || count < 1)
		throw new Error("Invalid wrong-choice count for " + card.id + ": " + count);
	if (!Array.isArray(card.wrong))
		throw new Error("Invalid wrong choices for " + card.id);
	if (card.wrong.length < count)
		throw new Error(
			"Card " +
				card.id +
				" has " +
				card.wrong.length +
				" wrong choices; requires " +
				count,
		);
}
