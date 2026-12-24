// A checkpoint may only rest where the engine can accept the next press.
import {
	STATE_QUESTION,
	GAME,
	PHASE_SHOWN,
	PHASE_JUDGED,
	PHASE_OWING,
	PHASE_REMOVE,
	PHASE_SUIT,
} from "../../../consts/game-vocabulary.mjs";
import { isDeckSupplyDue } from "./deck/card-deck.mjs";
import { JOKER_KIND_ID } from "../../../engine/deck/deck-vocabulary.mjs";
import { formatHandZone, listSeatsFromStarter } from "./hands.mjs";

export function isCycleCheckpointValid(table, rule) {
	const currentKey = rule.id === GAME.lastCard ? "lastCard" : rule.id;
	if (
		!table[currentKey] ||
		["lastCard", GAME.ladder, GAME.collect, GAME.flash].some(
			(key) => key !== currentKey && Object.hasOwn(table, key),
		)
	)
		return false;
	const seats = table.seats.map(({ id }) => id);
	const hands = seats.map(formatHandZone);
	const zones = ["deck", "pile", ...hands];
	const isNonnegativeSafeInteger = (value) =>
		Number.isSafeInteger(value) && value >= 0;
	if (
		Object.keys(table.zones).length !== zones.length ||
		!zones.every((name) => Array.isArray(table.zones[name])) ||
		!isNonnegativeSafeInteger(table.takenThisTurn) ||
		!isNonnegativeSafeInteger(table.rebuilds) ||
		table.rebuilds >= table.rules.game.deckRebuildLimit ||
		["stock", "deckNote"].some((key) => Object.hasOwn(table, key)) ||
		typeof table.askedThisTurn !== "boolean"
	)
		return false;
	const hasActiveQuestion = [
		STATE_QUESTION,
		PHASE_SHOWN,
		PHASE_JUDGED,
	].includes(table.phase);
	if (
		Boolean(table.question) !== hasActiveQuestion ||
		(hasActiveQuestion &&
			(table.question.seats?.[0] !== table.turnSeat ||
				table.question.revealed !== (table.phase !== STATE_QUESTION) ||
				table.question.judged !== (table.phase === PHASE_JUDGED))) ||
		table.askedThisTurn !==
			(hasActiveQuestion ||
				[PHASE_SUIT, PHASE_REMOVE].includes(table.phase) ||
				(table.phase === PHASE_OWING &&
					(Boolean(table.lastCard?.pending) || Boolean(table.collect))))
	)
		return false;
	if (!hasValidCycleDebts(table, seats, isNonnegativeSafeInteger)) return false;
	if (isDeckSupplyDue(table, rule)) return false;
	if (!hasValidCycleBindings(table, hands, hasActiveQuestion)) return false;
	return isFinishingOrderValid(table, seats, table.owed);
}

function isFinishingOrderValid(table, seats, owed) {
	if (table.finishingRound !== null) {
		const { reached, toPlay } = table.finishingRound ?? {};
		if (!Array.isArray(reached) || !reached.length || !Array.isArray(toPlay))
			return false;
		const ids = [...reached, ...toPlay];
		if (
			new Set(ids).size !== ids.length ||
			ids.some((id) => !seats.includes(id)) ||
			!toPlay.length ||
			seats.some((id) => !toPlay.includes(id) && owed[id].length)
		)
			return false;
		const ordered = listSeatsFromStarter(seats, table.starter);
		if (toPlay[0] !== table.turnSeat) return false;
		const remaining = ordered
			.slice(ordered.indexOf(table.turnSeat))
			.filter((id) => !reached.includes(id));
		if (
			remaining.length !== toPlay.length ||
			remaining.some((id, i) => id !== toPlay[i])
		)
			return false;
	}
	return true;
}

function hasValidCycleBindings(table, hands, hasActiveQuestion) {
	if (
		!table.cardQuestions ||
		typeof table.cardQuestions !== "object" ||
		Array.isArray(table.cardQuestions)
	)
		return false;
	if (!table.collect) {
		const cards = Object.values(table.cardPlaces);
		const faces = cards.filter((face) => face.kind !== JOKER_KIND_ID);
		const handCards = hands.flatMap((name) => table.zones[name]);
		if (
			faces.length !== table.rules.game.deckSize ||
			faces.some((face) => !face.suit) ||
			new Set(faces.map((face) => face.rank + "-" + face.suit)).size !==
				faces.length ||
			Object.keys(table.cardQuestions).length !== handCards.length ||
			handCards.some(
				(id) => !Object.hasOwn(table.ledger.questions, table.cardQuestions[id]),
			) ||
			(hasActiveQuestion &&
				(table.question.owner !== "pile" ||
					table.question.placeId !== table.zones.pile.at(-1)))
		)
			return false;
	} else if (Object.keys(table.cardQuestions).length) return false;
	return true;
}

function hasValidCycleDebts(table, seats, isNonnegativeSafeInteger) {
	const owed = table.owed;
	if (
		!owed ||
		Object.keys(owed).length !== seats.length ||
		seats.some(
			(seat) =>
				!Array.isArray(owed[seat]) ||
				owed[seat].some(
					(take) =>
						!take ||
						Object.keys(take).length !== 2 ||
						!isNonnegativeSafeInteger(take.count) ||
						!take.count ||
						!(
							(table.lastCard &&
								(take.reason === "king" ||
									(take.reason === "penalty" && seat === table.turnSeat))) ||
							(table.collect &&
								take.reason === "refill" &&
								seat === table.turnSeat)
						),
				),
		)
	)
		return false;
	if (Boolean(owed[table.turnSeat].length) !== (table.phase === PHASE_OWING))
		return false;
	return true;
}
