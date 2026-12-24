// Each value in a rules sentence carries the field that supplied it.

import { JOKER_KIND_ID } from "../../consts/deck-vocabulary.mjs";
import { GAME } from "../../consts/game-vocabulary.mjs";
import { buildSeatCountKey } from "../../engine/table-seats.mjs";
import { resolveCollectListRule } from "../../features/table/table.mjs";
import {
	buildGameRuleSource,
	buildRuleSource,
} from "../../shared/rule-source.mjs";
import {
	buildRuleQuantity,
	readSiteWord,
	renderWord,
	wordSlotPattern,
} from "./locales.mjs";

const actionWords = {
	play: "common.play",
	answer: "choice.answer",
	pick: "choice.pick",
};

const buildMarkedQuantity = (value, kind, countSource) => {
	const { source, ...quantity } = buildRuleQuantity(value, kind);
	return { ...quantity, source: { ...source, fill: { count: countSource } } };
};

const buildCollectParameters = (rules, selectedRule, buildSettingValue) => {
	const ruleParameters = {};
	const kitIndex = rules.listKits.findIndex(
		(kit) => kit.services === selectedRule.fixedListEntries,
	);
	const kitPath = `listKits[${kitIndex}]`;
	for (const path of [
		"fixedListEntries",
		"handSize",
		"entryCopies",
		"spareCardsPerSeat",
		"jokerCount",
	]) {
		ruleParameters[path] =
			path === "fixedListEntries"
				? buildSettingValue(`${kitPath}.services`, selectedRule[path])
				: buildSettingValue(path, selectedRule[path]);
	}
	for (const [type, count] of Object.entries(selectedRule.targetKitByType)) {
		ruleParameters[type] = buildSettingValue(`${kitPath}.${type}`, count);
	}
	return ruleParameters;
};

const buildFlashParameters = (selectedRule, buildSettingValue, game) => {
	const ruleParameters = {};
	for (const [index, seats] of selectedRule.seats.entries()) {
		const seatKey = buildSeatCountKey(seats);
		ruleParameters[`seat${seats}`] = buildSettingValue(
			`seats[${index}]`,
			seats,
		);
		ruleParameters[seatKey] = buildSettingValue(
			`boardSizeBySeats.${seatKey}`,
			selectedRule.boardSizeBySeats[seatKey],
		);
		ruleParameters[`boards${seats}`] = buildSettingValue(
			`boardCountBySeats.${seatKey}`,
			selectedRule.boardCountBySeats[seatKey],
		);
	}
	for (const [band, points] of Object.entries(selectedRule.pointsByPrintedBand))
		ruleParameters[band] = buildSettingValue(
			`pointsByPrintedBand.${band}`,
			points,
		);
	ruleParameters.initialScore = buildSettingValue(
		"initialScore",
		selectedRule.initialScore,
	);
	ruleParameters.hardPlacesPerBoard = buildMarkedQuantity(
		selectedRule.hardPlacesPerBoard,
		"hardCard",
		buildGameRuleSource(game, "hardPlacesPerBoard"),
	);
	return ruleParameters;
};

const buildLastCardParameters = (selectedRule, game) => {
	const ruleParameters = {};
	for (const [path, kind] of Object.entries({
		wrongDrawCount: "card",
		jackSkipCount: "seat",
		queenExtraCount: "card",
		kingDrawCount: "card",
		aceReplaySeatCount: "seat",
		jokerCount: JOKER_KIND_ID,
	})) {
		ruleParameters[path] = buildMarkedQuantity(
			selectedRule[path],
			kind,
			buildGameRuleSource(game, path),
		);
	}
	return ruleParameters;
};

export const buildRuleSlots = (key, ruleParameters) => {
	const values = {},
		sources = {};
	for (const [, slot] of readSiteWord(key).matchAll(wordSlotPattern)) {
		values[slot] = ruleParameters[slot].value;
		sources[slot] = ruleParameters[slot].source;
	}
	return { values, sources: Object.keys(sources).length ? sources : undefined };
};

const buildLadderParameters = ({
	selectedRule,
	buildSettingValue,
	game,
	sharedParameters,
}) => {
	const ruleParameters = {};
	for (const [index, key] of [
		"lowHeight",
		"middleHeight",
		"highHeight",
	].entries())
		ruleParameters[key] = buildSettingValue(
			`heights[${index}]`,
			selectedRule.heights[index],
		);
	ruleParameters.base = buildSettingValue("base", selectedRule.base);
	for (const [path, kind] of Object.entries({
		numberWeight: "rung",
		courtWeight: "rung",
		aceWeight: "rung",
	})) {
		ruleParameters[path] = buildMarkedQuantity(
			selectedRule[path],
			kind,
			buildGameRuleSource(game, path),
		);
	}
	const label = "rules.ladder.harder";
	const { values, sources } = buildRuleSlots(label, {
		...sharedParameters,
		...ruleParameters,
	});
	ruleParameters.harder = {
		value: renderWord(label, values),
		source: { label, fill: sources },
	};
	return ruleParameters;
};

export const buildRuleParameters = ({
	game,
	book,
	renderActionWord,
	services,
}) => {
	const rules = book.games[game];
	const selectedRule = resolveCollectListRule(
		rules,
		services ?? rules.defaultListEntries,
	);
	const buildSettingValue = (path, value) => ({
		source: buildGameRuleSource(game, path),
		value,
	});
	const ruleParameters = Object.fromEntries(
		Object.entries(actionWords).map(([slot, label]) => [
			slot,
			{ value: renderActionWord(label), source: { label } },
		]),
	);
	if (selectedRule.deckSize !== undefined) {
		ruleParameters.openingHandSize = buildMarkedQuantity(
			book.shared.handSize,
			"card",
			buildRuleSource("shared.handSize"),
		);
	}
	if (selectedRule.deckChoices) {
		ruleParameters.deckCount = buildMarkedQuantity(
			selectedRule.deckCount,
			"deck",
			buildGameRuleSource(game, "deckCount"),
		);
	}
	if (selectedRule.deckSize !== undefined) {
		ruleParameters.deckSize = buildMarkedQuantity(
			selectedRule.deckSize,
			"card",
			buildGameRuleSource(game, "deckSize"),
		);
	}
	if (game === GAME.collect)
		Object.assign(
			ruleParameters,
			buildCollectParameters(rules, selectedRule, buildSettingValue),
		);
	if (game === GAME.flash)
		Object.assign(
			ruleParameters,
			buildFlashParameters(selectedRule, buildSettingValue, game),
		);
	if (game === GAME.lastCard)
		Object.assign(ruleParameters, buildLastCardParameters(selectedRule, game));
	if (game === GAME.ladder)
		Object.assign(
			ruleParameters,
			buildLadderParameters({
				selectedRule,
				buildSettingValue,
				game,
				sharedParameters: ruleParameters,
			}),
		);
	return ruleParameters;
};

export const readOpeningHandSize = (game, book) =>
	book.games[game].handSize ?? book.shared.handSize;
