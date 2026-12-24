// Area records supply exactly the parts the product can render.
import { join } from "node:path";
import { listLeftOutIds } from "./select-held-records.mjs";
import { buildSourceFileReader } from "./source-files.mjs";

// The records file is named by its path in the data folder: the site, then the file inside it. The report names the records the build left out of it.
const listLeftOutAreaIds = (root, { file, list }) => {
	const [, site, ...inside] = file.split("/");

	return listLeftOutIds(
		site,
		`${inside.join("/")}${list ? `.${list}` : ""}`,
		root,
	);
};

export const resolveParts = (root, parts, distributionFolder) => {
	if (!parts?.areaRecords) return parts;

	const { file, list, populated, omit, prefix = "" } = parts.areaRecords;
	const path = file;
	const records = JSON.parse(buildSourceFileReader(root).read(path, "utf8"));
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

		return { name, source: join(distributionFolder, parts.out, `${name}.js`) };
	});

	return { ...parts, files: [...(parts.files ?? []), ...files] };
};
