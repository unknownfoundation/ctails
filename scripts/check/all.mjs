// Isolate each check so its exit and count remain independently visible.
// Usage: [site] [--root=<folder>]
import {
	writeOutputLine,
	writeProblemLine,
} from "../shared/repository/output-lines.mjs";
import { buildCheckContext } from "../shared/repository/build-check-context.mjs";
import { buildProductFeatureReader } from "../shared/repository/build-product-feature-reader.mjs";
import {
	readCheckCount,
	readProductFeature,
	readProductScope,
} from "../shared/repository/command-metadata.mjs";
import { PRODUCT_FEATURES } from "../shared/config/product-features.mjs";
import { CHECK_CONTEXT } from "../shared/config/check-context.mjs";
import { readCheckScope } from "./check-policies/read-check-policy.mjs";
import "../shared/require-node-version.mjs";
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
	listProductsInBarOrder,
	SITE_REGISTRY_PATH,
	readSiteBuildLayout,
} from "../../src/shared/build/places.mjs";
import { listCheckEntries } from "../shared/repository/list-check-entries.mjs";
import { CHECK_CATALOGUE } from "../shared/config/check-catalogue.mjs";

const CHECK_FOLDER = new URL("./", import.meta.url);

const readLeaf = ({ name, address, header, usages }) => {
	const declarations = header.map((line) => line.trim());

	return {
		name: name + CHECK_CATALOGUE.extension,
		address,
		published: declarations.includes("Build: published"),
		products: readProductScope(header),
		options: new Set(
			usages.flatMap((usage) => usage.match(/--[a-z][a-z-]*=?/g) ?? []),
		),
	};
};

const isPublicProduct = (root, product) => {
	if (!existsSync(join(root, SITE_REGISTRY_PATH)))
		return listProductsInBarOrder().includes(product);

	return readSiteBuildLayout(root).products.includes(product);
};

const shouldRunCheck = (
	leaf,
	{ site: selectedProduct, root, products, dry, reviewBuild, hasFeature },
	{ readScope, isPublic },
) => {
	if (reviewBuild && leaf.published) return false;
	if (!selectedProduct) return true;
	if (leaf.products === undefined) return true;
	if (leaf.products === "all-public") return isPublic(root, selectedProduct);

	const feature = readProductFeature(leaf.products);

	if (feature) {
		if (dry && leaf.options.has("--dry")) return true;

		return hasFeature(selectedProduct, feature);
	}
	if (leaf.products !== "held")
		return leaf.products
			.split(",")
			.some((product) => product.trim() === selectedProduct);
	if (dry && leaf.options.has("--dry")) return true;

	const check = leaf.name.slice(0, -CHECK_CATALOGUE.extension.length);

	try {
		const held = readScope(root, check);
		// An invalid scope list belongs to the check's own diagnostic.
		if (
			Array.isArray(held) &&
			new Set(held).size === held.length &&
			held.every((product) => products.includes(product))
		) {
			return held.includes(selectedProduct);
		}
	} catch (error) {
		if (error.code !== "MODULE_NOT_FOUND" && !(error instanceof SyntaxError))
			throw error;
	}

	return true;
};

const readLeafOption = (arg) => {
	const equals = arg.indexOf("=");

	return equals < 0 ? arg : arg.slice(0, equals + 1);
};

const isGlobalOption = (arg) => {
	return arg === "--review-build" || arg.startsWith("--root=");
};

const readCatalogue = () => listCheckEntries(CHECK_FOLDER, CHECK_CATALOGUE);

const startCheckLeaf = (address, args) =>
	new Promise((resolveResult) => {
		const child = execFile(
			process.execPath,
			[address, ...args],
			{ encoding: "utf8", maxBuffer: CHECK_CONTEXT.maxCheckOutput },
			(error, stdout, stderr) => {
				const status = child.exitCode;
				const signal = child.signalCode;
				const problem =
					error && typeof error.code !== "number" && !signal ? error : null;

				resolveResult({ status, signal, stdout, stderr, error: problem });
			},
		);
	});

export const readRequestedChecks = (
	args,
	{
		readChecks = readCatalogue,
		readContext = buildCheckContext,
		readFeatures = buildProductFeatureReader,
	} = {},
) => {
	const selector = args.find((arg) => arg.startsWith("--check="));
	const selected = selector?.slice("--check=".length);

	const selectedArguments = args.filter((arg) => arg !== selector);

	const isReviewBuild = selectedArguments.includes("--review-build");
	const catalogue = readChecks();
	const names = catalogue.map(({ name }) => name);

	if (selected !== undefined && !names.includes(selected)) {
		throw new Error(
			`unknown check ${selected || "(empty)"}. Choose from ${names.join(", ")}`,
		);
	}

	const leaves = catalogue
		.filter(({ name }) => selected === undefined || name === selected)
		.map(readLeaf);
	const rootAt = selectedArguments.indexOf("--root");

	if (rootAt >= 0) {
		if (
			!selectedArguments[rootAt + 1] ||
			selectedArguments[rootAt + 1].startsWith("--")
		)
			throw new Error("--root needs a folder");
		selectedArguments.splice(
			rootAt,
			2,
			`--root=${selectedArguments[rootAt + 1]}`,
		);
	}

	const rootArg = selectedArguments.find((arg) => arg.startsWith("--root="));

	for (const arg of selectedArguments.filter((candidateOption) =>
		candidateOption.startsWith("--"),
	)) {
		if (arg === "--dry" || isGlobalOption(arg)) continue;
		if (leaves.some((leaf) => leaf.options.has(readLeafOption(arg)))) continue;
		throw new Error(`unknown option ${arg}`);
	}
	if (rootArg === "--root=") throw new Error("--root needs a folder");

	const root = rootArg
		? resolve(rootArg.slice("--root=".length))
		: fileURLToPath(new URL("../../", CHECK_FOLDER));
	const requestedProducts = selectedArguments.filter(
		(arg) => !arg.startsWith("--"),
	);
	const [selectedProduct] = requestedProducts;
	const checkContext = readContext(selectedArguments, {
		...CHECK_CONTEXT,
		root,
	});
	const { discoveredProducts: products } = checkContext;
	const { hasFeature } = readFeatures(root, PRODUCT_FEATURES, checkContext);

	if (
		requestedProducts.length > 1 ||
		(selectedProduct && !products.includes(selectedProduct))
	) {
		throw new Error(
			`choose one site from ${products.join(", ")}${selectedProduct ? ` (received ${requestedProducts.join(", ")})` : ""}`,
		);
	}

	const scope = {
		site: selectedProduct,
		root,
		products,
		dry: selectedArguments.includes("--dry"),
		reviewBuild: isReviewBuild,
		hasFeature,
	};

	return { args: selectedArguments, leaves, scope };
};

const runCheckLeaf = (leaf, args, startLeaf) => {
	const leafArgs = args.filter(
		(arg) =>
			!arg.startsWith("--") ||
			isGlobalOption(arg) ||
			leaf.options.has(readLeafOption(arg)),
	);

	return startLeaf(leaf.address, leafArgs);
};

const writeCheckLeaf = (
	name,
	leafResult,
	{ writeLine, writeOutput, writeError, writeProblem },
) => {
	const { count, clean } = readCheckCount(
		name.slice(0, -CHECK_CATALOGUE.extension.length),
		leafResult.stdout,
	);
	if (leafResult.stdout) writeOutput(leafResult.stdout);
	if (leafResult.stderr) writeError(leafResult.stderr);
	if (leafResult.error) writeProblem(leafResult.error.message);
	writeLine(
		[
			name,
			leafResult.status ?? leafResult.signal ?? "error",
			count ?? "(missing count line)",
		].join("\t"),
	);

	return Boolean(leafResult.error) || leafResult.status !== 0 || !clean;
};

export const runCheckSelection = async (
	{ args, leaves, scope },
	{
		readScope,
		isPublic,
		startLeaf = startCheckLeaf,
		writeLine = writeOutputLine,
		writeOutput = (output) => process.stdout.write(output),
		writeError = (output) => process.stderr.write(output),
		writeProblem = writeProblemLine,
	} = {},
) => {
	const selection = selectCheckLeaves(leaves, scope, { readScope, isPublic });

	writeLine("check\texit\tcount");
	const results = [];
	for (const { leaf, selected } of selection)
		results.push(selected ? await runCheckLeaf(leaf, args, startLeaf) : false);

	return writeCheckSummary(selection, {
		writeLine,
		reportLeaf: ({ name }, index) =>
			writeCheckLeaf(name, results[index], {
				writeLine,
				writeOutput,
				writeError,
				writeProblem,
			}),
	});
};

export const selectCheckLeaves = (
	leaves,
	scope,
	{ readScope = readCheckScope, isPublic = isPublicProduct },
) =>
	leaves.map((leaf) => ({
		leaf,
		selected: shouldRunCheck(leaf, scope, { readScope, isPublic }),
	}));

export const writeCheckSummary = (selection, { reportLeaf, writeLine }) => {
	let countRun = 0;
	const failedChecks = [];

	for (const [index, { leaf, selected }] of selection.entries()) {
		const { name } = leaf;
		if (!selected) {
			writeLine(`${name}\tout of scope`);
			continue;
		}
		countRun++;
		if (reportLeaf(leaf, index)) failedChecks.push(name);
	}
	if (failedChecks.length)
		writeLine(`failed checks: ${failedChecks.join(", ")}`);
	writeLine(`all: ${countRun} checks run, ${failedChecks.length} failed`);
	return failedChecks.length || !countRun ? 1 : 0;
};

if (import.meta.main) {
	try {
		process.exitCode = await runCheckSelection(
			readRequestedChecks(process.argv.slice(2)),
		);
	} catch (error) {
		writeProblemLine(`all: ${error.message}`);
		process.exitCode = 2;
	}
}
