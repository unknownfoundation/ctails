// The page whole: its head (title, description, the icon, the stylesheets, the words and the rules the script reads,
// the scripts), the skip link (the first stop), the family's bar as the page's banner, the sprite, then the world: the sky, the entrance's clouds, the
// screens (the home, the questions, the end) and the dialogs; the foot last.
import { renderNoticeHost } from '../../../../shared/views/windows/notice.mjs';
import { serializeQuizCatalogue } from '../../../../cloudballoon/build/catalogue.mjs';
import { L, T, scriptWords, used } from '../../../../cloudballoon/build/locales.mjs';
import { QUIZ_RULES } from '../../../../cloudballoon/build/quiz-rules.mjs';
import { REVIEW_QUESTIONS } from '../../../../cloudballoon/build/read-catalogue.mjs';
import { QUIZ_VERDICT_GLYPHS } from '../../../../shared/views/controls/verdict-heading.mjs';
import { drawing } from '../../../../cloudballoon/build/drawings.mjs';
import { SHARED_ADDRESS, LOGO_ADDRESS, PRODUCT_ID } from '../../../../cloudballoon/build/paths.mjs';
import { webSearchAnswerWords } from '../../../../../scripts/build/web-search-words.mjs';
import { listAnswerSourceWordKeys } from '../../../../shared/views/sources/source-links.mjs';
import { bar } from '../../../../../scripts/build/bar.mjs';
import { renderSky } from '../../../../cloudballoon/views/flight/sky.mjs';
import { renderPartingClouds } from '../../../../cloudballoon/views/flight/parting-clouds.mjs';
import { home } from '../../../../cloudballoon/views/quiz/home.mjs';
import { renderQuestion } from '../../../../cloudballoon/views/quiz/question.mjs';
import { endReport } from '../../../../cloudballoon/views/quiz/end-report.mjs';
import { dialogs } from '../../../../cloudballoon/views/dialogs.mjs';
import { renderFoot } from '../../../../cloudballoon/views/foot.mjs';

// the one line that runs before the page is drawn: the styles for a page with its script
const EARLY = `document.documentElement.className = 'js';`;
// the words the script writes, in the order its features first write them
const SCRIPT_WORDS = [
  'question.allAnswered', 'question.right', 'question.counter',
  'question.next', 'question.toEnd', 'question.confirmWaiting', 'common.confirm', 'question.pickCount', 'question.factLine', 'choice.answer', 'timer.thirtySecondsLeft',
  'timer.oneMinuteLeft', 'timer.tenSecondsLeft', 'verdict.right', 'verdict.wrong', 'end.right', 'end.review',
  'setup.lengthShort', 'setup.minutes', 'site.name', 'site.quizTitle', 'setup.loading', 'setup.loadingAll', 'notice.questions', 'notice.unavailable', 'notice.lost',
  'timer.clock', 'pick.withStatement', 'pick.sentenceWithStatement',
  'end.noAnswer', ...new Set([...listAnswerSourceWordKeys(), ...webSearchAnswerWords('pick')]),
];

function page(buildStamp) {
  return `<!DOCTYPE html>
<html lang="en" class="no-js" data-product="cloudballoon">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${T('site.name')}</title>
<meta name="description" content="${T('site.description')}">
<meta name="color-scheme" content="light">
<script>${EARLY}</script>
<link rel="icon" href="${LOGO_ADDRESS}">
<link rel="stylesheet" href="${SHARED_ADDRESS}fonts/fonts.css">
<link rel="stylesheet" href="cloudballoon.css">
<script type="application/json" id="script-words">${JSON.stringify(scriptWords(SCRIPT_WORDS)).replaceAll('<', '\\u003c')}</script>
<script type="application/json" id="rules">${JSON.stringify(QUIZ_RULES)}</script>
<script type="application/json" id="catalogue">${serializeQuizCatalogue()}</script>
<script src="sound.js" defer></script>
<script src="balloon.js" defer></script>
</head>
<body class="ft-page">
${L('site.skip', {}, 'a', ' class="skip" href="#round"')}
${bar(PRODUCT_ID, { banner: true, used })}

${drawing('sprite', { choiceSigns: QUIZ_VERDICT_GLYPHS })}

<div class="world" data-state="home" data-steps="${REVIEW_QUESTIONS.length}">
${renderSky()}

${renderPartingClouds()}

  <main id="round" tabindex="-1">
    ${L('site.name', {}, 'h1', ' class="vh" id="page-h"')}
<div class="vh signal-log" role="log" aria-live="polite"></div>
    <p class="vh restart-say" role="status"></p>
${home()}

    <ol class="questions">${REVIEW_QUESTIONS.map(renderQuestion).join('\n')}
    </ol>

${endReport()}
  </main>

${dialogs()}
</div>

${renderFoot(buildStamp)}
${renderNoticeHost(T)}
</body>
</html>
`;
}

export { page };
