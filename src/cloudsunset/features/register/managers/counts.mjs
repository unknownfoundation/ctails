// Search counts animate only after the register has landed its opening day.
import {
	readCount,
	readRegisterCounts,
	readShownRows,
} from "../adapters/count-index.mjs";
import { paintCount } from "../views/count-label.mjs";

let live = false;

export const showCountValue = (target, value, animate = false) => {
	paintCount(target, String(value), animate && live);
};

export const showRegisterCounts = (animate = false) => {
	const { allEntryGroups } = readRegisterCounts();
	for (const entryGroup of allEntryGroups)
		showCountValue(
			readCount(entryGroup),
			readShownRows(entryGroup).length,
			animate,
		);
};

export const startLiveCounts = () => {
	live = true;
};
