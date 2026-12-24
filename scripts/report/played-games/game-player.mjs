// Pick from visible legal actions. Only the answer oracle inspects the opened question's solution.
import {
	ACE_KIND,
	JACK_KIND,
	JOKER_KIND_ID,
	KING_KIND,
	NUMBER_KIND,
	QUEEN_KIND,
} from "../../../src/cloudforest/consts/deck-vocabulary.mjs";
import { ZONE_LAID } from "../../../src/cloudforest/consts/game-vocabulary.mjs";
import { calculateCollectProgress as collectProgress } from "../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { formatHandZone } from "../../../src/cloudforest/features/table/engine/hands.mjs";

const LAST_CARD_PREFERENCE = [
	QUEEN_KIND,
	JACK_KIND,
	ACE_KIND,
	JOKER_KIND_ID,
	NUMBER_KIND,
	KING_KIND,
];

const LADDER_WEIGHT = {
	simple: "numberWeight",
	middle: "courtWeight",
	hard: "aceWeight",
};

const select = (actions, random, score = () => 0) => {
	if (!actions.length) return;
	const ranked = actions.map((action) => [action, score(action)]);
	const best = Math.max(...ranked.map(([, rank]) => rank));
	const options = ranked.filter(([, rank]) => rank === best);
	return options[Math.floor(random() * options.length)][0];
};

const matchingCards = (table, seat, excluded) => {
	const hand = table.zones[formatHandZone(seat)].filter(
		(id) => id !== excluded,
	);
	return collectProgress(
		table.collect.aims[seat],
		hand.map((id) => table.cardPlaces[id]),
	).filter(Boolean).length;
};

// a strategic Collect seat gives up the card whose loss costs its list the least
const spareScore = (table, action) => {
	return (
		matchingCards(table, action.seat, action.id) -
		matchingCards(table, action.seat)
	);
};

const actionScore = (table, action, { cell, cards, middleAccuracy }) => {
	if (cell.strategy === "neutral") return 0;
	if (action.type === "play" && table.lastCard)
		return -LAST_CARD_PREFERENCE.indexOf(table.cardPlaces[action.id].kind);
	if (action.type === "nameSuit")
		return table.zones[formatHandZone(action.seat)].filter(
			(id) => table.cardPlaces[id].suit === action.suit,
		).length;
	if (action.type === "play" && table.collect) return spareScore(table, action);
	if (action.type === "play" && table.game === "ladder") {
		const isBase = table.ladder.rungs[action.seat] === table.rules.game.base;
		const accuracy =
			cell.rates[table.seats.findIndex((seat) => seat.id === action.seat)];
		const weight =
			table.rules.game[LADDER_WEIGHT[table.cardPlaces[action.id].type]];
		return isBase || accuracy >= middleAccuracy ? weight : -weight;
	}
	if (action.type === "choose" && table.game === "flash") {
		const slot = table.zones[ZONE_LAID].indexOf(action.id);
		return table.rules.game.pointsByPrintedBand[
			cards.get(table.flash.questions[slot]).band
		];
	}
	return 0;
};

export const answerOutcome = (accuracy, random) => {
	return random() < accuracy ? "right" : "wrong";
};

export const createGamePlayer = (
	cell,
	cards,
	{ settings, choices, answers, timeouts },
) => {
	let questionNumber = 0,
		questionTurn = -1,
		outcome,
		late;
	const answer = (table, actions) => {
		const question = table.question;
		if (questionTurn !== table.completedTurns) {
			questionTurn = table.completedTurns;
			questionNumber++;
			const index = table.seats.findIndex(({ id }) => id === table.turnSeat);
			outcome = answerOutcome(cell.rates[index], answers);
			late =
				cell.timeout === "all" ||
				(cell.timeout === "periodic" &&
					(questionNumber + timeouts) % settings.timeoutEveryCount === 0);
		}
		const pick = (type) => actions.find((action) => action.type === type);
		if (late) return { action: pick("clock"), elapsed: table.answerLeftMs };
		const elapsed = Math.max(
			0,
			Math.min(
				Math.round(table.answerMs * cell.fraction),
				table.answerLeftMs - 1,
			),
		);
		if (question.mode === "aloud") return { action: pick("show"), elapsed };
		if (question.picks.length === question.required)
			return { action: pick("confirm"), elapsed };
		const correct = outcome === "right" || question.picks.length > 0;
		const right = cards.get(question.id).right;
		const options = actions.filter(
			(action) =>
				action.type === "pick" &&
				!question.picks.includes(action.choice) &&
				right.includes(action.choice) === correct,
		);
		return { action: select(options, choices), elapsed: 0 };
	};

	return (table, actions) => {
		if (table.phase === "question") return answer(table, actions);
		const marked =
			table.phase === "shown" &&
			actions.find(
				(offered) => offered.type === "mark" && offered.outcome === outcome,
			);
		const action =
			marked ||
			select(
				actions.filter(({ seat }) => seat === table.turnSeat),
				choices,
				(candidate) =>
					actionScore(table, candidate, {
						cell,
						cards,
						middleAccuracy: settings.accuracyShare.middle,
					}),
			);
		return { action, elapsed: settings.decisionDelayMs };
	};
};
