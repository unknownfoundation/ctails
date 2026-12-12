// The search: a simple filter on the names, as one types (or by ?q=, which start.js reads); nothing left shows the
// empty shelf.
import { goneBy } from "./count-index.mjs";
import {
	rows,
	ROWS_SHOWN,
	root,
	fillWord,
	words,
} from "../../chronology/core.mjs";
import { recount } from "./counts.mjs";

export let finder;

let find;

export let q;

let status;

let empty;

let holders;

let years;

function matchSearch(raw, records) {
	const query = raw.trim().toLowerCase();
	const matches = records.map((name) => !query || name.includes(query));
	return { query, matches, count: matches.filter(Boolean).length };
}

export function filter(raw, animate = true) {
	const {
		query: t,
		matches,
		count: found,
	} = matchSearch(
		raw,
		rows.map((row) => row.dataset.name),
	);
	rows.forEach((row, index) => {
		row.parentElement.hidden = !matches[index];
	});
	for (const h of holders)
		h.toggleAttribute(
			"data-nofind",
			Boolean(t) && !h.querySelector(ROWS_SHOWN),
		);
	// a folded year with a hit opens while the search lasts, and folds again after it
	for (const y of years) {
		if (t && !y.open && y.querySelector(ROWS_SHOWN)) {
			y.open = true;
			y.dataset.findOpened = "";
		} else if (!t && "findOpened" in y.dataset) {
			y.open = false;
			delete y.dataset.findOpened;
		}
	}
	root.classList.toggle("is-finding", Boolean(t));
	// the status line is always there (its height kept); it says the count in words, or the sentence
	status.textContent = !t
		? ""
		: found
			? fillWord(found === 1 ? words.foundOne : words.foundMany, { n: found })
			: fillWord(words.none, { q: raw.trim() });
	empty.hidden = !t || found > 0;
	recount(animate);
}

export function clearFilter() {
	q.value = "";
	filter("");
}

export function bindRegisterSearch() {
	finder = document.getElementById("finder");
	find = document.querySelector(".find");
	q = document.getElementById("q");
	status = find.querySelector(".find-status");
	empty = document.getElementById("find-empty");
	holders = [...document.querySelectorAll("main .sub, main .sec, .gone-by")];
	years = [...document.querySelectorAll("details.year"), goneBy];
	find.addEventListener("submit", (event) => event.preventDefault());
	q.addEventListener("input", () => filter(q.value));
	empty.querySelector(".find-clear").addEventListener("click", () => {
		clearFilter();
		q.focus();
	});
}
