// Compose each page and its deferred parts from the prepared Forest content.
import { ABOUT, T, siteWord } from "./locales.mjs";
import { reviewCases } from "./review-cases-page.mjs";
import { REVIEW_CASES_FILE } from "../../shared/build/review-addresses.mjs";
import { CONFIG } from "./page-settings.mjs";
import { drawing, readScriptDrawings, use } from "./drawings.mjs";
import {
	renderTableDocumentHead,
	renderRulesDocumentHead,
} from "./document-head.mjs";
import { DECK_BODY, renderBodyOpening } from "./body-opening.mjs";
import { CLOSE } from "./document-close.mjs";
import { renderNoticeHost } from "../../shared/windows/render-notice-host.mjs";
import {
	renderTableShell,
	buildTablePart,
	buildQuestionPart,
} from "../features/table/table.mjs";
import {
	renderGameChoice,
	renderTableSetup,
} from "../features/setup/setup.mjs";
import { renderEndingScreen } from "../features/ending/ending.mjs";
import { renderAbout as about } from "../features/about/about.mjs";
import {
	resolveRulesFileName,
	renderGameCards,
	renderRulesHeading,
	renderRulesNavigationScript,
	renderRulesReading,
} from "../features/rules/rules.mjs";
import { renderPageFoot } from "./foot-content.mjs";
import { ANIMALS, aboutCredits } from "./content.mjs";
import { renderHomeMasthead } from "./masthead.mjs";
import { CROSS_PRODUCT_ROOT } from "./paths.mjs";
import { buildSourceFileReader } from "../../shared/build/source-files.mjs";
import { join } from "node:path";
import { renderScriptWords, selectTableWords } from "./script-words.mjs";
import gameData, { buildAreaCardRecords } from "./game-data.mjs";
import { packAnswerIndex } from "./answer-index.mjs";
import {
	readGameCatalogue,
	readQuestionWords,
	readRulesMarkup,
	readSetupMarkup,
	readTableMarkup,
} from "./markup-inputs.mjs";

import { forest, ruleBook } from "./page-data.mjs";

// The card creatures first appear on the table. Keep their original SVG paths
// beside that part and leave the symbols used at Choose in the opening page.
const creatures = /<symbol id="gi-[^"]+"[\s\S]*?<\/symbol>/g;
let sprite, rulesSprite;

export function initializePageDrawings() {
	sprite = drawing("sprite");
	// a rules page draws its cards and the rules' pictures exactly as the table and its rules window do, from the table's own sprite:
	// the creatures, the suit and effect signs, the rules' marks, the verdicts, the games' marks and the Back arrow
	rulesSprite = sprite.replace(
		/<symbol id="(?!gi-|s-|mk-|effect-|rule-|v-|gm-|i-back")[^"]+"[\s\S]*?<\/symbol>\n?/g,
		"",
	);
}

const index = (buildStamp, pageAssets) =>
	[
		renderTableDocumentHead(),
		renderBodyOpening("", "common.skip", pageAssets.bar),
		sprite.replace(creatures, "") + "\n",
		renderTableShell(readTableMarkup(pageAssets.logos)),
		renderGameChoice(readGameCatalogue(pageAssets.logos)),
		renderTableSetup(readSetupMarkup()),
		"</main>",
		about({ ABOUT, aboutCredits, siteWord, T, use }),
		renderPageFoot({
			isAboutLink: false,
			buildStamp,
			templatePath: pageAssets.foot,
		}),
		renderScriptWords(),
		gameData(),
		renderNoticeHost(siteWord),
		CLOSE,
	].join("");
// a game's rules page: its rules first, then the cards that game deals
const rulesPage = (game, buildStamp, pageAssets) =>
	[
		renderRulesDocumentHead(game),
		renderBodyOpening(DECK_BODY, "site.skipRules", pageAssets.bar),
		rulesSprite + "\n",
		renderRulesHeading(game, readRulesMarkup()),
		`  <script>${renderRulesNavigationScript()}</script>\n\n`,
		'  <section class="rules rules-page" aria-labelledby="rules-text-h"><h2 id="rules-text-h" class="visually-hidden" data-label="tool.rules">' +
			T("tool.rules") +
			"</h2>" +
			renderRulesReading(game, ruleBook, readRulesMarkup()) +
			"</section>\n",
		renderGameCards(game, ruleBook, readRulesMarkup()),
		"</main>\n",
		renderPageFoot({
			isAboutLink: true,
			buildStamp,
			templatePath: pageAssets.foot,
		}),
		CLOSE,
	].join("");

const pages = ({ reviewAddresses = false, buildStamp, pageAssets } = {}) => ({
	...(reviewAddresses && {
		[REVIEW_CASES_FILE]: reviewCases(buildStamp, pageAssets),
	}),
	"index.html": index(buildStamp, pageAssets),
	...Object.fromEntries(
		CONFIG.games.map((game) => [
			resolveRulesFileName(game),
			rulesPage(game, buildStamp, pageAssets),
		]),
	),
});

export function parts(pageAssets) {
	const entries = {
		table: buildTablePart(readTableMarkup(pageAssets.logos)),
		end: {
			markup: renderEndingScreen({
				drawing: buildSourceFileReader().read(
					join(CROSS_PRODUCT_ROOT, "assets", "animals", "figures.svg"),
					"utf8",
				),
				animals: ANIMALS,
				masthead: renderHomeMasthead(pageAssets.logos),
				T,
			}),
			drawings: readScriptDrawings(),
		},
		"answer-index": packAnswerIndex(),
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
		entries["deck-" + id] = buildAreaCardRecords(cards);
	return entries;
}

export { pages };
