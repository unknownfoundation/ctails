// A product distribution includes only the resources its readers can reach and the required notices.
// Usage: <site>
import {
	writeOutputLine,
	writeProblemLine,
} from "../../shared/repository/output-lines.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { PRODUCT_DISCOVERY } from "../../shared/config/product-discovery.mjs";
import { PART_DELIVERY } from "../../shared/config/part-delivery.mjs";
import {
	buildSourceFileReader,
	ROOT,
} from "../../../src/shared/build/source-files.mjs";
import {
	readFileSync,
	writeFileSync,
	mkdirSync,
	readdirSync,
	statSync,
	copyFileSync,
	existsSync,
	unlinkSync,
	rmdirSync,
} from "node:fs";
import { dirname, join, relative, resolve, sep, posix } from "node:path";
import { buildPressScript } from "../../shared/browser-bundles/build-sound-script.mjs";
import { buildPartsLoaderScript } from "./build-parts-loader.mjs";
import { resolveParts } from "../../../src/shared/build/resolve-parts.mjs";
import {
	requireWeightBudgets,
	writeParts,
} from "../../shared/delivery/write-parts.mjs";
import WEIGHT_BUDGETS from "../../shared/config/weight-budgets.mjs";
import { WEIGHT_BUDGETS_FILE } from "../../shared/config/repository-layout.mjs";
import {
	FAMILY_OUTPUT_FOLDER,
	readSiteBuild,
} from "../../../src/shared/build/places.mjs";
import { listDiscoveredProducts } from "../../shared/repository/product-discovery.mjs";
import { resolveDistSource } from "./find-distribution-source.mjs";
import { BUNDLE_SETTINGS } from "../../shared/config/bundles.mjs";
import { DELIVERY_SUPPORT } from "../../shared/config/delivery-support.mjs";
import { DELIVERY } from "../site/settings.mjs";
import { FAMILY_ASSET_PATHS } from "../../shared/config/asset-paths.mjs";

import { listMarkupNodes, parseHtml } from "../../../src/shared/build/html.mjs";
import { calculateFirstLoadWeight } from "../../shared/delivery/first-load-weight.mjs";
import {
	buildScriptAddress,
	findScriptAddress,
	readLogicalScriptAddress,
} from "../../shared/delivery/script-addresses.mjs";

const EMBEDDED_OR_REMOTE_URL = /^(data|https?):/i;
const SHARED_FONT_PATH = /^shared\/fonts\/.*\.(?:woff2?|ttf|otf)$/i;
const FILE =
	/\.(css|js|mjs|json|svg|png|jpg|jpeg|webp|gif|ico|woff2?|ttf|otf)$/i;
const SCRIPT = /\.js$/;
const QUERY_OR_FRAGMENT = /[?#]/;
const REMOTE_ADDRESS = /^(?:[a-z]+:|\/\/)/i;
const SHARED_SCRIPT_ADDRESS = new RegExp(
	String.raw`(?<![\w/.-])(?:\.\./|/)?(${RegExp.escape(FAMILY_OUTPUT_FOLDER)}/[\w.%/-]+)`,
	"gi",
);
const LOCAL_ASSET_ATTRIBUTES = [
	"href",
	"src",
	"data-loader",
	"data-board-views",
];

const renderPageAddresses = (html, attributes, resolveAddress) => {
	const replacements = [];

	for (const { attributeLocations } of listMarkupNodes(parseHtml(html))) {
		for (const attribute of attributes) {
			const location = attributeLocations?.[attribute];
			if (!location) continue;
			const { start, end } = location;
			const original = html.slice(start, end);
			const address = resolveAddress(original);
			if (address !== original) replacements.push({ start, end, address });
		}
	}

	let output = html;

	for (const { start, end, address } of replacements.sort(
		(left, right) => right.start - left.start,
	))
		output = output.slice(0, start) + address + output.slice(end);

	return output;
};

const listDeclaredAssets = (site, { dist, screenStyles, scripts }) => [
	...(dist?.files ?? []),
	...Object.keys(screenStyles ?? {}).map((file) => join(site, file)),
	...(scripts?.deferred ? [scripts.deferred.out] : []),
];

const openDistributionInputs = (root, product) => {
	const settings = readSiteBuild(
		product,
		root,
		REPOSITORY_LAYOUT.distributionFolder,
	);
	if (!settings) return { root, product, settings };
	const availableProducts = listDiscoveredProducts(root, PRODUCT_DISCOVERY);
	return {
		root,
		product,
		settings,
		availableProducts,
		sources: buildSourceFileReader(root),
		source: resolveDistSource(root, product, {
			assets: FAMILY_ASSET_PATHS,
			delivery: DELIVERY,
			familyOutput: FAMILY_OUTPUT_FOLDER,
			availableProducts,
		}),
		made: {
			[DELIVERY_SUPPORT.press.at]: () =>
				buildPressScript(root, BUNDLE_SETTINGS, {
					support: DELIVERY_SUPPORT,
					environment: process.env,
				}),
			[DELIVERY_SUPPORT.loader.at]: () =>
				buildPartsLoaderScript(root, DELIVERY_SUPPORT.loader, BUNDLE_SETTINGS),
		},
		readBuild: (site) =>
			readSiteBuild(site, root, REPOSITORY_LAYOUT.distributionFolder),
		buildParts: (parts, pages) =>
			writeParts({
				delivery: PART_DELIVERY,
				root,
				budgets: requireWeightBudgets(WEIGHT_BUDGETS, WEIGHT_BUDGETS_FILE),
				dist: join(root, DELIVERY.folder),
				site: product,
				parts: resolveParts(root, parts, REPOSITORY_LAYOUT.distributionFolder),
				pages,
			}),
	};
};

class ProductDistribution {
	constructor(
		{
			root,
			product,
			settings,
			availableProducts,
			source,
			sources,
			made,
			readBuild,
			buildParts,
		},
		files,
		writeProblem,
	) {
		this.dist = join(root, DELIVERY.folder);
		this.siteDist = join(this.dist, product);
		this.product = product;
		this.settings = settings;
		this.availableProducts = availableProducts;
		this.source = source;
		this.sources = sources;
		this.made = made;
		this.readBuild = readBuild;
		this.buildParts = buildParts;
		this.files = files;
		this.writeProblem = writeProblem;
		this.copiedPaths = new Set();
		this.scriptAddresses = new Map();
		this.problems = 0;
		this.pruned = 0;
	}

	*listBuiltPages(folder) {
		for (const name of this.files.readdirSync(folder)) {
			const path = join(folder, name);
			if (this.files.statSync(path).isDirectory())
				yield* this.listBuiltPages(path);
			else if (name.endsWith(".html")) yield path;
		}
	}

	formatDistributionPath(abs) {
		return relative(this.dist, abs).split(sep).join(posix.sep);
	}

	writeHashedScript(path, bytes) {
		const at = buildScriptAddress(path, bytes);
		const output = join(this.dist, at);

		this.files.mkdirSync(dirname(output), { recursive: true });
		this.files.writeFileSync(output, bytes);
		this.copiedPaths.add(at);
		this.scriptAddresses.set(path, output);

		return output;
	}

	writeScriptAsset(abs, at) {
		const path = readLogicalScriptAddress(at);
		const generated = this.made[path];

		if (this.scriptAddresses.has(path)) return this.scriptAddresses.get(path);
		if (generated) return this.writeHashedScript(path, generated());

		const staged = join(this.dist, path);
		const sourcePath = this.files.existsSync(staged)
			? staged
			: this.findScript(staged);

		if (
			path.startsWith(`${this.product}/`) &&
			this.files.existsSync(sourcePath)
		)
			return this.writeHashedScript(path, this.files.readFileSync(sourcePath));

		const logical = this.source(path);
		const sources = this.sources;

		if (logical && sources.exists(logical))
			return this.writeHashedScript(path, sources.read(logical));

		this.noteProblem(`dist: no source for ${at}`);

		return abs;
	}

	writeDistributionAsset(abs) {
		const at = this.formatDistributionPath(abs);

		if (SCRIPT.test(at)) return this.writeScriptAsset(abs, at);
		if (this.copiedPaths.has(at)) return abs;

		const logical = this.source(at);
		let sourcePath;

		if (!(logical && this.sources.exists(logical))) {
			// Earlier stages can deliver an asset directly at its public address.
			const isAvailable =
				(logical || at.startsWith(`${this.product}/`)) &&
				this.files.statSync(abs, { throwIfNoEntry: false })?.isFile();

			if (!isAvailable) {
				this.noteProblem(`dist: no source for ${at}`);

				return abs;
			}
			sourcePath = abs;
		} else {
			sourcePath = this.sources.locate(logical);
			this.files.mkdirSync(dirname(abs), { recursive: true });
			if (sourcePath !== abs) this.files.copyFileSync(sourcePath, abs);
		}
		this.copiedPaths.add(at);
		if (at.endsWith(".css")) {
			const css = this.files
				.readFileSync(sourcePath, "utf8")
				.replace(/\/\*[\s\S]*?\*\//g, "");
			for (const match of css.matchAll(
				/url\(\s*(['"]?)(?<url>[^'")]+)\1\s*\)|@import\s+(['"])(?<imported>[^'"]+)\3/g,
			)) {
				const url = (match.groups.url || match.groups.imported)
					.split("#")[0]
					.split("?")[0];
				if (!url || EMBEDDED_OR_REMOTE_URL.test(url)) continue;
				this.writeDistributionAsset(resolve(dirname(abs), url));
			}
		}

		return abs;
	}

	writePageAddresses(page, attributes, resolveAddress) {
		const html = this.files.readFileSync(page, "utf8");
		const output = renderPageAddresses(html, attributes, resolveAddress);

		if (html !== output) this.files.writeFileSync(page, output);
	}

	writeAddressedAsset(page, address) {
		const url = address.split(QUERY_OR_FRAGMENT)[0];

		if (!url || REMOTE_ADDRESS.test(url) || !FILE.test(url)) return address;

		const local = resolve(dirname(page), url);
		const delivered = this.writeDistributionAsset(local);

		return delivered === local
			? address
			: relative(dirname(page), delivered).split(sep).join("/") +
					address.slice(url.length);
	}

	buildPartListAddress(page, scriptIndex) {
		return relative(dirname(page), join(this.dist, scriptIndex))
			.split(sep)
			.join("/");
	}

	readPageWeights(scriptIndex) {
		const dependencies = new Map();

		return this.pages.map((page) => {
			const html = this.files.readFileSync(page, "utf8");
			const output = renderPageAddresses(html, ["data-part-list"], () =>
				this.buildPartListAddress(page, scriptIndex),
			);
			const { bytes } = this.readWeight(page, {
				dist: this.dist,
				dependencies,
				includeLazyImages: false,
			});

			return {
				page: this.formatDistributionPath(page),
				// The deferred list changes the markup size alone on first load.
				bytes: bytes + Buffer.byteLength(output) - Buffer.byteLength(html),
			};
		});
	}

	readDeferredAssets(file) {
		const paths = JSON.parse(this.files.readFileSync(file, "utf8"));

		if (!Array.isArray(paths) || paths.some((path) => typeof path !== "string"))
			throw new Error(`${file}: expected a list of deferred asset paths`);

		return paths;
	}

	listBuiltPartScripts(parts) {
		if (!parts) return [];

		const folder = join(this.dist, parts.out);
		const index = join(folder, PART_DELIVERY.jsonIndex);

		if (!this.files.existsSync(index)) return [];

		const { parts: entries } = JSON.parse(
			this.files.readFileSync(index, "utf8"),
		);

		if (
			!Array.isArray(entries) ||
			entries.some(
				(entry) =>
					typeof entry?.file !== "string" ||
					posix.basename(entry.file) !== entry.file ||
					!SCRIPT.test(entry.file),
			)
		)
			throw new Error(`${index}: invalid loader part entries`);

		return entries.map(({ file }) => join(folder, file));
	}

	listSharedScriptResources(file) {
		if (
			!(
				SCRIPT.test(file) &&
				this.files.statSync(file, { throwIfNoEntry: false })?.isFile()
			)
		)
			return [];

		const text = this.files.readFileSync(file, "utf8");

		return [...text.matchAll(SHARED_SCRIPT_ADDRESS)]
			.map(([, at]) => at)
			.filter((at) => posix.normalize(at) === at && FILE.test(at));
	}

	listSiblingResources(folder, site, sibling) {
		const assets = listDeclaredAssets(site, sibling);

		if (sibling.dist?.deferredFiles) {
			const list = join(folder, sibling.dist.deferredFiles);
			if (this.files.existsSync(list))
				assets.push(...this.readDeferredAssets(list));
		}

		return [
			...assets.map(
				(at) =>
					this.scriptAddresses.get(at) ?? this.findScript(join(this.dist, at)),
			),
			...this.listBuiltPartScripts(sibling.parts),
		];
	}

	retainOtherSharedAssets(pathsToKeep) {
		const shared = `${FAMILY_OUTPUT_FOLDER}/`;
		const dependencies = new Map();
		const retainResources = (path) => {
			const { sizes } = this.readWeight(path, {
				dist: this.dist,
				dependencies,
				includeFonts: true,
				pageResources: ({ attributes }) =>
					LOCAL_ASSET_ATTRIBUTES.map((name) => attributes[name]).filter(
						Boolean,
					),
			});

			for (const file of sizes.keys()) {
				const at = this.formatDistributionPath(file);
				if (at.startsWith(shared)) pathsToKeep.add(at);
			}
		};

		retainResources(join(this.dist, DELIVERY.landing.file));
		for (const site of this.availableProducts) {
			if (site === this.product) continue;

			const folder = join(this.dist, site);
			if (!this.files.existsSync(folder)) continue;

			for (const page of this.listBuiltPages(folder)) retainResources(page);

			const sibling = this.readBuild(site);
			if (!sibling) continue;

			for (const delivered of this.listSiblingResources(
				folder,
				site,
				sibling,
			)) {
				retainResources(delivered);
				for (const resource of this.listSharedScriptResources(delivered))
					retainResources(join(this.dist, resource));
			}
		}
	}

	noteProblem(line) {
		this.problems++;
		this.writeProblem(line);
	}

	findScript(path) {
		return findScriptAddress(path, (folder) =>
			this.files.existsSync(folder) ? this.files.readdirSync(folder) : [],
		);
	}

	readWeight(page, options) {
		return calculateFirstLoadWeight(page, {
			...options,
			readText: (file) => this.files.readFileSync(file, "utf8"),
			readFileSize: (file) => {
				if (this.files.existsSync(file) && this.files.statSync(file).isFile())
					return this.files.statSync(file).size;
			},
		});
	}

	publishParts() {
		if (!this.settings.parts) return null;
		const result = this.buildParts(this.settings.parts, (scriptIndex) =>
			this.readPageWeights(scriptIndex),
		);
		for (const problem of result.problems) this.noteProblem(`dist: ${problem}`);
		if (result.scriptIndex)
			for (const page of this.pages)
				this.writePageAddresses(page, ["data-part-list"], () =>
					this.buildPartListAddress(page, result.scriptIndex),
				);
		for (const at of result.files) this.copiedPaths.add(at);
		return result;
	}

	applyPrune(folder, retainedPaths) {
		for (const name of this.files.readdirSync(folder)) {
			const path = join(folder, name);
			if (this.files.statSync(path).isDirectory()) {
				this.applyPrune(path, retainedPaths);
				if (!this.files.readdirSync(path).length) this.files.rmdirSync(path);
			} else if (!retainedPaths.has(this.formatDistributionPath(path))) {
				this.files.unlinkSync(path);
				this.pruned++;
			}
		}
	}

	pruneSharedAssets(faultCount, retainedPaths) {
		const sharedFolder = join(this.dist, FAMILY_OUTPUT_FOLDER);

		// An incomplete build cannot establish which shared files are unused.
		if (faultCount || !this.files.existsSync(sharedFolder)) return;

		this.retainOtherSharedAssets(retainedPaths);
		this.applyPrune(sharedFolder, retainedPaths);
	}

	publish() {
		this.pages = [...this.listBuiltPages(this.siteDist)];
		for (const page of this.pages)
			this.writePageAddresses(page, LOCAL_ASSET_ATTRIBUTES, (address) =>
				this.writeAddressedAsset(page, address),
			);
		for (const file of listDeclaredAssets(this.product, this.settings))
			this.writeDistributionAsset(join(this.dist, file));
		if (this.settings.dist?.deferredFiles)
			for (const at of this.readDeferredAssets(
				join(this.siteDist, this.settings.dist.deferredFiles),
			))
				this.writeDistributionAsset(join(this.dist, at));
		// Copyright and licence notices accompany their assets without adding a page request.
		for (const notice of [DELIVERY.codeLicence, DELIVERY.contentLicence])
			this.writeDistributionAsset(join(this.dist, notice));
		if ([...this.copiedPaths].some((path) => SHARED_FONT_PATH.test(path)))
			this.writeDistributionAsset(join(this.dist, DELIVERY.fontLicence));
		const partsWritten = this.publishParts();
		const retainedPaths = new Set([
			...this.pages.map((page) => this.formatDistributionPath(page)),
			...this.copiedPaths,
		]);
		this.applyPrune(this.siteDist, retainedPaths);
		this.pruneSharedAssets(this.problems, retainedPaths);
		const partsNote =
			partsWritten && !partsWritten.problems.length
				? `, ${partsWritten.list.length} part${partsWritten.list.length === 1 ? "" : "s"}`
				: "";
		return {
			code: this.problems ? 1 : 0,
			line: `dist ${this.product}: ${this.pages.length} page${this.pages.length === 1 ? "" : "s"}, ${this.copiedPaths.size} files${partsNote}, ${this.pruned} pruned, ${this.problems} faults`,
		};
	}
}

const physicalFiles = {
	readFileSync,
	writeFileSync,
	mkdirSync,
	readdirSync,
	statSync,
	copyFileSync,
	existsSync,
	unlinkSync,
	rmdirSync,
};

export const runDistributionBuild = (
	inputs,
	{ files = physicalFiles, writeProblem = writeProblemLine } = {},
) => {
	if (!inputs.settings)
		return {
			code: 2,
			line: "usage: node scripts/build/distribution/distribution.mjs <site>",
		};
	return new ProductDistribution(inputs, files, writeProblem).publish();
};

if (import.meta.main) {
	const report = runDistributionBuild(
		openDistributionInputs(ROOT, process.argv[2]),
	);
	(report.code === 2 ? writeProblemLine : writeOutputLine)(report.line);
	process.exit(report.code);
}
