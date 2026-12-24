// Area records supply exactly the parts the product can render.
import {
	readProductRecordValue,
	resolveProductRecordPath,
} from "./source-record.mjs";
import { buildPartOutputPath } from "./places.mjs";
import { listLeftOutIds, formatRecordListLabel } from "./left-out-report.mjs";
import { buildSourceFileReader } from "./source-files.mjs";

// The records file is named by its path in the data folder: the site, then the file inside it. The report names the records the build left out of it.
const listLeftOutAreaIds = (root, { file, list }) => {
	const [, site, ...inside] = file.split("/");

	return listLeftOutIds(
		site,
		formatRecordListLabel(inside.join("/"), list),
		root,
	);
};

export const resolveParts = (root, parts, distributionFolder) => {
	if (!parts?.areaRecords) return parts;

	const { file, list, populated, omit, prefix = "" } = parts.areaRecords;
	const [, product, ...inside] = file.split("/");
	const sources = buildSourceFileReader(root);
	const path = file.startsWith("data/")
		? resolveProductRecordPath(product, inside.join("/"), {
				exists: sources.exists,
			})
		: file;
	const records = readProductRecordValue(sources.read(path, "utf8"), path);
	const rows = list ? records[list] : records;

	if (!Array.isArray(rows))
		throw new Error(`${path}: expected a list of areas`);

	const leftOut = listLeftOutAreaIds(root, parts.areaRecords);
	const areas = rows.filter(
		(row) =>
			row.id !== omit &&
			!leftOut.has(row.id) &&
			(!populated || row[populated].length),
	);
	const files = areas.map(({ id }) => {
		const name = prefix + id;

		return {
			name,
			source: buildPartOutputPath(distributionFolder, parts.out, name),
		};
	});

	return { ...parts, files: [...(parts.files ?? []), ...files] };
};
