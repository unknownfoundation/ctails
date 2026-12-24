import { PAGE_ASSETS } from "../../../scripts/build/render-pages/settings.mjs";
import { renderDrawingUse } from "../../../src/cloudforest/build/content/drawings.mjs";
import {
	renderWord,
	renderWordSpan,
} from "../../../src/cloudforest/build/content/locales.mjs";
import {
	areaNames,
	findRankFieldPath,
	ruleBook,
} from "../../../src/cloudforest/build/content/page-data.mjs";
import {
	readGameCatalogue,
	readQuestionWords,
	readRulesMarkup,
	readSetupMarkup,
	readTableMarkup,
	renderPlainCard,
} from "../../../src/cloudforest/build/templates/markup-inputs.mjs";
import {
	renderGameCards,
	renderRulesReading,
} from "../../../src/cloudforest/features/rules/rules.mjs";
import {
	renderGameChoice,
	renderTableSetup,
} from "../../../src/cloudforest/features/setup/setup.mjs";
import {
	buildQuestionPart,
	buildTablePart,
} from "../../../src/cloudforest/features/table/table.mjs";
import { renderPile as pile } from "../../../src/cloudforest/features/table/views/pile.mjs";
import {
	renderSuitShape as drawSuit,
	renderCard,
} from "../../../src/cloudforest/shared/card.mjs";

const CAPTION_PATTERN =
	/<span class="caption"[^>]*><span[^>]*>[^<]*<\/span><\/span>/;

export { renderPlainCard as card };

export const cardCaption = (face, options = {}) => {
	const markup = renderCard(face, {
		renderWord,
		renderWordSpan,
		use: renderDrawingUse,
		areaNames: options.names ?? areaNames,
		findRankFieldPath,
	});

	return markup.match(CAPTION_PATTERN)?.[0] ?? "";
};

export const suitShape = (suit) => drawSuit(suit, renderWord);

export const tableSetup = (book) => renderTableSetup(readSetupMarkup(book));

export const tablePart = (logos) => buildTablePart(readTableMarkup(logos));

export const questionPart = (book = ruleBook) =>
	buildQuestionPart(book.shared.timer, readQuestionWords());

export const pileMarkup = () => pile(readTableMarkup(PAGE_ASSETS.logos));

export const shortSheet = (game, book = ruleBook) => {
	const reading = renderRulesReading(game, book, readRulesMarkup(book));
	const opening = book.games[game].listKits
		? '<div class="rules-body" data-collect-default>'
		: '<div class="rules-body">';

	return reading.slice(
		reading.lastIndexOf(opening) + opening.length,
		-"</div>".length,
	);
};

export const gameCards = (game, book = ruleBook) =>
	renderGameCards(game, book, readRulesMarkup(book));

export const catalogueRow = (game, book) => {
	const markup = readGameCatalogue(PAGE_ASSETS.logos, book);
	const html = renderGameChoice({
		...markup,
		games: markup.games.filter(({ gameId }) => gameId === game),
	});

	return html.match(
		new RegExp(`<li class="game[^"]*" data-game="${game}"[\\s\\S]*?</li>`),
	)[0];
};
