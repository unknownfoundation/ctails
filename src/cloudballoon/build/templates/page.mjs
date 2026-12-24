// The page whole: its head (title, description, the icon, the stylesheets, the words and the rules the script reads,
// the scripts), the skip link (the first stop), the family's bar as the page's banner, the sprite, then the world: the sky, the entrance's clouds, the
// screens (the home, the questions, the end) and the dialogs; the foot last.
import {
	BUNDLE_MARK,
	buildBundleFailureListener,
} from "../../../shared/build/bundle-failure-listener.mjs";
import { formatScriptJson } from "../../../shared/build/format-script-json.mjs";
import { LIVE_QUESTION_SCORE_WORD } from "../../consts/quiz-vocabulary.mjs";
import { scriptFile, stylesheetFile } from "../paths.mjs";
import { renderNoticeHost } from "../../../shared/windows/render-notice-host.mjs";
import { formatQuizCatalogue } from "../content/catalogue.mjs";
import {
	renderLabelledWord,
	renderWord,
	formatWord,
	buildScriptWords,
	used,
} from "../content/locales.mjs";
import { quizRules } from "../content/quiz-rules.mjs";
import { reviewQuestions } from "../content/read-catalogue.mjs";
import { QUIZ_VERDICT_GLYPHS } from "./quiz/verdict-heading.mjs";
import { drawing } from "../content/drawings.mjs";
import { LOGO_ADDRESS, PRODUCT_ID } from "../paths.mjs";
import { FAMILY_ADDRESS } from "../../../shared/build/places.mjs";
import { listWebSearchAnswerWords } from "../../../shared/build/web-search-words.mjs";
import { listAnswerSourceWordKeys } from "../../../shared/sources/source-policy.mjs";
import { renderBar } from "../../../shared/build/render-bar.mjs";
import {
	renderEntranceClouds,
	renderFlightSky,
	renderQuizHomePage,
	renderReadingQuestion,
	renderReadingReport,
	renderQuizDialogs,
	renderPageFoot,
} from "./feature-markup.mjs";

// a page whose script never arrives falls back to the styles of a page without one, so no question or answer stays hidden
const SCRIPT_FAILED = `document.documentElement.className = 'script-not-ready'`;
// the one script that runs before the page is drawn: the styles for a page with its script, and the fallback if it fails
const EARLY = `document.documentElement.className = 'script-ready';${buildBundleFailureListener(SCRIPT_FAILED)}`;
// the words the script writes, in the order its features first write them
const scriptWordKeys = [
	"question.allAnswered",
	LIVE_QUESTION_SCORE_WORD,
	"question.counter",
	"question.next",
	"question.toEnd",
	"question.confirmWaiting",
	"common.confirm",
	"question.pickCount",
	"question.factLine",
	"choice.answer",
	...quizRules.signals.map(({ word }) => word),
	"verdict.right",
	"verdict.wrong",
	"end.right",
	"end.review",
	"setup.lengthShort",
	"setup.minutes",
	"site.name",
	"site.quizTitle",
	"setup.loading",
	"setup.loadingAll",
	"notice.questions",
	"notice.unavailable",
	"notice.lost",
	"timer.clock",
	"pick.withStatement",
	"pick.sentenceWithStatement",
	"end.noAnswer",
	...new Set([
		...listAnswerSourceWordKeys(),
		...listWebSearchAnswerWords("pick"),
	]),
];

function renderQuizPage(buildStamp, pageAssets) {
	return `<!DOCTYPE html>
<html lang="en" class="script-not-ready" data-product="cloudballoon" data-part-list="">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${renderWord("site.name")}</title>
<meta name="description" content="${renderWord("site.description")}">
<meta name="color-scheme" content="light">
<script>${EARLY}</script>
<link rel="icon" href="${LOGO_ADDRESS}">
<link rel="stylesheet" href="${FAMILY_ADDRESS}fonts/fonts.css">
<link rel="stylesheet" href="${stylesheetFile}">
<script type="application/json" id="script-words">${formatScriptJson(buildScriptWords(scriptWordKeys))}</script>
<script type="application/json" id="rules">${JSON.stringify(quizRules)}</script>
<script type="application/json" id="catalogue">${formatQuizCatalogue()}</script>
<script src="sound.js" defer></script>
<script src="${scriptFile}" defer ${BUNDLE_MARK}></script>
</head>
<body class="foot-page">
${renderLabelledWord("site.skip", {}, { tag: "a", attributes: ' class="skip" href="#round"' })}
${renderBar(PRODUCT_ID, { banner: true, used, templatePath: pageAssets.bar })}

${drawing("sprite", { choiceSigns: QUIZ_VERDICT_GLYPHS })}

<div class="world" data-state="home" style="--steps: ${reviewQuestions.length}">
${renderFlightSky()}

${renderEntranceClouds()}

  <main id="round" tabindex="-1">
    ${renderLabelledWord("site.name", {}, { tag: "h1", attributes: ' class="visually-hidden" id="page-heading"' })}
<div class="visually-hidden signal-log" role="log" aria-live="polite"></div>
    <p class="visually-hidden restart-say" role="status"></p>
${renderQuizHomePage(pageAssets.logos)}

    <ol class="questions">${reviewQuestions.map(renderReadingQuestion).join("\n")}
    </ol>

${renderReadingReport()}
  </main>

${renderQuizDialogs()}
</div>

${renderPageFoot(buildStamp, pageAssets.foot)}
${renderNoticeHost(formatWord)}
</body>
</html>
`;
}

export { renderQuizPage };
