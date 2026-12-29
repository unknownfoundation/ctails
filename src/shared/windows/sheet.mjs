// Window content is marked HTML from the calling template. IDs connect it to the native dialog.

import { PAGE_MAIN_ATTRIBUTE } from "../consts/focus.mjs";
import {
	SHEET_ACTION_ATTRIBUTE,
	SHEET_CLOSE_ACTION,
} from "../consts/window-state.mjs";
import { formatHtmlText } from "../markup/escape.mjs";

const renderSheetAction = ({
	label,
	action,
	quiet: isQuiet,
	autofocus = false,
	main: isMainAction = false,
}) => {
	return `<button class="action-button${isQuiet ? " quiet-button" : ""}" type="button" ${SHEET_ACTION_ATTRIBUTE}="${formatHtmlText(action)}"${autofocus ? " autofocus" : ""}${isMainAction ? ` ${PAGE_MAIN_ATTRIBUTE}` : ""}><span>${label}</span></button>`;
};

const renderSheet = ({ id, shape, heading, body, attributes = "" }) => {
	const name = formatHtmlText(id);
	const title = `<h2 id="${name}-heading" tabindex="-1">${heading}</h2>`;

	return `<dialog class="dialog-sheet dialog-sheet-${shape}" id="${name}" aria-labelledby="${name}-heading"${attributes}>
  ${title}
  ${body}
</dialog>`;
};

const renderSheetActionRow = (actions, hasCompactActions) => {
	const actionSizing = hasCompactActions ? " dialog-sheet-actions-natural" : "";

	return `<div class="dialog-sheet-actions${actionSizing}">${actions}</div>`;
};

export const renderRuledSheetActions = (
	actions,
	{ compactActions: hasCompactActions = false, tag = "div" } = {},
) => {
	return `<${tag} class="dialog-sheet-foot">${renderSheetActionRow(actions, hasCompactActions)}</${tag}>`;
};

const renderReadingBody = (body) =>
	`<div class="dialog-sheet-body">${body}</div>`;

export const renderReadingSheet = ({
	id,
	heading,
	close,
	body,
	initiallyOpen: isInitiallyOpen = false,
	ruledActions: hasRuledActions = false,
}) => {
	const closeAction = renderSheetAction({
		label: close,
		action: SHEET_CLOSE_ACTION,
		quiet: true,
		main: true,
	});
	const foot = hasRuledActions
		? renderRuledSheetActions(closeAction, { tag: "footer" })
		: `<footer class="dialog-sheet-actions dialog-sheet-foot">${closeAction}</footer>`;

	return renderSheet({
		id,
		heading,
		shape: "reading",
		attributes: isInitiallyOpen ? " open" : "",
		body: `${renderReadingBody(body)}
  ${foot}`,
	});
};

export const renderConfirmationSheet = ({
	id,
	question,
	consequence,
	safe,
	commit,
	urgent: isUrgent = false,
	compactActions: hasCompactActions = false,
	ruledActions: hasRuledActions = false,
}) => {
	const description = `${formatHtmlText(id)}-consequence`;
	const actions =
		renderSheetAction({ ...safe, quiet: true, autofocus: true, main: true }) +
		renderSheetAction({ ...commit, quiet: false });
	const foot = hasRuledActions
		? renderRuledSheetActions(actions, { compactActions: hasCompactActions })
		: renderSheetActionRow(actions, hasCompactActions);

	return renderSheet({
		id,
		shape: "confirmation",
		heading: question,
		attributes: ` aria-describedby="${description}"${isUrgent ? ' role="alertdialog"' : ""}`,
		body: `<p id="${description}">${consequence}</p>
  ${foot}`,
	});
};
