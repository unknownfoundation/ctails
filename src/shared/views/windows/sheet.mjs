// Window content is marked HTML from the calling template. IDs connect it to the native dialog.
import { escapeHtml } from '../../../../scripts/build/escape.mjs';

function sheetAction({ label, action, quiet, autofocus = false, main = false }) {
  return `<button class="btn${quiet ? ' btn-quiet' : ''}" type="button" data-do="${escapeHtml(action)}"${autofocus ? ' autofocus' : ''}${main ? ' data-family-main' : ''}><span>${label}</span></button>`;
}

function renderSheet({ id, shape, heading, body, attributes = '' }) {
  const name = escapeHtml(id);
  const title = `<h2 id="${name}-heading" tabindex="-1">${heading}</h2>`;
  return `<dialog class="family-sheet family-sheet-${shape}" id="${name}" aria-labelledby="${name}-heading"${attributes}>
  ${title}
  ${body}
</dialog>`;
}

function sheetActionRow(actions, compactActions) {
  const actionSizing = compactActions ? ' family-sheet-actions-natural' : '';
  return `<div class="family-sheet-actions${actionSizing}">${actions}</div>`;
}

export function renderRuledSheetActions(actions, { compactActions = false, tag = 'div' } = {}) {
  return `<${tag} class="family-sheet-foot">${sheetActionRow(actions, compactActions)}</${tag}>`;
}

export function renderReadingSheet({ id, heading, close, body, initiallyOpen = false, ruledActions = false }) {
  const closeAction = sheetAction({ label: close, action: 'close', quiet: true, main: true });
  const foot = ruledActions ? renderRuledSheetActions(closeAction, { tag: 'footer' }) :
    `<footer class="family-sheet-actions family-sheet-foot">${closeAction}</footer>`;
  return renderSheet({ id, heading, shape: 'reading', attributes: initiallyOpen ? ' open' : '',
    body: `<div class="family-sheet-body">${body}</div>
  ${foot}` });
}

export function renderConfirmationSheet({ id, question, consequence, safe, commit, urgent = false, compactActions = false, ruledActions = false }) {
  const description = escapeHtml(id) + '-consequence';
  const actions = sheetAction({ ...safe, quiet: true, autofocus: true, main: true }) + sheetAction({ ...commit, quiet: false });
  const foot = ruledActions ? renderRuledSheetActions(actions, { compactActions }) : sheetActionRow(actions, compactActions);
  return renderSheet({ id, shape: 'confirmation', heading: question,
    attributes: ` aria-describedby="${description}"${urgent ? ' role="alertdialog"' : ''}`,
    body: `<p id="${description}">${consequence}</p>
  ${foot}` });
}
