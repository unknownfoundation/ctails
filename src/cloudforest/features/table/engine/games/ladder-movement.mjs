// A score change has one movement identity for the board and the owl.
export const resolveLadderMovement = (delta) => {
	if (delta > 0) return "up";
	return delta < 0 ? "down" : "stay";
};
