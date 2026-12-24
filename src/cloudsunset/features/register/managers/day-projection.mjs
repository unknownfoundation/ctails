// The selected day fixes which dated records and counts the register reads.

import { readRegisterCounts } from "../adapters/count-index.mjs";
import { readRegister } from "../adapters/register-page.mjs";
import { buildRegisterDayProjection } from "../engine/build-register-day-projection.mjs";

export function buildDayProjection(index) {
	const { cells, dated, datedRecords, periodPlates } = readRegisterCounts();
	const {
		checkedIndex,
		formatDaysLeft,
		ends,
		groups,
		resolvePeriodUrgency,
		resolveDayUrgency,
		words,
	} = readRegister();
	return buildRegisterDayProjection(index, {
		...datedRecords,
		groups,
		checkedIndex,
		words,
		dated,
		cells,
		ends,
		periodPlates,
		resolveDayUrgency,
		formatDaysLeft,
		resolvePeriodUrgency,
	});
}
