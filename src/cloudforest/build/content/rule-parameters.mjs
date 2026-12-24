// Each value in a rules sentence carries the field that supplied it.
import { renderWord, readSiteWord, buildRuleQuantity } from "./locales.mjs";
import { GAME } from "../../consts/game-vocabulary.mjs";
import { JOKER_KIND_ID } from "../../engine/deck/deck-vocabulary.mjs";
import {
	buildGameRuleSource,
	buildRuleSource,
} from "../../features/rules/rules.mjs";
import { resolveCollectListRule } from "../../features/table/table.mjs";

const actionWords = {
	play: "common.play",
	answer: "choice.answer",
	pick: "choice.pick",
};

export function buildRuleParameters({
	game,
	book,
	renderActionWord,
	services,
}) {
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
	if (game === GAME.lastCard || game === GAME.ladder) {
		ruleParameters.openingHandSize = buildMarkedQuantity(
			book.shared.handSize,
			"card",
			buildRuleSource("shared.handSize"),
		);
	}
	if (selectedRule.deckChoices) {
		ruleParameters.deckRebuildLimit = buildMarkedQuantity(
			selectedRule.deckRebuildLimit,
			"deck",
			buildGameRuleSource(game, "deckRebuildLimit"),
		);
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
}

export function buildRuleSlots(key, ruleParameters) {
	const values = {},
		sources = {};
	for (const [, slot] of readSiteWord(key).matchAll(/\{(\w+)\}/g)) {
		values[slot] = ruleParameters[slot].value;
		sources[slot] = ruleParameters[slot].source;
	}
	return { values, sources: Object.keys(sources).length ? sources : undefined };
}

function buildMarkedQuantity(value, kind, countSource) {
	const { source, ...quantity } = buildRuleQuantity(value, kind);
	return { ...quantity, source: { ...source, fill: { count: countSource } } };
}

function buildCollectParameters(rules, selectedRule, buildSettingValue) {
	const ruleParameters = {};
	const kitIndex = rules.listKits?.findIndex(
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
			path === "fixedListEntries" && rules.listKits
				? buildSettingValue(`${kitPath}.services`, selectedRule[path])
				: buildSettingValue(path, selectedRule[path]);
	}
	for (const [type, count] of Object.entries(selectedRule.targetKitByType)) {
		ruleParameters[type] = buildSettingValue(
			rules.listKits ? `${kitPath}.${type}` : `targetKitByType.${type}`,
			count,
		);
	}
	return ruleParameters;
}

function buildFlashParameters(selectedRule, buildSettingValue, game) {
	const ruleParameters = {};
	for (const [index, seats] of selectedRule.seats.entries()) {
		const seatKey = `forSeats${seats}`;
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
}

function buildLastCardParameters(selectedRule, game) {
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
}

function buildLadderParameters({
	selectedRule,
	buildSettingValue,
	game,
	sharedParameters,
}) {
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
}
