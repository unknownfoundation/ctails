// The preview needs the effect count that the game applies after a verdict.
import { LAST_CARD_EFFECT_COUNT_FIELDS } from "../../../../consts/last-card-effect-fields.mjs";
import { VERDICT_RIGHT } from "../../../../consts/game-vocabulary.mjs";
import {
	JOKER_KIND_ID,
	NUMBER_KIND,
} from "../../../../engine/deck/deck-vocabulary.mjs";
import { formatHandZone } from "../hands.mjs";
export const LAST_CARD_QUEEN = "queen";
export const lastCardJoker = JOKER_KIND_ID;
export const lastCardNumber = NUMBER_KIND;

export function resolvePendingCardEffect({ kind, outcome, remaining, rule }) {
	if (outcome && outcome !== VERDICT_RIGHT)
		return {
			kind: "penalty",
			count: kind === "king" ? rule.kingDrawCount : rule.wrongDrawCount,
		};
	if (
		kind === lastCardNumber ||
		(!remaining && (kind === LAST_CARD_QUEEN || kind === lastCardJoker))
	)
		return null;
	const count = rule[LAST_CARD_EFFECT_COUNT_FIELDS[kind]];
	return count === undefined ? { kind } : { kind, count };
}

export function resolveQuestionCardEffect(table, outcome) {
	const question = table.question;
	const { kind } = table.cardPlaces[question.placeId];
	const remaining = table.zones[formatHandZone(question.seats[0])].length;
	return resolvePendingCardEffect({
		kind,
		outcome,
		remaining,
		rule: table.rules.game,
	});
}
