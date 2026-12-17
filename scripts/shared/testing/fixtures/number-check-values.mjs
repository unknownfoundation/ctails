import { runBareNumbers } from "../../../check/bare-numbers/bare-numbers.mjs";
import { buildCheckValues } from "./check-values.mjs";

export const inspectBareNumbers = (files, { args = [] } = {}) => {
	const report = runBareNumbers(buildCheckValues(files, args[0]));
	return { ...report, last: report.lines.at(-1) };
};
