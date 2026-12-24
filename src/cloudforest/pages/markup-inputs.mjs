import { card, renderServiceIcon } from "../shared/card.mjs";
import {
	buildGameRuleSource,
	resolveRulesFileName,
} from "../features/rules/rules.mjs";
import {
	ANIMALS,
	RULE_SECTIONS,
	SEATS,
	assembleCard,
	findPlayer,
	findTableCard,
	resolvePlayerWordKey,
	stripServicePrefix,
} from "./content.mjs";
import { drawing, use } from "./drawings.mjs";
import { renderClockReading } from "./figures.mjs";
import {
	T,
	fillMark,
	renderCountMark,
	renderCountWord,
	renderFigureMark,
	wordSpan,
} from "./locales.mjs";
import { renderLargeMasthead, renderSmallMasthead } from "./masthead.mjs";
import {
	areaNames,
	buildHandFace,
	buildPrintedCard,
	findRankFieldPath,
	forest,
	prepareGameCatalogueRow,
	ruleBook,
} from "./page-data.mjs";
import { CONFIG, DECK } from "./page-settings.mjs";
import { ICONS, PORTRAITS } from "./paths.mjs";
import {
	COURT_KINDS,
	EFFECT_KINDS,
	getCollectCardExample,
	getExampleArea,
	getRuleServiceExamples,
	prepareFlashCardExample,
} from "./rule-examples.mjs";
import { getRuleSlots, prepareRuleParameters } from "./rule-parameters.mjs";
import { DECK_BACK_COUNT, HEAP_DIMENSIONS_STYLE } from "./table-dimensions.mjs";

const readCardMarkup = () => ({
	T,
	wordSpan,
	use,
	areaNames,
	findRankFieldPath,
});
export const renderPlainCard = (face, options) =>
	card(face, readCardMarkup(), options);
export const renderServiceTile = (service, size, area) =>
	renderServiceIcon(service, size, area, { ICONS, stripServicePrefix });

export const readQuestionWords = () => ({
	T,
	renderCountMark,
	renderClockReading,
});
export const readPileMarkup = () => ({
	T,
	drawing,
	use,
	DECK_BACK_COUNT,
	HEAP_DIMENSIONS_STYLE,
});

export function readTableMarkup(logosFolder) {
	const game = CONFIG.firstGame;
	// The suit chooser puts the leaf last and keeps the deck order for the other suits.
	const suitChoices = DECK.playSuits.toSorted(
		(first, second) => Number(first === "leaf") - Number(second === "leaf"),
	);
	return {
		...readPileMarkup(),
		wordSpan,
		renderFigureMark,
		game,
		masthead: renderSmallMasthead(logosFolder),
		rulesHref: resolveRulesFileName(game),
		seatCount: SEATS.length,
		suitChoices,
		PORTRAITS,
		SEATS,
		findPlayer,
		resolvePlayerWordKey,
		findTableCard,
		buildHandFace,
		assembleCard,
		card: renderPlainCard,
	};
}

export function readSetupMarkup(book = ruleBook) {
	return {
		T,
		drawing,
		use,
		renderClockReading,
		renderCountMark,
		renderCountWord,
		areaNames,
		forest,
		PORTRAITS,
		SEATS,
		findPlayer,
		areas: forest.parts.map(({ id, cards }) => ({ id, cards: cards.length })),
		nameSuggestions: forest.names,
		SEAT_SETTINGS: CONFIG.seats,
		SEAT_PORTRAITS: ANIMALS.filter((animal) => animal !== "owl"),
		answerTimer: book.shared.timer,
		gameId: CONFIG.firstGame,
		answers: CONFIG.answers,
	};
}

export function readGameCatalogueRow(gameId, book, cards = forest.cards) {
	return {
		...prepareGameCatalogueRow(gameId, book, cards),
		gameId,
		seatSources: {
			min: buildGameRuleSource(gameId, "seatRange.minimum"),
			max: buildGameRuleSource(gameId, "seatRange.maximum"),
		},
		rulesHref: resolveRulesFileName(gameId),
	};
}

export const readGameCatalogue = (logosFolder, book = ruleBook) => ({
	T,
	drawing,
	use,
	wordSpan,
	firstGame: CONFIG.firstGame,
	games: CONFIG.games.map((game) => readGameCatalogueRow(game, book)),
	renderMasthead: () => renderLargeMasthead(logosFolder),
});

export const readRulesMarkup = () => ({
	T,
	fillMark,
	wordSpan,
	renderClockReading,
	use,
	prepareRuleParameters,
	getRuleSlots,
	DECK,
	COURT_KINDS,
	EFFECT_KINDS,
	RULE_SECTIONS,
	forest,
	buildPrintedCard,
	findRankFieldPath,
	getCollectCardExample,
	getExampleArea,
	getRuleServiceExamples,
	prepareFlashCardExample,
	card: renderPlainCard,
	renderServiceIcon: renderServiceTile,
});
