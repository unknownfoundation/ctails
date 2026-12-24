// Area records supply exactly the parts the product can render.
import { join } from "node:path";
import { buildSourceFileReader } from "./source-files.mjs";

export const resolveParts = (root, parts, distributionFolder) => {
	if (!parts?.areaRecords) return parts;

	const { file, list, populated, omit, prefix = "" } = parts.areaRecords;
	const path = file;
	const records = JSON.parse(buildSourceFileReader(root).read(path, "utf8"));
	const rows = list ? records[list] : records;

	if (!Array.isArray(rows))
		throw new Error(`${path}: expected a list of areas`);

	const areas = rows.filter(
		(row) => row.id !== omit && (!populated || row[populated].length),
	);
	const files = areas.map(({ id }) => {
		const name = prefix + id;

		return { name, source: join(distributionFolder, parts.out, `${name}.js`) };
	});

	return { ...parts, files: [...(parts.files ?? []), ...files] };
};
