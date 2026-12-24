// The search keeps room for its results announcement and the empty shelf.

// the family's empty state, lifted as it is and coloured from the dusk: the empty shelf, and the slowest animal in the
// family hurrying; it stands under the search, beside the sentence that says nothing matches
function renderEmpty(drawing, renderLabelledWord) {
	return `<div class="find-empty" id="find-empty" hidden>
  ${drawing("empty-shelf")}
  <div><button type="button" class="action-button find-clear">${renderLabelledWord("search.emptyClear")}</button></div>
</div>`;
}

// The line of what the search found is empty until the script says it.
function renderSearch({ drawing, renderLabelledWord }) {
	return `<div class="finder" id="finder">
    <form class="find" role="search" action="#register" method="get">
      ${renderLabelledWord("search.label", { tag: "label", attrs: ' for="q"' })}
      <input type="search" id="q" autocomplete="off" spellcheck="false">
      <p class="find-status" aria-live="polite"></p>
    </form>
    ${renderEmpty(drawing, renderLabelledWord)}
  </div>`;
}

export { renderSearch };
