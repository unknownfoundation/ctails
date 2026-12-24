// Starts and advances a single shared-screen game using injected services.

import { GAME } from "../../../consts/game-vocabulary.mjs";
import { CHECKPOINT_VERSION } from "../../../engine/checkpoint-version.mjs";
import { resolveSelectedOffer } from "../../../engine/offer.mjs";
import {
	buildPositionCopy,
	buildTableActions,
} from "./build-table-actions.mjs";
import { buildTableOpening } from "./build-table-opening.mjs";
import { buildTablePlayContext } from "./build-table-play-context.mjs";
import { calculateRuleFingerprint } from "./calculate-rule-fingerprint.mjs";
import { resolveCollectListRule } from "./games/collect-list-rule.mjs";
import { isUniqueList } from "./is-unique-list.mjs";
import { isWholeNumber } from "./is-whole-number.mjs";
import { applyCycleAction } from "./table-cycle.mjs";

const isTableSeatValid = (seat, portraits) => {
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
};

const buildTableRules = (rule, { shared, fixedBoard }) => {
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
	return {
		buildConfiguredRules,
		ruleFingerprint: calculateRuleFingerprint(playRules),
	};
};

const requirePlace = (tablePosition, id) => {
	if (!Object.hasOwn(tablePosition.cardPlaces, id))
		throw new Error(`Unknown physical place ${id}`);
	return tablePosition.cardPlaces[id];
};

export const buildTableOperations = (
	{
		cards,
		areaOrder,
		game,
		rule,
		shared,
		seeded,
		fingerprint,
		checkpointIntervalMs,
	},
	resolveOffer,
) => {
	const fixedBoard = game.id === GAME.flash;
	const usesPlaces = !fixedBoard;
	const { buildConfiguredRules, ruleFingerprint } = buildTableRules(rule, {
		shared,
		fixedBoard,
	});
	const { portraits } = shared;
	const records = new Map(
		structuredClone(cards).map((cardRecord) => [cardRecord.id, cardRecord]),
	);
	const requireCard = (id) => {
		if (!records.has(id)) throw new Error(`Unknown play card ${id}`);
		return records.get(id);
	};
	const listQuestionCandidates = (tablePosition, id) =>
		game.questionFor(tablePosition, id, rule.answerBandsByType);
	const isPlaceReady = (tablePosition, id) =>
		game.questionFor
			? listQuestionCandidates(tablePosition, id).length > 0
			: Object.hasOwn(tablePosition.cardQuestions, id);
	const advance = (tablePosition, action, api) =>
		usesPlaces
			? applyCycleAction({
					tablePosition,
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
		shared,
		game,
		advance,
	};
	const buildPlayContext = buildTablePlayContext(operations);
	const isValidSeats = (seats) => {
		return (
			seats.every((seat) => isTableSeatValid(seat, portraits)) &&
			isUniqueList(seats.map(({ id }) => id)) &&
			isUniqueList(seats.flatMap(({ slots }) => slots)) &&
			seats.every(
				({ slots, animals }) => slots.length === 1 && animals.length === 1,
			) &&
			isUniqueList(seats.flatMap(({ animals }) => animals))
		);
	};
	const { buildOpeningPosition } = buildTableOpening({
		...operations,
		rule,
		areaOrder,
		records,
		isValidSeats,
		fingerprint,
		ruleFingerprint,
		version: CHECKPOINT_VERSION,
		buildConfiguredRules,
		buildPlayContext,
		resolveOffer,
	});
	const { listLegalActions, applyTableAction } = buildTableActions({
		...operations,
		buildPlayContext,
		checkpointIntervalMs,
	});
	// The played-games runner and build reviews call the engine directly, so it checks the saved identity too.
	const isCheckpointValid = (tablePosition) =>
		tablePosition.v === CHECKPOINT_VERSION &&
		tablePosition.fingerprint === fingerprint &&
		tablePosition.game === game.id &&
		ruleFingerprint === tablePosition.ruleFingerprint;
	return {
		start: (draft, inputs) => buildOpeningPosition(draft, inputs),
		applyTableAction,
		listLegalActions,
		isCheckpointValid,
		areas: [...areaOrder],
	};
};

export const buildTableEngine = (inputs) => {
	const { applyTableAction, ...engine } = buildTableOperations(
		inputs,
		resolveSelectedOffer,
	);
	return {
		...engine,
		applyTableAction: (position, action, answerStartsAt) =>
			applyTableAction(position, action, {
				answerStartsAt,
				copyPosition: buildPositionCopy,
			}),
	};
};
