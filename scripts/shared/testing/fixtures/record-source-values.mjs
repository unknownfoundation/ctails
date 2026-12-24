import { join, relative } from "node:path";
import { isAuthoredSource } from "../../../../src/shared/build/source-files.mjs";
import { buildCheckValues } from "./check-values.mjs";

export const buildRecordSourceValues = (
	files,
	product,
	{ linkedPaths = new Set(), includeSourceCounts = false } = {},
) => {
	const context = buildCheckValues(files, product, { includeSourceCounts });
	const {
		root,
		sources: { exists },
		readEntries,
		readFileText,
	} = context;
	const reads = new Set();
	const relativePath = (file) =>
		file.startsWith("/") ? relative(root, file) : file;
	const readFile = (file) => {
		const path = relativePath(file);
		if (!exists(path))
			throw Object.assign(
				new Error(`ENOENT: no such file or directory, open ${file}`),
				{ code: "ENOENT" },
			);
		reads.add(path);
		return readFileText(path);
	};
	return {
		context,
		sources: {
			entries: (folder) =>
				readEntries(folder).map((entry) => {
					if (!linkedPaths.has(join(relativePath(folder), entry.name)))
						return entry;
					return { ...entry, isFile: () => false };
				}),
			exists,
			hasPath: context.hasPath,
			readFile,
			read: readFile,
			isRegularFile: (file) =>
				exists(file) && !linkedPaths.has(relativePath(file)),
			hasDirectory: (file) => context.hasPath(file) && !exists(file),
			countReads: (roots) =>
				[...reads].filter((path) => isAuthoredSource(path, roots)).length,
		},
	};
};
