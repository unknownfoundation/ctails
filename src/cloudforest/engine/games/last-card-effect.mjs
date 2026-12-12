// The preview needs the effect count that the game applies after a verdict.
import { JOKER_KIND_ID, NUMBER_KIND } from "../deck/deck-vocabulary.mjs";
import { handZone } from "../hands.mjs";
export const LAST_CARD_QUEEN = "queen";
export const LAST_CARD_JOKER = JOKER_KIND_ID;
export const LAST_CARD_NUMBER = NUMBER_KIND;
const LAST_CARD_RIGHT = "right";

export function pendingCardEffect({ kind, outcome, remaining, rule }) {
	if (outcome && outcome !== LAST_CARD_RIGHT)
		return {
			kind: "penalty",
			count: kind === "king" ? rule.kingDrawCount : rule.wrongDrawCount,
		};
	if (
		kind === LAST_CARD_NUMBER ||
		(!remaining && (kind === LAST_CARD_QUEEN || kind === LAST_CARD_JOKER))
	)
		return null;
	const count = {
		jack: rule.jackSkipCount,
		queen: rule.queenExtraCount,
		king: rule.kingDrawCount,
	}[kind];
	return count === undefined ? { kind } : { kind, count };
}

export function questionCardEffect(table, outcome) {
	const question = table.question;
	const { kind } = table.cardPlaces[question.placeId];
	const remaining = table.zones[handZone(question.seats[0])].length;
	return pendingCardEffect({
		kind,
		outcome,
		remaining,
		rule: table.rules.game,
	});
}
