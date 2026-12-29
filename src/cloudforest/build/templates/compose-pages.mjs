// Compose each page and its deferred parts from the prepared Forest content.

import { formatScriptJson } from "../../../shared/build/format-script-json.mjs";
import {
	buildReviewEnvironment,
	REVIEW_CASES_FILE,
} from "../../../shared/build/review-addresses.mjs";
import { renderNoticeHost } from "../../../shared/windows/render-notice-host.mjs";
import { SERVICE_ICON_SIZE } from "../../consts/deck-vocabulary.mjs";
import { GAME } from "../../consts/game-vocabulary.mjs";
import { GAME_DATA_ID } from "../../consts/page-markup.mjs";
import {
	ANSWER_INDEX_PART,
	DECK_PART_PREFIX,
	END_PART,
	HOME_PAGE,
	QUESTION_PART,
	TABLE_PART,
} from "../../consts/resource-addresses.mjs";
import {
	renderAbout,
	renderAboutNotices,
} from "../../features/about/about.mjs";
import { renderEndingScreen } from "../../features/ending/ending.mjs";
import {
	renderGameCards,
	renderRulesHeading,
	renderRulesNavigationScript,
	renderRulesReading,
} from "../../features/rules/rules.mjs";
import {
	renderGameChoice,
	renderTableSetup,
} from "../../features/setup/setup.mjs";
import {
	buildQuestionPart,
	buildTablePart,
	calculateFlashPoints,
	renderTableShell,
} from "../../features/table/table.mjs";
import { renderFlashWorthAttributes } from "../../shared/rule-source.mjs";
import { buildPackedAnswerIndex } from "../content/answer-index.mjs";
import { aboutCredits, animals } from "../content/content.mjs";
import {
	renderDrawing,
	readAnimalFigures,
	readScriptDrawings,
	renderDrawingUse,
} from "../content/drawings.mjs";
import { readEndingFigures } from "../content/ending-figures.mjs";
import { buildAreaCardInputs, buildGameData } from "../content/game-data.mjs";
import { aboutWords, readSiteWord, renderWord } from "../content/locales.mjs";
import { forest, ruleBook } from "../content/page-data.mjs";
import { config } from "../content/page-settings.mjs";
import { resolveRulesFileName } from "../paths.mjs";
import { renderReviewCases } from "../review-states/review-cases-page.mjs";
import { DECK_BODY, renderBodyOpening } from "./body-opening.mjs";
import { DOCUMENT_CLOSE } from "./document-close.mjs";
import {
	renderRulesDocumentHead,
	renderTableDocumentHead,
} from "./document-head.mjs";
import { renderPageFoot } from "./foot-content.mjs";
import {
	readGameCatalogue,
	readQuestionWords,
	readRulesMarkup,
	readSetupMarkup,
	readTableMarkup,
	renderPlainCard,
	renderServiceTile,
} from "./markup-inputs.mjs";
import { MASTHEAD_LOGO_NUMBERS, renderHomeMasthead } from "./masthead.mjs";
import { renderScriptWords, selectTableWords } from "./render-script-words.mjs";

// The card creatures first appear on the table. Keep their original SVG paths
// beside that part and leave the symbols used at Choose in the opening page.
const creatures = /<symbol id="game-icon-[^"]+"[\s\S]*?<\/symbol>/g;

let sprite, rulesSprite;

const renderIndexPage = (buildStamp, pageAssets, environment) =>
	[
		renderTableDocumentHead(environment),
		renderBodyOpening("", pageAssets.bar),
		`${sprite.replace(creatures, "")}\n`,
		renderTableShell(readTableMarkup(pageAssets.logos)),
		renderGameChoice(readGameCatalogue(pageAssets.logos)),
		renderTableSetup(readSetupMarkup()),
		"</main>",
		renderAbout({
			aboutWords,
			aboutCredits,
			readSiteWord: readSiteWord,
			renderWord,
			use: renderDrawingUse,
		}),
		renderPageFoot({
			isAboutLink: false,
			buildStamp,
			templatePath: pageAssets.foot,
		}),
		renderScriptWords(),
		`<script type="application/json" id="${GAME_DATA_ID}">${formatScriptJson(buildGameData())}</script>
`,
		renderNoticeHost(readSiteWord),
		DOCUMENT_CLOSE,
	].join("");

const renderRulesPage = (game, { buildStamp, pageAssets, environment }) =>
	[
		renderRulesDocumentHead(game, environment),
		renderBodyOpening(DECK_BODY, pageAssets.bar),
		`${rulesSprite}\n`,
		renderRulesHeading(game, readRulesMarkup()),
		`  <script>${renderRulesNavigationScript()}</script>\n\n`,
		'  <section class="rules rules-page" aria-labelledby="rules-text-heading"><h2 id="rules-text-heading" class="visually-hidden" data-label="tool.rules">' +
			renderWord("tool.rules") +
			"</h2>" +
			renderRulesReading(game, ruleBook, readRulesMarkup()) +
			"</section>\n",
		renderGameCards(game, ruleBook, readRulesMarkup()),
		`${renderAboutNotices({
			aboutWords,
			aboutCredits,
			readSiteWord: readSiteWord,
			renderWord,
			use: renderDrawingUse,
		})}\n`,
		"</main>\n",
		renderPageFoot({
			isAboutLink: true,
			buildStamp,
			templatePath: pageAssets.foot,
		}),
		DOCUMENT_CLOSE,
	].join("");

const buildPages = ({
	reviewAddresses = false,
	environment = buildReviewEnvironment({}, { reviewAddresses }),
	buildStamp,
	pageAssets,
}) => ({
	...(reviewAddresses && {
		[REVIEW_CASES_FILE]: renderReviewCases(buildStamp, pageAssets, environment),
	}),
	[HOME_PAGE]: renderIndexPage(buildStamp, pageAssets, environment),
	...Object.fromEntries(
		config.games.map((game) => [
			resolveRulesFileName(game),
			renderRulesPage(game, { buildStamp, pageAssets, environment }),
		]),
	),
});

const buildAreaCardRecords = (cards) =>
	buildAreaCardInputs(cards).map(({ face, print, page, ...record }) => ({
		...record,
		face: renderPlainCard(face),
		flashFace: renderPlainCard(face, {
			flashWorth: calculateFlashPoints(record, ruleBook.games[GAME.flash]),
			worthAttributes: renderFlashWorthAttributes(record.band),
		}),
		print,
		page: {
			...page,
			tile: renderServiceTile(page.tile, SERVICE_ICON_SIZE, record.area),
		},
	}));

export const readPageDrawings = () => {
	sprite = renderDrawing("sprite");
	// a rules page draws its cards and the rules' pictures exactly as the table and its rules window do, from the table's own sprite:
	// the creatures, the suit and effect signs, the rules' marks, the verdicts, the games' marks and the Back arrow
	rulesSprite = sprite.replace(
		/<symbol id="(?!game-icon-|suit-|mark-|effect-|rule-|verdict-|game-mark-|icon-back")[^"]+"[\s\S]*?<\/symbol>\n?/g,
		"",
	);
};

export const buildParts = (pageAssets) => {
	const entries = {
		[TABLE_PART]: {
			...buildTablePart(
				readTableMarkup(pageAssets.logos, MASTHEAD_LOGO_NUMBERS.table),
			),
			words: selectTableWords(),
			art:
				'<svg width="0" height="0" class="sprite" aria-hidden="true">' +
				sprite.match(creatures).join("") +
				"</svg>",
		},
		[END_PART]: {
			markup: renderEndingScreen({
				drawing: readEndingFigures(readAnimalFigures(), animals),
				masthead: renderHomeMasthead(pageAssets.logos),
				renderWord,
			}),
			drawings: readScriptDrawings(),
		},
		[ANSWER_INDEX_PART]: buildPackedAnswerIndex(),
	};
	entries[QUESTION_PART] = buildQuestionPart(
		ruleBook.shared.timer,
		readQuestionWords(),
	);
	for (const { id, cards } of forest.parts)
		entries[DECK_PART_PREFIX + id] = buildAreaCardRecords(cards);
	return entries;
};

export { buildPages };
