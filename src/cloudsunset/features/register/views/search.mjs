// The search keeps room for its results announcement and the empty shelf.
import {
	FIND_EMPTY_ID,
	FIND_INPUT_ID,
	SEARCH_CONTAINER_ID,
} from "../consts/register-selectors.mjs";

// the family's empty state, lifted as it is and coloured from the dusk: the empty shelf, and the slowest animal in the
// family hurrying; it stands under the search, beside the sentence that says nothing matches
const renderEmpty = (renderDrawing, renderLabelledWord) => {
	return `<div class="find-empty" id="${FIND_EMPTY_ID}" hidden>
  ${renderDrawing("empty-shelf")}
  <div><button type="button" class="action-button find-clear">${renderLabelledWord("search.emptyClear")}</button></div>
</div>`;
};

// The line of what the search found is empty until the script says it.
const renderSearch = ({ renderDrawing, renderLabelledWord }) => {
	return `<div class="finder" id="${SEARCH_CONTAINER_ID}">
    <form class="find" role="search" action="#register" method="get">
      ${renderLabelledWord("search.label", { tag: "label", attrs: ` for="${FIND_INPUT_ID}"` })}
      <input type="search" id="${FIND_INPUT_ID}" autocomplete="off" spellcheck="false">
      <p class="find-status" aria-live="polite"></p>
    </form>
    ${renderEmpty(renderDrawing, renderLabelledWord)}
  </div>`;
};

export { renderSearch };
