// Complete a shared distribution or export it to an explicitly selected folder.
//   node scripts/build/site.mjs [--out=<folder>]
import { openSourceFiles } from "../repository/source-files.mjs";
import {
	copyFileSync,
	existsSync,
	lstatSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	readdirSync,
	realpathSync,
	renameSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { checkBalloonCatalogue } from "../lib/balloon-catalogue.mjs";
import { firstLoad } from "../lib/first-load.mjs";
import {
	listParts,
	readWeightBudgets,
	renderListScript,
	resolveParts,
} from "./parts.mjs";
import {
	foldersOverlap,
	CROSS_PRODUCT_OUTPUT,
	ROOT,
	readSiteBuild,
	readSiteRegistry,
	resolveScratchParent,
} from "./places.mjs";
import { buildProduct } from "./product.mjs";
import { rootPage } from "./site-page.mjs";
import {
	addRobotsMeta,
	readRobotsAgents,
	renderRobotsFile,
} from "./robots.mjs";
import {
	BUILD_INVENTORY_FILE as OWNERSHIP,
	buildFileHash,
	readBuildInventory,
} from "./build-inventory.mjs";

function* files(folder, prefix, { allowEmpty = true } = {}) {
	const entries = readdirSync(join(folder, prefix), { withFileTypes: true });
	if (!allowEmpty && prefix && entries.length === 0)
		throw new Error(`unexpected empty directory: ${prefix}`);
	for (const entry of entries) {
		const path = join(prefix, entry.name);
		if (entry.isDirectory()) yield* files(folder, path, { allowEmpty });
		else if (entry.isFile()) yield path;
		else throw new Error(`expected a built file: ${join(folder, path)}`);
	}
}

function requireFile(path, kind) {
	if (!statSync(path, { throwIfNoEntry: false })?.isFile())
		throw new Error(`missing ${kind}: ${path}`);
	return path;
}

function checkPartIndexes(dist, parts, budgets) {
	const folder = join(dist, parts.out);
	const json = requireFile(join(folder, "parts.json"), "loader index");
	const script = requireFile(join(folder, "parts.js"), "loader index");
	let indexed;
	try {
		indexed = JSON.parse(readFileSync(json, "utf8")).parts;
	} catch (error) {
		throw new Error(`${json}: invalid loader index: ${error.message}`, {
			cause: error,
		});
	}
	if (
		!Array.isArray(indexed) ||
		indexed.some(
			(row) => typeof row?.file !== "string" || basename(row.file) !== row.file,
		)
	) {
		throw new Error(`${json}: invalid loader part entries`);
	}
	if (readFileSync(script, "utf8") !== renderListScript(indexed))
		throw new Error(`${script}: differs from ${json}`);
	const files = indexed.map(({ name, file }) => ({
		name,
		source: requireFile(join(folder, file), "indexed part"),
	}));
	const { list, problems } = listParts({
		parts: { ...parts, files },
		read: (file) => readFileSync(file, "utf8"),
		budgets,
	});
	if (problems.length) throw new Error(`${json}: ${problems.join("; ")}`);
	const names = parts.files.map(({ name }) => name).sort();
	if (
		!isDeepStrictEqual(list, indexed) ||
		!isDeepStrictEqual(
			names,
			list.map(({ name }) => name),
		)
	) {
		throw new Error(
			`${json}: loader index differs from the built parts or their declarations`,
		);
	}
}

function collect(root, products, sourceFolder) {
	const dist = join(root, "dist");
	for (const product of products) {
		const app = join(root, sourceFolder, product);
		const home = requireFile(join(dist, product, "index.html"), "product home");
		const { pages } = JSON.parse(
			openSourceFiles(root).read(join(app, "pages.json"), "utf8"),
		);
		const manifest = readSiteBuild(product, root);
		const { scripts, styles } = manifest;
		const parts = resolveParts(root, product, manifest.parts);
		for (const output of [scripts, styles]) {
			if (output) requireFile(join(dist, output.out), "declared output");
		}
		const dependencies = new Map();
		for (const page of new Set([
			home,
			...Object.keys(pages).map((page) => join(dist, page)),
		])) {
			requireFile(page, "declared page");
			const { missing } = firstLoad(page, { dist, dependencies });
			if (missing.length)
				throw new Error(`${page}: missing local resource ${missing[0]}`);
		}
		if (parts) {
			for (const { name } of parts.files)
				requireFile(join(dist, parts.out, `${name}.js`), "declared part");
			checkPartIndexes(dist, parts, readWeightBudgets(root));
		}
		if (product === "cloudballoon") checkBalloonCatalogue(app, home);
	}
	const shared = [...files(dist, CROSS_PRODUCT_OUTPUT)].length;
	const sources = [...products, CROSS_PRODUCT_OUTPUT].flatMap((folder) => [
		...files(dist, folder),
	]);
	return { sources, shared };
}

function inventory(folder) {
	return Object.fromEntries(
		[...files(folder, "", { allowEmpty: false })]
			.filter((path) => path !== OWNERSHIP)
			.sort()
			.map((path) => [path, buildFileHash(readFileSync(join(folder, path)))]),
	);
}

function checkDestination(
	folder,
	output,
	{ allowStale = false, partialProducts } = {},
) {
	if (!lstatSync(folder).isDirectory())
		throw new Error(
			`output must be empty or contain a CTales build: ${output}`,
		);
	if (!readdirSync(folder).length) return;
	try {
		const manifest = join(folder, OWNERSHIP);
		if (!lstatSync(manifest, { throwIfNoEntry: false })?.isFile()) {
			if (
				partialProducts &&
				readdirSync(folder, { withFileTypes: true }).every(
					(entry) =>
						entry.isDirectory() &&
						[...partialProducts, CROSS_PRODUCT_OUTPUT].includes(entry.name),
				)
			)
				return;
			throw new Error("missing build inventory");
		}
		const { hashes, stale } = readBuildInventory(folder);
		if (!isDeepStrictEqual(hashes, inventory(folder))) {
			throw new Error("files differ from the build inventory");
		}
		if (stale && !allowStale)
			throw new Error("shared resources may be stale; run the whole build");
	} catch (error) {
		throw new Error(
			`output must be empty or contain a CTales build: ${output} (${error.message}); move the folder aside or remove it`,
			{ cause: error },
		);
	}
}

function withLock(out, operation) {
	mkdirSync(dirname(out), { recursive: true });
	const lock = `${out}.assembly-lock`;
	try {
		// Keep the lock beside the output so it remains held while the output is renamed away.
		writeFileSync(lock, "", { flag: "wx" });
	} catch (error) {
		if (error.code !== "EEXIST") throw error;
		throw new Error(
			`assembly into ${out} is locked; wait for the current assembly, or remove ${lock} only if no assembly is running`,
			{ cause: error },
		);
	}
	try {
		return operation();
	} finally {
		rmSync(lock);
	}
}

function completeSite(root, products, sourceFolder) {
	const dist = join(root, "dist");
	const { sources, shared } = collect(root, products, sourceFolder);
	const agents = readRobotsAgents(root);
	writeFileSync(
		join(dist, "index.html"),
		addRobotsMeta(rootPage(root), agents),
	);
	writeFileSync(join(dist, "robots.txt"), renderRobotsFile(agents));
	writeFileSync(join(dist, OWNERSHIP), JSON.stringify(inventory(dist)) + "\n");
	return `site: ${products.length} products, ${shared} shared files, ${sources.length + 3} files total`;
}

export function assembleSite(root, output) {
	root = resolve(root);
	const { SITES: sites, SOURCE_FOLDER: sourceFolder } = readSiteRegistry(root);
	const products = Object.keys(sites);
	const out = resolve(output);
	const dist = join(root, "dist");
	if (
		out !== dist &&
		(foldersOverlap(out, dist) || foldersOverlap(out, join(root, sourceFolder)))
	) {
		throw new Error(`output overlaps a product build or source: ${output}`);
	}
	return withLock(dist, () => {
		if (existsSync(dist))
			checkDestination(dist, dist, { partialProducts: products });
		if (out === dist) return completeSite(root, products, sourceFolder);
		return withLock(out, () =>
			assembleOutput(root, out, output, products, sourceFolder),
		);
	});
}

// Preserve the previous complete output if any product or the final validation fails.
function buildSite(root) {
	const { SITES: sites, SOURCE_FOLDER: sourceFolder } = readSiteRegistry(root);
	const products = Object.keys(sites);
	const dist = join(root, "dist");
	return withLock(dist, () => {
		const existing = lstatSync(dist, { throwIfNoEntry: false });
		if (existing)
			checkDestination(dist, dist, {
				allowStale: true,
				partialProducts: products,
			});
		const scratch = mkdtempSync(join(resolveScratchParent(root), "build-"));
		const previous = join(scratch, "previous");
		let completed = false;
		try {
			if (existing) renameSync(dist, previous);
			try {
				for (const product of products.toSorted()) buildProduct(root, product);
				const summary = completeSite(root, products, sourceFolder);
				completed = true;
				return summary;
			} catch (error) {
				rmSync(dist, { recursive: true, force: true });
				if (existing) renameSync(previous, dist);
				throw error;
			}
		} finally {
			// Keep the previous output if restoration itself fails.
			if (completed || !existsSync(previous))
				rmSync(scratch, { recursive: true });
		}
	});
}

export function rebuildProduct(root, product) {
	const products = Object.keys(readSiteRegistry(root).SITES);
	const dist = join(root, "dist");
	return withLock(dist, () => {
		const needsFullBuild =
			existsSync(join(dist, OWNERSHIP)) || existsSync(join(dist, product));
		if (existsSync(dist))
			checkDestination(dist, dist, {
				allowStale: true,
				partialProducts: products,
			});
		buildProduct(root, product);
		if (needsFullBuild)
			writeFileSync(
				join(dist, OWNERSHIP),
				JSON.stringify({ hashes: inventory(dist), stale: true }) + "\n",
			);
	});
}

function assembleOutput(root, out, output, products, sourceFolder) {
	if (lstatSync(out, { throwIfNoEntry: false })) checkDestination(out, output);
	const { sources, shared } = collect(root, products, sourceFolder);
	const agents = readRobotsAgents(root);
	const work = mkdtempSync(join(dirname(out), ".site-"));
	const next = join(work, "next");
	const previous = join(work, "previous");
	try {
		for (const path of sources) {
			const target = join(next, path);
			mkdirSync(dirname(target), { recursive: true });
			copyFileSync(join(root, "dist", path), target);
		}
		writeFileSync(
			join(next, "index.html"),
			addRobotsMeta(rootPage(root), agents),
		);
		writeFileSync(join(next, "robots.txt"), renderRobotsFile(agents));
		writeFileSync(
			join(next, OWNERSHIP),
			JSON.stringify(inventory(next)) + "\n",
		);
		const existing = lstatSync(out, { throwIfNoEntry: false });
		if (existing) renameSync(out, previous);
		try {
			if (existing) checkDestination(previous, output);
			renameSync(next, out);
		} catch (error) {
			if (existing) renameSync(previous, out);
			throw error;
		}
		if (existing) rmSync(previous, { recursive: true });
	} finally {
		// If restoring the previous build itself failed, keep it for recovery.
		if (!lstatSync(previous, { throwIfNoEntry: false }))
			rmSync(work, { recursive: true });
	}
	return `site: ${products.length} products, ${shared} shared files, ${sources.length + 3} files total`;
}

if (
	process.argv[1] &&
	existsSync(process.argv[1]) &&
	pathToFileURL(realpathSync(process.argv[1])).href === import.meta.url
) {
	const args = process.argv.slice(2);
	if (
		args.length > 1 ||
		(args.length && args[0] !== "--build" && !/^--out=.+$/.test(args[0]))
	) {
		console.error(
			"usage: node scripts/build/site.mjs [--build|--out=<folder>]",
		);
		process.exitCode = 2;
	} else {
		try {
			console.log(
				args[0] === "--build"
					? buildSite(ROOT)
					: assembleSite(
							ROOT,
							args.length
								? args[0].slice("--out=".length)
								: relative(process.cwd(), join(ROOT, "dist")),
						),
			);
		} catch (error) {
			console.error(`site: ${error.message}`);
			process.exitCode = 1;
		}
	}
}
