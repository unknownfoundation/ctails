import { ENTRY_CONTEXT_ID } from "../consts/register-selectors.mjs";
// What stands above an entry opened by its address: its group's name and meaning, which the list shows far above it, and
// the way back to the list; empty and hidden until the page's script opens an entry by its address.

function renderEntryContext(renderLabelledWord) {
	return `<aside class="entry-context" id="${ENTRY_CONTEXT_ID}" hidden>
  <p class="entry-context-line"><strong class="entry-context-title"></strong> <span class="entry-context-meaning"></span></p>
  <button type="button" class="action-button quiet-button entry-context-back">${renderLabelledWord("entry.back")}</button>
</aside>`;
}

export { renderEntryContext };
