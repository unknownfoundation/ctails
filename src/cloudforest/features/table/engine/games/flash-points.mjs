export const calculateFlashPoints = (card, rule) => {
	return rule.pointsByPrintedBand[card.band];
};

export const formatFlashDelta = (delta) => (delta > 0 ? `+${delta}` : delta);
