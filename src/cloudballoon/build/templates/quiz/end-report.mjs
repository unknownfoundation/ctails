// Both report forms, using the review fixture for visitors without scripts.
import { HOME_ADDRESS } from "../../home-address.mjs";

const renderEndReport = ({
	right,
	missed,
	missedCount,
	total,
	renderMasthead,
	renderLabelledWord,
	renderCountedWord,
}) => `    <section class="screen end" id="end" aria-labelledby="end-h">
      <div class="card card-surface end-card">
        ${renderMasthead()}
        <div class="end-ordinary">
          <h2 class="verdict-h" id="end-h" tabindex="-1">${renderCountedWord("end.right", right, "e-up")} ${renderCountedWord("end.review", missedCount, "e-miss")}</h2>
          ${renderLabelledWord("end.missed", {}, "h3", ' class="sub-h"')}
          <ol class="missed">
            ${missed}
          </ol>
          <div class="question-actions dialog-sheet-foot">
            <div class="dialog-sheet-actions">
              <button type="button" class="action-button quiet-button retry" disabled>${renderLabelledWord("end.retry")}</button>
              <button type="button" class="action-button again" data-page-main disabled>${renderLabelledWord("end.again")}</button>
            </div>
          </div>
        </div>
        <div class="end-summit">
          <h2 class="verdict-h" id="summit-h" tabindex="-1">${renderCountedWord("end.right", total, "e-up")} ${renderLabelledWord("end.none")}</h2>
          <div class="question-actions dialog-sheet-actions">
            <a class="action-button quiet-button other-quizzes" href="${HOME_ADDRESS}"><span>${renderLabelledWord("end.other")}</span></a>
            <button type="button" class="action-button again" data-page-main disabled>${renderLabelledWord("end.again")}</button>
          </div>
        </div>
      </div>
    </section>`;

export { renderEndReport };
