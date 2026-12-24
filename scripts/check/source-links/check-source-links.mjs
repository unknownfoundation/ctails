// Read built anchors and source painters because some evidence links appear only when a product draws an answer.
import { readLogicalScriptAddress } from "../../shared/delivery/script-addresses.mjs";
import { realpathSync } from "node:fs";
import { join } from "node:path";
import { listProductsInBarOrder } from "../../../src/shared/build/places.mjs";
import {
	readDist,
	readParts,
	readBuiltCheckContext,
} from "../built-evidence/read-built-evidence.mjs";
import { listMarkupNodes } from "../../../src/shared/build/html.mjs";
import { listBrowserModulePaths } from "../../shared/browser-bundles/list-browser-modules.mjs";
import { buildProductPageBundle } from "../../shared/browser-bundles/build-product-page-bundle.mjs";
import {
	REVIEW_CASES_FILE,
	buildReviewEnvironment,
} from "../../../src/shared/build/review-addresses.mjs";
import {
	buildFileHash,
	readBuildInventory,
	resolveBuildInventoryPath,
} from "../../shared/delivery/read-distribution-inventory.mjs";
import { resolvePartMarkup } from "../built-evidence/read-parts.mjs";
import { checkSourceLinkExceptions } from "./check-source-link-exceptions.mjs";
import { readAnchors, findLinkFaults } from "./check-source-link-rules.mjs";
import { renderBrowserSources } from "./render-browser-sources.mjs";
import {
	readInlineScriptAnchors,
	readScriptAnchors,
} from "./read-script-evidence.mjs";

const DELIVERY_DIGEST = /^[a-f0-9]{64}$/;

const DOCUMENT_ORIGIN = "https://family.invalid";

const resolveDocumentName = (file, layout) => {
	return file.slice(layout.distributionPrefix.length);
};

const listScriptOwners = (pages, evidence) => {
	const owners = new Map();

	for (const page of pages) {
		const document = resolveDocumentName(page.file, evidence.layout);
		for (const node of listMarkupNodes(page.tree)) {
			if (node.name !== "script" || !node.attributes.src) continue;
			const url = new URL(
				node.attributes.src,
				new URL(document, DOCUMENT_ORIGIN),
			);
			if (url.origin !== DOCUMENT_ORIGIN) continue;
			const address = url.pathname.slice(1);
			if (!owners.has(address)) owners.set(address, []);
			owners.get(address).push(document);
		}
	}

	return owners;
};

const readDeliveryIdentity = (
	folder,
	assembled,
	{ findings, distributionEvidence: { hasPath, evidence }, readInventory },
) => {
	const markers = listProductsInBarOrder().map(
		(product) => `${product}/${REVIEW_CASES_FILE}`,
	);
	const file = resolveBuildInventoryPath({
		folder,
		inventoryFile: evidence.layout.buildInventoryFile,
		hasPath,
	});

	if (hasPath(file)) {
		try {
			const { hashes, stale } = readInventory(file);
			if (
				!hashes ||
				typeof hashes !== "object" ||
				Array.isArray(hashes) ||
				Object.values(hashes).some(
					(hash) => typeof hash !== "string" || !DELIVERY_DIGEST.test(hash),
				)
			) {
				throw new Error("invalid file hashes");
			}
			if (assembled && stale)
				throw new Error("shared resources may be stale; run the whole build");

			return {
				folder,
				hashes,
				modes: [markers.some((marker) => Object.hasOwn(hashes, marker))],
			};
		} catch (error) {
			findings.push(`${file}: cannot read build inventory (${error.message})`);
		}
	} else if (assembled)
		findings.push(`${file}: missing build inventory; assemble the site`);

	const isReviewBuild = markers.some((marker) => hasPath(join(folder, marker)));
	const isCompleteBuild = listProductsInBarOrder().every((product) =>
		hasPath(join(folder, product, evidence.layout.landingPage)),
	);

	return {
		folder,
		modes: isReviewBuild || isCompleteBuild ? [isReviewBuild] : [false, true],
	};
};

const readMatchingSourceBuild = (
	root,
	product,
	{
		script,
		asset,
		delivered,
		deferred,
		identity,
		bundle,
		pageRegistry,
		buildBundle,
	},
) => {
	if (!asset) return;
	if (
		identity.hashes &&
		identity.hashes[delivered] !== buildFileHash(asset.text)
	)
		return;
	if (deferred) return { emittedModules: undefined };

	for (const reviewAddresses of identity.modes) {
		const compiled = buildBundle(root, product, {
			script,
			pageRegistry,
			buildOptions: {
				environment: buildReviewEnvironment(process.env, { reviewAddresses }),
				bundle,
			},
		});
		if (compiled.text === asset.text) return compiled;
	}
};

const listDeliveredModulePaths = (
	imported,
	emitted,
	{ familySourceLinks, familyWebSearch },
) => {
	// Build-only templates are checked on their emitted pages.
	const contributing = new Set(emitted ?? imported);
	return imported.filter(
		(path) =>
			contributing.has(path) &&
			path !== familySourceLinks &&
			path !== familyWebSearch,
	);
};

const checkModuleScripts = ({
	bundle,
	checkContext,
	site: product,
	scripts,
	root,
	assets,
	owners,
	home,
	measures,
	findings,
	inspectAnchors,
	identity,
	pageRegistry,
	listModulePaths,
	buildBundle,
}) => {
	const bundles = new Set();

	if (!scripts) return bundles;
	for (const script of [
		scripts,
		...(scripts.deferred ? [scripts.deferred] : []),
	]) {
		const { entry, out } = script;
		const file = checkContext.evidence.layout.distributionPrefix + out;
		const asset = assets.find(
			({ file: path }) => readLogicalScriptAddress(path) === file,
		);
		const delivered =
			asset && resolveDocumentName(asset.file, checkContext.evidence.layout);
		if (asset) bundles.add(asset.file);
		try {
			const documents = owners.get(delivered) ?? [home];
			const imported = listModulePaths(root, entry);
			const matching = readMatchingSourceBuild(root, product, {
				script,
				asset,
				delivered,
				deferred: script !== scripts,
				identity,
				bundle,
				pageRegistry,
				buildBundle,
			});
			for (const path of listDeliveredModulePaths(
				imported,
				matching?.emittedModules,
				checkContext.evidence.sourceLinks,
			)) {
				const output = { path, file: path };
				measures.scripts++;
				inspectAnchors({
					site: product,
					output,
					anchors: readScriptAnchors(
						checkContext.readFileText(join(checkContext.root, path)),
					),
					kind: "script",
					documents,
				});
			}
			if (!matching) {
				findings.push(
					(asset?.path ?? file) +
						": differs from its source build; rebuild " +
						entry,
				);
			}
		} catch (error) {
			findings.push(
				`${entry}: could not inspect the browser module graph (${error.message})`,
			);
		}
	}

	return bundles;
};

const checkProductSources = async ({
	product,
	root,
	dist,
	home,
	checkContext,
	settings,
	findings,
	measures,
	checkAnchors,
	renderSources,
	resolvePartSettings,
}) => {
	const { evidence } = checkContext;

	if (!settings) return { registrations: new Map() };

	{
		const { scripts } = settings;
		const loaded = readParts(product, dist.assets, {
			markup: resolvePartMarkup,
			buildSettings: settings,
			resolvePartSettings,
			partChecks: {
				context: readBuiltCheckContext(product, checkContext),
				findings,
				checkContext,
			},
		});
		measures.parts += loaded.count;
		if (scripts) {
			try {
				for (const {
					output,
					page,
					anchors,
					kind = "producer",
				} of await renderSources(
					{ site: product, root, ...dist },
					evidence.sourceLinks,
					{ partDelivery: evidence.partDelivery, layout: evidence.layout },
				)) {
					checkAnchors({
						site: product,
						output,
						anchors,
						kind,
						documents: [page],
					});
				}
			} catch (error) {
				findings.push(
					`src/${product}/build/config.mjs: could not inspect the source painter (${error.message})`,
				);
			}
		}
		for (const part of loaded.documents) {
			checkAnchors({
				site: product,
				output: part,
				anchors: readAnchors(part.tree),
				kind: "part",
				documents: [home],
			});
		}

		return { registrations: loaded.registrations, scripts };
	}
};

const checkBuiltScripts = ({
	assets,
	bundles,
	registrations,
	owners,
	home,
	product,
	layout,
	measures,
	checkAnchors,
}) => {
	for (const asset of assets) {
		if (asset.kind !== "js" || bundles.has(asset.file)) continue;
		const registration = registrations.get(asset.file);
		// The part’s adapter covers its records, while embedded executable text needs its own read.
		const script = registration
			? asset.text.replace(registration, " ".repeat(registration.length))
			: asset.text;
		if (!script.trim()) continue;
		measures.scripts++;
		const documents = owners.get(resolveDocumentName(asset.file, layout)) ?? [
			home,
		];
		checkAnchors({
			site: product,
			output: asset,
			anchors: readScriptAnchors(script),
			kind: "script",
			documents,
		});
	}
};

const listSourceLinkProblems = async ({
	sites: products,
	buildSettings,
	assembled,
	reviewBuild,
	checkContext,
	bundle,
	readRepositoryRoot,
	readers,
}) => {
	const { root: repositoryRoot, distFolder, evidence } = checkContext;
	const root = readRepositoryRoot(repositoryRoot);
	const findings = [];
	const problems = [];
	const measures = { pages: 0, parts: 0, scripts: 0, anchors: 0 };
	let identity;

	const checkAnchors = ({
		site: product,
		output,
		anchors,
		kind,
		documents,
	}) => {
		measures.anchors += anchors.length;
		for (const anchor of anchors) {
			try {
				// Count a shared bundle as one write even if several pages expose its failure.
				const faults = new Map();
				for (const page of documents)
					for (const fault of findLinkFaults(
						{
							site: product,
							page,
							...output,
							kind,
							anchor,
						},
						evidence.sourceLinks,
					)) {
						faults.set(fault.rule, fault);
					}
				problems.push(...faults.values());
			} catch (error) {
				findings.push(
					`${output.path}:${anchor.line}: invalid link address (${error.message})`,
				);
			}
		}
	};

	for (const product of products) {
		const dist = readDist(product, checkContext, { assembled, reviewBuild });
		const owners = listScriptOwners(dist.pages, evidence);
		const home = `${product}/${evidence.layout.landingPage}`;
		if (!dist.pages.length)
			findings.push(`dist/${product}: read no built pages (build the site)`);
		measures.pages += dist.pages.length;
		for (const page of dist.pages) {
			const documents = [resolveDocumentName(page.file, evidence.layout)];
			checkAnchors({
				site: product,
				output: page,
				anchors: readAnchors(page.tree),
				kind: "page",
				documents,
			});
			checkAnchors({
				site: product,
				output: page,
				anchors: readInlineScriptAnchors(page.text),
				kind: "script",
				documents,
			});
		}
		const { scripts, registrations } = await checkProductSources({
			product,
			root,
			dist,
			home,
			checkContext,
			settings: buildSettings.get(product),
			findings,
			measures,
			checkAnchors,
			renderSources: readers.renderSources,
			resolvePartSettings: readers.resolvePartSettings,
		});
		if (scripts && !identity)
			identity = readDeliveryIdentity(
				assembled ?? join(repositoryRoot, distFolder),
				assembled,
				{
					findings,
					distributionEvidence: checkContext,
					readInventory: readers.readInventory,
				},
			);
		const bundles = checkModuleScripts({
			bundle,
			checkContext,
			site: product,
			scripts,
			root,
			assets: dist.assets,
			owners,
			home,
			measures,
			findings,
			inspectAnchors: checkAnchors,
			identity,
			pageRegistry: buildSettings.get(product)?.pageRegistry,
			listModulePaths: readers.listModulePaths,
			buildBundle: readers.buildBundle,
		});
		checkBuiltScripts({
			assets: dist.assets,
			bundles,
			registrations,
			owners,
			home,
			product,
			layout: evidence.layout,
			measures,
			checkAnchors,
		});
	}

	return { findings, problems, measures };
};

export const checkSourceLinks = async ({
	sites: products,
	buildSettings,
	assembled,
	exceptions,
	bundle,
	checkContext,
	reviewBuild,
	dry = false,
	readRepositoryRoot = realpathSync,
	renderSources = renderBrowserSources,
	readInventory = readBuildInventory,
	listModulePaths = listBrowserModulePaths,
	buildBundle = buildProductPageBundle,
	resolvePartSettings,
}) => {
	const activeProducts = products.filter((product) =>
		listProductsInBarOrder().includes(product),
	);

	if (!activeProducts.length && exceptions.problem?.missing)
		return { findings: [], reads: [] };

	const { findings, problems, measures } = await listSourceLinkProblems({
		sites: activeProducts,
		buildSettings,
		assembled,
		checkContext,
		reviewBuild,
		bundle,
		readRepositoryRoot,
		readers: {
			renderSources,
			readInventory,
			listModulePaths,
			buildBundle,
			resolvePartSettings,
		},
	});
	let used = 0;

	if (exceptions.problem) {
		findings.push(
			exceptions.file +
				": cannot read exception ledger (" +
				exceptions.problem.reason +
				")",
		);
	} else {
		const result = checkSourceLinkExceptions({
			problems,
			allowed: exceptions.value,
			label: exceptions.file,
			sites: activeProducts,
			dry,
		});
		used = result.used;
		findings.push(...result.findings);
	}

	if (!activeProducts.length) return { findings, reads: [] };

	return {
		findings,
		reads: [
			[measures.pages, "source-law pages"],
			[measures.parts, "loader parts"],
			[measures.scripts, "scripts"],
			[
				measures.anchors,
				"anchors",
				// biome-ignore lint/suspicious/noUnnecessaryConditions: The delivery loop can count pages with no anchors.
				measures.pages ? "the built pages contain no links" : undefined,
			],
			[used, "source-link exceptions", undefined, "used"],
		],
	};
};
