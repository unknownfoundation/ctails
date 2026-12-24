export function calculateFlashPoints(card, rule) {
	return rule.pointsByPrintedBand[card.band];
}
