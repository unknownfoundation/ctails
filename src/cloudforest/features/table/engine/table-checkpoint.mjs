// Check a complete persisted position against the engine and its admitted stock.
import { FNV_OFFSET, FNV_PRIME } from "../consts/fnv-hash.mjs";
import {
	GAME,
	ANSWERS_ALOUD,
	ANSWERS_PICK,
	COVER_REASON_PAUSE,
	COVER_REASON_AWAY,
	COVER_REASON_SLEEP,
} from "../../../consts/game-vocabulary.mjs";
import { hasValidAnswerCounts } from "./questions/answer-counts.mjs";
import { isActiveQuestionValid } from "./is-active-question-valid.mjs";
import { isValidPlaceCheckpoint } from "./is-valid-place-checkpoint.mjs";
const retiredSetupFields = [
	"length",
	"round",
	"deal",
	"turnInRound",
	"completed",
];
const HEXADECIMAL = 16;
const FINGERPRINT_WIDTH = 8;
export function resolveCheckpointRules({
	game,
	rule,
	gamePlay,
	playRules,
	fixedBoard,
}) {
	const ruleFingerprint = calculateRuleFingerprint(playRules);
	// Existing Collect positions already hold their opening hands and can keep the rules they were dealt under.
	const legacyCollectRules =
		game.id === GAME.collect && Object.hasOwn(gamePlay, "restrictOpeningHand")
			? structuredClone(playRules)
			: null;
	// biome-ignore lint/performance/noDelete: the own property must be absent in the persisted and fingerprinted record; undefined leaves the key
	if (legacyCollectRules) delete legacyCollectRules.game.restrictOpeningHand;
	const legacyCollectFingerprint =
		legacyCollectRules && calculateRuleFingerprint(legacyCollectRules);
	// A saved Flash table retains the answer mode and exact rules it was dealt with.
	const legacyFlashRules =
		fixedBoard && rule.ways.includes(ANSWERS_PICK)
			? { ...playRules, game: { ...playRules.game, ways: [ANSWERS_ALOUD] } }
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
		requireCard,
		isValidSeat,
		legacyCollectRules,
		legacyCollectFingerprint,
		legacyFlashRules,
		legacyFlashFingerprint,
		buildConfiguredRules,
		isWholeNumber,
		isUniqueList,
		readCardSuit,
		seedRange,
		outcomes,
		answerSecondsOf,
		lastTicks,
		requirePlace,
		isPlaceAskable,
		buildOpeningReplay,
		buildReplayChoices,
	},
) {
	if (
		!isCheckpointIdentityValid(tablePosition, {
			version,
			fingerprint,
			game,
			isWholeNumber,
			isValidSeat,
			isUniqueList,
			requirePlace,
			seedRange,
		})
	)
		return false;
	const services = tablePosition.rules?.game?.fixedListEntries;
	if (rule.listKits && !rule.listKits.some((kit) => kit.services === services))
		return false;
	let expectedRules;
	if (tablePosition.ruleFingerprint === ruleFingerprint) {
		if (rule.listKits) {
			expectedRules = buildConfiguredRules(services);
		} else {
			expectedRules = playRules;
		}
	} else {
		if (tablePosition.ruleFingerprint === legacyCollectFingerprint) {
			expectedRules = legacyCollectRules;
		} else {
			if (tablePosition.ruleFingerprint === legacyFlashFingerprint) {
				expectedRules = legacyFlashRules;
			} else {
				expectedRules = null;
			}
		}
	}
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
	if (requirePlace)
		return isValidPlaceCheckpoint(tablePosition, {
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
		});
	return isFlashCheckpointValid(tablePosition, {
		resolveTableOffer,
		isValidSetup,
		isUniqueList,
		isWholeNumber,
		requireCard,
		outcomes,
		readCardSuit,
		game,
		buildOpeningReplay,
		buildReplayChoices,
	});
}
function calculateRuleFingerprint(rules) {
	let hash = FNV_OFFSET;
	const source = JSON.stringify(rules);
	for (let index = 0; index < source.length; index++)
		hash = Math.imul(hash ^ source.charCodeAt(index), FNV_PRIME);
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

function isCheckpointIdentityValid(
	tablePosition,
	{
		version,
		fingerprint,
		game,
		isWholeNumber,
		isValidSeat,
		isUniqueList,
		requirePlace,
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
		!isWholeNumber(tablePosition.revision) ||
		!isWholeNumber(tablePosition.seed) ||
		tablePosition.seed >= seedRange ||
		!isWholeNumber(tablePosition.draws) ||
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
		!(requirePlace || Array.isArray(tablePosition.stock))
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
		!(isUniqueList(tablePosition.areas) && tablePosition.areas.length) ||
		tablePosition.areas.some((id) => !areaOrder.includes(id)) ||
		!Object.values(tablePosition.zones).every(Array.isArray) ||
		tablePosition.covers.some(
			(reason) =>
				![COVER_REASON_PAUSE, COVER_REASON_AWAY, COVER_REASON_SLEEP].includes(
					reason,
				),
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
		isWholeNumber,
		requireCard,
		outcomes,
		readCardSuit,
		game,
		buildOpeningReplay,
		buildReplayChoices,
	},
) {
	const offer = resolveTableOffer({
		areas: tablePosition.areas,
		seats: tablePosition.seats.length,
		histories: {},
	});
	const allowed = new Set(offer.pool.map((record) => record.id));
	if (
		!(
			isValidSetup({ height: tablePosition.height, offer }) &&
			isUniqueList(tablePosition.previouslyAnswered) &&
			tablePosition.previouslyAnswered.every((id) => allowed.has(id)) &&
			isUniqueList(tablePosition.pool) &&
			tablePosition.pool.length
		) ||
		tablePosition.pool.some((id) => !allowed.has(id)) ||
		!isUniqueList(tablePosition.asked) ||
		!isWholeNumber(tablePosition.completedTurns) ||
		!Array.isArray(tablePosition.results) ||
		!hasValidAnswerCounts(
			tablePosition.seats,
			tablePosition.results,
			tablePosition.answerCounts,
		)
	)
		return false;
	const pointers = tablePosition.pool.flatMap((id) => requireCard(id).rests_on);
	if (!isUniqueList(pointers)) return false;
	const activeQuestion = tablePosition.question;
	if (activeQuestion === null && tablePosition.answerLeftMs !== null)
		return false;
	if (
		activeQuestion !== null &&
		(!(
			activeQuestion &&
			tablePosition.pool.includes(activeQuestion.id) &&
			isActiveQuestionValid(tablePosition, activeQuestion, {
				requireCard,
				isUniqueList,
			})
		) ||
			(activeQuestion.judged && !activeQuestion.revealed) ||
			!Array.isArray(activeQuestion.seats))
	)
		return false;
	if (
		tablePosition.results.some(
			(row) =>
				!(row && allowed.has(row.id) && outcomes.includes(row.outcome)) ||
				row.suit !== readCardSuit(requireCard(row.id)) ||
				row.kind !== requireCard(row.id).kind ||
				!isUniqueList(row.picks),
		)
	)
		return false;
	return game.isGamePositionValid(tablePosition, {
		card: requireCard,
		opening: buildOpeningReplay,
		replayChoices: buildReplayChoices,
	});
}
