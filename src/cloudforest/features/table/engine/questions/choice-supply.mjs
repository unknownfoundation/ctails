export const requireWrongChoices = (card, count) => {
	if (!Number.isSafeInteger(count) || count < 1)
		throw new Error(`Invalid wrong-choice count for ${card.id}: ${count}`);
	if (!Array.isArray(card.wrong))
		throw new Error(`Invalid wrong choices for ${card.id}`);
	if (card.wrong.length < count)
		throw new Error(
			"Card " +
				card.id +
				" has " +
				card.wrong.length +
				" wrong choices; requires " +
				count,
		);
};

export const requireValidChoiceIds = (card) => {
	const ids = [...card.right, ...card.wrong];
	if (
		!card.right.length ||
		ids.some((id) => typeof id !== "string" || !id) ||
		new Set(ids).size !== ids.length
	)
		throw new Error(`right/wrong: Invalid choice IDs for ${card.id}`);
	if (card.right.length !== 1 && card.choiceVersion !== 2)
		throw new Error(`choiceVersion: Unsupported choice version for ${card.id}`);
};
