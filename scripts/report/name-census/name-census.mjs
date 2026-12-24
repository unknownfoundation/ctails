// Report owned source names and candidate naming conflicts for review.
// Usage: [--root=<folder>]
import { join } from "node:path";
import { calculateTextOrder } from "../../shared/repository/calculate-text-order.mjs";
import { formatTsv } from "../../shared/repository/format-tsv.mjs";
import { writeOutputLine } from "../../shared/repository/output-lines.mjs";
import { readSourceInventory } from "../../shared/repository/read-source-inventory.mjs";
import {
	readNameFindings,
	readNameRules,
} from "../../shared/repository/read-name-findings.mjs";
import { readSourceNames } from "../../shared/repository/read-source-names.mjs";

const COLUMNS = ["site", "kind", "name", "path", "line", "role", "detail"];

export const buildNameCensus = (
	files,
	{ names, glossary, storageRegistry },
) => {
	const inventory = readSourceNames(
		files.toSorted((left, right) => calculateTextOrder(left.path, right.path)),
		storageRegistry,
	);
	const findings = readNameFindings(inventory, readNameRules(names, glossary));
	const rows = [
		...new Map(
			[...inventory, ...findings].map((row) => [JSON.stringify(row), row]),
		).values(),
	];
	const counts = new Map();
	for (const row of rows) {
		const key = `${row.site}\t${row.kind}`;
		counts.set(key, (counts.get(key) ?? 0) + 1);
	}
	const values = rows.map((row) => COLUMNS.map((column) => row[column]));
	for (const [key, count] of counts) {
		const [site, kind] = key.split("\t");
		values.push([site, "count", kind, "", "", "", count]);
	}
	return formatTsv(
		COLUMNS,
		values.sort((left, right) =>
			calculateTextOrder(left.join("\t"), right.join("\t")),
		),
	);
};

if (import.meta.main) {
	const { context, files } = readSourceInventory(process.argv.slice(2));
	const { root, readFileText, layout } = context;
	writeOutputLine(
		buildNameCensus(files, {
			names: readFileText(join(root, "docs/development/names.md")),
			glossary: readFileText(join(root, "docs/development/glossary.md")),
			storageRegistry: layout.storageKeys,
		}),
	);
}
