// Search counts animate only after the register has landed its opening day.
import { readRegisterCounts, readShownRows } from "../adapters/count-index.mjs";
import { paintCount, readCount } from "../views/count-label.mjs";

let live = false;

export function setCount(target, value, animate = false) {
	paintCount(target, String(value), animate && live);
}

export function recount(animate = false) {
	const { allSubs } = readRegisterCounts();
	for (const sub of allSubs)
		setCount(readCount(sub), readShownRows(sub).length, animate);
}

export function markCountsLive() {
	live = true;
}

export function holdOpeningCounts() {
	live = false;
}
