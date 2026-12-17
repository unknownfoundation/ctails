// Search counts rise when a match changes. A day change publishes all its numbers before the sun travels.
import { play, ROWS_SHOWN } from "../../../adapters/register-page.mjs";
import { allSubs } from "./count-index.mjs";

let live = false;

export function setCount(el, value, animate = false) {
	if (!el) return;
	const text = String(value);
	if (el.textContent === text) return;
	el.textContent = text;
	if (animate && live) play(el, "is-recount");
	else el.classList.remove("is-recount");
}

const shown = (scope) => scope.querySelectorAll(ROWS_SHOWN).length;

export function recount(animate = false) {
	for (const sub of allSubs)
		setCount(sub.querySelector(".sub-n"), shown(sub), animate);
}

export function markCountsLive() {
	live = true;
}
