// A common context lets standalone checks and planted copies use the same reporting and file rules.
import { CODE_ROLES } from "./code-roles.mjs";
import { realpathSync, statSync, existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import {
	basename,
	isAbsolute,
	join,
	relative,
	resolve,
	sep,
	posix,
} from "node:path";
import { listCheckProducts } from "./product-discovery.mjs";
import {
	listDirectoryEntries,
	isAuthoredSource,
	buildSourceFileReader,
} from "../../../src/shared/build/source-files.mjs";
import { listFileEntries } from "./source-entries.mjs";
import { buildCheckFileReader } from "./build-check-file-reader.mjs";
import { formatCheckSummary } from "./command-metadata.mjs";
import { calculateTextOrder } from "./calculate-text-order.mjs";
import { PRODUCT_FEATURES } from "../config/product-features.mjs";

const physicalFiles = {
	hasPath: existsSync,
	readBytes: readFileSync,
	realPath: realpathSync,
	isFile: (path) => statSync(path).isFile(),
	listEntries: listDirectoryEntries,
	temporaryFolder: tmpdir,
};

const readRepository = (root, settings) => {
	const checkFiles = buildCheckFileReader(root, settings.reader);
	return {
		checkFiles,
		sources: buildSourceFileReader(root),
		discoveredProducts: listCheckProducts(root, settings.discovery, checkFiles),
	};
};

const buildCheckReport = (
	check,
	findings,
	{ reads, reportContext: { selectedProduct, sources, authoredRoots } },
) => {
	return formatCheckSummary(check, Array.from(findings), {
		reads,
		reportOptions: {
			scope: selectedProduct,
			sourceFiles: sources.countReads(authoredRoots),
		},
	});
};

export const readProductCodePaths = (
	productSourceFolder,
	pick,
	{ checkFiles, sources, listCheckFiles, nonCodeEntry },
) => {
	const recordFolder = join(
		productSourceFolder,
		PRODUCT_FEATURES.sourceFiles.convertedRecords,
	);
	const entryFiles = checkFiles
		.entries(productSourceFolder)
		.filter((entry) => entry.isFile() && entry.name !== nonCodeEntry)
		.map((entry) => join(productSourceFolder, entry.name))
		.filter((path) => pick(basename(path), path));

	for (const file of entryFiles) sources.recordRead(file);

	return [
		...entryFiles,
		...CODE_ROLES.flatMap((folder) =>
			listCheckFiles(
				join(productSourceFolder, folder),
				(name, path) =>
					!path.startsWith(recordFolder + sep) && pick(name, path),
			),
		),
	].sort(calculateTextOrder);
};

const buildCheckFileOperations = (
	root,
	checkFiles,
	{ sources, settings, fileSystem },
) => {
	const resolveRelativePath = (path) =>
		relative(root, path).split(sep).join(posix.sep);
	const readBytes = (path) =>
		isAuthoredSource(resolveRelativePath(path), settings.authoredRoots)
			? sources.readFile(path)
			: fileSystem.readBytes(path);
	const readFileText = (path) => readBytes(path).toString("utf8");
	const hasPath = (path) =>
		isAuthoredSource(resolveRelativePath(path), settings.authoredRoots)
			? sources.hasPath(path)
			: fileSystem.hasPath(path);
	const temporary = resolveRelativePath(resolve(fileSystem.temporaryFolder()));

	const isLocalPath = (path) => {
		let physicalPath = path;

		if (
			isAuthoredSource(
				resolveRelativePath(physicalPath),
				settings.authoredRoots,
			)
		)
			physicalPath = sources.resolvePhysicalFile(physicalPath);
		if (!fileSystem.hasPath(physicalPath)) return false;

		const target = relative(
			fileSystem.realPath(root),
			fileSystem.realPath(physicalPath),
		);

		return (
			target !== ".." && !target.startsWith(`..${sep}`) && !isAbsolute(target)
		);
	};

	const listPhysicalEntries = (folder) => {
		return fileSystem.listEntries(folder).filter((entry) => {
			if (!entry.isDirectory()) return true;

			return !(
				settings.skippedFolders.has(entry.name) ||
				settings.generatedOutput.test(
					resolveRelativePath(join(folder, entry.name)),
				)
			);
		});
	};

	const isSourceFolder = (folder) => {
		const path = resolveRelativePath(folder);
		// Generated copies use their own physical files.
		const generatedCopy =
			temporary &&
			temporary !== ".." &&
			!temporary.startsWith("../") &&
			(path === temporary || path.startsWith(`${temporary}/`));

		return (
			path !== ".." &&
			!path.startsWith("../") &&
			!isAbsolute(path) &&
			!generatedCopy &&
			!path
				.split("/")
				.some((_, index, parts) =>
					settings.generatedOutput.test(parts.slice(0, index + 1).join("/")),
				)
		);
	};

	const listFiles = (entries, pick, { acc, recordsSourceReads }) => {
		for (const { entry, path } of entries) {
			const file =
				entry.isFile() ||
				(entry.isSymbolicLink() &&
					isLocalPath(path) &&
					fileSystem.isFile(path));
			if (!(file && pick(entry.name, path))) continue;
			acc.push(path);
			if (recordsSourceReads) sources.recordRead(path);
		}

		return acc;
	};

	const listCheckFiles = (folder, pick = () => true, filePaths = []) => {
		return isSourceFolder(folder)
			? listFiles(checkFiles.listFiles(folder), pick, {
					acc: filePaths,
					recordsSourceReads: true,
				})
			: listFiles(listFileEntries(folder, listPhysicalEntries), pick, {
					acc: filePaths,
					recordsSourceReads: false,
				});
	};

	const listGeneratedFiles = (folder, pick) => {
		return listFiles(listFileEntries(folder, listPhysicalEntries), pick, {
			acc: [],
			recordsSourceReads: false,
		});
	};

	return {
		readBytes,
		readFileText,
		hasPath,
		isLocalPath,
		resolveRelativePath,
		listCheckFiles,
		listGeneratedFiles,
		readProductCodePaths: (folder, pick) =>
			readProductCodePaths(folder, pick, {
				checkFiles,
				sources,
				listCheckFiles,
				nonCodeEntry: settings.nonCodeEntry,
			}),
	};
};

// The assembled landing page belongs to a full check.
export const findBuiltDocuments = ({
	files: { listGeneratedFiles, resolveRelativePath, hasPath },
	findings,
	root,
	selectedProducts,
	selectedProduct,
	settings,
}) => {
	const folders = selectedProducts.map((product) =>
		join(root, settings.distFolder, product),
	);
	const pages = folders.flatMap((folder) => {
		const builtPages = listGeneratedFiles(folder, (name) =>
			name.endsWith(".html"),
		);

		if (!builtPages.length)
			findings.push(
				`${resolveRelativePath(folder)}: no built page (build the site)`,
			);

		return builtPages;
	});
	const home = join(root, settings.distFolder, settings.landingPage);

	if (!selectedProduct && hasPath(home)) pages.push(home);

	return pages;
};

export const buildCheckContext = (
	args,
	settings,
	{ readSources = readRepository, fileSystem = physicalFiles } = {},
) => {
	const rootArg = args.find((argument) =>
		argument.startsWith(settings.rootFlag),
	);
	const root = rootArg
		? resolve(rootArg.slice(settings.rootFlag.length))
		: settings.root;
	const selectedProduct = args.find((argument) => !argument.startsWith("--"));
	const { checkFiles, sources, discoveredProducts } = readSources(
		root,
		settings,
	);
	const files = buildCheckFileOperations(root, checkFiles, {
		sources,
		settings,
		fileSystem,
	});
	const selectedProducts = discoveredProducts.filter(
		(product) => !selectedProduct || product === selectedProduct,
	);

	return {
		...files,
		root,
		layout: settings.layout,
		distFolder: settings.distFolder,
		sourceFolder: settings.sourceFolder,
		builtFlags: {
			dry: args.includes("--dry"),
			reviewBuild: args.includes("--review-build"),
		},
		selectedProduct,
		discoveredProducts,
		selectedProducts,
		checkFiles,
		evidence: settings.evidence,
		formatCheckSummary,
		findBuiltDocuments: (findings) =>
			findBuiltDocuments({
				files,
				findings,
				root,
				selectedProducts,
				selectedProduct,
				settings,
			}),
		buildCheckReport: (check, findings, reads) =>
			buildCheckReport(check, findings, {
				reads,
				reportContext: {
					selectedProduct,
					sources,
					authoredRoots: settings.authoredRoots,
				},
			}),
	};
};
