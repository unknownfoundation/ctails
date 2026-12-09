// The page and the design sheet share the plate and its controls.
function noticeButton(key, word, extra = '') {
  return `<button class="btn btn-quiet notice-action" type="button" ${extra}><span data-label="${key}">${word(key)}</span></button>`;
}

function noticeClose(word) {
  return `<div class="notice-close-slot"><button class="notice-close" type="button" aria-label="${word('common.close')}" data-label-aria="common.close">
    <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg>
  </button></div>`;
}

export function renderNoticeHost(word) {
  return `<div id="family-notices">
  <div class="vh" role="alert" aria-atomic="true"></div>
  <div class="vh" role="status" aria-atomic="true"></div>
  <div class="family-notice" popover="manual" aria-labelledby="notice-message">
    <p class="notice-words" id="notice-message"></p>
    ${noticeButton('notice.retry', word, 'data-notice-retry')}
    ${noticeClose(word)}
    ${noticeButton('notice.ok', word, 'data-notice-acknowledge')}
  </div>
</div>`;
}

