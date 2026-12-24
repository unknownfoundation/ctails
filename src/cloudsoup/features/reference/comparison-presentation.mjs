import { buildComparisonTable } from "./engine/comparison-table.mjs";
import { buildComparisonView } from "./views/comparison-table.mjs";

export const buildComparisonPresentation = (inputs) => {
	const view = buildComparisonView(inputs);
	return {
		renderComparisonTable: (
			table,
			{ rowPrefix = "", items = null, ...options },
		) =>
			view.renderComparisonTable(table, {
				...options,
				model: buildComparisonTable(table, {
					rowPrefix,
					items,
					reportProblem: inputs.reportProblem,
				}),
			}),
	};
};
