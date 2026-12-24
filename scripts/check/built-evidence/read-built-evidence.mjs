// Built-page checks share delivery evidence and require the planted cases to reach their deciding branch.
import { readLogicalScriptAddress } from "../../shared/delivery/script-addresses.mjs";
import { readSettingsInput } from "../build-settings/read-settings-input.mjs";
import {
	readCheckBuildSettings,
	buildSettingsFailureReport,
} from "../build-settings/read-build-settings.mjs";
import { REVIEW_CASES_FILE } from "../../../src/shared/build/review-addresses.mjs";
import {
	isSourceRecordFile,
	readSourceRecord,
} from "../../../src/shared/build/source-record.mjs";
import { resolveLocaleNamespace } from "../../../src/shared/build/words.mjs";
import { basename, join, relative } from "node:path";
import { readdirSync } from "node:fs";
import { parseHtml } from "../../../src/shared/build/html.mjs";
import { resolveFieldPath } from "../../shared/records/record-references.mjs";
import {
	readRecord,
	buildRecordReaderFromEvidence,
} from "../texts/read-records.mjs";
import { readPart } from "../../shared/delivery/write-parts.mjs";
import { resolveParts } from "../../../src/shared/build/resolve-parts.mjs";
import { buildPartOutputPath } from "../../../src/shared/build/places.mjs";
import { FAMILY_GLOBAL_NAME } from "../../../src/shared/consts/family-global.mjs";
import { calculateFirstLoadWeight } from "../../shared/delivery/first-load-weight.mjs";

const BUILT_FILE = /\.(html|css|js|svg)$/;

const BINARY_DELIVERY =
	/\.(?:avif|gif|ico|jpe?g|png|webp|woff2?|otf|ttf|eot)$/i;

const readFileExtension = (path) => path.slice(path.lastIndexOf(".") + 1);

// Reader-text checks hold the product pages because the review index lists test inputs.
const isReviewCase = (name, reviewBuild) =>
	reviewBuild && name === REVIEW_CASES_FILE;

const readList = (
	{ file, value: list, problem },
	{ discoveredProducts, resolveRelativePath },
) => {
	if (problem) {
		const reason = problem.missing
			? "the list of the sites the check holds is missing"
			: `could not load the settings (${problem.reason})`;

		return { sites: [], findings: [`${resolveRelativePath(file)}: ${reason}`] };
	}

	if (
		!(
			Array.isArray(list) &&
			list.every((product) => typeof product === "string")
		)
	)
		return {
			sites: [],
			findings: [`${resolveRelativePath(file)}: is not a list of site names`],
		};

	const findings = [];

	for (const product of list)
		if (!discoveredProducts.includes(product))
			findings.push(
				`${resolveRelativePath(file)}: lists "${product}", which is no app of the repository`,
			);
	list.forEach((product, index) => {
		if (list.indexOf(product) !== index)
			findings.push(`${resolveRelativePath(file)}: lists "${product}" twice`);
	});

	return { sites: list, findings };
};

const readBuiltScope = ({
	check,
	policy,
	readPolicy,
	checkContext,
	selectProducts,
}) => {
	const { root, discoveredProducts } = checkContext;

	if (selectProducts)
		return { sites: selectProducts(discoveredProducts), findings: [] };
	if (!policy) return { sites: discoveredProducts, findings: [] };

	const scopeFile = policy.scopes[check] ?? check + policy.scopeSuffix;
	const scope = readSettingsInput(
		join(root, policy.folder, scopeFile),
		readPolicy,
	);

	return readList(scope, checkContext);
};

// Delivery laws hold all published text, including deferred and unreferenced files.
const readDelivery = (asked, findings, { reviewBuild, checkContext }) => {
	const {
		root: repositoryRoot,
		distFolder,
		discoveredProducts,
		hasPath,
		readFileText,
		resolveRelativePath,
		readDeliveryEntries = (folder) =>
			readdirSync(folder, { withFileTypes: true }),
	} = checkContext;
	const dist = join(repositoryRoot, distFolder);
	const products = asked
		? discoveredProducts.filter((product) => product === asked)
		: discoveredProducts;
	const groups = new Map();
	const coveredWordKeys = new Set();
	const readFile = (path, product) => {
		if (BINARY_DELIVERY.test(path) || isReviewCase(basename(path), reviewBuild))
			return;

		const kind = readFileExtension(path);
		const file = {
			path: resolveRelativePath(path),
			kind,
			text: readFileText(path),
		};

		if (!groups.has(product)) groups.set(product, { pages: [], assets: [] });
		if (kind === "html") {
			groups.get(product).pages.push({ ...file, tree: parseHtml(file.text) });
			coveredWordKeys.add(product);
		} else groups.get(product).assets.push(file);
	};
	const checkBuiltFile = (path, entry, product) => {
		try {
			if (!entry.isFile()) throw new Error("not a regular file");
			readFile(path, product ?? "family");
		} catch (error) {
			findings.push(
				`NOREAD ${resolveRelativePath(path)}: could not read delivery file (${error.message})`,
			);
		}
	};

	const listBuiltDescendants = (folder, product) => {
		try {
			for (const entry of readDeliveryEntries(folder)) {
				const path = join(folder, entry.name);
				if (entry.isDirectory()) {
					if (
						product ||
						!asked ||
						entry.name === "shared" ||
						entry.name === asked
					)
						listBuiltDescendants(path, product ?? entry.name);
				} else if (product || !asked) {
					checkBuiltFile(path, entry, product);
				}
			}
		} catch (error) {
			findings.push(
				`NOREAD ${resolveRelativePath(folder)}: could not read delivery folder (${error.message})`,
			);
		}
	};

	if (hasPath(dist)) listBuiltDescendants(dist, null);
	for (const product of products)
		if (!coveredWordKeys.has(product))
			findings.push(`${product}: no delivered page (build the site)`);

	return groups;
};

const listHeldProducts = ({
	dry,
	selectedProduct,
	discoveredProducts,
	listed,
}) => {
	if (dry) return selectedProduct ? [selectedProduct] : discoveredProducts;

	return listed.filter(
		(product) => !selectedProduct || product === selectedProduct,
	);
};

export const readDist = (
	product,
	checkContext,
	{ assembled, reviewBuild } = {},
) => {
	const {
		root: repositoryRoot,
		distFolder,
		listGeneratedFiles,
		resolveRelativePath,
		readFileText,
		readFirstLoad = calculateFirstLoadWeight,
	} = checkContext;
	const dist = assembled ?? join(repositoryRoot, distFolder);
	const folder = join(dist, product);
	const paths = listGeneratedFiles(
		folder,
		(name) => BUILT_FILE.test(name) && !isReviewCase(name, reviewBuild),
	);
	// Read shared resources through the selected product’s actual dependencies.
	const dependencies = new Map();
	const sharedPaths = new Set(
		paths
			.filter((file) => file.endsWith(".html"))
			.flatMap((page) => [
				...readFirstLoad(page, { dist, dependencies }).sizes.keys(),
			])
			.filter(
				(file) =>
					BUILT_FILE.test(file) &&
					!isReviewCase(basename(file), reviewBuild) &&
					!paths.includes(file),
			),
	);
	const files = [...paths, ...sharedPaths].map((file) => ({
		path: resolveRelativePath(file),
		file: resolveRelativePath(
			join(repositoryRoot, distFolder, relative(dist, file)),
		),
		kind: readFileExtension(file),
		text: readFileText(file),
	}));

	return {
		pages: files
			.filter((file) => file.kind === "html")
			.map((file) => ({ ...file, tree: parseHtml(file.text) })),
		assets: files.filter((file) => file.kind !== "html"),
	};
};

// A part’s source location can differ from its published address.
export const readParts = (
	product,
	assets,
	{
		markup,
		buildSettings,
		resolvePartSettings = resolveParts,
		partChecks: { context, findings, checkContext },
	},
) => {
	const {
		root: repositoryRoot,
		sourceFolder,
		distFolder,
		resolveRelativePath,
		evidence,
	} = checkContext;
	const productSourceFolder = join(repositoryRoot, sourceFolder, product);
	const config = join(productSourceFolder, evidence.layout.pageSettings);
	const documents = [];
	let count = 0;
	const registrations = new Map();

	try {
		const parts = resolvePartSettings(
			repositoryRoot,
			buildSettings?.parts,
			evidence.layout.distributionFolder,
		);
		if (parts === undefined) return { documents, count, registrations };
		if (!(parts?.out && Array.isArray(parts.files) && parts.files.length))
			throw new Error("invalid parts declaration");
		const assetsByPath = new Map(
			assets.map((asset) => [asset.file ?? asset.path, asset]),
		);
		const pathByLogicalScript = new Map(
			[...assetsByPath.keys()].map((path) => [
				readLogicalScriptAddress(path),
				path,
			]),
		);
		for (const { name } of parts.files) {
			const path = resolveRelativePath(
				buildPartOutputPath(join(repositoryRoot, distFolder), parts.out, name),
			);
			try {
				const file =
					assetsByPath.get(path) ??
					assetsByPath.get(pathByLogicalScript.get(path));
				if (!file) throw new Error("missing built registration");
				const { content, problem } = readPart(
					{ name, text: file.text },
					evidence.partDelivery,
				);
				if (problem) throw new Error(problem);
				const fragments = markup({ site: product, name, content, context });
				if (
					fragments.some(({ html }) => typeof html !== "string" || !html.trim())
				)
					throw new Error("part holds missing or empty markup");
				const delivered = file.file ?? file.path;
				registrations.set(
					delivered,
					`window.${FAMILY_GLOBAL_NAME}.parts.register(${JSON.stringify(name)},${JSON.stringify(content)});`,
				);
				documents.push(
					...fragments.map(({ at, html }) => ({
						path: at ? `${file.path}#${at}` : file.path,
						file: delivered,
						tree: parseHtml(html),
					})),
				);
				count++;
			} catch (error) {
				findings.push(`NOREAD ${path}: ${error.message}`);
			}
		}
	} catch (error) {
		findings.push(`NOREAD ${resolveRelativePath(config)}: ${error.message}`);
	}

	return { documents, count, registrations };
};

const readHeldResult = (
	product,
	{
		reviewBuild,
		readContext,
		partMarkup,
		findings,
		checkContext,
		checkPages,
		settingsByProduct,
		resolvePartSettings,
	},
) => {
	const dist = readDist(product, checkContext, { reviewBuild });
	const pages = dist.pages.length;
	let partsRead = 0;

	if (!dist.pages.length)
		findings.push(`${product}: no built page (build the site)`);

	let result;

	try {
		const sources = readContext(product);
		if (partMarkup) {
			const parts = readParts(product, dist.assets, {
				markup: partMarkup,
				buildSettings: settingsByProduct.get(product),
				resolvePartSettings,
				partChecks: {
					context: sources,
					findings,
					checkContext,
				},
			});
			partsRead += parts.count;
			dist.pages.push(...parts.documents);
		}
		result = checkPages({ site: product, ...dist, context: sources });
	} catch (error) {
		findings.push(
			`${product}: the check could not read what it holds the site to (${error.message})`,
		);

		return { pages, partsRead, didRead: false };
	}

	return { result, pages, partsRead, didRead: true };
};

// A plant proves the exact findings that make it a useful control.
export const checkPlants = (plants, checkPages) => {
	const failures = [];

	for (const plant of plants) {
		const formatPlantPath = (path) => `plant "${plant.name}" ${path}`;
		const pages = Object.entries(plant.pages ?? {}).map(([path, text]) => ({
			path: formatPlantPath(path),
			kind: "html",
			text,
			tree: parseHtml(text),
		}));
		const assets = Object.entries(plant.assets ?? {}).map(([path, text]) => ({
			path: formatPlantPath(path),
			kind: readFileExtension(path),
			text,
		}));
		const { findings } = checkPages({
			site: plant.site ?? "plant",
			pages,
			assets,
			context: plant.context ?? {},
			...plant.input,
		});
		const expectationsByFinding = new Map();
		// Reserve distinguishable findings for overlapping expectations.
		const isMatchingFinding = (expected, tried) => {
			for (const [index, finding] of findings.entries()) {
				if (tried.has(index) || !finding.includes(plant.expect[expected]))
					continue;
				tried.add(index);
				if (
					!expectationsByFinding.has(index) ||
					isMatchingFinding(expectationsByFinding.get(index), tried)
				) {
					expectationsByFinding.set(index, expected);

					return true;
				}
			}

			return false;
		};
		for (const [index, want] of plant.expect.entries())
			if (!isMatchingFinding(index, new Set()))
				failures.push(`plant "${plant.name}": no finding holds "${want}"`);
		for (const [index, finding] of findings.entries())
			if (!expectationsByFinding.has(index))
				failures.push(
					`plant "${plant.name}": a finding no plant expects: ${finding}`,
				);
	}

	return failures;
};

const checkWholeDelivery = (
	allSitesJudge,
	{ asked, findings, reviewBuild, checkContext },
) => {
	let deliveredFiles = 0;

	if (allSitesJudge) {
		findings.push(
			...checkPlants(allSitesJudge.plants, allSitesJudge.checkPages),
		);
		for (const [product, documents] of readDelivery(asked, findings, {
			reviewBuild,
			checkContext,
		})) {
			const result = allSitesJudge.checkPages({ site: product, ...documents });
			findings.push(...result.findings);
			deliveredFiles += result.counts["delivery files"];
		}
	}

	return deliveredFiles;
};

// Read product records only for the sites the check holds.
export const readBuiltCheckContext = (product, checkContext) => {
	const {
		root: repositoryRoot,
		sourceFolder,
		discoveredProducts,
		hasPath,
		readFileText,
		listCheckFiles,
		evidence,
		recordReaders,
	} = checkContext;
	const recordEvidence = { root: repositoryRoot, evidence, ...recordReaders };
	const readWordTree = (folder) =>
		Object.fromEntries(
			listCheckFiles(
				folder,
				(file) => isSourceRecordFile(file) && !file.endsWith(".schema.json"),
			).map((file) => [
				resolveLocaleNamespace(file),
				readSourceRecord(readFileText(file)),
			]),
		);
	const siteWords = readWordTree(
		join(repositoryRoot, sourceFolder, product, evidence.layout.localeFolder),
	);
	const crossProductWords = readWordTree(
		join(
			repositoryRoot,
			evidence.layout.familyFolder,
			evidence.layout.localeFolder,
		),
	);
	const resolveSupplementFile = (name) =>
		[
			join(
				repositoryRoot,
				sourceFolder,
				product,
				evidence.layout.supplementFolder,
				`${name}.json`,
			),
			join(
				repositoryRoot,
				evidence.layout.familyFolder,
				evidence.layout.supplementFolder,
				`${name}.json`,
			),
		].find(hasPath);

	return {
		policy: evidence.products[product] ?? {},
		resolve: buildRecordReaderFromEvidence(product, recordEvidence),
		readSetting: buildRecordReaderFromEvidence(product, recordEvidence),
		readSupplement(reference) {
			const hash = reference.indexOf("#");
			const name = hash < 0 ? reference : reference.slice(0, hash);
			const file = resolveSupplementFile(name);

			if (!file)
				return {
					found: false,
					why: `no supplement "${name}" in src/${product}/supplements/ or src/shared/supplements/`,
				};

			return resolveFieldPath(
				JSON.parse(readFileText(file)).values,
				hash < 0 ? "" : reference.slice(hash + 1),
			);
		},
		readWord(key) {
			// Locale keys use dots between members. A member may itself name a URL path.
			const resolveTreeWord = (tree) =>
				key
					.split(".")
					.reduce(
						(value, member) =>
							value && typeof value === "object" && Object.hasOwn(value, member)
								? value[member]
								: undefined,
						tree,
					);

			return resolveTreeWord(siteWords) ?? resolveTreeWord(crossProductWords);
		},
		readAwsCredits(creditProduct) {
			if (
				typeof creditProduct !== "string" ||
				!Object.hasOwn(evidence.creditRecords, creditProduct)
			)
				return {};

			const file = evidence.creditRecords[creditProduct];

			return readRecord(creditProduct, file.slice(0, -".json".length), {
				kind: undefined,
				recordEvidence,
			}).aws;
		},
		listClosedSets: () =>
			discoveredProducts
				.filter((candidateProduct) => candidateProduct.startsWith("cloud"))
				.flatMap((builtProduct) =>
					readRecord(builtProduct, "closed-sets", {
						kind: undefined,
						recordEvidence,
					}),
				),
	};
};

// Some findings need every site’s result, such as a policy row with no reader.
export const runBuilt = ({
	check,
	policy,
	readPolicy,
	plants,
	checkPages,
	units,
	partMarkup,
	context,
	checkContext,
	checkResults = () => [],
	allSitesJudge,
	selectProducts,
	emptyScope,
	initialFindings = [],
	readSettings,
	resolvePartSettings,
}) => {
	const {
		builtFlags: { dry, reviewBuild },
		discoveredProducts,
		selectedProduct,
		buildCheckReport,
	} = checkContext;
	const { sites: listed, findings } = readBuiltScope({
		check,
		policy,
		readPolicy,
		checkContext,
		selectProducts,
	});
	const readContext =
		context ?? ((product) => readBuiltCheckContext(product, checkContext));

	const held = listHeldProducts({
		dry,
		selectedProduct,
		discoveredProducts,
		listed,
	});
	const products = partMarkup
		? readCheckBuildSettings(checkContext, { products: held, readSettings })
		: { settingsByProduct: new Map() };

	if ("failure" in products)
		return buildSettingsFailureReport(check, products.failure);

	findings.push(...initialFindings);
	findings.push(...checkPlants(plants, checkPages));

	const asked = selectedProduct;

	if (asked && !discoveredProducts.includes(asked))
		findings.push(`${asked}: the site named is no app of the repository`);

	if (!held.length && emptyScope && !findings.length) findings.push(emptyScope);

	const counts = new Map(units.map(([unit]) => [unit, 0]));
	const results = [];
	let pagesRead = 0;
	let partsRead = 0;

	const options = {
		reviewBuild,
		readContext,
		partMarkup,
		findings,
		checkContext,
		checkPages,
		settingsByProduct: products.settingsByProduct,
		resolvePartSettings,
	};

	for (const product of held) {
		const {
			result,
			pages,
			partsRead: parsedParts,
			didRead,
		} = readHeldResult(product, options);

		pagesRead += pages;
		partsRead += parsedParts;
		if (!didRead) continue;
		findings.push(...result.findings);
		results.push(result);
		for (const [unit, count] of Object.entries(result.counts))
			counts.set(unit, (counts.get(unit) ?? 0) + count);
	}
	if (held.length > 0) findings.push(...checkResults(results));

	const deliveredFiles = checkWholeDelivery(allSitesJudge, {
		asked,
		findings,
		reviewBuild,
		checkContext,
	});

	const hasHeldProducts = held.length > 0;

	return buildCheckReport(check, findings, [
		[
			plants.length + (allSitesJudge?.plants.length ?? 0),
			"planted pages",
			"the check holds no planted page to prove itself on",
		],
		[held.length, "sites", undefined, "held"],
		[
			pagesRead,
			"pages",
			hasHeldProducts
				? "a held site has no built page (build the site)"
				: undefined,
		],
		...(partMarkup ? [[partsRead, "parts"]] : []),
		...units.map(([unit, reason]) => [
			counts.get(unit),
			unit,
			hasHeldProducts ? reason : undefined,
		]),
		...(allSitesJudge ? [[deliveredFiles, "delivery files"]] : []),
	]);
};
