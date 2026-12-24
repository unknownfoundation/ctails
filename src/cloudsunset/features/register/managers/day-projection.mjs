// The selected day fixes which dated records and counts the register reads.

import { readRegisterCounts } from "../adapters/count-index.mjs";
import { readRegister } from "../adapters/register-page.mjs";
import { buildRegisterDayProjection } from "../engine/build-register-day-projection.mjs";

export function buildDayProjection(index) {
	const { cells, dated, datedRecords, periodPlates } = readRegisterCounts();
	const {
		checkedDayIndex,
		formatDaysLeft,
		ends,
		groups,
		resolvePeriodUrgency,
		resolveDayUrgency,
		registerPayload,
	} = readRegister();
	return buildRegisterDayProjection(index, {
		...datedRecords,
		groups,
		checkedDayIndex,
		registerPayload,
		dated,
		cells,
		ends,
		periodPlates,
		resolveDayUrgency,
		formatDaysLeft,
		resolvePeriodUrgency,
	});
}
