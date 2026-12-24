// Check a complete persisted position against the engine and its admitted stock.
import {
	STATE_QUESTION,
	VERDICT_RIGHT,
	GAME,
} from "../../../consts/game-vocabulary.mjs";
import { spokenWay } from "../../../engine/offer.mjs";
import { JOKER_KIND_ID } from "../../../engine/deck/deck-vocabulary.mjs";
import { requireValidQuestionLedger } from "./questions/question-ledger.mjs";
import { buildCardPlace, hasConservedPlaceCount } from "./deck/card-places.mjs";
import {
	buildSeatAnswerCounts,
	hasValidAnswerCounts,
} from "./questions/answer-counts.mjs";
import { isVerdictConsistentWithPicks } from "./questions/choice-sampling.mjs";
import { isCycleCheckpointValid } from "./cycle-checkpoint.mjs";
const retiredSetupFields = [
	"length",
	"round",
	"deal",
	"turnInRound",
	"completed",
];
const FINGERPRINT_OFFSET = 0x811c9dc5;
const FINGERPRINT_PRIME = 0x01000193;
const HEXADECIMAL = 16;
const FINGERPRINT_WIDTH = 8;
export function resolveCheckpointRules(
	game,
	rule,
	gamePlay,
	playRules,
	fixedBoard,
) {
	const ruleFingerprint = calculateRuleFingerprint(playRules);
	// Existing Collect positions already hold their opening hands and can keep the rules they were dealt under.
	const legacyCollectRules =
		game.id === GAME.collect && Object.hasOwn(gamePlay, "restrictOpeningHand")
			? structuredClone(playRules)
			: null;
	if (legacyCollectRules) delete legacyCollectRules.game.restrictOpeningHand;
	const legacyCollectFingerprint =
		legacyCollectRules && calculateRuleFingerprint(legacyCollectRules);
	// A saved Flash table retains the answer mode and exact rules it was dealt with.
	const legacyFlashRules =
		fixedBoard && rule.ways.includes("pick")
			? { ...playRules, game: { ...playRules.game, ways: [spokenWay] } }
			: null;
	const legacyFlashFingerprint =
		legacyFlashRules && calculateRuleFingerprint(legacyFlashRules);
	return {
		ruleFingerprint,
		legacyCollectRules,
		legacyCollectFingerprint,
		legacyFlashRules,
		legacyFlashFingerprint,
	};
}
export function isTableCheckpointValid(
	tablePosition,
	{
		version,
		fingerprint,
		ruleFingerprint,
		game,
		rule,
		shared,
		areaOrder,
		records,
		playRules,
		resolveTableOffer,
		isValidSetup,
		card,
		isValidSeat,
		legacyCollectRules,
		legacyCollectFingerprint,
		legacyFlashRules,
		legacyFlashFingerprint,
		buildConfiguredRules,
		whole,
		isUniqueList,
		cardSuit,
		seedRange,
		outcomes,
		answerSecondsOf,
		lastTicks,
		place,
		askable,
		opening,
		replayChoices,
	},
) {
	if (
		!isCheckpointIdentityValid(tablePosition, {
			version,
			fingerprint,
			game,
			whole,
			isValidSeat,
			isUniqueList,
			place,
			seedRange,
		})
	)
		return false;
	const services = tablePosition.rules?.game?.fixedListEntries;
	if (rule.listKits && !rule.listKits.some((kit) => kit.services === services))
		return false;
	const expectedRules =
		tablePosition.ruleFingerprint === ruleFingerprint
			? rule.listKits
				? buildConfiguredRules(services)
				: playRules
			: tablePosition.ruleFingerprint === legacyCollectFingerprint
				? legacyCollectRules
				: tablePosition.ruleFingerprint === legacyFlashFingerprint
					? legacyFlashRules
					: null;
	if (!expectedRules) return false;
	if (retiredSetupFields.some((field) => Object.hasOwn(tablePosition, field)))
		return false;
	if (
		!hasValidCheckpointSettings(tablePosition, {
			shared,
			isUniqueList,
			areaOrder,
			expectedRules,
			answerSecondsOf,
			lastTicks,
		})
	)
		return false;
	if (place)
		return isValidPlaceCheckpoint(tablePosition, {
			game,
			rule,
			shared,
			records,
			isValidSetup,
			resolveTableOffer,
			card,
			whole,
			isUniqueList,
			place,
			askable,
			opening,
		});
	return isFlashCheckpointValid(tablePosition, {
		resolveTableOffer,
		isValidSetup,
		isUniqueList,
		whole,
		card,
		outcomes,
		cardSuit,
		game,
		opening,
		replayChoices,
	});
}
function calculateRuleFingerprint(rules) {
	let hash = FINGERPRINT_OFFSET;
	const source = JSON.stringify(rules);
	for (let index = 0; index < source.length; index++)
		hash = Math.imul(hash ^ source.charCodeAt(index), FINGERPRINT_PRIME);
	return (hash >>> 0).toString(HEXADECIMAL).padStart(FINGERPRINT_WIDTH, "0");
}

// a table differs from its rule config only in the decks it chose
function hasTableRules(rules, playRules) {
	const chosen = rules?.game?.deckRebuildLimit;
	const offered = playRules.game.deckChoices;
	const expected = offered?.includes(chosen)
		? { ...playRules, game: { ...playRules.game, deckRebuildLimit: chosen } }
		: playRules;
	return JSON.stringify(rules) === JSON.stringify(expected);
}

function isActiveQuestionValid(
	tablePosition,
	activeQuestion,
	card,
	isUniqueList,
) {
	return (
		activeQuestion.mode === tablePosition.way &&
		typeof activeQuestion.revealed === "boolean" &&
		typeof activeQuestion.judged === "boolean" &&
		(activeQuestion.revealed
			? tablePosition.answerLeftMs === null
			: tablePosition.answerLeftMs > 0) &&
		!(
			activeQuestion.mode === "pick" &&
			activeQuestion.revealed &&
			!activeQuestion.judged
		) &&
		isUniqueList(activeQuestion.choices) &&
		isUniqueList(activeQuestion.picks) &&
		activeQuestion.picks.length <= activeQuestion.required &&
		activeQuestion.picks.every((pick) =>
			activeQuestion.choices.includes(pick),
		) &&
		(!activeQuestion.judged ||
			JSON.stringify(activeQuestion.picks) ===
				JSON.stringify(tablePosition.results.at(-1)?.picks)) &&
		activeQuestion.required === card(activeQuestion.id).right.length
	);
}

function isCheckpointIdentityValid(
	tablePosition,
	{
		version,
		fingerprint,
		game,
		whole,
		isValidSeat,
		isUniqueList,
		place,
		seedRange,
	},
) {
	if (
		tablePosition?.v !== version ||
		tablePosition.fingerprint !== fingerprint ||
		tablePosition.game !== game.id ||
		!tablePosition.tableId ||
		tablePosition.endReason ||
		typeof tablePosition.tableId !== "string" ||
		typeof tablePosition.visible !== "boolean" ||
		!whole(tablePosition.revision) ||
		!whole(tablePosition.seed) ||
		tablePosition.seed >= seedRange ||
		!whole(tablePosition.draws) ||
		!game.phases.includes(tablePosition.phase) ||
		!Array.isArray(tablePosition.seats) ||
		!tablePosition.seats.length ||
		!tablePosition.seats.every(isValidSeat) ||
		!isUniqueList(tablePosition.seats.map((seat) => seat.id)) ||
		!tablePosition.seats.some((seat) => seat.id === tablePosition.turnSeat) ||
		!isUniqueList(tablePosition.covers) ||
		!tablePosition.zones ||
		Array.isArray(tablePosition.zones) ||
		typeof tablePosition.zones !== "object" ||
		!isUniqueList(tablePosition.seats.flatMap((seat) => seat.slots)) ||
		!isUniqueList(tablePosition.seats.flatMap((seat) => seat.animals)) ||
		tablePosition.seats.some(
			(seat) => seat.animals.length !== 1 || seat.slots.length !== 1,
		) ||
		(!place && !Array.isArray(tablePosition.stock))
	)
		return false;
	return true;
}

function hasValidCheckpointSettings(
	tablePosition,
	{
		shared,
		isUniqueList,
		areaOrder,
		expectedRules,
		answerSecondsOf,
		lastTicks,
	},
) {
	const seatIds = tablePosition.seats.map((seat) => seat.id);
	if (
		!tablePosition.playerNames ||
		Array.isArray(tablePosition.playerNames) ||
		Object.entries(tablePosition.playerNames).some(
			([id, name]) =>
				!seatIds.includes(id) ||
				typeof name !== "string" ||
				!name.trim() ||
				name !== name.trim() ||
				[...name].length > (shared.seatNames?.maximumCharacters ?? Infinity),
		) ||
		Object.hasOwn(tablePosition, "owl") ||
		!tablePosition.seatTimes ||
		Object.keys(tablePosition.seatTimes).length !== seatIds.length ||
		seatIds.some(
			(id) =>
				!Number.isFinite(tablePosition.seatTimes[id]) ||
				tablePosition.seatTimes[id] < 0,
		) ||
		Math.abs(
			Object.values(tablePosition.seatTimes).reduce(
				(total, milliseconds) => total + milliseconds,
				0,
			) - tablePosition.activeMs,
		) >
			Number.EPSILON * Math.max(1, tablePosition.activeMs) * seatIds.length
	)
		return false;
	if (
		!isUniqueList(tablePosition.areas) ||
		!tablePosition.areas.length ||
		tablePosition.areas.some((id) => !areaOrder.includes(id)) ||
		!Object.values(tablePosition.zones).every(Array.isArray) ||
		tablePosition.covers.some(
			(reason) => !["pause", "away", "sleep"].includes(reason),
		) ||
		!Number.isFinite(tablePosition.activeMs) ||
		tablePosition.activeMs < 0 ||
		!Number.isFinite(tablePosition.checkpointMs) ||
		tablePosition.checkpointMs < 0 ||
		tablePosition.checkpointMs > tablePosition.activeMs ||
		!(
			tablePosition.runningSince === null ||
			Number.isFinite(tablePosition.runningSince)
		) ||
		!seatIds.includes(tablePosition.starter) ||
		!expectedRules.game.ways.includes(tablePosition.way) ||
		!shared.timer.choices.includes(answerSecondsOf(tablePosition.answerMs)) ||
		!(
			tablePosition.answerLeftMs === null ||
			(Number.isFinite(tablePosition.answerLeftMs) &&
				tablePosition.answerLeftMs >= 0 &&
				tablePosition.answerLeftMs <= tablePosition.answerMs)
		) ||
		!isUniqueList(tablePosition.signalsSent) ||
		!Array.isArray(tablePosition.signalSeconds) ||
		JSON.stringify(tablePosition.signalSeconds) !==
			JSON.stringify(shared.timer.signals) ||
		(tablePosition.answerLeftMs > 0 && tablePosition.signalsSent.includes(0)) ||
		tablePosition.signalsSent.some(
			(seconds) =>
				seconds !== 0 &&
				!lastTicks.includes(seconds) &&
				!tablePosition.signalSeconds.includes(seconds),
		) ||
		!hasTableRules(tablePosition.rules, expectedRules)
	)
		return false;
	return true;
}

function isFlashCheckpointValid(
	tablePosition,
	{
		resolveTableOffer,
		isValidSetup,
		isUniqueList,
		whole,
		card,
		outcomes,
		cardSuit,
		game,
		opening,
		replayChoices,
	},
) {
	const offer = resolveTableOffer(
		tablePosition.areas,
		tablePosition.seats.length,
		{},
	);
	const allowed = new Set(offer.pool.map((record) => record.id));
	if (
		!isValidSetup(tablePosition.height, offer) ||
		!isUniqueList(tablePosition.previouslyAnswered) ||
		!tablePosition.previouslyAnswered.every((id) => allowed.has(id)) ||
		!isUniqueList(tablePosition.pool) ||
		!tablePosition.pool.length ||
		tablePosition.pool.some((id) => !allowed.has(id)) ||
		!isUniqueList(tablePosition.asked) ||
		!whole(tablePosition.completedTurns) ||
		!Array.isArray(tablePosition.results) ||
		!hasValidAnswerCounts(
			tablePosition.seats,
			tablePosition.results,
			tablePosition.answerCounts,
		)
	)
		return false;
	const pointers = tablePosition.pool.flatMap((id) => card(id).rests_on);
	if (!isUniqueList(pointers)) return false;
	const activeQuestion = tablePosition.question;
	if (activeQuestion === null && tablePosition.answerLeftMs !== null)
		return false;
	if (
		activeQuestion !== null &&
		(!activeQuestion ||
			!tablePosition.pool.includes(activeQuestion.id) ||
			!isActiveQuestionValid(
				tablePosition,
				activeQuestion,
				card,
				isUniqueList,
			) ||
			(activeQuestion.judged && !activeQuestion.revealed) ||
			!Array.isArray(activeQuestion.seats))
	)
		return false;
	if (
		tablePosition.results.some(
			(row) =>
				!row ||
				!allowed.has(row.id) ||
				!outcomes.includes(row.outcome) ||
				row.suit !== cardSuit(card(row.id)) ||
				row.kind !== card(row.id).kind ||
				!isUniqueList(row.picks),
		)
	)
		return false;
	return game.isGamePositionValid(tablePosition, {
		card,
		opening,
		replayChoices,
	});
}

function hasValidRetainedAnswers(table, whole) {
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
		!earlierAnswers ||
		!Array.isArray(earlierMisses) ||
		!answerCounts ||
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
			!missedBySeat.has(seat) ||
			!Object.hasOwn(ledger.questions, id) ||
			!whole(count) ||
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
			!whole(earlier.rightAnswers) ||
			!whole(earlier.missedAnswers) ||
			missedBySeat.get(id) !== earlier.missedAnswers ||
			total.rightAnswers !== earlier.rightAnswers + current[id].rightAnswers ||
			total.missedAnswers !== earlier.missedAnswers + current[id].missedAnswers
		)
			return false;
		discarded += earlier.rightAnswers + earlier.missedAnswers;
	}
	return discarded === ledger.discarded;
}

function hasValidPlaceSources(tablePosition, deck, collect, records, opening) {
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
		const initial = opening();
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

function isPlaceQuestionValid(
	tablePosition,
	ledger,
	activeQuestion,
	card,
	isUniqueList,
	shared,
) {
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
			!isActiveQuestionValid(
				tablePosition,
				activeQuestion,
				card,
				isUniqueList,
			) ||
			JSON.stringify(activeQuestion.choices) !== JSON.stringify(attempt.choices)
		)
			return false;
		const source = card(activeQuestion.id);
		if (
			activeQuestion.choices.length !==
				(activeQuestion.mode === "pick"
					? source.right.length + shared.wrongChoiceCount
					: 0) ||
			activeQuestion.choices.some(
				(choice) => ![...source.right, ...source.wrong].includes(choice),
			) ||
			(activeQuestion.mode === "pick" &&
				!source.right.every((choice) =>
					activeQuestion.choices.includes(choice),
				))
		)
			return false;
	}
	return true;
}

function isValidPlaceCheckpoint(
	tablePosition,
	{
		game,
		rule,
		shared,
		records,
		isValidSetup,
		resolveTableOffer,
		card,
		whole,
		isUniqueList,
		place,
		askable,
		opening,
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
	const offer = resolveTableOffer(
		tablePosition.areas,
		tablePosition.seats.length,
		{},
	);
	if (
		(!collect && !isValidSetup(tablePosition.height, offer)) ||
		!cardPlaces ||
		!hasConservedPlaceCount(owned, Object.keys(cardPlaces).length) ||
		!owned.every((id) => Object.hasOwn(cardPlaces, id)) ||
		!ledger?.questions ||
		!Array.isArray(ledger.attempts) ||
		!Array.isArray(results) ||
		!isUniqueList(tablePosition.previouslyAnswered) ||
		!tablePosition.previouslyAnswered.every((id) =>
			tablePosition.areas.includes(records.get(id)?.area),
		)
	)
		return false;

	if (!hasValidPlaceSources(tablePosition, deck, collect, records, opening))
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
		results.some((row) => !row || !seats.includes(row.seat)) ||
		!hasValidRetainedAnswers(tablePosition, whole) ||
		!whole(tablePosition.completedTurns) ||
		tablePosition.completedTurns !==
			ledger.discarded +
				settled.length -
				Number(
					tablePosition.askedThisTurn &&
						![STATE_QUESTION, "shown"].includes(tablePosition.phase),
				) ||
		!isCycleCheckpointValid(tablePosition, game)
	)
		return false;
	for (const attempt of ledger.attempts) {
		const physical = cardPlaces[attempt.placeId],
			source = records.get(attempt.questionId);
		if (!physical || !source || !seats.includes(attempt.seat)) return false;
	}
	if (
		results.some((row, index) => {
			const attempt = settled[index];
			const physical = place(attempt.placeId);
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
			return !isVerdictConsistentWithPicks(
				tablePosition.way,
				row,
				card,
				VERDICT_RIGHT,
			);
		})
	)
		return false;
	if (
		!isPlaceQuestionValid(
			tablePosition,
			ledger,
			activeQuestion,
			card,
			isUniqueList,
			shared,
		)
	)
		return false;
	return game.isGamePositionValid(tablePosition, { place, askable, offer });
}
