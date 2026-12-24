// A presentation entry consumes only its own stream and survives repeated renders.
import { KING_KIND } from "../../../consts/deck-vocabulary.mjs";
import {
	ACTION_DRAW,
	ACTION_NAME_SUIT,
	ACTION_NEXT,
	ACTION_PLAY,
	ACTION_REMOVE,
	GAME,
} from "../../../consts/game-vocabulary.mjs";
import { DEBT_KING } from "../consts/table-vocabulary.mjs";

export const OWL_SEED_OFFSET = 0x9e3779b9;

const PROMPT_HASH_MULTIPLIER = 31;

const findLastCardOwlKey = (tablePosition, key) => {
	const kind =
		tablePosition.question &&
		tablePosition.cardPlaces?.[tablePosition.question.placeId]?.kind;
	// The short line says literally two cards, including when a larger debt has two left.
	if (
		key === `take.${DEBT_KING}` &&
		tablePosition.owed[tablePosition.turnSeat][0].count === 2
	)
		return "takeTwo";
	if (kind === KING_KIND && ["verdict.wrong", "verdict.late"].includes(key))
		return "missedKing";
	if (kind === KING_KIND && key.startsWith("question.")) return "king";
	if (tablePosition.question)
		return tablePosition.lastCard.followSuit ? "choose" : null;
	if (key === "choose")
		return tablePosition.lastCard.followSuit ? "choose" : "opening";
	if (["draw", "suit"].includes(key)) return key;
	return tablePosition.collect && key === "source" ? key : null;
};

export const buildPrompt = ({ tablePosition, key, variants, fields = {} }) => {
	let hash = tablePosition.seed;
	for (const letter of key)
		hash = Math.imul(hash ^ letter.charCodeAt(0), PROMPT_HASH_MULTIPLIER);
	const index =
		((hash >>> 0) + tablePosition.completedTurns) % variants[key].length;
	return { key, fields, index, variant: index };
};

export const findOwlPromptKey = (tablePosition, actions) => {
	const question = tablePosition.question;
	if (question?.judged)
		return `verdict.${tablePosition.results.at(-1).outcome}`;
	if (question?.revealed) return "shown";
	if (question) return `question.${question.mode}`;
	const types = new Set(actions.map((action) => action.type));
	if (types.has(ACTION_NAME_SUIT)) return "suit";
	if (types.has(ACTION_REMOVE)) return "remove";
	if (tablePosition.game === GAME.collect && types.has(ACTION_PLAY))
		return "source";
	if (types.has(ACTION_DRAW)) return "draw";
	if (types.has(ACTION_NEXT)) return "continue";
	return tablePosition.game === GAME.flash ? "flashChoose" : "choose";
};

export const calculateOwlPeekDelay = (random, minimum, maximum) => {
	return minimum + random() * (maximum - minimum);
};

export const findShortOwlKey = (tablePosition, key) => {
	if (tablePosition.covers.length) return "pause";
	if (tablePosition.game === GAME.lastCard)
		return findLastCardOwlKey(tablePosition, key);
	if (
		(tablePosition.game === GAME.ladder && key === "choose") ||
		(tablePosition.game === GAME.flash && key === "flashChoose")
	)
		return tablePosition.game;
	return tablePosition.collect && key === "source" ? key : null;
};
