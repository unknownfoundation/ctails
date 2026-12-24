// Check the fields of a saved checkpoint before the game engine restores it.
import { GAME } from "../consts/game-vocabulary.mjs";
import { findCheckpointKey } from "./checkpoint-keys.mjs";

// The browser's checkpoint reader cannot import the build layer.
const isRecord = (record) =>
	Boolean(record && typeof record === "object" && !Array.isArray(record));

const isCheckpointRecord = (tablePosition) => {
	if (
		!(
			[
				"tableId",
				"ruleFingerprint",
				"phase",
				"way",
				"starter",
				"turnSeat",
			].every((key) => typeof tablePosition[key] === "string") &&
			tablePosition.tableId &&
			Number.isFinite(tablePosition.savedAt)
		) ||
		tablePosition.savedAt < 0 ||
		!Number.isSafeInteger(tablePosition.revision) ||
		tablePosition.revision < 0 ||
		![
			"seed",
			"draws",
			"answerMs",
			"activeMs",
			"checkpointMs",
			"completedTurns",
		].every((key) => Number.isFinite(tablePosition[key])) ||
		(tablePosition.answerLeftMs !== null &&
			!Number.isFinite(tablePosition.answerLeftMs)) ||
		![
			"seats",
			"areas",
			"results",
			"signalSeconds",
			"signalsSent",
			"previouslyAnswered",
		].every((key) => Array.isArray(tablePosition[key]))
	)
		return false;
	const {
		seats,
		zones,
		rules,
		playerNames,
		seatTimes,
		answerCounts,
		question,
	} = tablePosition;
	if (
		!(
			[
				zones,
				rules,
				rules?.game,
				rules?.shared,
				playerNames,
				seatTimes,
				answerCounts,
			].every(isRecord) &&
			seats.every(
				(seat) =>
					seat &&
					typeof seat.id === "string" &&
					Array.isArray(seat.slots) &&
					Array.isArray(seat.animals) &&
					Number.isFinite(seatTimes[seat.id]) &&
					Number.isFinite(answerCounts[seat.id]?.rightAnswers) &&
					Number.isFinite(answerCounts[seat.id]?.missedAnswers),
			) &&
			Object.values(zones).every(Array.isArray) &&
			Object.values(playerNames).every((name) => typeof name === "string") &&
			tablePosition.areas.every((area) => typeof area === "string") &&
			tablePosition.results.every(
				(row) =>
					row &&
					[
						"id",
						"seat",
						"kind",
						"outcome",
						tablePosition.game === GAME.flash ? "slotId" : "placeId",
					].every((key) => typeof row[key] === "string") &&
					Array.isArray(row.picks),
			)
		) ||
		(question !== null &&
			!(
				question &&
				[
					"id",
					"mode",
					tablePosition.game === GAME.flash ? "slotId" : "placeId",
				].every((key) => typeof question[key] === "string") &&
				["seats", "choices", "picks"].every((key) =>
					Array.isArray(question[key]),
				) &&
				Number.isFinite(question.required) &&
				typeof question.revealed === "boolean" &&
				typeof question.judged === "boolean"
			))
	)
		return false;
	return true;
};

export const isCheckpointForKey = (tablePosition, key) => {
	const expected = findCheckpointKey(tablePosition.game);
	if (
		expected === null ||
		key !== expected ||
		!isCheckpointRecord(tablePosition)
	)
		return false;
	const { seats, zones, rules } = tablePosition;
	if (tablePosition.game === GAME.flash) {
		const { flash, pool, stock, asked } = tablePosition;
		return (
			isRecord(flash?.slots) &&
			Number.isFinite(flash.index) &&
			Number.isFinite(flash.total) &&
			[pool, stock, asked, zones.laid, flash.questions, flash.ordered].every(
				Array.isArray,
			)
		);
	}
	const {
		cardPlaces,
		cardQuestions,
		ledger,
		earlierMisses,
		owed,
		finishingRound,
	} = tablePosition;
	if (
		!(
			[cardPlaces, cardQuestions, ledger, ledger?.questions, owed].every(
				isRecord,
			) &&
			[ledger.attempts, earlierMisses, zones.deck, zones.pile].every(
				Array.isArray,
			) &&
			Number.isFinite(ledger.discarded) &&
			Number.isFinite(tablePosition.rebuilds) &&
			Number.isFinite(tablePosition.takenThisTurn)
		) ||
		typeof tablePosition.askedThisTurn !== "boolean" ||
		!seats.every(
			({ id }) =>
				Array.isArray(zones[`hand:${id}`]) &&
				Array.isArray(owed[id]) &&
				owed[id].every(
					(take) =>
						take &&
						typeof take.reason === "string" &&
						Number.isFinite(take.count),
				),
		) ||
		(finishingRound !== null &&
			!(
				Array.isArray(finishingRound?.reached) &&
				Array.isArray(finishingRound?.toPlay)
			))
	)
		return false;
	if (tablePosition.game === GAME.collect)
		return (
			Number.isFinite(rules.game.fixedListEntries) &&
			seats.every(({ id }) => Array.isArray(tablePosition.collect?.aims?.[id]))
		);
	if (tablePosition.game === GAME.ladder)
		return (
			Number.isFinite(tablePosition.height) &&
			seats.every(({ id }) =>
				Number.isFinite(tablePosition.ladder?.rungs?.[id]),
			)
		);
	const { lastCard } = tablePosition;
	return Boolean(
		lastCard &&
			Number.isFinite(lastCard.direction) &&
			["followSuit", "followCard"].every(
				(field) =>
					lastCard[field] === null || typeof lastCard[field] === "string",
			) &&
			Array.isArray(lastCard.playedSeats) &&
			(lastCard.pending === null ||
				(typeof lastCard.pending?.id === "string" &&
					Number.isFinite(lastCard.pending?.dropsLeft))),
	);
};
