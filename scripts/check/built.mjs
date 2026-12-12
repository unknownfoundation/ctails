// What the checks of the built pages share (texts, closed-words, notices, laws): the list of sites a check holds, the
// pages and files of a site's dist/ as the build wrote them, the proof of a check on its planted pages, and the count
// line. A check holds a site only once the site is on the check's own list, `scripts/check/<check>/sites.json`; with
// the list empty the check still runs its planted pages and says it held no site. `--dry` reads the named site, or every
// site, though the list does not hold it: the count before a site joins the list.
import { readPageSettings } from "../build/places.mjs";
import { localeNamespace } from "../build/words.mjs";
import { join, relative } from "node:path";
import { readdirSync } from "node:fs";
import {
	pathExists,
	ROOT,
	ALL_APPS,
	only,
	rel,
	read,
	walk,
	report,
} from "./lib.mjs";
import { parse } from "./html.mjs";
import { follow } from "./refs.mjs";
import { readRecord, recordReader } from "./texts/records.mjs";
import { readPart, resolveParts } from "../build/parts.mjs";
import { firstLoad } from "../lib/first-load.mjs";

const CHECK_FOLDER = join("scripts", "check");
const SITES_FILE = "sites.json";
const DRY = process.argv.includes("--dry");
const BUILT_FILE = /\.(html|css|js|svg)$/;
const BINARY_DELIVERY =
	/\.(?:avif|gif|ico|jpe?g|png|webp|woff2?|otf|ttf|eot)$/i;
const CROSS_PRODUCT_FOLDER = "src/shared";
const LOCALES_FOLDER = "locales";
const SUPPLEMENTS_FOLDER = "supplements";

const kindOf = (path) => path.slice(path.lastIndexOf(".") + 1);
const jsonFiles = (folder) => walk(folder, (name) => name.endsWith(".json"));

// a file a check keeps beside its script (its list of sites, its table of words), read in the tree the run checks: a
// made tree under `--root` holds its own
export const checkFile = (check, name) => join(ROOT, CHECK_FOLDER, check, name);

// the sites the check holds: its list, each an app of the repository; the findings say what is wrong with the list
function readList(check) {
	const file = checkFile(check, SITES_FILE);
	if (!pathExists(file))
		return {
			sites: [],
			findings: [
				`${rel(file)}: the list of the sites the check holds is missing`,
			],
		};
	let list;
	try {
		list = JSON.parse(read(file));
	} catch (error) {
		return {
			sites: [],
			findings: [`${rel(file)}: is not JSON (${error.message})`],
		};
	}
	if (!Array.isArray(list) || !list.every((site) => typeof site === "string"))
		return {
			sites: [],
			findings: [`${rel(file)}: is not a list of site names`],
		};
	const findings = [];
	for (const site of list)
		if (!ALL_APPS.includes(site))
			findings.push(
				`${rel(file)}: lists "${site}", which is no app of the repository`,
			);
	list.forEach((site, index) => {
		if (list.indexOf(site) !== index)
			findings.push(`${rel(file)}: lists "${site}" twice`);
	});
	return { sites: list, findings };
}

// a site's built pages (each parsed) and the other files its pages load, as the build wrote them
export function readDist(site, { assembled } = {}) {
	const dist = assembled ?? join(ROOT, "dist");
	const folder = join(dist, site);
	const paths = walk(folder, (name) => BUILT_FILE.test(name));
	// Include the shared assets a product actually consumes, not its neighbours' assets.
	const dependencies = new Map();
	const shared = new Set(
		paths
			.filter((file) => file.endsWith(".html"))
			.flatMap((page) => [
				...firstLoad(page, { dist, dependencies }).sizes.keys(),
			])
			.filter((file) => BUILT_FILE.test(file) && !paths.includes(file)),
	);
	const files = [...paths, ...shared].map((file) => ({
		path: rel(file),
		file: rel(join(ROOT, "dist", relative(dist, file))),
		kind: kindOf(file),
		text: read(file),
	}));
	return {
		pages: files
			.filter((file) => file.kind === "html")
			.map((file) => ({ ...file, tree: parse(file.text) })),
		assets: files.filter((file) => file.kind !== "html"),
	};
}

// Delivery laws hold all published text, including deferred and unreferenced files.
function readDelivery(asked, findings) {
	const dist = join(ROOT, "dist");
	const sites = asked ? ALL_APPS.filter((site) => site === asked) : ALL_APPS;
	const groups = new Map();
	const covered = new Set();
	function readFile(path, site) {
		if (BINARY_DELIVERY.test(path)) return;
		const kind = kindOf(path);
		const file = { path: rel(path), kind, text: read(path) };
		if (!groups.has(site)) groups.set(site, { pages: [], assets: [] });
		if (kind === "html") {
			groups.get(site).pages.push({ ...file, tree: parse(file.text) });
			covered.add(site);
		} else groups.get(site).assets.push(file);
	}
	function visit(folder, site) {
		try {
			for (const entry of readdirSync(folder, { withFileTypes: true })) {
				const path = join(folder, entry.name);
				if (entry.isDirectory()) {
					if (site || !asked || entry.name === "shared" || entry.name === asked)
						visit(path, site ?? entry.name);
				} else if (site || !asked) {
					try {
						if (!entry.isFile()) throw new Error("not a regular file");
						readFile(path, site ?? "family");
					} catch (error) {
						findings.push(
							`NOREAD ${rel(path)}: could not read delivery file (${error.message})`,
						);
					}
				}
			}
		} catch (error) {
			findings.push(
				`NOREAD ${rel(folder)}: could not read delivery folder (${error.message})`,
			);
		}
	}
	if (pathExists(dist)) visit(dist, null);
	for (const site of sites)
		if (!covered.has(site))
			findings.push(`${site}: no delivered page (build the site)`);
	return groups;
}

// The build writes each registration to dist/<out>/<name>.js. Its source can live elsewhere.
export function readParts(site, assets, markup, context, findings) {
	const app = join(ROOT, "src", site);
	const config = join(app, "pages/config.mjs");
	const documents = [];
	let count = 0;
	const registrations = new Map();
	try {
		const parts = resolveParts(
			ROOT,
			site,
			readPageSettings(config, ROOT).parts,
		);
		if (parts === undefined) return { documents, count, registrations };
		if (!parts?.out || !Array.isArray(parts.files) || !parts.files.length)
			throw new Error("invalid parts declaration");
		const byPath = new Map(
			assets.map((asset) => [asset.file ?? asset.path, asset]),
		);
		for (const { name } of parts.files) {
			const path = rel(join(ROOT, "dist", parts.out, name + ".js"));
			try {
				const file = byPath.get(path);
				if (!file) throw new Error("missing built registration");
				const { content, problem } = readPart({ name, text: file.text });
				if (problem) throw new Error(problem);
				const fragments = markup({ site, name, content, context });
				if (
					fragments.some(({ html }) => typeof html !== "string" || !html.trim())
				)
					throw new Error("part holds missing or empty markup");
				registrations.set(
					path,
					`window.CTales.parts.register(${JSON.stringify(name)},${JSON.stringify(content)});`,
				);
				documents.push(
					...fragments.map(({ at, html }) => ({
						path: at ? file.path + "#" + at : file.path,
						file: path,
						tree: parse(html),
					})),
				);
				count++;
			} catch (error) {
				findings.push(`NOREAD ${path}: ${error.message}`);
			}
		}
	} catch (error) {
		findings.push(`NOREAD ${rel(config)}: ${error.message}`);
	}
	return { documents, count, registrations };
}

// Proves a check on its planted pages: each plant is a page (or more) with the findings it must give, each by a text a
// finding holds; a finding no plant expects, or an expected one that does not come, is a failure of the check itself.
export function prove(plants, judge) {
	const failures = [];
	for (const plant of plants) {
		const label = (path) => `plant "${plant.name}" ${path}`;
		const pages = Object.entries(plant.pages ?? {}).map(([path, text]) => ({
			path: label(path),
			kind: "html",
			text,
			tree: parse(text),
		}));
		const assets = Object.entries(plant.assets ?? {}).map(([path, text]) => ({
			path: label(path),
			kind: kindOf(path),
			text,
		}));
		const { findings } = judge({
			site: plant.site ?? "plant",
			pages,
			assets,
			context: plant.context ?? {},
			...plant.input,
		});
		const matched = new Map();
		// An overlapping expectation may need to relinquish its first hit to another expectation.
		function match(expected, tried) {
			for (const [index, finding] of findings.entries()) {
				if (tried.has(index) || !finding.includes(plant.expect[expected]))
					continue;
				tried.add(index);
				if (!matched.has(index) || match(matched.get(index), tried)) {
					matched.set(index, expected);
					return true;
				}
			}
			return false;
		}
		for (const [index, want] of plant.expect.entries())
			if (!match(index, new Set()))
				failures.push(`plant "${plant.name}": no finding holds "${want}"`);
		for (const [index, finding] of findings.entries())
			if (!matched.has(index))
				failures.push(
					`plant "${plant.name}": a finding no plant expects: ${finding}`,
				);
	}
	return failures;
}

// A page's field marks resolve in its product's page records, beside the site's supplements and its
// words. Read when a held site is read, never before.
export function realContext(site) {
	const wordTree = (folder) =>
		Object.fromEntries(
			jsonFiles(folder).map((file) => [
				localeNamespace(file),
				JSON.parse(read(file)),
			]),
		);
	const siteWords = wordTree(join(ROOT, "src", site, LOCALES_FOLDER));
	const crossProductWords = wordTree(
		join(ROOT, CROSS_PRODUCT_FOLDER, LOCALES_FOLDER),
	);
	const supplementFile = (name) =>
		[
			join(ROOT, "src", site, SUPPLEMENTS_FOLDER, `${name}.json`),
			join(ROOT, CROSS_PRODUCT_FOLDER, SUPPLEMENTS_FOLDER, `${name}.json`),
		].find(pathExists);
	return {
		resolve: recordReader(site),
		setting: recordReader(site),
		// the value a reference names in a supplement's `values` (a site's own, else the family's)
		supplement(ref) {
			const hash = ref.indexOf("#");
			const name = hash < 0 ? ref : ref.slice(0, hash);
			const file = supplementFile(name);
			if (!file)
				return {
					found: false,
					why: `no supplement "${name}" in src/${site}/supplements/ or src/shared/supplements/`,
				};
			return follow(
				JSON.parse(read(file)).values,
				hash < 0 ? "" : ref.slice(hash + 1),
			);
		},
		// the word a key names in the site's words, else the family's (a file of each may share a name and hold different
		// keys), or undefined; a key's number is a position in a list (`about.foot.lines.0`)
		word(key) {
			// Locale keys use dots between members. A member may itself name a URL path.
			const lookup = (tree) =>
				key
					.split(".")
					.reduce(
						(value, member) =>
							value && typeof value === "object" && Object.hasOwn(value, member)
								? value[member]
								: undefined,
						tree,
					);
			return lookup(siteWords) ?? lookup(crossProductWords);
		},
		aws(product) {
			if (product === "cloudsoup") return readRecord(product, "index").aws;
			if (product === "cloudsunset")
				return readRecord(product, "about/site").aws;
			if (product === "cloudforest")
				return readRecord(product, "about/credits").aws;
			if (product === "cloudballoon") return readRecord(product, "about").aws;
			return {};
		},
		closedSets: () =>
			ALL_APPS.filter((product) => product.startsWith("cloud")).flatMap(
				(product) => readRecord(product, "closed-sets"),
			),
	};
}

// Runs a check of the built pages: `judge({ site, pages, assets, context })` gives `{ findings, counts }` for one site (or
// one plant); `units` names each count the judge returns that a held site must have at least one of, with the reason
// it must; `after(results)` gives the findings that need every held site read (a list row no page used).
export function runBuilt({
	check,
	plants,
	judge,
	units,
	partMarkup,
	requireHeld = false,
	context = realContext,
	after = () => [],
	allSitesJudge,
}) {
	const { sites: listed, findings } = readList(check);
	findings.push(...prove(plants, judge));
	const asked = only;
	if (asked && !ALL_APPS.includes(asked))
		findings.push(`${asked}: the site named is no app of the repository`);
	const held = DRY
		? asked
			? [asked]
			: ALL_APPS
		: listed.filter((site) => !asked || site === asked);
	if (requireHeld && asked && ALL_APPS.includes(asked) && !held.length) {
		findings.push(
			`${asked}: outside the held scope; run npm run check -- ${check} ${asked} --dry to audit it`,
		);
	}
	const counts = new Map(units.map(([unit]) => [unit, 0]));
	const results = [];
	let pagesRead = 0;
	let partsRead = 0;
	for (const site of held) {
		const dist = readDist(site);
		pagesRead += dist.pages.length;
		if (!dist.pages.length)
			findings.push(`${site}: no built page (build the site)`);
		let result;
		try {
			const sources = context(site);
			if (partMarkup) {
				const parts = readParts(
					site,
					dist.assets,
					partMarkup,
					sources,
					findings,
				);
				partsRead += parts.count;
				dist.pages.push(...parts.documents);
			}
			result = judge({ site, ...dist, context: sources });
		} catch (error) {
			findings.push(
				`${site}: the check could not read what it holds the site to (${error.message})`,
			);
			continue;
		}
		findings.push(...result.findings);
		results.push(result);
		for (const [unit, count] of Object.entries(result.counts))
			counts.set(unit, (counts.get(unit) ?? 0) + count);
	}
	if (held.length > 0) findings.push(...after(results));
	let deliveredFiles = 0;
	if (allSitesJudge) {
		findings.push(...prove(allSitesJudge.plants, allSitesJudge.judge));
		for (const [site, documents] of readDelivery(asked, findings)) {
			const result = allSitesJudge.judge({ site, ...documents });
			findings.push(...result.findings);
			deliveredFiles += result.counts["delivery files"];
		}
	}
	const holdsSite = held.length > 0;
	return report(check, findings, [
		[
			plants.length + (allSitesJudge?.plants.length ?? 0),
			"planted pages",
			"the check holds no planted page to prove itself on",
		],
		[held.length, "sites", undefined, "held"],
		[
			pagesRead,
			"pages",
			holdsSite ? "a held site has no built page (build the site)" : undefined,
		],
		...(partMarkup ? [[partsRead, "parts"]] : []),
		...units.map(([unit, reason]) => [
			counts.get(unit),
			unit,
			holdsSite ? reason : undefined,
		]),
		...(allSitesJudge ? [[deliveredFiles, "delivery files"]] : []),
	]);
}
