// Compose each page and its deferred parts from the prepared Forest content.
import { DECK_PART_PREFIX } from "../../consts/resource-addresses.mjs";
import { aboutWords, renderWord, readSiteWord } from "../content/locales.mjs";
import { renderReviewCases } from "../review-states/review-cases-page.mjs";
import { REVIEW_CASES_FILE } from "../../../shared/build/review-addresses.mjs";
import { config } from "../content/page-settings.mjs";
import {
	drawing,
	readScriptDrawings,
	renderDrawingUse,
} from "../content/drawings.mjs";
import {
	renderTableDocumentHead,
	renderRulesDocumentHead,
} from "./document-head.mjs";
import { DECK_BODY, renderBodyOpening } from "./body-opening.mjs";
import { DOCUMENT_CLOSE } from "./document-close.mjs";
import { renderNoticeHost } from "../../../shared/windows/render-notice-host.mjs";
import {
	renderTableShell,
	buildTablePart,
	buildQuestionPart,
} from "../../features/table/table.mjs";
import {
	renderGameChoice,
	renderTableSetup,
} from "../../features/setup/setup.mjs";
import { renderEndingScreen } from "../../features/ending/ending.mjs";
import {
	renderAbout,
	renderAboutNotices,
} from "../../features/about/about.mjs";
import {
	resolveRulesFileName,
	renderGameCards,
	renderRulesHeading,
	renderRulesNavigationScript,
	renderRulesReading,
} from "../../features/rules/rules.mjs";
import { renderPageFoot } from "./foot-content.mjs";
import { animals, aboutCredits } from "../content/content.mjs";
import { renderHomeMasthead } from "./masthead.mjs";
import { FAMILY_SOURCE_PATH } from "../paths.mjs";
import { buildSourceFileReader } from "../../../shared/build/source-files.mjs";
import { join } from "node:path";
import { renderScriptWords, selectTableWords } from "./render-script-words.mjs";
import renderGameData, { buildAreaCardRecords } from "../content/game-data.mjs";
import { buildPackedAnswerIndex } from "../content/answer-index.mjs";
import {
	readGameCatalogue,
	readQuestionWords,
	readRulesMarkup,
	readSetupMarkup,
	readTableMarkup,
} from "./markup-inputs.mjs";

import { forest, ruleBook } from "../content/page-data.mjs";

// The card creatures first appear on the table. Keep their original SVG paths
// beside that part and leave the symbols used at Choose in the opening page.
const creatures = /<symbol id="game-icon-[^"]+"[\s\S]*?<\/symbol>/g;
let sprite, rulesSprite;

export function startPageDrawings() {
	sprite = drawing("sprite");
	// a rules page draws its cards and the rules' pictures exactly as the table and its rules window do, from the table's own sprite:
	// the creatures, the suit and effect signs, the rules' marks, the verdicts, the games' marks and the Back arrow
	rulesSprite = sprite.replace(
		/<symbol id="(?!game-icon-|suit-|mark-|effect-|rule-|verdict-|game-mark-|icon-back")[^"]+"[\s\S]*?<\/symbol>\n?/g,
		"",
	);
}

const renderIndexPage = (buildStamp, pageAssets) =>
	[
		renderTableDocumentHead(),
		renderBodyOpening("", "common.skip", pageAssets.bar),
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
		renderGameData(),
		renderNoticeHost(readSiteWord),
		DOCUMENT_CLOSE,
	].join("");
const renderRulesPage = (game, buildStamp, pageAssets) =>
	[
		renderRulesDocumentHead(game),
		renderBodyOpening(DECK_BODY, "site.skipRules", pageAssets.bar),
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
	buildStamp,
	pageAssets,
} = {}) => ({
	...(reviewAddresses && {
		[REVIEW_CASES_FILE]: renderReviewCases(buildStamp, pageAssets),
	}),
	"index.html": renderIndexPage(buildStamp, pageAssets),
	...Object.fromEntries(
		config.games.map((game) => [
			resolveRulesFileName(game),
			renderRulesPage(game, buildStamp, pageAssets),
		]),
	),
});

export function buildParts(pageAssets) {
	const entries = {
		table: buildTablePart(readTableMarkup(pageAssets.logos)),
		end: {
			markup: renderEndingScreen({
				drawing: buildSourceFileReader().read(
					join(FAMILY_SOURCE_PATH, "assets", "animals", "figures.svg"),
					"utf8",
				),
				animals,
				masthead: renderHomeMasthead(pageAssets.logos),
				renderWord,
			}),
			drawings: readScriptDrawings(),
		},
		"answer-index": buildPackedAnswerIndex(),
	};
	entries.table.words = selectTableWords();
	entries.table.art =
		'<svg width="0" height="0" class="sprite" aria-hidden="true">' +
		sprite.match(creatures).join("") +
		"</svg>";
	entries["game-last-card"] = buildQuestionPart(
		ruleBook.shared.timer,
		readQuestionWords(),
	);
	for (const { id, cards } of forest.parts)
		entries[DECK_PART_PREFIX + id] = buildAreaCardRecords(cards);
	return entries;
}

export { buildPages };
