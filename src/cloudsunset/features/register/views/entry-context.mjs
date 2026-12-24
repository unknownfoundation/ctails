// What stands above an entry opened by its address: its group's name and meaning, which the list shows far above it, and
// the way back to the list; empty and hidden until the page's script opens an entry by its address.
import { ENTRY_CONTEXT_ID } from "../consts/register-selectors.mjs";

const renderEntryContext = (renderLabelledWord) => {
	return `<aside class="entry-context" id="${ENTRY_CONTEXT_ID}" hidden>
  <p class="entry-context-line"><strong class="entry-context-title"></strong> <span class="entry-context-meaning"></span></p>
  <button type="button" class="action-button quiet-button entry-context-back">${renderLabelledWord("entry.back")}</button>
</aside>`;
};

export { renderEntryContext };

// The addressed entry carries its group's head and meaning into its card.
export const paintEntryContext = (target, { group, title, meaning }) => {
	target.querySelector(".entry-context-title").textContent = title;
	target.querySelector(".entry-context-meaning").textContent = meaning;
	target.dataset.group = group;
};

export const paintEntryParentsOpen = (row) => {
	for (
		let parent = row.parentElement.closest("details");
		parent;
		parent = parent.parentElement.closest("details")
	)
		parent.open = true;
};

export const paintEntryContextPlacement = (target, row) => {
	row.querySelector(".card").prepend(target);
	target.hidden = false;
};

export const paintEntryContextHidden = (target) => {
	target.hidden = true;
};
