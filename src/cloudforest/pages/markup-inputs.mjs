import { renderCard, renderServiceIcon } from "../shared/card.mjs";
import {
	buildGameRuleSource,
	resolveRulesFileName,
} from "../features/rules/rules.mjs";
import {
	animals,
	ruleSections,
	seats,
	buildAssembledCard,
	findPlayer,
	findTableCard,
	resolvePlayerWordKey,
	formatShortServiceName,
} from "./content.mjs";
import { drawing, renderDrawingUse } from "./drawings.mjs";
import { renderClockReading } from "./figures.mjs";
import {
	renderWord,
	renderFillMark,
	renderCountMark,
	renderCountWord,
	renderFigureMark,
	renderWordSpan,
} from "./locales.mjs";
import { renderLargeMasthead, renderSmallMasthead } from "./masthead.mjs";
import {
	areaNames,
	buildHandFace,
	buildPrintedCard,
	findRankFieldPath,
	forest,
	buildGameCatalogueRow,
	ruleBook,
} from "./page-data.mjs";
import { config, deck } from "./page-settings.mjs";
import { icons, portraits } from "./paths.mjs";
import {
	courtKinds,
	effectKinds,
	findCollectCardExample,
	findExampleArea,
	listRuleServiceExamples,
	buildFlashCardExample,
} from "./rule-examples.mjs";
import { buildRuleSlots, buildRuleParameters } from "./rule-parameters.mjs";
import { DECK_BACK_COUNT, heapDimensionsStyle } from "./table-dimensions.mjs";

const readCardMarkup = () => ({
	renderWord,
	renderWordSpan,
	use: renderDrawingUse,
	areaNames,
	findRankFieldPath,
});
export const renderPlainCard = (face, options) =>
	renderCard(face, readCardMarkup(), options);
export const renderServiceTile = (service, size, area) =>
	renderServiceIcon(service, size, area, {
		icons,
		formatShortServiceName: formatShortServiceName,
	});

export const readQuestionWords = () => ({
	renderWord,
	renderCountMark,
	renderClockReading,
});
export const readPileMarkup = () => ({
	renderWord,
	drawing,
	use: renderDrawingUse,
	DECK_BACK_COUNT,
	HEAP_DIMENSIONS_STYLE: heapDimensionsStyle,
});

export function readTableMarkup(logosFolder) {
	const game = config.firstGame;
	// The suit chooser puts the leaf last and keeps the deck order for the other suits.
	const suitChoices = deck.playSuits.toSorted(
		(first, second) => Number(first === "leaf") - Number(second === "leaf"),
	);
	return {
		...readPileMarkup(),
		renderWordSpan,
		renderFigureMark,
		game,
		masthead: renderSmallMasthead(logosFolder),
		rulesAddress: resolveRulesFileName(game),
		seatCount: seats.length,
		suitChoices,
		portraits,
		seats,
		findPlayer,
		resolvePlayerWordKey,
		findTableCard,
		buildHandFace,
		buildAssembledCard,
		card: renderPlainCard,
	};
}

export function readSetupMarkup(book = ruleBook) {
	return {
		renderWord,
		drawing,
		use: renderDrawingUse,
		renderClockReading,
		renderCountMark,
		renderCountWord,
		areaNames,
		forest,
		portraits,
		seats,
		findPlayer,
		areas: forest.parts.map(({ id, cards }) => ({ id, cards: cards.length })),
		nameSuggestions: forest.names,
		seatSettings: config.seats,
		seatPortraits: animals.filter((animal) => animal !== "owl"),
		answerTimer: book.shared.timer,
		gameId: config.firstGame,
		answers: config.answers,
	};
}

export function readGameCatalogueRow(gameId, book, cards = forest.cards) {
	return {
		...buildGameCatalogueRow(gameId, book, cards),
		gameId,
		seatSources: {
			min: buildGameRuleSource(gameId, "seatRange.minimum"),
			max: buildGameRuleSource(gameId, "seatRange.maximum"),
		},
		rulesAddress: resolveRulesFileName(gameId),
	};
}

export const readGameCatalogue = (logosFolder, book = ruleBook) => ({
	renderWord,
	drawing,
	use: renderDrawingUse,
	renderWordSpan,
	firstGame: config.firstGame,
	games: config.games.map((game) => readGameCatalogueRow(game, book)),
	renderMasthead: () => renderLargeMasthead(logosFolder),
});

export const readRulesMarkup = () => ({
	renderWord,
	renderFillMark,
	renderWordSpan,
	renderClockReading,
	use: renderDrawingUse,
	buildRuleParameters,
	buildRuleSlots,
	deck,
	courtKinds,
	effectKinds,
	ruleSections,
	forest,
	buildPrintedCard,
	findRankFieldPath,
	findCollectCardExample,
	findExampleArea,
	listRuleServiceExamples,
	buildFlashCardExample,
	card: renderPlainCard,
	renderServiceIcon: renderServiceTile,
});
