// The page and the design sheet share the plate and its controls.
import { formatHtmlText } from "../markup/escape.mjs";

const renderNoticeButton = (key, word, extra = "") => {
	return `<button class="action-button quiet-button notice-action" type="button" ${extra}><span data-label="${key}">${formatHtmlText(word(key))}</span></button>`;
};

const renderNoticeClose = (word) => {
	return `<div class="notice-close-slot"><button class="notice-close" type="button" aria-label="${formatHtmlText(word("common.close"))}" data-label-aria="common.close">
    <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg>
  </button></div>`;
};

// The site supplies raw locale text. The family escapes it for the text and attribute it writes.
export const renderNoticeHost = (word) => {
	return `<div id="page-notices">
  <div class="visually-hidden" role="alert" aria-atomic="true"></div>
  <div class="visually-hidden" role="status" aria-atomic="true"></div>
  <div class="page-notice" popover="manual" aria-labelledby="notice-message">
    <p class="notice-words" id="notice-message"></p>
    ${renderNoticeButton("notice.retry", word, "data-notice-retry")}
    ${renderNoticeClose(word)}
    ${renderNoticeButton("notice.ok", word, "data-notice-acknowledge")}
  </div>
</div>`;
};
