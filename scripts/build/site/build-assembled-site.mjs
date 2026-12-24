// Commit the distribution as one complete output so readers never receive a partial site.
import {
	buildPartOutputPath,
	FAMILY_OUTPUT_FOLDER,
	readSiteBuild,
	readSiteRegistry,
} from "../../../src/shared/build/places.mjs";
import aboutWords from "../../../src/shared/locales/about.mjs";
import { renderPageWithContentPolicy } from "../../../src/shared/build/content-policy.mjs";
import { readPageRegistry } from "../../../src/shared/build/read-page-registry.mjs";
import { findScriptAddress } from "../../shared/delivery/script-addresses.mjs";
import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";
import {
	existsSync,
	lstatSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	readdirSync,
	renameSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { basename, dirname, join } from "node:path";
import { createRequire } from "node:module";
import { isDeepStrictEqual } from "node:util";
import { checkBalloonCatalogue } from "../../shared/records/check-balloon-catalogue.mjs";
import { readLeftOutReport } from "../../../src/shared/build/left-out-report.mjs";
import { calculateFirstLoadWeight } from "../../shared/delivery/first-load-weight.mjs";
import {
	listParts,
	renderListScript,
} from "../../shared/delivery/write-parts.mjs";
import { resolveParts } from "../../../src/shared/build/resolve-parts.mjs";
import { resolveScratchParent } from "../../shared/repository/repository-scratch.mjs";
import { runProductBuild } from "../product/run-product-build.mjs";
import { renderRootPage } from "../render-pages/render-root-page.mjs";
import {
	renderPageWithRobotsMetadata,
	readRobotsAgents,
} from "../../../src/shared/build/robots.mjs";
import { renderRobotsFile } from "../../shared/delivery/robots-evidence.mjs";
import {
	buildFileHash,
	readBuildInventory,
	buildInventoryPath,
	resolveBuildInventoryPath,
} from "../../shared/delivery/read-distribution-inventory.mjs";
import { calculateTextOrder } from "../../shared/repository/calculate-text-order.mjs";
import { buildProductFeatureReader } from "../../shared/repository/build-product-feature-reader.mjs";

const require = createRequire(import.meta.url);

const CARD_FILE = /^cards\/[^/]+\.json$/;

// The page of each card the product's build left out: it was never built, so the assembly does not look for it. The product names its own page paths, and loads only when a card was left out.
const readLeftOutCardPages = (root, product, sourceFolder) => {
	const files = readLeftOutReport(root)[product]?.files ?? {};
	const cards = Object.entries(files).filter(([file]) => CARD_FILE.test(file));
	if (cards.length === 0) return [];
	const { buildCardPagePath } = require(
		join(root, sourceFolder, product, "build/paths.mjs"),
	);

	return cards.flatMap(([file, entries]) =>
		entries.map(({ id }) => buildCardPagePath(basename(file, ".json"), id)),
	);
};

const physicalAssembly = {
	files: {
		existsSync,
		lstatSync,
		mkdirSync,
		mkdtempSync,
		readFileSync,
		readdirSync,
		renameSync,
		rmSync,
		statSync,
		writeFileSync,
	},
	readRegistry: readSiteRegistry,
	readBuild: readSiteBuild,
	readSources: buildSourceFileReader,
	readFeatures: buildProductFeatureReader,
	readParts: resolveParts,
	checkCatalogue: checkBalloonCatalogue,
	readLeftOutPages: readLeftOutCardPages,
	readAgents: readRobotsAgents,
	renderLanding: renderRootPage,
	buildProduct: runProductBuild,
	scratchParent: resolveScratchParent,
};

function* listAssemblyFiles(folder, prefix, { files, allowEmpty = true }) {
	const entries = files.readdirSync(join(folder, prefix), {
		withFileTypes: true,
	});

	if (!allowEmpty && prefix && entries.length === 0)
		throw new Error(`unexpected empty directory: ${prefix}`);
	for (const entry of entries) {
		const path = join(prefix, entry.name);
		if (entry.isDirectory())
			yield* listAssemblyFiles(folder, path, { files, allowEmpty });
		else if (entry.isFile()) yield path;
		else throw new Error(`expected a built file: ${join(folder, path)}`);
	}
}

const requireFile = (files, path, kind) => {
	if (!files.statSync(path, { throwIfNoEntry: false })?.isFile())
		throw new Error(`missing ${kind}: ${path}`);

	return path;
};

const findAssemblyScript = (files, path) =>
	findScriptAddress(path, (folder) =>
		files.existsSync(folder) ? files.readdirSync(folder) : [],
	);

const checkPartIndexes = (dist, parts, { budgets, delivery, files }) => {
	const folder = join(dist, parts.out);
	const json = requireFile(
		files,
		join(folder, delivery.jsonIndex),
		"loader index",
	);
	const script = requireFile(
		files,
		findAssemblyScript(files, join(folder, delivery.scriptIndex)),
		"loader index",
	);
	let indexed;

	try {
		indexed = JSON.parse(files.readFileSync(json, "utf8")).parts;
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
	if (files.readFileSync(script, "utf8") !== renderListScript(indexed))
		throw new Error(`${script}: differs from ${json}`);

	const indexedFiles = indexed.map(({ name, file }) => ({
		name,
		source: requireFile(files, join(folder, file), "indexed part"),
	}));
	const { list, problems } = listParts({
		parts: { ...parts, files: indexedFiles },
		read: (file) => files.readFileSync(file, "utf8"),
		budgets,
		delivery,
	});

	if (problems.length) throw new Error(`${json}: ${problems.join("; ")}`);

	const names = parts.files.map(({ name }) => name).sort();

	if (
		!(
			isDeepStrictEqual(list, indexed) &&
			isDeepStrictEqual(
				names,
				list.map(({ name }) => name),
			)
		)
	) {
		throw new Error(
			`${json}: loader index differs from the built parts or their declarations`,
		);
	}
};

const listDistributionMembers = (
	root,
	registrations,
	{
		settings: { budgets, delivery, parts: partDelivery, balloonCatalogue },
		assembly: {
			files,
			readFeatures,
			readSources,
			readBuild,
			readParts,
			checkCatalogue,
			readLeftOutPages = () => [],
		},
	},
) => {
	const dist = join(root, delivery.folder);
	const { sourceFolder } = delivery.features.layout;
	const { hasFeature } = readFeatures(root, delivery.features);
	const sources = readSources(root);

	for (const product of Object.keys(registrations)) {
		const manifest = readBuild(product, root, delivery.folder);
		const pageRegistryPath = join(root, manifest.pageRegistry);
		const home = requireFile(
			files,
			join(dist, product, delivery.landing.file),
			"product home",
		);
		const { pages } = readPageRegistry(pageRegistryPath, sources.read);
		const { scripts, styles } = manifest;
		const parts = readParts(root, manifest.parts, delivery.folder);
		if (scripts)
			requireFile(
				files,
				findAssemblyScript(files, join(dist, scripts.out)),
				"declared output",
			);
		if (styles) requireFile(files, join(dist, styles.out), "declared output");
		const dependencies = new Map();
		// A page the product left out with a record of its data was never built, and is not looked for.
		const leftOutPages = new Set(
			hasFeature(product, "reference")
				? readLeftOutPages(root, product, sourceFolder)
				: [],
		);
		for (const page of new Set([
			home,
			...Object.keys(pages)
				.filter((pageName) => !leftOutPages.has(pageName))
				.map((pageName) => join(dist, pageName)),
		])) {
			requireFile(files, page, "declared page");
			const { missing } = calculateFirstLoadWeight(page, {
				dist,
				dependencies,
				readText: (file) => files.readFileSync(file, "utf8"),
				readFileSize: (file) => {
					if (files.existsSync(file) && files.statSync(file).isFile())
						return files.statSync(file).size;
				},
			});
			if (missing.length)
				throw new Error(`${page}: missing local resource ${missing[0]}`);
		}
		if (parts) {
			for (const { name } of parts.files)
				requireFile(
					files,
					findAssemblyScript(files, buildPartOutputPath(dist, parts.out, name)),
					"declared part",
				);
			checkPartIndexes(dist, parts, { budgets, delivery: partDelivery, files });
		}
		if (hasFeature(product, "quizCatalogue"))
			checkCatalogue(root, dirname(pageRegistryPath), {
				page: home,
				settings: balloonCatalogue,
			});
	}

	const sharedSources = [
		...listAssemblyFiles(dist, FAMILY_OUTPUT_FOLDER, { files }),
	];
	const productSources = Object.keys(registrations).flatMap((folder) => [
		...listAssemblyFiles(dist, folder, { files }),
	]);

	return {
		sources: [...productSources, ...sharedSources],
		shared: sharedSources.length,
	};
};

const buildOwnershipInventory = (folder, files, legacyFile) => {
	return Object.fromEntries(
		[...listAssemblyFiles(folder, "", { files, allowEmpty: false })]
			.filter((path) => path !== legacyFile)
			.sort(calculateTextOrder)
			.map((path) => [
				path,
				buildFileHash(files.readFileSync(join(folder, path))),
			]),
	);
};

const checkDestination = (
	folder,
	output,
	{ files, inventoryFile, destinationPolicy: { partialProducts } = {} },
) => {
	if (!files.lstatSync(folder).isDirectory())
		throw new Error(
			`output must be empty or contain a ${aboutWords.project} build: ${output}`,
		);
	if (!files.readdirSync(folder).length) return;
	try {
		const manifest = resolveBuildInventoryPath({
			folder,
			inventoryFile,
			hasPath: files.existsSync,
		});
		if (!files.lstatSync(manifest, { throwIfNoEntry: false })?.isFile()) {
			if (
				partialProducts &&
				files
					.readdirSync(folder, { withFileTypes: true })
					.every(
						(entry) =>
							entry.isDirectory() &&
							[...partialProducts, FAMILY_OUTPUT_FOLDER].includes(entry.name),
					)
			)
				return;
			throw new Error("missing build inventory");
		}
		const { hashes } = readBuildInventory(manifest, (path) =>
			files.readFileSync(path, "utf8"),
		);
		if (
			!isDeepStrictEqual(
				hashes,
				buildOwnershipInventory(
					folder,
					files,
					manifest === join(folder, inventoryFile) ? inventoryFile : undefined,
				),
			)
		) {
			throw new Error("files differ from the build inventory");
		}
	} catch (error) {
		throw new Error(
			`output must be empty or contain a ${aboutWords.project} build: ${output} (${error.message}); move the folder aside or remove it`,
			{ cause: error },
		);
	}
};

const BUILD_SIGNALS = ["SIGINT", "SIGTERM"];

let buildSignalCleanup;

const stopWatchingBuildSignals = () => {
	for (const signal of BUILD_SIGNALS) process.off(signal, reraiseBuildSignal);
};

const reraiseBuildSignal = (signal) => {
	stopWatchingBuildSignals();
	process.kill(process.pid, signal);
};

const runWithBuildLock = (out, { lockSuffix, files }, operation) => {
	files.mkdirSync(dirname(out), { recursive: true });

	const lock = out + lockSuffix;

	clearImmediate(buildSignalCleanup);
	for (const signal of BUILD_SIGNALS)
		if (!process.listenerCount(signal, reraiseBuildSignal))
			process.on(signal, reraiseBuildSignal);

	try {
		try {
			// Keep the lock beside the output so replacing that output cannot release the lock.
			files.writeFileSync(lock, "", { flag: "wx" });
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
			files.rmSync(lock);
		}
	} finally {
		// Signals queued during a synchronous stage arrive after rollback and lock release.
		buildSignalCleanup = setImmediate(stopWatchingBuildSignals);
	}
};

const writeAssemblyMetadata = (
	root,
	destination,
	{ agents, metadata: { landing, robots }, assembly: { files, renderLanding } },
) => {
	files.writeFileSync(
		join(destination, landing.file),
		renderPageWithRobotsMetadata(
			renderPageWithContentPolicy(renderLanding(root, landing)),
			agents,
		),
	);
	files.writeFileSync(join(destination, robots), renderRobotsFile(agents));
};

const publishInventory = (folder, record, { inventoryFile, files }) => {
	const file = buildInventoryPath(folder, inventoryFile);
	const next = `${file}.next`;
	const legacy = join(folder, inventoryFile);
	files.mkdirSync(dirname(file), { recursive: true });
	const previous = files.existsSync(legacy) ? files.readFileSync(legacy) : null;
	try {
		files.writeFileSync(next, `${JSON.stringify(record)}\n`);
		if (previous) files.rmSync(legacy);
		files.renameSync(next, file);
	} catch (error) {
		if (previous && !files.existsSync(legacy))
			files.writeFileSync(legacy, previous);
		files.rmSync(next, { force: true });
		throw error;
	}
};

const writeOwnership = (folder, { inventoryFile, files }, stale = false) => {
	const hashes = buildOwnershipInventory(folder, files, inventoryFile);
	publishInventory(folder, stale ? { hashes, stale } : hashes, {
		inventoryFile,
		files,
	});
};

const formatAssemblySummary = (products, shared, { sources, delivery }) => {
	return `site: ${products.length} products, ${shared} shared files, ${sources.length + delivery.metadataFiles} files total`;
};

const writeCompleteSite = (root, registrations, { settings, assembly }) => {
	const { delivery } = settings;
	const { readAgents } = assembly;
	const destination = join(root, delivery.folder);
	const { sources, shared } = listDistributionMembers(root, registrations, {
		settings,
		assembly,
	});

	writeAssemblyMetadata(root, destination, {
		agents: readAgents(root),
		metadata: delivery,
		assembly,
	});
	writeOwnership(destination, {
		inventoryFile: delivery.inventoryFile,
		files: assembly.files,
	});

	return formatAssemblySummary(Object.keys(registrations), shared, {
		sources,
		delivery,
	});
};

const writeDestination = (out, { previous, files }, install) => {
	const existing = files.lstatSync(out, { throwIfNoEntry: false });

	if (existing) files.renameSync(out, previous);
	try {
		return install(Boolean(existing));
	} catch (error) {
		if (existing) files.renameSync(previous, out);
		throw error;
	}
};

// A failed product or final validation must leave a complete distribution available.
export const buildCompleteSite = (
	root,
	stages,
	{ assembly = physicalAssembly, ...settings },
) => {
	const { delivery } = settings;
	const { files, readRegistry, buildProduct, scratchParent } = assembly;
	const { SITES: registrationsByProduct } = readRegistry(root);
	const products = Object.keys(registrationsByProduct);
	const dist = join(root, delivery.folder);

	return runWithBuildLock(
		dist,
		{ lockSuffix: delivery.lockSuffix, files },
		() => {
			const existing = files.lstatSync(dist, { throwIfNoEntry: false });

			if (existing)
				checkDestination(dist, dist, {
					files,
					inventoryFile: delivery.inventoryFile,
					destinationPolicy: {
						partialProducts: products,
					},
				});

			const scratch = files.mkdtempSync(
				join(scratchParent(root, settings.scratch), delivery.buildPrefix),
			);
			const previous = join(scratch, delivery.previousFolder);
			let isAssemblyComplete = false;

			try {
				return writeDestination(dist, { previous, files }, () => {
					try {
						for (const product of products.toSorted(calculateTextOrder))
							buildProduct(root, product, stages);
						const summary = writeCompleteSite(root, registrationsByProduct, {
							settings,
							assembly,
						});
						isAssemblyComplete = true;

						return summary;
					} catch (error) {
						files.rmSync(dist, { recursive: true, force: true });
						throw error;
					}
				});
			} finally {
				// Keep the recovery copy if restoration itself fails.
				if (isAssemblyComplete || !files.existsSync(previous))
					files.rmSync(scratch, { recursive: true });
			}
		},
	);
};

export const buildProductWithOwnership = (
	root,
	product,
	{ stages, delivery, assembly = physicalAssembly },
) => {
	const { files, readRegistry, buildProduct } = assembly;
	const products = Object.keys(readRegistry(root).SITES);
	const dist = join(root, delivery.folder);

	return runWithBuildLock(
		dist,
		{ lockSuffix: delivery.lockSuffix, files },
		() => {
			const hasDelivery =
				files.existsSync(dist) && files.readdirSync(dist).length > 0;
			const needsFullBuild =
				hasDelivery &&
				(files.existsSync(
					resolveBuildInventoryPath({
						folder: dist,
						inventoryFile: delivery.inventoryFile,
						hasPath: files.existsSync,
					}),
				) ||
					files.existsSync(join(dist, product)));

			if (files.existsSync(dist))
				checkDestination(dist, dist, {
					files,
					inventoryFile: delivery.inventoryFile,
					destinationPolicy: {
						partialProducts: products,
					},
				});
			buildProduct(root, product, stages);
			if (needsFullBuild)
				writeOwnership(
					dist,
					{ inventoryFile: delivery.inventoryFile, files },
					true,
				);
			else if (!hasDelivery)
				files.rmSync(buildInventoryPath(dist, delivery.inventoryFile), {
					force: true,
				});
		},
	);
};
