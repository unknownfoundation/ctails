// Setup, leave, pause and About sheet frames.
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { L } from "../../../pages/locales.mjs";
import { DEFAULT_QUIZ_ROW } from "../../../pages/read-catalogue.mjs";
import { prepareAboutBody } from "../../../pages/about-credits.mjs";
import {
	renderConfirmationSheet,
	renderReadingSheet,
	renderRuledSheetActions,
} from "../../../../shared/windows/sheet.mjs";

function aboutSheet() {
	const body = prepareAboutBody();
	return renderReadingSheet({
		id: "d-about",
		heading: L("about.project"),
		close: L("common.close"),
		body,
		initiallyOpen: true,
		ruledActions: true,
	});
}

function setupActions() {
	return renderRuledSheetActions(
		[
			`<button class="action-button quiet-button" type="button" data-do="back">${L("common.back")}</button>`,
			`<button class="action-button" type="button" data-do="start" data-page-main>${L("setup.start")}</button>`,
		].join(""),
	);
}

const dialogs =
	() => `  <dialog class="dialog-sheet" id="d-set" aria-labelledby="d-set-heading" data-area="${formatHtmlText(DEFAULT_QUIZ_ROW.id)}">
    ${L("setup.title", {}, "h2", ' id="d-set-heading" tabindex="-1"')}
    <div class="set-fields">
      <div class="set-load"><span class="setup-load-space" aria-hidden="true">${L("setup.loading")}</span><span role="status"></span></div>
      <p class="set-what"><span class="qz-icons" aria-hidden="true"></span><b class="set-name" data-field="${formatHtmlText(DEFAULT_QUIZ_ROW.field)}">${formatHtmlText(DEFAULT_QUIZ_ROW.name)}</b></p>
      <fieldset class="setup-length" hidden>${L("setup.length", {}, "legend")}<div class="len-choices"></div></fieldset>
      <fieldset class="setup-length set-time">${L("timer.toAnswer", {}, "legend")}<div class="len-choices time-choices"></div></fieldset>
    </div>
    ${setupActions()}
  </dialog>
  ${renderConfirmationSheet({
		id: "d-leave",
		question: L("leave.title"),
		consequence: L("leave.consequence"),
		urgent: true,
		compactActions: true,
		ruledActions: true,
		safe: { label: L("leave.stay"), action: "stay" },
		commit: { label: L("leave.go"), action: "leave" },
	})}
  <dialog class="dialog-sheet dialog-sheet-confirmation" id="d-away" aria-labelledby="d-away-heading">
    ${L("timer.paused", {}, "h2", ' id="d-away-heading" tabindex="-1"')}
    ${renderRuledSheetActions(`<button class="action-button" type="button" data-do="resume" data-page-main>${L("timer.resume")}</button>`)}
  </dialog>
  ${aboutSheet()}`;

export { dialogs };
