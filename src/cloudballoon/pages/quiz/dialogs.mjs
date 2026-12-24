// Setup, leave, pause and About sheet frames.
import { formatHtmlText } from "../../../shared/markup/escape.mjs";
import {
	renderConfirmationSheet,
	renderReadingSheet,
	renderRuledSheetActions,
} from "../../../shared/windows/sheet.mjs";

function renderAboutSheet(renderLabelledWord, renderQuizAboutBody) {
	const body = renderQuizAboutBody();
	return renderReadingSheet({
		id: "d-about",
		heading: renderLabelledWord("about.project"),
		close: renderLabelledWord("common.close"),
		body,
		initiallyOpen: true,
		ruledActions: true,
	});
}

function renderSetupActions(renderLabelledWord) {
	return renderRuledSheetActions(
		[
			`<button class="action-button quiet-button" type="button" data-do="back">${renderLabelledWord("common.back")}</button>`,
			`<button class="action-button" type="button" data-do="start" data-page-main>${renderLabelledWord("setup.start")}</button>`,
		].join(""),
	);
}

const renderDialogs = ({
	defaultRow,
	renderLabelledWord,
	renderQuizAboutBody,
}) => `  <dialog class="dialog-sheet" id="d-set" aria-labelledby="d-set-heading" data-area="${formatHtmlText(defaultRow.id)}">
    ${renderLabelledWord("setup.title", {}, "h2", ' id="d-set-heading" tabindex="-1"')}
    <div class="set-fields">
      <div class="set-load"><span class="setup-load-space" aria-hidden="true">${renderLabelledWord("setup.loading")}</span><span role="status"></span></div>
      <p class="set-what"><span class="qz-icons" aria-hidden="true"></span><b class="set-name" data-field="${formatHtmlText(defaultRow.field)}">${formatHtmlText(defaultRow.name)}</b></p>
      <fieldset class="setup-length" hidden>${renderLabelledWord("setup.length", {}, "legend")}<div class="len-choices"></div></fieldset>
      <fieldset class="setup-length set-time">${renderLabelledWord("timer.toAnswer", {}, "legend")}<div class="len-choices time-choices"></div></fieldset>
    </div>
    ${renderSetupActions(renderLabelledWord)}
  </dialog>
  ${renderConfirmationSheet({
		id: "d-leave",
		question: renderLabelledWord("leave.title"),
		consequence: renderLabelledWord("leave.consequence"),
		urgent: true,
		compactActions: true,
		ruledActions: true,
		safe: { label: renderLabelledWord("leave.stay"), action: "stay" },
		commit: { label: renderLabelledWord("leave.go"), action: "leave" },
	})}
  <dialog class="dialog-sheet dialog-sheet-confirmation" id="d-away" aria-labelledby="d-away-heading">
    ${renderLabelledWord("timer.paused", {}, "h2", ' id="d-away-heading" tabindex="-1"')}
    ${renderRuledSheetActions(`<button class="action-button" type="button" data-do="resume" data-page-main>${renderLabelledWord("timer.resume")}</button>`)}
  </dialog>
  ${renderAboutSheet(renderLabelledWord, renderQuizAboutBody)}`;

export { renderDialogs };
