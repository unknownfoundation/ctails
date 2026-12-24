// A card’s right choices have one presentation order.
export const listRightNames = (card) =>
	card.right.map((id) => card.choiceLabels[id]);
