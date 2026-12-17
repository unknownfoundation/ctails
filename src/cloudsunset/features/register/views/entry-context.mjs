// What stands above an entry opened by its address: its group's name and meaning, which the list shows far above it, and
// the way back to the list; empty and hidden until the page's script opens an entry by its address.
import { renderLabelledWord } from "../../../pages/locales.mjs";

function renderEntryContext() {
	return `<aside class="entry-context" id="entry-context" hidden>
  <p class="entry-context-line"><strong class="entry-context-title"></strong> <span class="entry-context-meaning"></span></p>
  <button type="button" class="action-button quiet-button entry-context-back">${renderLabelledWord("entry.back")}</button>
</aside>`;
}

export { renderEntryContext };
