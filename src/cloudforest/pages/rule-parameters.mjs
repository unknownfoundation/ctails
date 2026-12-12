// Each value in a rules sentence carries the field that supplied it.
import { T, siteWord, buildRuleQuantity } from "./locales.mjs";
import { GAME_FLASH, GAME_LADDER } from "../engine/game-vocabulary.mjs";
import {
	buildGameRuleSource,
	buildRuleSource,
} from "../features/rules/views/rule-fields.mjs";
import { GAME, GAME_LAST_CARD } from "../engine/offer.mjs";
import { chooseCollectListRule } from "../engine/games/game-collect.mjs";

const ACTION_WORDS = {
	play: "common.play",
	answer: "choice.answer",
	pick: "choice.pick",
};

export function prepareRuleParameters(game, book, renderActionWord, services) {
	const rules = book.games[game];
	const selectedRule = chooseCollectListRule(
		rules,
		services ?? rules.defaultListEntries,
	);
	const createSettingValue = (path, value) => ({
		source: buildGameRuleSource(game, path),
		value,
	});
	const ruleParameters = Object.fromEntries(
		Object.entries(ACTION_WORDS).map(([slot, label]) => [
			slot,
			{ value: renderActionWord(label), source: { label } },
		]),
	);
	if (game === GAME_LAST_CARD || game === GAME_LADDER) {
		ruleParameters.openingHandSize = prepareMarkedQuantity(
			book.shared.handSize,
			"card",
			buildRuleSource("shared.handSize"),
		);
	}
	if (selectedRule.deckChoices) {
		ruleParameters.deckRebuildLimit = prepareMarkedQuantity(
			selectedRule.deckRebuildLimit,
			"deck",
			buildGameRuleSource(game, "deckRebuildLimit"),
		);
		ruleParameters.deckSize = prepareMarkedQuantity(
			selectedRule.deckSize,
			"card",
			buildGameRuleSource(game, "deckSize"),
		);
	}
	if (game === GAME.collect)
		Object.assign(
			ruleParameters,
			prepareCollectParameters(rules, selectedRule, createSettingValue),
		);
	if (game === GAME_FLASH)
		Object.assign(
			ruleParameters,
			prepareFlashParameters(selectedRule, createSettingValue, game),
		);
	if (game === GAME_LAST_CARD)
		Object.assign(
			ruleParameters,
			prepareLastCardParameters(selectedRule, game),
		);
	if (game === GAME_LADDER)
		Object.assign(
			ruleParameters,
			prepareLadderParameters(
				selectedRule,
				createSettingValue,
				game,
				ruleParameters,
			),
		);
	return ruleParameters;
}

export function getRuleSlots(key, ruleParameters) {
	const values = {},
		sources = {};
	for (const [, slot] of siteWord(key).matchAll(/\{(\w+)\}/g)) {
		values[slot] = ruleParameters[slot].value;
		sources[slot] = ruleParameters[slot].source;
	}
	return { values, sources: Object.keys(sources).length ? sources : undefined };
}

function prepareMarkedQuantity(value, kind, countSource) {
	const { source, ...quantity } = buildRuleQuantity(value, kind);
	return { ...quantity, source: { ...source, fill: { count: countSource } } };
}

function prepareCollectParameters(rules, selectedRule, createSettingValue) {
	const ruleParameters = {};
	const kitIndex = rules.listKits?.findIndex(
		(kit) => kit.services === selectedRule.fixedListEntries,
	);
	const kitPath = "listKits[" + kitIndex + "]";
	for (const path of [
		"fixedListEntries",
		"handSize",
		"entryCopies",
		"spareCardsPerSeat",
		"jokerCount",
	]) {
		ruleParameters[path] =
			path === "fixedListEntries" && rules.listKits
				? createSettingValue(kitPath + ".services", selectedRule[path])
				: createSettingValue(path, selectedRule[path]);
	}
	for (const [type, count] of Object.entries(selectedRule.targetKitByType)) {
		ruleParameters[type] = createSettingValue(
			rules.listKits ? kitPath + "." + type : "targetKitByType." + type,
			count,
		);
	}
	return ruleParameters;
}

function prepareFlashParameters(selectedRule, createSettingValue, game) {
	const ruleParameters = {};
	for (const [index, seats] of selectedRule.seats.entries()) {
		const seatKey = "forSeats" + seats;
		ruleParameters["seat" + seats] = createSettingValue(
			"seats[" + index + "]",
			seats,
		);
		ruleParameters[seatKey] = createSettingValue(
			"boardSizeBySeats." + seatKey,
			selectedRule.boardSizeBySeats[seatKey],
		);
		ruleParameters["boards" + seats] = createSettingValue(
			"boardCountBySeats." + seatKey,
			selectedRule.boardCountBySeats[seatKey],
		);
	}
	for (const [band, points] of Object.entries(selectedRule.pointsByPrintedBand))
		ruleParameters[band] = createSettingValue(
			"pointsByPrintedBand." + band,
			points,
		);
	ruleParameters.initialScore = createSettingValue(
		"initialScore",
		selectedRule.initialScore,
	);
	ruleParameters.hardPlacesPerBoard = prepareMarkedQuantity(
		selectedRule.hardPlacesPerBoard,
		"hardCard",
		buildGameRuleSource(game, "hardPlacesPerBoard"),
	);
	return ruleParameters;
}

function prepareLastCardParameters(selectedRule, game) {
	const ruleParameters = {};
	for (const [path, kind] of Object.entries({
		wrongDrawCount: "card",
		jackSkipCount: "seat",
		queenExtraCount: "card",
		kingDrawCount: "card",
		aceReplaySeatCount: "seat",
		jokerCount: "joker",
	})) {
		ruleParameters[path] = prepareMarkedQuantity(
			selectedRule[path],
			kind,
			buildGameRuleSource(game, path),
		);
	}
	return ruleParameters;
}

function prepareLadderParameters(
	selectedRule,
	createSettingValue,
	game,
	sharedParameters,
) {
	const ruleParameters = {};
	for (const [index, key] of [
		"lowHeight",
		"middleHeight",
		"highHeight",
	].entries())
		ruleParameters[key] = createSettingValue(
			"heights[" + index + "]",
			selectedRule.heights[index],
		);
	ruleParameters.base = createSettingValue("base", selectedRule.base);
	for (const [path, kind] of Object.entries({
		numberWeight: "rung",
		courtWeight: "rung",
		aceWeight: "rung",
	})) {
		ruleParameters[path] = prepareMarkedQuantity(
			selectedRule[path],
			kind,
			buildGameRuleSource(game, path),
		);
	}
	const label = "rules.ladder.harder";
	const { values, sources } = getRuleSlots(label, {
		...sharedParameters,
		...ruleParameters,
	});
	ruleParameters.harder = {
		value: T(label, values),
		source: { label, fill: sources },
	};
	return ruleParameters;
}
