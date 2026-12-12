// Compose each page and its deferred parts from the prepared Forest content.
import { T } from "./locales.mjs";
import { reviewCases } from "./review-cases-page.mjs";
import { REVIEW_CASES_FILE } from "../../../scripts/build/review-addresses.mjs";
import { CONFIG } from "./page-settings.mjs";
import { drawing, readScriptDrawings } from "./drawings.mjs";
import {
	renderTableDocumentHead,
	renderRulesDocumentHead,
} from "../views/document-head.mjs";
import { DECK_BODY, renderBodyOpening } from "../views/body-opening.mjs";
import { CLOSE } from "../views/document-close.mjs";
import { renderNoticeHost } from "../../shared/views/windows/notice.mjs";
import {
	renderTableShell,
	buildTablePart,
	buildQuestionPart,
} from "../views/table/table.mjs";
import { renderGameChoice } from "../views/setup/game-choice.mjs";
import { renderTableSetup } from "../views/setup/table-setup.mjs";
import { renderEndingScreen } from "../views/ending/ending-screen.mjs";
import about from "../views/about.mjs";
import {
	resolveRulesFileName,
	renderRulesReading,
} from "../views/rules/rules.mjs";
import { renderFoot } from "../views/foot.mjs";
import { renderScriptWords, selectTableWords } from "./script-words.mjs";
import gameData, { buildAreaCardRecords } from "./game-data.mjs";
import { packAnswerIndex } from "./answer-index.mjs";
import rulesTop from "../views/rules/rules-heading.mjs";
import { renderGameCards } from "../views/rules/game-cards.mjs";

import { forest } from "./page-data.mjs";

// The card creatures first appear on the table. Keep their original SVG paths
// beside that part and leave the symbols used at Choose in the opening page.
const sprite = drawing("sprite");
const creatures = /<symbol id="gi-[^"]+"[\s\S]*?<\/symbol>/g;
// a rules page draws its cards and the rules' pictures exactly as the table and its rules window do, from the table's own sprite:
// the creatures, the suit and effect signs, the rules' marks, the verdicts, the games' marks and the Back arrow
const rulesSprite = sprite.replace(
	/<symbol id="(?!gi-|s-|mk-|effect-|rule-|v-|gm-|i-back")[^"]+"[\s\S]*?<\/symbol>\n?/g,
	"",
);
const index = (buildStamp) =>
	[
		renderTableDocumentHead(),
		renderBodyOpening("", "common.skip"),
		sprite.replace(creatures, "") + "\n",
		renderTableShell(),
		renderGameChoice(),
		renderTableSetup(),
		"</main>",
		about(),
		renderFoot({ isAboutLink: false, buildStamp }),
		renderScriptWords(),
		gameData(),
		renderNoticeHost(T),
		CLOSE,
	].join("");
// a game's rules page: its rules first, then the cards that game deals
const rulesPage = (game, buildStamp) =>
	[
		renderRulesDocumentHead(game),
		renderBodyOpening(DECK_BODY, "site.skipRules"),
		rulesSprite + "\n",
		rulesTop(game),
		'  <section class="rules rules-page" aria-labelledby="rules-text-h"><h2 id="rules-text-h" class="vh" data-label="tool.rules">' +
			T("tool.rules") +
			"</h2>" +
			renderRulesReading(game) +
			"</section>\n",
		renderGameCards(game),
		"</main>\n",
		renderFoot({ isAboutLink: true, buildStamp }),
		CLOSE,
	].join("");

const pages = ({ reviewAddresses = false, buildStamp } = {}) => ({
	...(reviewAddresses && { [REVIEW_CASES_FILE]: reviewCases(buildStamp) }),
	"index.html": index(buildStamp),
	...Object.fromEntries(
		CONFIG.games.map((game) => [
			resolveRulesFileName(game),
			rulesPage(game, buildStamp),
		]),
	),
});

export function parts() {
	const entries = {
		table: buildTablePart(),
		end: { markup: renderEndingScreen(), drawings: readScriptDrawings() },
		"answer-index": packAnswerIndex(),
	};
	entries.table.words = selectTableWords();
	entries.table.art =
		'<svg width="0" height="0" class="sprite" aria-hidden="true">' +
		sprite.match(creatures).join("") +
		"</svg>";
	entries["game-last-card"] = buildQuestionPart();
	for (const { id, cards } of forest.parts)
		entries["deck-" + id] = buildAreaCardRecords(cards);
	return entries;
}

export { pages };
