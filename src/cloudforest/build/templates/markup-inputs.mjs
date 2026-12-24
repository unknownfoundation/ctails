import { DECK_BACK_COUNT } from "../../config/table-motion.mjs";
import { CRITTER_OWL, GAME } from "../../consts/game-vocabulary.mjs";
import { resolvePendingCardEffect } from "../../engine/resolve-pending-card-effect.mjs";
import { findSeatScreenPlace } from "../../engine/table-seats.mjs";
import { SETUP_PAGE_COUNT } from "../../features/setup/setup.mjs";
import { renderCard, renderServiceIcon } from "../../shared/card.mjs";
import { buildGameRuleSource } from "../../shared/rule-source.mjs";
import {
	animals,
	buildAssembledCard,
	configuredSeats,
	findPlayer,
	findTableCard,
	resolvePlayerWordKey,
	ruleSections,
} from "../content/content.mjs";
import { renderDrawing, renderDrawingUse } from "../content/drawings.mjs";
import {
	renderCountMark,
	renderCountWord,
	renderFigureMark,
	renderFillMark,
	renderWord,
	renderWordSpan,
} from "../content/locales.mjs";
import { readForestParameterNames } from "../content/page-addresses.mjs";
import {
	areaNames,
	buildGameCatalogueRow,
	buildHandFace,
	buildPrintedCard,
	findRankFieldPath,
	forest,
	ruleBook,
} from "../content/page-data.mjs";
import {
	config,
	deck,
	tableLayoutSettings,
} from "../content/page-settings.mjs";
import {
	buildFlashCardExample,
	courtKinds,
	effectKinds,
	findCollectCardExample,
	findExampleArea,
	listRuleServiceExamples,
} from "../content/rule-examples.mjs";
import {
	buildRuleParameters,
	buildRuleSlots,
	readOpeningHandSize,
} from "../content/rule-parameters.mjs";
import { icons, resolveRulesFileName } from "../paths.mjs";
import {
	MASTHEAD_LOGO_NUMBERS,
	renderLargeMasthead,
	renderSmallMasthead,
} from "./masthead.mjs";
import { renderClockReading } from "./render-clock-reading.mjs";
import { heapDimensionsStyle } from "./table-dimensions.mjs";

const readCardMarkup = () => ({
	renderWord,
	renderWordSpan,
	use: renderDrawingUse,
	areaNames,
	findRankFieldPath,
});

const readPileMarkup = () => ({
	renderWord,
	renderDrawing,
	use: renderDrawingUse,
	deckBackCount: DECK_BACK_COUNT,
	heapDimensionsStyle,
});

const readGameCatalogueRow = (gameId, book) => {
	return {
		...buildGameCatalogueRow(gameId, book),
		gameId,
		seatSources: {
			min: buildGameRuleSource(gameId, "seatRange.minimum"),
			max: buildGameRuleSource(gameId, "seatRange.maximum"),
		},
		rulesAddress: resolveRulesFileName(gameId),
	};
};

export const renderPlainCard = (face, options) =>
	renderCard(face, readCardMarkup(), options);

export const renderServiceTile = (service, size, area) =>
	renderServiceIcon({
		service,
		size,
		area,
		markup: {
			icons,
		},
	});

export const readQuestionWords = () => ({
	renderWord,
	renderCountMark,
	renderClockReading,
});

export const readTableMarkup = (
	logosFolder,
	logoNumber = MASTHEAD_LOGO_NUMBERS.opening,
) => {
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
		masthead: renderSmallMasthead(logosFolder, logoNumber),
		rulesAddress: resolveRulesFileName(game),
		seatCount: configuredSeats.length,
		firstPlace: ruleBook.shared.firstPlace,
		suitChoices,
		seats: configuredSeats,
		findPlayer,
		resolvePlayerWordKey,
		findTableCard,
		buildHandFace,
		buildAssembledCard,
		card: renderPlainCard,
	};
};

export const readSetupMarkup = (book = ruleBook) => {
	const parameterNames = readForestParameterNames();
	return {
		seatsParameter: parameterNames.seats,
		pageCount: SETUP_PAGE_COUNT,
		renderWord,
		renderDrawing,
		use: renderDrawingUse,
		renderClockReading,
		renderCountMark,
		renderCountWord,
		areaNames,
		forest,
		seats: configuredSeats,
		findPlayer,
		areas: forest.parts.map(({ id, cards }) => ({ id, cards: cards.length })),
		nameSuggestions: forest.names,
		seatSettings: config.seats,
		allowedSeats: book.games[config.firstGame].seats.map(String),
		seatPlaces: configuredSeats.map((_seat, index) =>
			findSeatScreenPlace(index + 1, tableLayoutSettings),
		),
		seatPortraits: animals.filter((animal) => animal !== CRITTER_OWL),
		answerTimer: book.shared.timer,
		gameId: config.firstGame,
		answers: config.answers,
	};
};

export const readGameCatalogue = (logosFolder, book = ruleBook) => ({
	renderWord,
	renderDrawing,
	use: renderDrawingUse,
	renderWordSpan,
	firstGame: config.firstGame,
	games: config.games.map((game) => readGameCatalogueRow(game, book)),
	renderMasthead: () => renderLargeMasthead(logosFolder),
});

export const readRulesMarkup = (book = ruleBook) => ({
	openingHandSizes: Object.fromEntries(
		config.games.map((game) => [game, readOpeningHandSize(game, book)]),
	),
	readPrintedEffect: (kind) =>
		resolvePendingCardEffect({
			kind,
			rule: book.games[GAME.lastCard],
		}),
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
