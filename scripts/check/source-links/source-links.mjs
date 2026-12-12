// Every anchor follows the family source-link contract: read built documents, loader records, and source painters.
// Read literal script anchors and execute the declared source painters with shipped inputs.
// An assembled bundle must match the builder's inventory and the main bundle's recorded build mode.
// Standalone products without an inventory have no deferred byte identity; their source and anchors
// are still checked. A standalone main bundle without a mode marker may match either build mode.
// Dynamically generated anchors outside the known painters are not all observable without a browser.
//   node scripts/check/source-links/source-links.mjs [site] [--root=<folder>] [--dry]
import { readPageSettings } from "../../build/places.mjs";
import { readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { PUBLIC_PRODUCTS } from "../../build/places.mjs";
import { readDist, readParts, realContext } from "../built.mjs";
import { walk } from "../html.mjs";
import { pathExists, APPS, read, report, ROOT } from "../lib.mjs";
import { browserModulePaths } from "../../build/browser-bundle.mjs";
import { productPageBundle } from "../../build/page-script.mjs";
import {
	REVIEW_CASES_FILE,
	reviewBuildEnvironment,
} from "../../build/review-addresses.mjs";
import {
	BUILD_INVENTORY_FILE,
	buildFileHash,
	readBuildInventory,
} from "../../build/build-inventory.mjs";
import { partMarkup } from "../texts/parts.mjs";
import { reconcileExceptions } from "./exceptions.mjs";
import { anchorsIn, findLinkFaults } from "./judge.mjs";
import { renderBrowserSources } from "./producers.mjs";
import { inlineScriptAnchors, scriptAnchors } from "./script.mjs";

const CHECK = "source-links";
const EXCEPTIONS = "scripts/check/source-links";
const DOCUMENT_ORIGIN = "https://family.invalid";

function documentName(_site, file) {
	return file.slice("dist/".length);
}

function collectScriptOwners(site, pages) {
	const owners = new Map();
	for (const page of pages) {
		const document = documentName(site, page.file);
		for (const node of walk(page.tree)) {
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
}

function deliveryIdentity(folder, assembled, findings) {
	const markers = PUBLIC_PRODUCTS.map((site) => site + "/" + REVIEW_CASES_FILE);
	const file = join(folder, BUILD_INVENTORY_FILE);
	if (pathExists(file)) {
		try {
			const { hashes, stale } = readBuildInventory(folder);
			if (
				!hashes ||
				typeof hashes !== "object" ||
				Array.isArray(hashes) ||
				Object.values(hashes).some(
					(hash) => typeof hash !== "string" || !/^[a-f0-9]{64}$/.test(hash),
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
			findings.push(
				file + ": cannot read build inventory (" + error.message + ")",
			);
		}
	} else if (assembled)
		findings.push(file + ": missing build inventory; assemble the site");
	const review = markers.some((marker) => pathExists(join(folder, marker)));
	const complete = PUBLIC_PRODUCTS.every((site) =>
		pathExists(join(folder, site, "index.html")),
	);
	return { folder, modes: review || complete ? [review] : [false, true] };
}

function matchesSourceBuild(root, site, script, asset, deferred, identity) {
	if (!asset) return false;
	if (
		identity.hashes &&
		identity.hashes[script.out] !==
			buildFileHash(readFileSync(join(identity.folder, script.out)))
	)
		return false;
	if (deferred) return true;
	return identity.modes.some(
		(reviewAddresses) =>
			productPageBundle(
				root,
				site,
				script,
				reviewBuildEnvironment(process.env, { reviewAddresses }),
			).text === asset.text,
	);
}

function inspectModuleScripts({
	site,
	scripts,
	root,
	assets,
	owners,
	home,
	measures,
	findings,
	inspectAnchors,
	identity,
}) {
	const bundles = new Set();
	if (!scripts) return bundles;
	for (const script of [
		scripts,
		...(scripts.deferred ? [scripts.deferred] : []),
	]) {
		const { entry, out } = script;
		const file = "dist/" + out;
		bundles.add(file);
		try {
			const documents = owners.get(out) ?? [home];
			for (const path of browserModulePaths(root, entry)) {
				// These dynamic anchor templates are evaluated by the source painters, not by the literal script reader.
				if (
					[
						"src/shared/views/sources/source-links.mjs",
						"src/shared/views/sources/web-search-link.mjs",
					].includes(path)
				)
					continue;
				const output = { path, file: path };
				measures.scripts++;
				inspectAnchors({
					site,
					output,
					anchors: scriptAnchors(read(join(ROOT, path))),
					kind: "script",
					documents,
				});
			}
			const asset = assets.find((asset) => asset.file === file);
			if (
				!matchesSourceBuild(
					root,
					site,
					script,
					asset,
					script !== scripts,
					identity,
				)
			) {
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
}

async function collectSourceLinkProblems({ sites, assembled }) {
	const root = realpathSync(ROOT);
	const findings = [];
	const problems = [];
	const measures = { pages: 0, parts: 0, scripts: 0, anchors: 0 };
	let identity;

	function inspectAnchors({ site, output, anchors, kind, documents }) {
		measures.anchors += anchors.length;
		for (const anchor of anchors) {
			try {
				// A bundle can appear on multiple pages. Count the write once even when it fails on more than one.
				const faults = new Map();
				for (const page of documents)
					for (const fault of findLinkFaults({
						site,
						page,
						...output,
						kind,
						anchor,
					})) {
						faults.set(fault.rule, fault);
					}
				problems.push(...faults.values());
			} catch (error) {
				findings.push(
					`${output.path}:${anchor.line}: invalid link address (${error.message})`,
				);
			}
		}
	}

	for (const site of sites) {
		const dist = readDist(site, { assembled });
		const owners = collectScriptOwners(site, dist.pages);
		const home = site + "/index.html";
		if (!dist.pages.length)
			findings.push(`dist/${site}: read no built pages (build the site)`);
		measures.pages += dist.pages.length;
		for (const page of dist.pages) {
			const documents = [documentName(site, page.file)];
			inspectAnchors({
				site,
				output: page,
				anchors: anchorsIn(page.tree),
				kind: "page",
				documents,
			});
			inspectAnchors({
				site,
				output: page,
				anchors: inlineScriptAnchors(page.text),
				kind: "script",
				documents,
			});
		}
		let registrations = new Map();
		let scripts;
		if (pathExists(join(ROOT, "src", site, "pages/config.mjs"))) {
			scripts = readPageSettings(
				join(ROOT, "src", site, "pages/config.mjs"),
				ROOT,
			).scripts;
			const loaded = readParts(
				site,
				dist.assets,
				partMarkup,
				realContext(site),
				findings,
			);
			measures.parts += loaded.count;
			registrations = loaded.registrations;
			if (scripts) {
				try {
					for (const {
						output,
						page,
						anchors,
						kind = "producer",
					} of await renderBrowserSources({ site, root, ...dist })) {
						inspectAnchors({ site, output, anchors, kind, documents: [page] });
					}
				} catch (error) {
					findings.push(
						`src/${site}/pages/config.mjs: could not inspect the source painter (${error.message})`,
					);
				}
			}
			for (const part of loaded.documents) {
				inspectAnchors({
					site,
					output: part,
					anchors: anchorsIn(part.tree),
					kind: "part",
					documents: [home],
				});
			}
		}
		if (scripts && !identity)
			identity = deliveryIdentity(
				assembled ?? join(ROOT, "dist"),
				assembled,
				findings,
			);
		const bundles = inspectModuleScripts({
			site,
			scripts,
			root,
			assets: dist.assets,
			owners,
			home,
			measures,
			findings,
			inspectAnchors,
			identity,
		});
		for (const asset of dist.assets) {
			if (asset.kind !== "js" || bundles.has(asset.file)) continue;
			const registration = registrations.get(asset.file);
			// The part's registered data was already rendered with its own adapter. Read any executable text beside it.
			const script = registration
				? asset.text.replace(registration, " ".repeat(registration.length))
				: asset.text;
			if (!script.trim()) continue;
			measures.scripts++;
			const documents = owners.get(documentName(site, asset.file)) ?? [home];
			inspectAnchors({
				site,
				output: asset,
				anchors: scriptAnchors(script),
				kind: "script",
				documents,
			});
		}
	}
	return { findings, problems, measures };
}

export async function inspectSourceLinks({ sites, assembled, dry = false }) {
	const activeSites = sites.filter((site) => PUBLIC_PRODUCTS.includes(site));
	const ledger = join(ROOT, EXCEPTIONS, "allowed.json");
	if (!activeSites.length && !pathExists(ledger))
		return { findings: [], reads: [] };
	const { findings, problems, measures } = await collectSourceLinkProblems({
		sites: activeSites,
		assembled,
	});
	let used = 0;
	try {
		const allowed = JSON.parse(read(ledger));
		const result = reconcileExceptions({
			problems,
			allowed,
			sites: activeSites,
			dry,
		});
		used = result.used;
		findings.push(...result.findings);
	} catch (error) {
		findings.push(
			EXCEPTIONS + ": cannot read exception ledger (" + error.message + ")",
		);
	}

	if (!activeSites.length) return { findings, reads: [] };
	return {
		findings,
		reads: [
			[measures.pages, "source-law pages"],
			[measures.parts, "loader parts"],
			[measures.scripts, "scripts"],
			[
				measures.anchors,
				"anchors",
				measures.pages ? "the built pages contain no links" : undefined,
			],
			[used, "source-link exceptions", undefined, "used"],
		],
	};
}

if (
	process.argv[1] &&
	pathExists(process.argv[1]) &&
	realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
	const { findings, reads } = await inspectSourceLinks({
		sites: APPS,
		dry: process.argv.includes("--dry"),
	});
	report(
		CHECK,
		findings,
		reads.length
			? reads
			: [[0, "public products", "select or build a public product"]],
	);
}
