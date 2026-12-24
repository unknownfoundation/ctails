import { isAbsolute, relative } from "node:path";
import { renderSourceRecord } from "../../../../src/shared/build/source-record.mjs";
import {
	buildSourceFileReader,
	isAuthoredSource,
} from "../../../../src/shared/build/source-files.mjs";
import { CHECK_CONTEXT } from "../../config/check-context.mjs";
import {
	findBuiltDocuments,
	readProductCodePaths,
} from "../../repository/build-check-context.mjs";
import { buildCheckFileReader } from "../../repository/build-check-file-reader.mjs";
import { formatCheckSummary } from "../../repository/command-metadata.mjs";
import { listCheckProducts } from "../../repository/product-discovery.mjs";
import { listFileEntries } from "../../repository/source-entries.mjs";
import { calculateFirstLoadWeight } from "../../delivery/first-load-weight.mjs";

const ROOT = "/check-values";

const indexDirectories = (files, emptyFolders, aliases) => {
	const directories = new Map(
		emptyFolders.map((folder) => [folder, new Map()]),
	);
	for (const path of [...Object.keys(files), ...emptyFolders]) {
		const parts = path.split("/");
		for (const [index, name] of parts.entries()) {
			const directory = index < parts.length - 1 || !Object.hasOwn(files, path);
			const parent = parts.slice(0, index).join("/");
			const children = directories.get(parent) ?? new Map();
			children.set(name, {
				name,
				isDirectory: () => directory,
				isFile: () => !(directory || Object.hasOwn(aliases, path)),
				isSymbolicLink: () => !directory && Object.hasOwn(aliases, path),
			});
			directories.set(parent, children);
		}
	}
	return directories;
};

export const buildCheckValues = (
	files,
	selectedProduct,
	{ includeSourceCounts = false, emptyFolders = [], aliases = {} } = {},
) => {
	const settings = CHECK_CONTEXT;
	const pathFromRoot = (path) =>
		isAbsolute(path) ? relative(ROOT, path) : path;
	const sourceReads = new Set();
	const recordRead = (path) => {
		const member = pathFromRoot(path);
		if (isAuthoredSource(member, settings.authoredRoots))
			sourceReads.add(member);
	};
	const directories = indexDirectories(files, emptyFolders, aliases);
	const readEntries = (path) => [
		...(directories.get(pathFromRoot(path))?.values() ?? []),
	];
	const hasPath = (path) => {
		const member = pathFromRoot(path);
		return Object.hasOwn(files, member) || directories.has(member);
	};
	const checkFiles = buildCheckFileReader(ROOT, settings.reader, {
		readEntries,
		readRules: () => files[settings.reader.ignoreFile],
	});
	const chooseFiles = (entries, pick = () => true) =>
		Array.from(entries)
			.filter(({ entry, path }) => entry.isFile() && pick(entry.name, path))
			.map(({ path }) => path);
	const listCheckFiles = (folder, pick) => {
		const selected = chooseFiles(checkFiles.listFiles(folder), pick);
		for (const file of selected) recordRead(file);
		return selected;
	};
	const listGeneratedFiles = (folder, pick) =>
		chooseFiles(listFileEntries(folder, readEntries), pick);
	const discoveredProducts = listCheckProducts(ROOT, settings.discovery, {
		...checkFiles,
		sourceFolder: settings.sourceFolder,
		dataFolder: settings.layout.dataFolder,
		readEntries,
		hasPath,
	});
	const selectedProducts = discoveredProducts.filter(
		(product) => !selectedProduct || selectedProduct === product,
	);
	const { codeRoles } = buildSourceFileReader(ROOT);
	const readFileText = (path) => {
		recordRead(path);
		const source = files[pathFromRoot(path)];
		if (typeof source === "string") return source;
		if (path.endsWith(".mjs")) return renderSourceRecord(source, 2);
		return `${JSON.stringify(source, null, 2)}\n`;
	};
	const hasFile = (path) => Object.hasOwn(files, pathFromRoot(path));
	const isDirectory = (path) => directories.has(pathFromRoot(path));

	return {
		root: ROOT,
		sourceFolder: settings.sourceFolder,
		distFolder: settings.distFolder,
		layout: settings.layout,
		discoveredProducts,
		selectedProduct,
		selectedProducts,
		checkFiles,
		readEntries,
		sources: {
			codeRoles,
			exists: hasFile,
			hasPath,
			read: readFileText,
		},
		resolveRelativePath: pathFromRoot,
		listCheckFiles,
		listGeneratedFiles,
		readFirstLoad: (page, options) =>
			calculateFirstLoadWeight(page, {
				...options,
				readText: readFileText,
				readFileSize: (file) =>
					hasFile(file) ? Buffer.byteLength(readFileText(file)) : undefined,
			}),
		findBuiltDocuments: (findings) =>
			findBuiltDocuments({
				files: {
					listGeneratedFiles,
					resolveRelativePath: pathFromRoot,
					hasPath,
				},
				findings,
				root: ROOT,
				selectedProducts,
				selectedProduct,
				settings,
			}),
		readProductCodePaths: (folder, pick) =>
			readProductCodePaths(folder, pick, {
				checkFiles,
				sources: { codeRoles, recordRead },
				listCheckFiles,
				nonCodeEntry: settings.nonCodeEntry,
			}),
		hasPath,
		isDirectory,
		readFileText,
		formatCheckSummary,
		buildCheckReport: (check, findings, reads) =>
			formatCheckSummary(check, findings, {
				reads,
				reportOptions: {
					scope: selectedProduct,
					sourceFiles: includeSourceCounts ? sourceReads.size : undefined,
				},
			}),
	};
};
