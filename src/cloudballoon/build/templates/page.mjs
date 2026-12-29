// The page whole: its head (title, description, the icon, the stylesheets, the words and the rules the script reads,
// the scripts), the family's bar as the page's banner, the sprite, then the world: the sky, the entrance's clouds, the
// screens (the home, the questions, the end) and the dialogs; the foot last.

import { parameters } from "../content/page-settings.mjs";
import {
	BUNDLE_MARK,
	buildBundleFailureListener,
} from "../../../shared/build/bundle-failure-listener.mjs";
import { buildReviewOpening } from "../../../shared/build/review-addresses.mjs";
import { formatScriptJson } from "../../../shared/build/format-script-json.mjs";
import { FAMILY_FONTS_PATH } from "../../../shared/build/places.mjs";
import { renderBar } from "../../../shared/build/render-bar.mjs";
import { listWebSearchAnswerWords } from "../../../shared/build/web-search-words.mjs";
import { listAnswerSourceWordKeys } from "../../../shared/sources/source-policy.mjs";
import { renderNoticeHost } from "../../../shared/windows/render-notice-host.mjs";
import {
	RULES_ID,
	SCRIPT_NOT_READY,
	SCRIPT_WORDS_ID,
	WORLD_CLASS,
} from "../../consts/quiz-page-selectors.mjs";
import {
	PRODUCT_ID,
	QUESTION_SCORE_WORD,
} from "../../consts/quiz-vocabulary.mjs";
import { buildQuizCatalogue } from "../content/catalogue.mjs";
import { renderDrawing } from "../content/drawings.mjs";
import {
	buildScriptWords,
	formatWord,
	renderLabelledWord,
	renderWord,
	used,
} from "../content/locales.mjs";
import { quizRules } from "../content/quiz-rules.mjs";
import { reviewQuestions } from "../content/read-catalogue.mjs";
import {
	LOGO_ADDRESS,
	scriptFile,
	soundFile,
	stylesheetFile,
} from "../paths.mjs";
import {
	renderPageFoot,
	renderQuizDialogs,
	renderQuizHomePage,
	renderReadingQuestion,
	renderReadingReport,
} from "./feature-markup.mjs";
import { renderPartingClouds } from "./flight/parting-clouds.mjs";
import { renderSky } from "./flight/sky.mjs";
import { QUIZ_VERDICT_GLYPHS } from "./quiz/verdict-heading.mjs";

// a page whose script never arrives falls back to the styles of a page without one, so no question or answer stays hidden
const SCRIPT_FAILED = `document.documentElement.className = '${SCRIPT_NOT_READY}'`;

// the one script that runs before the page is drawn: the styles for a page with its script, and the fallback if it fails
const EARLY = `document.documentElement.className = 'script-ready';${buildBundleFailureListener(SCRIPT_FAILED)}`;

// the words the script writes, in the order its features first write them
const scriptWordKeys = [
	"question.allAnswered",
	QUESTION_SCORE_WORD,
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

const renderQuizPage = (buildStamp, logo, navigation) => {
	const opening = buildReviewOpening(navigation.environment ?? {}, parameters);
	const catalogue = buildQuizCatalogue();
	return `<!DOCTYPE html>
<html lang="en" class="${SCRIPT_NOT_READY}" data-product="${PRODUCT_ID}" data-part-list="">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${renderWord("site.name")}</title>
<meta name="description" content="${renderWord("site.description")}">
<meta name="color-scheme" content="light">
<script>${EARLY}${opening}</script>
<link rel="icon" href="${LOGO_ADDRESS}">
<link rel="stylesheet" href="../${FAMILY_FONTS_PATH}">
<link rel="stylesheet" href="${stylesheetFile}">
<script type="application/json" id="${SCRIPT_WORDS_ID}">${formatScriptJson(buildScriptWords(scriptWordKeys))}</script>
<script type="application/json" id="${RULES_ID}">${JSON.stringify(quizRules)}</script>
<script type="application/json" id="${catalogue.id}">${catalogue.text}</script>
<script src="${soundFile}" defer></script>
<script src="${scriptFile}" defer ${BUNDLE_MARK}></script>
</head>
<body class="foot-page">
${renderBar(navigation.bar, {
	recordWord: (key) => {
		used.add(key);
	},
})}

${renderDrawing("sprite", { choiceSigns: QUIZ_VERDICT_GLYPHS })}

<div class="${WORLD_CLASS}" data-state="home" style="--steps: ${reviewQuestions.length}">
${renderSky(renderDrawing)}

${renderPartingClouds(renderDrawing)}

  <main>
    ${renderLabelledWord("site.name", {}, { tag: "h1", attributes: ' class="visually-hidden" id="page-heading"' })}
<div class="visually-hidden signal-log" role="log" aria-live="polite"></div>
    <p class="visually-hidden restart-say" role="status"></p>
${renderQuizHomePage(logo)}

    <ol class="questions">${reviewQuestions.map(renderReadingQuestion).join("\n")}
    </ol>

${renderReadingReport()}
  </main>

${renderQuizDialogs()}
</div>

${renderPageFoot(buildStamp, navigation.foot)}
${renderNoticeHost(formatWord)}
</body>
</html>
`;
};

export { renderQuizPage };
