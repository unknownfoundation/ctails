// An entry opened by its address stands alone: at the top of its card, its group's name and meaning (copied from the
// group's own head, which the list shows far above) and a way back to the list. The strip is in the page; the script
// fills it, moves it into the card and shows it.
import { SECTION } from "../../../adapters/register-page.mjs";

export let entryContext;

export function writeEntryContext(section) {
	if (entryContext.dataset.group === section.id) return;
	entryContext.querySelector(".entry-context-title").textContent = section
		.querySelector(".sec-head h2")
		.textContent.trim();
	entryContext.querySelector(".entry-context-meaning").textContent = section
		.querySelector(".sec-meaning")
		.textContent.trim();
	entryContext.dataset.group = section.id;
}

export function revealEntryParents(row) {
	for (
		let p = row.parentElement.closest("details");
		p;
		p = p.parentElement.closest("details")
	)
		p.open = true;
}

export function showEntryContext(row) {
	writeEntryContext(row.closest(SECTION));
	row.querySelector(".card").prepend(entryContext);
	entryContext.hidden = false;
}

export function bindEntryContext() {
	entryContext = document.getElementById("entry-context");
	entryContext
		.querySelector(".entry-context-back")
		.addEventListener("click", () => {
			entryContext.hidden = true;
			history.replaceState(null, "", location.pathname + location.search);
			document
				.getElementById(entryContext.dataset.group)
				.scrollIntoView({ block: "start" });
		});
}
