// A card or a worked example can omit the reason for its rank.
export const resolveAceReasonWordKey = (card) => {
	switch (card.ace_reason) {
		case "figure":
			return "card.aceReason.figure";
		case "deep-explain-line":
			return "card.aceReason.deepExplainLine";
		case null:
		case undefined:
			return null;
		default:
			throw new Error(`Unknown Forest ace reason ${card.ace_reason}`);
	}
};
