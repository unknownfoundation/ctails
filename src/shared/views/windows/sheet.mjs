// Window content is marked HTML from the calling template. IDs connect it to the native dialog.
import { escapeHtml } from "../../lib/escape.mjs";

function renderSheetAction({
	label,
	action,
	quiet: isQuiet,
	autofocus = false,
	main: isMainAction = false,
}) {
	return `<button class="btn${isQuiet ? " btn-quiet" : ""}" type="button" data-do="${escapeHtml(action)}"${autofocus ? " autofocus" : ""}${isMainAction ? " data-page-main" : ""}><span>${label}</span></button>`;
}

function renderSheet({ id, shape, heading, body, attributes = "" }) {
	const name = escapeHtml(id);
	const title = `<h2 id="${name}-heading" tabindex="-1">${heading}</h2>`;
	return `<dialog class="dialog-sheet dialog-sheet-${shape}" id="${name}" aria-labelledby="${name}-heading"${attributes}>
  ${title}
  ${body}
</dialog>`;
}

function renderSheetActionRow(actions, hasCompactActions) {
	const actionSizing = hasCompactActions ? " dialog-sheet-actions-natural" : "";
	return `<div class="dialog-sheet-actions${actionSizing}">${actions}</div>`;
}

export function renderRuledSheetActions(
	actions,
	{ compactActions: hasCompactActions = false, tag = "div" } = {},
) {
	return `<${tag} class="dialog-sheet-foot">${renderSheetActionRow(actions, hasCompactActions)}</${tag}>`;
}

export function renderReadingSheet({
	id,
	heading,
	close,
	body,
	initiallyOpen: isInitiallyOpen = false,
	ruledActions: hasRuledActions = false,
}) {
	const closeAction = renderSheetAction({
		label: close,
		action: "close",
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
		body: `<div class="dialog-sheet-body">${body}</div>
  ${foot}`,
	});
}

export function renderConfirmationSheet({
	id,
	question,
	consequence,
	safe,
	commit,
	urgent: isUrgent = false,
	compactActions: hasCompactActions = false,
	ruledActions: hasRuledActions = false,
}) {
	const description = escapeHtml(id) + "-consequence";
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
}
