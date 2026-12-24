// Setup, leave, pause and About sheet frames.
import { PAGE_MAIN_ATTRIBUTE } from "../../../../shared/consts/focus.mjs";
import { SHEET_ACTION_ATTRIBUTE } from "../../../../shared/consts/window-state.mjs";
import {
	SETUP_DIALOG_ID,
	LEAVE_DIALOG_ID,
	AWAY_DIALOG_ID,
	ABOUT_DIALOG_ID,
	BACK_ACTION,
	START_ACTION,
	RESUME_ACTION,
	STAY_ACTION,
	LEAVE_ACTION,
} from "../../../features/quiz/quiz.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import {
	renderConfirmationSheet,
	renderReadingSheet,
	renderRuledSheetActions,
} from "../../../../shared/windows/sheet.mjs";

const renderAboutSheet = (renderLabelledWord, renderQuizAboutBody) => {
	const body = renderQuizAboutBody();
	return renderReadingSheet({
		id: ABOUT_DIALOG_ID,
		heading: renderLabelledWord("about.project"),
		close: renderLabelledWord("common.close"),
		body,
		initiallyOpen: true,
		ruledActions: true,
	});
};

const renderSetupActions = (renderLabelledWord) => {
	return renderRuledSheetActions(
		[
			`<button class="action-button quiet-button" type="button" ${SHEET_ACTION_ATTRIBUTE}="${BACK_ACTION}">${renderLabelledWord("common.back")}</button>`,
			`<button class="action-button" type="button" ${SHEET_ACTION_ATTRIBUTE}="${START_ACTION}" ${PAGE_MAIN_ATTRIBUTE}>${renderLabelledWord("setup.start")}</button>`,
		].join(""),
	);
};

const renderDialogs = ({
	defaultRow,
	renderLabelledWord,
	renderQuizAboutBody,
}) => `  <dialog class="dialog-sheet" id="${SETUP_DIALOG_ID}" aria-labelledby="${SETUP_DIALOG_ID}-heading" data-area="${formatHtmlText(defaultRow.id)}">
    ${renderLabelledWord("setup.title", {}, { tag: "h2", attributes: ` id="${SETUP_DIALOG_ID}-heading" tabindex="-1"` })}
    <div class="set-fields">
      <div class="set-load"><span class="setup-load-space" aria-hidden="true">${renderLabelledWord("setup.loading")}</span><span role="status"></span></div>
      <p class="set-what"><span class="quiz-icons" aria-hidden="true"></span><b class="set-name" data-field="${formatHtmlText(defaultRow.field)}">${formatHtmlText(defaultRow.name)}</b></p>
      <fieldset class="setup-length" hidden>${renderLabelledWord("setup.length", {}, { tag: "legend" })}<div class="length-choices"></div></fieldset>
      <fieldset class="setup-length set-time">${renderLabelledWord("timer.toAnswer", {}, { tag: "legend" })}<div class="length-choices time-choices"></div></fieldset>
    </div>
    ${renderSetupActions(renderLabelledWord)}
  </dialog>
  ${renderConfirmationSheet({
		id: LEAVE_DIALOG_ID,
		question: renderLabelledWord("leave.title"),
		consequence: renderLabelledWord("leave.consequence"),
		urgent: true,
		compactActions: true,
		ruledActions: true,
		safe: { label: renderLabelledWord("leave.stay"), action: STAY_ACTION },
		commit: { label: renderLabelledWord("leave.go"), action: LEAVE_ACTION },
	})}
  <dialog class="dialog-sheet dialog-sheet-confirmation" id="${AWAY_DIALOG_ID}" aria-labelledby="${AWAY_DIALOG_ID}-heading">
    ${renderLabelledWord("timer.paused", {}, { tag: "h2", attributes: ` id="${AWAY_DIALOG_ID}-heading" tabindex="-1"` })}
    ${renderRuledSheetActions(`<button class="action-button" type="button" ${SHEET_ACTION_ATTRIBUTE}="${RESUME_ACTION}" ${PAGE_MAIN_ATTRIBUTE}>${renderLabelledWord("timer.resume")}</button>`)}
  </dialog>
  ${renderAboutSheet(renderLabelledWord, renderQuizAboutBody)}`;

export { renderDialogs };
