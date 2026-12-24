// A presentation entry consumes only its own stream and survives repeated renders.
import {
	VERDICT_WRONG,
	GAME,
	ACTION_NEXT,
	ACTION_REMOVE,
	ACTION_PLAY,
} from "../../../consts/game-vocabulary.mjs";

const MISSED_OUTCOME = "missed";
export const OWL_SEED_OFFSET = 0x9e3779b9;

export function findOwlPromptKey(table, actions) {
	const question = table.question;
	if (question?.judged)
		return (
			"verdict." +
			(table.results.at(-1).outcome === MISSED_OUTCOME
				? VERDICT_WRONG
				: table.results.at(-1).outcome)
		);
	if (question?.revealed) return "shown";
	if (question) return `question.${question.mode}`;
	const types = new Set(actions.map((action) => action.type));
	if (types.has("nameSuit")) return "suit";
	if (types.has(ACTION_REMOVE) || types.has("shed")) return "remove";
	if (types.has("ask")) return "choose";
	if (table.game === GAME.collect && types.has(ACTION_PLAY)) return "source";
	if (types.has("draw")) return "draw";
	if (types.has(ACTION_NEXT)) return "continue";
	return table.game === GAME.flash ? "flashChoose" : "choose";
}

export function calculateOwlPeekDelay(random, minimum, maximum) {
	return minimum + random() * (maximum - minimum);
}
