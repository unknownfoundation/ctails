// The selected day fixes which dated records and counts the register reads.

import { readRegisterCounts } from "../adapters/count-index.mjs";
import { readRegister } from "../adapters/register-page.mjs";
import { projectRegisterDay } from "../engine/project-register-day.mjs";

export function projectDay(index) {
	const { cells, dated, datedRecords, periodPlates } = readRegisterCounts();
	const { checkedIndex, daysWords, ends, groups, periodSoonOn, soonOn, words } =
		readRegister();
	return projectRegisterDay(index, {
		...datedRecords,
		groups,
		checkedIndex,
		words,
		dated,
		cells,
		ends,
		periodPlates,
		soonOn,
		daysWords,
		periodSoonOn,
	});
}
