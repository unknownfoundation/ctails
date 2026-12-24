import { ZONE_DECK } from "../consts/game-vocabulary.mjs";

export const countDecksLeft = (tablePosition) => {
	return (
		tablePosition.rules.game.deckCount -
		tablePosition.rebuilds -
		Number(tablePosition.zones[ZONE_DECK].length === 0)
	);
};
