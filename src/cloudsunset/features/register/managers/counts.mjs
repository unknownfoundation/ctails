// Search counts animate only after the register has landed its opening day.
import { readRegisterCounts, readShownRows } from "../adapters/count-index.mjs";
import { paintCount, readCount } from "../views/count-label.mjs";

let live = false;

export function showCountValue(target, value, animate = false) {
	paintCount(target, String(value), animate && live);
}

export function showRegisterCounts(animate = false) {
	const { allSubgroups } = readRegisterCounts();
	for (const subgroup of allSubgroups)
		showCountValue(
			readCount(subgroup),
			readShownRows(subgroup).length,
			animate,
		);
}

export function startLiveCounts() {
	live = true;
}

export function stopLiveCounts() {
	live = false;
}
