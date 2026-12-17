// Both report forms, using the review fixture for visitors without scripts.
import { renderSourceLinks } from "../../../../shared/sources/source-links.mjs";
import { L, say, counted } from "../../../pages/locales.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import {
	REVIEW_QUESTIONS,
	READING_REPORT,
	READING_MISSED_COUNT,
	SERVICES_BY_CARD_KEY,
} from "../../../pages/read-catalogue.mjs";
import { reportView } from "../report-view.mjs";
import { HOME_ADDRESS } from "../../../pages/paths.mjs";
import { renderSmallMasthead } from "../../flight/views/masthead.mjs";

const ordinary = {
	...READING_REPORT,
	...reportView({
		result: READING_REPORT,
		questions: REVIEW_QUESTIONS,
		services: SERVICES_BY_CARD_KEY,
		say,
		render: renderSourceLinks,
		escape: formatHtmlText,
	}),
};
const endReport =
	() => `    <section class="screen end" id="end" aria-labelledby="end-h">
      <div class="card card-surface end-card">
        ${renderSmallMasthead()}
        <div class="end-ordinary">
          <h2 class="verdict-h" id="end-h" tabindex="-1">${counted("end.right", ordinary.right, "e-up")} ${counted("end.review", READING_MISSED_COUNT, "e-miss")}</h2>
          ${L("end.missed", {}, "h3", ' class="sub-h"')}
          <ol class="missed">
            ${ordinary.missed}
          </ol>
          <div class="question-actions dialog-sheet-foot">
            <div class="dialog-sheet-actions">
              <button type="button" class="action-button quiet-button retry" disabled>${L("end.retry")}</button>
              <button type="button" class="action-button again" data-page-main disabled>${L("end.again")}</button>
            </div>
          </div>
        </div>
        <div class="end-summit">
          <h2 class="verdict-h" id="summit-h" tabindex="-1">${counted("end.right", REVIEW_QUESTIONS.length, "e-up")} ${L("end.none")}</h2>
          <div class="question-actions dialog-sheet-actions">
            <a class="action-button quiet-button other-quizzes" href="${HOME_ADDRESS}"><span>${L("end.other")}</span></a>
            <button type="button" class="action-button again" data-page-main disabled>${L("end.again")}</button>
          </div>
        </div>
      </div>
    </section>`;

export { endReport };
