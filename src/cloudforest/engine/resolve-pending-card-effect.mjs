import {
	ACE_KIND,
	JACK_KIND,
	JOKER_KIND_ID,
	KING_KIND,
	LAST_CARD_EFFECT_COUNT_FIELDS,
	NUMBER_KIND,
	QUEEN_KIND,
} from "../consts/deck-vocabulary.mjs";
import {
	EFFECT_PENALTY,
	EFFECT_PLAY_AGAIN,
	VERDICT_RIGHT,
} from "../consts/game-vocabulary.mjs";

export const resolvePendingCardEffect = ({
	kind,
	outcome,
	remaining,
	rule,
	finishingRound,
	seatCount,
}) => {
	if (outcome && outcome !== VERDICT_RIGHT)
		return {
			kind: EFFECT_PENALTY,
			count: kind === KING_KIND ? rule.kingDrawCount : rule.wrongDrawCount,
		};
	if (
		kind === NUMBER_KIND ||
		(remaining === 0 && (kind === QUEEN_KIND || kind === JOKER_KIND_ID))
	)
		return null;
	if ([JACK_KIND, ACE_KIND].includes(kind)) {
		if (remaining === 0) return null;
		if (
			seatCount === rule.aceReplaySeatCount &&
			(kind === ACE_KIND || finishingRound)
		)
			return { kind: EFFECT_PLAY_AGAIN };
		if (finishingRound) return null;
	}
	const count = rule[LAST_CARD_EFFECT_COUNT_FIELDS[kind]];
	return count === undefined ? { kind } : { kind, count };
};
