// A touch can set a card forward only when the card is legal.
export const resolveHandPress = ({
	legal: isLegal,
	touch: isTouch,
	revealed: isRevealed,
}) => {
	if (!isLegal) return "ignore";
	return isTouch && !isRevealed ? "reveal" : "play";
};
