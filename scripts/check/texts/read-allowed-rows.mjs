// Expand each allowed separator into its individual page or part locations.
import { isNonEmptyText } from "./is-non-empty-text.mjs";

const ALLOWED_ELEMENT_SELECTOR = /^[a-z][\w-]*(?:\.[\w-]+)?$/;

export const readAllowedRows = (
	{ file, value: rows, problem },
	{ discoveredProducts, resolveRelativePath },
) => {
	if (problem)
		return {
			findings: [
				`${resolveRelativePath(file)}: the list of allowed separators is missing`,
			],
			reads: [[0, "lists of allowed separators"]],
		};

	if (!Array.isArray(rows))
		return {
			findings: [
				`${resolveRelativePath(file)}: expected a list of allowed separators`,
			],
			reads: [[0, "allowed rows"]],
		};

	const visitedRows = new Set();
	const invalidRows = rows.flatMap((row, index) => {
		if (
			row &&
			[row.site, row.text, row.why, row.element].every(isNonEmptyText) &&
			ALLOWED_ELEMENT_SELECTOR.test(row.element) &&
			Array.isArray(row.files) &&
			row.files.length &&
			row.files.every(isNonEmptyText) &&
			(row.between === undefined || row.between === "time")
		) {
			const at = `${resolveRelativePath(file)}: row ${index + 1}`;
			const problems = [];
			if (!discoveredProducts.includes(row.site))
				problems.push(`${at}: unknown site ${row.site}`);
			for (const rowFile of row.files) {
				const key = JSON.stringify([
					row.site,
					rowFile,
					row.element,
					row.text,
					row.between,
				]);
				if (visitedRows.has(key))
					problems.push(
						`${at}: duplicate allowed separator at ${rowFile} <${row.element}>`,
					);
				visitedRows.add(key);
			}

			return problems;
		}

		return [
			`${resolveRelativePath(file)}: row ${index + 1} needs a site, files, element, text and reason; between may name time`,
		];
	});

	if (invalidRows.length)
		return { findings: invalidRows, reads: [[rows.length, "allowed rows"]] };

	return {
		rows: rows.flatMap(({ site: product, files, ...row }) =>
			files.map((matchedFile) => ({
				...row,
				site: product,
				file: `dist/${matchedFile}`,
			})),
		),
	};
};
