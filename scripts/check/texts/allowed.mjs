// Expand each allowed separator into its individual page or part locations.
import { existsSync } from "node:fs";
import { ALL_APPS, read, rel, report } from "../lib.mjs";
import { checkFile } from "../built.mjs";

export function allowedRows() {
	const ALLOWED_FILE = checkFile("texts", "allowed.json");
	if (!existsSync(ALLOWED_FILE))
		report(
			"texts",
			[`${rel(ALLOWED_FILE)}: the list of allowed separators is missing`],
			[[0, "lists of allowed separators"]],
		);
	const rows = JSON.parse(read(ALLOWED_FILE));
	const named = (value) => typeof value === "string" && value.trim() !== "";
	if (!Array.isArray(rows))
		report(
			"texts",
			[`${rel(ALLOWED_FILE)}: expected a list of allowed separators`],
			[[0, "allowed rows"]],
		);
	const seen = new Set();
	const invalid = rows.flatMap((row, index) => {
		if (
			row &&
			[row.site, row.text, row.why, row.element].every(named) &&
			/^[a-z][\w-]*(?:\.[\w-]+)?$/.test(row.element) &&
			Array.isArray(row.files) &&
			row.files.length &&
			row.files.every(named) &&
			(row.between === undefined || row.between === "time")
		) {
			const at = `${rel(ALLOWED_FILE)}: row ${index + 1}`;
			const problems = [];
			if (!ALL_APPS.includes(row.site))
				problems.push(`${at}: unknown site ${row.site}`);
			for (const file of row.files) {
				const key = JSON.stringify([
					row.site,
					file,
					row.element,
					row.text,
					row.between,
				]);
				if (seen.has(key))
					problems.push(
						`${at}: duplicate allowed separator at ${file} <${row.element}>`,
					);
				seen.add(key);
			}
			return problems;
		}
		return [
			`${rel(ALLOWED_FILE)}: row ${index + 1} needs a site, files, element, text and reason; between may name time`,
		];
	});
	if (invalid.length) report("texts", invalid, [[rows.length, "allowed rows"]]);
	return rows.flatMap(({ site, files, ...row }) =>
		files.map((file) => ({ ...row, site, file: `dist/${file}` })),
	);
}
