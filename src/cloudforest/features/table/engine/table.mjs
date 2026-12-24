// Starts and advances a single shared-screen game using injected services.
import { MILLISECONDS_PER_SECOND } from "../../../../shared/consts/time.mjs";
import {
	VERDICT_RIGHT,
	VERDICT_WRONG,
	VERDICT_LATE,
	GAME,
	ANSWERS_PICK,
	ACTION_PAUSE,
	ACTION_HIDE,
	ACTION_SLEEP,
	ACTION_VISIBLE,
	ACTION_WAKE,
	ACTION_RESUME,
} from "../../../consts/game-vocabulary.mjs";
import { resolveCollectListRule } from "./games/collect-list-rule.mjs";
import { buildPositionRandom } from "./deck/random-draws.mjs";
import { requireWrongChoices } from "./questions/choice-supply.mjs";
import { selectSampledChoices } from "./questions/choice-sampling.mjs";
import {
	isTableCheckpointValid,
	resolveCheckpointRules,
} from "./table-checkpoint.mjs";
import { findCheckpointVersion } from "../../../engine/checkpoint-version.mjs";
import { applyCycleAction } from "./table-cycle.mjs";
import { readCardSuit } from "../../../engine/deck/deck-vocabulary.mjs";

import { buildTablePlayContext } from "./build-table-play-context.mjs";
import { buildTableOpening } from "./build-table-opening.mjs";
import { buildTableActions } from "./build-table-actions.mjs";

export const ABANDON = "abandon";
export const answerSecondsOf = (milliseconds) =>
	milliseconds / MILLISECONDS_PER_SECOND;
const SEED_RANGE = 4294967296;
const outcomes = [VERDICT_RIGHT, VERDICT_WRONG, VERDICT_LATE];
export const coverActions = [
	ACTION_PAUSE,
	ACTION_HIDE,
	ACTION_SLEEP,
	ACTION_VISIBLE,
	ACTION_WAKE,
	ACTION_RESUME,
];

const isUniqueList = (list) =>
	Array.isArray(list) && new Set(list).size === list.length;
const isWholeNumber = (count) => Number.isSafeInteger(count) && count >= 0;

export function buildTableEngine({
	cards,
	areaOrder,
	game,
	rule,
	shared,
	seeded,
	fingerprint,
}) {
	if (game.id !== rule.id) throw new Error("Game and effective rules disagree");
	const fixedBoard = game.id === GAME.flash;
	const usesPlaces = !fixedBoard;
	const { buildConfiguredRules, playRules, checkpointRules } = buildTableRules(
		game,
		rule,
		{ shared, fixedBoard },
	);
	const { ruleFingerprint } = checkpointRules;
	const { portraits } = shared;
	const ledgerRules = {
		bands: rule.answerBandsByType,
		accepts: game.acceptsQuestion,
	};
	if (rule.ways.includes(ANSWERS_PICK)) {
		for (const card of cards)
			requireWrongChoices(card, shared.wrongChoiceCount);
	}
	const version = findCheckpointVersion(game.id);
	const { lastTicks } = shared.timer;
	const records = new Map(
		structuredClone(cards).map((cardRecord) => [cardRecord.id, cardRecord]),
	);
	const candidateTables = new WeakSet();

	const requireCard = (id) => {
		if (!records.has(id)) throw new Error(`Unknown play card ${id}`);
		return records.get(id);
	};

	const requirePlace = (tablePosition, id) => {
		if (!Object.hasOwn(tablePosition.cardPlaces, id))
			throw new Error(`Unknown physical place ${id}`);
		return tablePosition.cardPlaces[id];
	};
	const listQuestionCandidates = (tablePosition, id) =>
		game.questionFor(tablePosition, id, ledgerRules.bands);
	const isPlaceReady = (tablePosition, id) =>
		game.questionFor
			? listQuestionCandidates(tablePosition, id).length > 0
			: Object.hasOwn(tablePosition.cardQuestions, id);
	const advance = (tablePosition, action, api) =>
		usesPlaces
			? applyCycleAction({
					table: tablePosition,
					action,
					rule: game,
					play: api,
				})
			: game.applyTableAction(tablePosition, action, api);

	const operations = {
		seeded,
		usesPlaces,
		isPlaceReady,
		requireCard,
		requirePlace,
		listQuestionCandidates,
		ledgerRules,
		shared,
		game,
		advance,
		isUniqueList,
		outcomes,
	};
	const buildPlayContext = buildTablePlayContext(operations);

	const {
		resolveTableOffer,
		isValidSetup,
		buildOpeningPosition,
		buildOpeningReplay,
	} = buildTableOpening({
		...operations,
		rule,
		areaOrder,
		records,
		isValidSeat,
		fingerprint,
		ruleFingerprint,
		version,
		buildConfiguredRules,
		buildPlayContext,
		acceptCandidate: (table) => candidateTables.add(table),
		isWholeNumber,
		seedRange: SEED_RANGE,
		answerSecondsOf,
	});

	const { listLegalActions, applyTableAction } = buildTableActions({
		...operations,
		buildPlayContext,
		coverActions,
		abandon: ABANDON,
	});
	function isValidSeat(seat) {
		return isTableSeatValid(seat, portraits);
	}

	const isCheckpointValid = buildCheckpointValidator({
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
		checkpointRules,
		buildConfiguredRules,
		lastTicks,
		buildOpeningReplay,
		seeded,
		usesPlaces,
		requirePlace,
		isPlaceReady,
	});
	return {
		start: (draft, inputs) => buildOpeningPosition(draft, inputs),
		startCandidate: (draft, inputs) =>
			buildOpeningPosition(draft, inputs, { candidate: true }),
		applyTableAction: (table, action, answerStartsAt) =>
			applyTableAction(table, action, { answerStartsAt }),
		listLegalActions,
		isCheckpointValid,
		areas: [...areaOrder],
		advanceCandidate(table, action) {
			if (!candidateTables.has(table))
				throw new Error("A candidate trial must own its table");
			return applyTableAction(table, action, { ownedCandidate: true });
		},
	};
}

function buildCheckpointValidator({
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
	checkpointRules,
	buildConfiguredRules,
	lastTicks,
	buildOpeningReplay,
	seeded,
	usesPlaces,
	requirePlace,
	isPlaceReady,
}) {
	return (table) =>
		isTableCheckpointValid(table, {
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
			...checkpointRules,
			buildConfiguredRules,
			isWholeNumber,
			isUniqueList: isUniqueList,
			readCardSuit,
			seedRange: SEED_RANGE,
			outcomes: outcomes,
			answerSecondsOf,
			lastTicks,
			buildOpeningReplay: () => buildOpeningReplay(table),
			buildReplayChoices: (opened) => {
				const random = buildPositionRandom(opened, seeded);
				return (id) =>
					selectSampledChoices(
						requireCard(id),
						random,
						shared.wrongChoiceCount,
					);
			},
			...(usesPlaces && {
				requirePlace: (id) => requirePlace(table, id),
				isPlaceAskable: (id) => isPlaceReady(table, id),
			}),
		});
}

function isTableSeatValid(seat, portraits) {
	return (
		seat &&
		typeof seat.id === "string" &&
		seat.id.length > 0 &&
		Object.keys(seat).every((key) =>
			["id", "slots", "animals"].includes(key),
		) &&
		Array.isArray(seat.slots) &&
		isUniqueList(seat.slots) &&
		seat.slots.every(isWholeNumber) &&
		Array.isArray(seat.animals) &&
		seat.animals.every(
			(animal) =>
				typeof animal === "string" &&
				(!portraits || portraits.includes(animal)),
		)
	);
}

function buildTableRules(game, rule, { shared, fixedBoard }) {
	const { keepScreenAwake, owlVariants, portraits, ...sharedPlay } = shared;
	const {
		dataGame,
		fingerprint: offerFingerprint,
		caption,
		captionShown,
		...gamePlay
	} = rule;
	// biome-ignore lint/performance/noDelete: the own property must be absent in the persisted and fingerprinted record; undefined leaves the key
	if (!fixedBoard) delete sharedPlay.stock;
	// biome-ignore lint/performance/noDelete: the own property must be absent in the persisted and fingerprinted record; undefined leaves the key
	else delete sharedPlay.deck;
	const buildConfiguredRules = (services) =>
		structuredClone({
			shared: sharedPlay,
			game: resolveCollectListRule(gamePlay, services),
		});
	const playRules = buildConfiguredRules(
		rule.listKits ? rule.listKits.at(-1).services : undefined,
	);
	const checkpointRules = resolveCheckpointRules({
		game,
		rule,
		gamePlay,
		playRules,
		fixedBoard,
	});
	return { buildConfiguredRules, playRules, checkpointRules };
}
