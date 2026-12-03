// The page whole: its head (title, description, the icon, the stylesheets, the words and the rules the script reads,
// the scripts), the skip link (the first stop), the family's bar as the page's banner, the sprite, then the world: the sky, the entrance's clouds, the
// screens (the home, the questions, the end) and the dialogs; the foot last.
import {renderRuledSheetActions} from '../../../../family/components/sheet/sheet.mjs';
import { packedAreaIds, fingerprint } from '../../build/catalogue.mjs';
import { L, T, say, scriptWords, used } from '../../build/locales.mjs';
import { RULES } from '../../build/rules.mjs';
import { QUESTIONS, pool, reviewCases } from '../../build/content.mjs';
import { REVIEW } from '../../build/config.mjs';
import { QUIZ_VERDICT_GLYPHS } from '../../../../family/components/choice/verdict-heading.mjs';
import { drawing } from '../../build/drawings.mjs';
import { FAMILY, LOGO, PAGE } from '../../build/paths.mjs';
import { askAiAnswerWords } from '../../../../family/components/source-links/follow-up-search.mjs';
import { answerSourceWords } from '../../../../family/components/source-links/source-links.mjs';
import { bar } from '../../../../../scripts/build/bar.mjs';
import { sky } from '../sky/sky.mjs';
import { partingClouds } from '../parting-clouds/parting-clouds.mjs';
import { home } from '../home/home.mjs';
import { question } from '../question/question.mjs';
import { endReport } from '../end-report/end-report.mjs';
import { dialogs } from '../dialogs/dialogs.mjs';
import { foot } from '../foot/foot.mjs';

// the one line that runs before the page is drawn: the styles for a page with its script
const EARLY = `document.documentElement.className = 'js';`;
// the words the script writes, in the order its features first write them
const SCRIPT_WORDS = [
  'question.allAnswered', 'question.right', 'question.counter',
  'question.next', 'question.toEnd', 'question.confirmWaiting', 'common.confirm', 'question.pickCount', 'question.factLine', 'choice.answer', 'timer.thirtySecondsLeft',
  'timer.oneMinuteLeft', 'timer.tenSecondsLeft', 'verdict.right', 'verdict.wrong', 'end.right', 'end.review',
  'setup.lengthShort', 'setup.minutes', 'site.name', 'site.quizTitle', 'setup.loading', 'setup.loadingAll', 'setup.failed', 'setup.failedCatalogue', 'setup.retry',
  'timer.clock', 'pick.withStatement', 'pick.sentenceWithStatement',
  'end.noAnswer', ...new Set([...answerSourceWords(), ...askAiAnswerWords()]),
];

function page(buildStamp) {
  const areaIds = packedAreaIds();
  return `<!DOCTYPE html>
<html lang="en" class="no-js" data-product="cloudballoon">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${T('site.name')}</title>
<meta name="description" content="${T('site.description')}">
<meta name="color-scheme" content="light">
<script>${EARLY}</script>
<link rel="icon" href="${LOGO}">
<link rel="stylesheet" href="${FAMILY}fonts/fonts.css">
<link rel="stylesheet" href="cloudballoon.css">
<script type="application/json" id="script-words">${JSON.stringify(scriptWords(SCRIPT_WORDS)).replaceAll('<', '\\u003c')}</script>
<script type="application/json" id="rules">${JSON.stringify(RULES)}</script>
<script type="application/json" id="catalogue">${JSON.stringify({ areaIds, fingerprint, rows: pool.rows, reviewCases, review: { length: REVIEW.length, misses: REVIEW.misses } }).replaceAll('<', '\\u003c')}</script>
<script src="sound.js" defer></script>
<script src="balloon.js" defer></script>
</head>
<body class="ft-page">
${L('site.skip', {}, 'a', ' class="skip" href="#round"')}
${bar(PAGE, { banner: true, used })}

${drawing('sprite', { choiceSigns: QUIZ_VERDICT_GLYPHS })}

<div class="world" data-state="home" data-steps="${QUESTIONS.length}">
${sky()}

${partingClouds()}

  <main id="round" tabindex="-1">
    ${L('site.name', {}, 'h1', ' class="vh" id="page-h"')}
    <div class="storage-unavailable" hidden>${L('notice.unavailable', { product: say('site.name') }, 'p', ' role="status" data-label-fill="{&quot;product&quot;:{&quot;label&quot;:&quot;site.name&quot;}}"')}
    <button type="button" class="btn btn-quiet">${L('notice.ok')}</button></div>
    <dialog hidden class="notice family-sheet family-sheet-confirmation" aria-labelledby="lost-heading">
      ${L('notice.lost',{},'h2',' id="lost-heading" tabindex="-1"')}
      ${renderRuledSheetActions('<button type="button" class="btn" data-family-main autofocus>'+L('notice.ok')+'</button>')}
    </dialog>

<div class="vh signal-log" role="log" aria-live="polite"></div>
    <p class="vh restart-say" role="status"></p>
${home()}

    <ol class="questions">${QUESTIONS.map(question).join('\n')}
    </ol>

${endReport()}
  </main>

${dialogs()}
</div>

${foot(buildStamp)}
</body>
</html>
`;
}

export { page };
