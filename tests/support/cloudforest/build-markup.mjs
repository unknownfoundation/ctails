import {
	renderCardCaption as drawCaption,
	renderSuitShape as drawSuit,
} from "../../../src/cloudforest/shared/card.mjs";
import {
	buildQuestionPart,
	buildTablePart,
} from "../../../src/cloudforest/features/table/table.mjs";
import { renderPile as pile } from "../../../src/cloudforest/features/table/views/pile.mjs";
import {
	renderGameCatalogueRow,
	renderGameChoice,
	renderTableSetup,
} from "../../../src/cloudforest/features/setup/setup.mjs";
import {
	renderGameCards,
	renderRulesSheet,
} from "../../../src/cloudforest/features/rules/rules.mjs";
import {
	readGameCatalogue,
	readGameCatalogueRow,
	readPileMarkup,
	readQuestionWords,
	readRulesMarkup,
	readSetupMarkup,
	readTableMarkup,
	renderPlainCard,
} from "../../../src/cloudforest/build/templates/markup-inputs.mjs";
import {
	areaNames,
	ruleBook,
} from "../../../src/cloudforest/build/content/page-data.mjs";
import {
	renderWord,
	renderWordSpan,
} from "../../../src/cloudforest/build/content/locales.mjs";
import { renderDrawingUse } from "../../../src/cloudforest/build/content/drawings.mjs";

export { renderPlainCard as card };
export const cardCaption = (face, options = {}) =>
	drawCaption(face, { names: areaNames, ...options });
export const suitShape = (suit) => drawSuit(suit, renderWord);
export const tableSetup = (book) => renderTableSetup(readSetupMarkup(book));
export const tablePart = (logos) => buildTablePart(readTableMarkup(logos));
export const questionPart = (book = ruleBook) =>
	buildQuestionPart(book.shared.timer, readQuestionWords());
export const pileMarkup = () => pile(readPileMarkup());
export const shortSheet = (game, book = ruleBook, services) =>
	renderRulesSheet({ gameId: game, book, services, markup: readRulesMarkup() });
export const gameCards = (game, book = ruleBook) =>
	renderGameCards(game, book, readRulesMarkup());
export const gameChoice = (logos, book) =>
	renderGameChoice(readGameCatalogue(logos, book));
export const catalogueRow = (game, book, cards) =>
	renderGameCatalogueRow(readGameCatalogueRow(game, book, cards), {
		renderWord,
		renderWordSpan,
		use: renderDrawingUse,
	});
