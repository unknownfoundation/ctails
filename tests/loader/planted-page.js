// The planted page's own script, run after the family's loader: it starts the loader on the folder of the parts, draws each part's
// state (its word, its reason, and "try again" where it failed), and answers the test's calls, so the test reads what a visitor
// would see and presses what a visitor would press.
const PARTS_FOLDER = 'parts/';
const loader = window.CTales.parts.start({ base: PARTS_FOLDER });
const scriptRequests = {};

// every script tag the loader puts in, by the file it asks for, whether or not the file exists
new MutationObserver((records) => {
  for (const record of records) {
    for (const node of record.addedNodes) {
      if (node.tagName === 'SCRIPT' && node.src) {
        const file = node.src.split('/').pop();
        scriptRequests[file] = (scriptRequests[file] || 0) + 1;
      }
    }
  }
}).observe(document.head, { childList: true });

const itemOf = (name) => document.querySelector(`[data-part="${name}"]`);

loader.subscribe(({ name, state, reason }) => {
  const item = itemOf(name);
  item.querySelector('.state').textContent = state;
  item.querySelector('.reason').textContent = reason || '';
  item.querySelector('button').hidden = state !== 'failed';
});

for (const button of document.querySelectorAll('[data-part] button')) {
  button.addEventListener('click', () => loader.retry(button.closest('[data-part]').dataset.part));
}

window.askFor = (name) => loader.load(name);
window.requestsOf = (file) => scriptRequests[file] || 0;
window.shownState = (name) => itemOf(name).querySelector('.state').textContent;
window.shownReason = (name) => itemOf(name).querySelector('.reason').textContent;
window.shownRetry = (name) => !itemOf(name).querySelector('button').hidden;
