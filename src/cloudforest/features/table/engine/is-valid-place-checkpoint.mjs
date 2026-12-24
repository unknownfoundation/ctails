// Validate a checkpoint whose cards occupy physical places in a deck and hands.
import {
	STATE_QUESTION,
	VERDICT_RIGHT,
	ANSWERS_PICK,
	PHASE_SHOWN,
} from "../../../consts/game-vocabulary.mjs";
import { JOKER_KIND_ID } from "../../../engine/deck/deck-vocabulary.mjs";
import { requireValidQuestionLedger } from "./questions/question-ledger.mjs";
import { buildCardPlace, hasConservedPlaceCount } from "./deck/card-places.mjs";
import { buildSeatAnswerCounts } from "./questions/answer-counts.mjs";
import { isVerdictConsistentWithPicks } from "./questions/choice-sampling.mjs";
import { isCycleCheckpointValid } from "./cycle-checkpoint.mjs";
import { isActiveQuestionValid } from "./is-active-question-valid.mjs";

function hasValidRetainedAnswers(table, isWholeNumber) {
	const {
		seats,
		results,
		ledger,
		answerCounts,
		earlierAnswers,
		earlierMisses,
	} = table;
	const current = buildSeatAnswerCounts(seats, results);
	if (
		!(earlierAnswers && Array.isArray(earlierMisses) && answerCounts) ||
		[earlierAnswers, answerCounts].some(
			(summary) => Object.keys(summary).length !== seats.length,
		)
	)
		return false;
	const missedBySeat = new Map(seats.map(({ id }) => [id, 0]));
	const missedPairs = new Set();
	for (const row of earlierMisses) {
		if (!row) return false;
		const { seat, id, count } = row;
		const pair = JSON.stringify([seat, id]);
		if (
			!(
				missedBySeat.has(seat) &&
				Object.hasOwn(ledger.questions, id) &&
				isWholeNumber(count)
			) ||
			count === 0 ||
			missedPairs.has(pair)
		)
			return false;
		missedPairs.add(pair);
		missedBySeat.set(seat, missedBySeat.get(seat) + count);
	}
	let discarded = 0;
	for (const { id } of seats) {
		const earlier = earlierAnswers[id],
			total = answerCounts[id];
		if (
			!earlier ||
			Object.keys(earlier).length !== 2 ||
			!total ||
			Object.keys(total).length !== 2 ||
			!isWholeNumber(earlier.rightAnswers) ||
			!isWholeNumber(earlier.missedAnswers) ||
			missedBySeat.get(id) !== earlier.missedAnswers ||
			total.rightAnswers !== earlier.rightAnswers + current[id].rightAnswers ||
			total.missedAnswers !== earlier.missedAnswers + current[id].missedAnswers
		)
			return false;
		discarded += earlier.rightAnswers + earlier.missedAnswers;
	}
	return discarded === ledger.discarded;
}

function hasValidPlaceSources({
	tablePosition,
	deck,
	collect,
	records,
	buildOpeningReplay,
}) {
	const { cardPlaces, ledger } = tablePosition;
	try {
		for (const [id, physical] of Object.entries(cardPlaces)) {
			const { rank, suit, artId, caption, service } = physical;
			if (
				physical.id !== id ||
				(collect
					? caption !== undefined
					: caption !== undefined || service !== undefined) ||
				JSON.stringify(
					buildCardPlace(
						{
							id,
							...(collect && service ? { service } : {}),
							rank,
							suit,
							artId,
						},
						deck,
					),
				) !== JSON.stringify(physical)
			)
				return false;
		}
		// Ranked places bind their questions when drawn. Their play order can differ from their draw order.
		requireValidQuestionLedger(
			ledger,
			(rule) => {
				throw new Error(rule);
			},
			{ boundAtDraw: !collect },
		);
	} catch {
		return false;
	}
	const admitted = Object.entries(ledger.questions);
	if (
		!admitted.length ||
		admitted.some(([id, { area, band, rests_on, service }]) => {
			const source = records.get(id);
			return (
				!source ||
				source.area !== area ||
				source.band !== band ||
				!tablePosition.areas.includes(area) ||
				JSON.stringify(source.rests_on) !== JSON.stringify(rests_on) ||
				(collect && source.service !== service)
			);
		})
	)
		return false;
	if (collect) {
		const initial = buildOpeningReplay();
		if (
			!initial ||
			JSON.stringify(initial.collect.aims) !==
				JSON.stringify(tablePosition.collect?.aims) ||
			Object.keys(initial.ledger.questions).length !== admitted.length ||
			admitted.some(([id]) => !Object.hasOwn(initial.ledger.questions, id))
		)
			return false;
	}

	return true;
}

function isPlaceQuestionValid({
	tablePosition,
	ledger,
	activeQuestion,
	requireCard,
	isUniqueList,
	shared,
}) {
	if (!activeQuestion) {
		if (
			tablePosition.answerLeftMs !== null ||
			ledger.attempts.at(-1)?.outcome === null
		)
			return false;
	} else {
		const attempt = ledger.attempts.at(-1);
		if (
			!attempt ||
			activeQuestion.id !== attempt.questionId ||
			activeQuestion.placeId !== attempt.placeId ||
			activeQuestion.seats?.length !== 1 ||
			activeQuestion.seats[0] !== attempt.seat ||
			!tablePosition.zones[activeQuestion.owner]?.includes(
				activeQuestion.placeId,
			) ||
			activeQuestion.judged !== (attempt.outcome !== null) ||
			!isActiveQuestionValid(tablePosition, activeQuestion, {
				requireCard,
				isUniqueList,
			}) ||
			JSON.stringify(activeQuestion.choices) !== JSON.stringify(attempt.choices)
		)
			return false;
		const source = requireCard(activeQuestion.id);
		if (
			activeQuestion.choices.length !==
				(activeQuestion.mode === ANSWERS_PICK
					? source.right.length + shared.wrongChoiceCount
					: 0) ||
			activeQuestion.choices.some(
				(choice) => ![...source.right, ...source.wrong].includes(choice),
			) ||
			(activeQuestion.mode === ANSWERS_PICK &&
				!source.right.every((choice) =>
					activeQuestion.choices.includes(choice),
				))
		)
			return false;
	}
	return true;
}

function hasValidPlaceCheckpointShape(
	tablePosition,
	{ collect, owned, offer, records, isValidSetup, isUniqueList },
) {
	const { cardPlaces, ledger, results, previouslyAnswered } = tablePosition;
	return Boolean(
		(collect || isValidSetup({ height: tablePosition.height, offer })) &&
			cardPlaces &&
			hasConservedPlaceCount(owned, Object.keys(cardPlaces).length) &&
			owned.every((id) => Object.hasOwn(cardPlaces, id)) &&
			ledger?.questions &&
			Array.isArray(ledger.attempts) &&
			Array.isArray(results) &&
			isUniqueList(previouslyAnswered) &&
			previouslyAnswered.every((id) =>
				tablePosition.areas.includes(records.get(id)?.area),
			),
	);
}

export function isValidPlaceCheckpoint(
	tablePosition,
	{
		game,
		rule,
		shared,
		records,
		isValidSetup,
		resolveTableOffer,
		requireCard,
		isWholeNumber,
		isUniqueList,
		requirePlace,
		isPlaceAskable,
		buildOpeningReplay,
	},
) {
	const {
		cardPlaces,
		ledger,
		question: activeQuestion,
		results,
	} = tablePosition;
	const { deck } = shared;
	const collect = Boolean(game.acceptsQuestion);
	const owned = Object.values(tablePosition.zones).flat();
	const offer = resolveTableOffer({
		areas: tablePosition.areas,
		seats: tablePosition.seats.length,
		histories: {},
	});
	if (
		!hasValidPlaceCheckpointShape(tablePosition, {
			collect,
			owned,
			offer,
			records,
			isValidSetup,
			isUniqueList,
		})
	)
		return false;

	if (
		!hasValidPlaceSources({
			tablePosition,
			deck,
			collect,
			records,
			buildOpeningReplay,
		})
	)
		return false;
	const jokers = Object.values(cardPlaces).filter(
		(physical) => physical.kind === JOKER_KIND_ID,
	);
	if (
		jokers.length !== (rule.jokerCount ?? 0) ||
		!isUniqueList(jokers.map(({ artId }) => artId))
	)
		return false;
	const settled = ledger.attempts.filter((attempt) => attempt.outcome !== null);
	const seats = tablePosition.seats.map(({ id }) => id);
	if (
		settled.length !== results.length ||
		results.some((row) => !(row && seats.includes(row.seat))) ||
		!hasValidRetainedAnswers(tablePosition, isWholeNumber) ||
		!isWholeNumber(tablePosition.completedTurns) ||
		tablePosition.completedTurns !==
			ledger.discarded +
				settled.length -
				Number(
					tablePosition.askedThisTurn &&
						![STATE_QUESTION, PHASE_SHOWN].includes(tablePosition.phase),
				) ||
		!isCycleCheckpointValid(tablePosition, game)
	)
		return false;
	for (const attempt of ledger.attempts) {
		const physical = cardPlaces[attempt.placeId],
			source = records.get(attempt.questionId);
		if (!(physical && source && seats.includes(attempt.seat))) return false;
	}
	if (
		results.some((row, index) => {
			const attempt = settled[index];
			const physical = requirePlace(attempt.placeId);
			if (
				row.id !== attempt.questionId ||
				row.placeId !== attempt.placeId ||
				row.seat !== attempt.seat ||
				row.outcome !== attempt.outcome ||
				row.kind !== physical.kind ||
				row.suit !== physical.suit ||
				!isUniqueList(row.picks) ||
				row.picks.some((value) => !attempt.choices.includes(value))
			)
				return true;
			return !isVerdictConsistentWithPicks({
				way: tablePosition.way,
				row,
				card: requireCard,
				rightVerdict: VERDICT_RIGHT,
			});
		})
	)
		return false;
	if (
		!isPlaceQuestionValid({
			tablePosition,
			ledger,
			activeQuestion,
			requireCard,
			isUniqueList,
			shared,
		})
	)
		return false;
	return game.isGamePositionValid(tablePosition, {
		place: requirePlace,
		askable: isPlaceAskable,
		offer,
	});
}
