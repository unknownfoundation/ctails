// The state an address asks for: ?at=YYYY-MM or ?at=YYYY-MM-DD moves the day (dayOf() also reads ?walk, in the
// entrance), and #<id> opens that entry and the year it may stand in. ?q is the search's, ?dialog=about the dialog's,
// ?peck the heron's.
import { parseDayParameter } from "../../../engine/calendar-parameter.mjs";
import {
	start,
	span,
	PARAM,
	input,
	checkedIndex,
	words,
} from "../../../adapters/register-page.mjs";
import { readFragmentId } from "../../../../shared/addresses/read-fragment-id.mjs";
import {
	entryContext,
	revealEntryParents,
	showEntryContext,
} from "./entry-context.mjs";
import { clearFilter } from "./search.mjs";
import { setOpen } from "./entry-disclosure.mjs";

export const dayOf = (value) => parseDayParameter(value, { start, span });

let at;

// Public fragment aliases resolve to the register entry ID.
export function openFromHash() {
	const asked = readFragmentId(location.hash);
	const el = asked && document.getElementById(words.anchors[asked] ?? asked);
	if (!el?.classList.contains("row")) {
		entryContext.hidden = true;
		return;
	}
	if (el.parentElement.hidden) clearFilter();
	revealEntryParents(el);
	setOpen(el, true, false);
	showEntryContext(el);
	el.scrollIntoView({ block: "start" });
}

export function bindRegisterAddress() {
	// the page opens at the day of the check, or at the day the address asks for
	at = dayOf(new URLSearchParams(location.search).get(PARAM.at));
	input.value = String(at ?? checkedIndex);
	window.addEventListener("hashchange", openFromHash);
}
