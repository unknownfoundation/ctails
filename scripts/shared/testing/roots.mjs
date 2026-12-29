// Comparisons use an explicit reference. Its registry determines whether to open a state at its design address.

import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readPageRegistry } from "../../../src/shared/build/read-page-registry.mjs";
import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";
import {
	readSourceRecord,
	readProductRecordValue,
	resolveProductRecordPath,
	resolveSourceRecordPath,
} from "../../../src/shared/build/source-record.mjs";
import { REPOSITORY_LAYOUT } from "../config/repository-layout.mjs";
import { writeOutputLine } from "../repository/output-lines.mjs";
import {
	openBuildReference,
	productPages,
	referenceBuildRoot,
	referenceSourceFile,
	requireBuiltHtml,
} from "../build-comparison/build-reference.mjs";

export const ROOT = resolve(
	dirname(fileURLToPath(import.meta.url)),
	"..",
	"..",
	"..",
);

// the exit of a run the browser or a root failed under (1 is a difference found, 2 a wrong call)
export const RUN_FAILED = 3;

// an address of the state's own page (a query or an anchor, or nothing), and where a page's path ends in an address
const OF_THE_PAGE = /^[?#]|^$/;

const PAGE_END = /[?#]/;

const TRAILING_SLASH = /\/$/;

const SITE_NAME = /^[a-z][a-z0-9-]*$/;

const sources = buildSourceFileReader(ROOT);

const normalizeSourceName = (path) =>
	(path instanceof URL ? fileURLToPath(path) : path).replace(
		TRAILING_SLASH,
		"",
	);

const buildDistributionPath = (root) => (page) => join(root, "dist", page);

export const resolveSourcePath = (path) =>
	sources.resolvePhysicalFile(resolve(ROOT, normalizeSourceName(path)));

export const resolveSourceUrl = (path) =>
	pathToFileURL(resolveSourcePath(path));

export const readFixtureSourceRecord = (path) =>
	readSourceRecord(readFileSync(resolveSourceUrl(path), "utf8"));

export const readFixtureProductRecord = (product, file, schemaName) => {
	const path = resolveProductRecordPath(product, file, {
		exists: sources.exists,
		schemaName,
	});
	return readProductRecordValue(sources.read(path, "utf8"), path);
};

export const listSourceEntries = (path) =>
	sources.entries(normalizeSourceName(path));

export const listSourceNames = (path) =>
	listSourceEntries(path).map((entry) => entry.name);

export const copyFixtureFiles = (root, paths) => {
	for (const path of paths.toSorted()) {
		const source = resolveSourcePath(path);
		const destination = join(root, relative(ROOT, source));
		mkdirSync(dirname(destination), { recursive: true });
		copyFileSync(source, destination);
	}
};

export const copySourceFolder = (folder, destination) => {
	mkdirSync(destination, { recursive: true });
	for (const entry of listSourceEntries(folder)) {
		const path = join(normalizeSourceName(folder), entry.name);
		const target = join(destination, entry.name);
		if (entry.isDirectory()) copySourceFolder(path, target);
		else copyFileSync(resolveSourcePath(path), target);
	}
};

// An executable copy keeps physical module neighbours.
export const copySourceTree = (destination, folders, include = () => true) => {
	const listFilesIn = (folder) => {
		return listSourceEntries(folder).flatMap((entry) => {
			if (entry.name === "dist") return [];
			const path = join(folder, entry.name);
			if (!include(path)) return [];
			return entry.isDirectory() ? listFilesIn(path) : [path];
		});
	};
	copyFixtureFiles(destination, folders.flatMap(listFilesIn));
};

// a flag's value, `--<name>=<value>`, or the default
export const flag = (args, name, d) => {
	const at = `--${name}=`,
		a = args.find((x) => x.startsWith(at));
	return a ? a.slice(at.length) : d;
};

export const resolveCandidateRoot = (candidate = ROOT) => resolve(candidate);

// the sites a run names: one, or all that hold a registry of pages; held to an earlier copy, "all" keeps the sites that
// copy has built (a site newer than a tag is named and left out)
export const sitesOf = (which, args = []) => {
	if (!which) return [];
	const root = resolveCandidateRoot(flag(args, "root", undefined));
	const selectedSources = buildSourceFileReader(root);
	const sites = (
		which === "all"
			? selectedSources.entries("src").map((entry) => entry.name)
			: [which]
	).filter(
		(site) =>
			SITE_NAME.test(site) &&
			selectedSources.exists(
				resolveSourceRecordPath(
					join(root, "src", site, REPOSITORY_LAYOUT.pageRegistry),
					selectedSources.exists,
				),
			),
	);
	const against = flag(args, "against", "");
	if (which !== "all" || !against) return sites;
	const reference = openBuildReference(against, root);
	try {
		const selected = sites.filter((site) => {
			const built = productPages(reference.root, site, true).length;
			if (!built)
				writeOutputLine(`== ${site}: not built in ${against}, left out`);
			return built;
		});
		if (!selected.length)
			throw new Error(
				`Reference ${against} has no comparable built HTML. Supply a prepared build folder.`,
			);
		return selected;
	} finally {
		reference.close();
	}
};

export const registry = (site, root = ROOT, historical = false) => {
	const registrySources = buildSourceFileReader(root);
	const name = REPOSITORY_LAYOUT.pageRegistry;
	const file = historical
		? referenceSourceFile(root, site, name)
		: resolveSourceRecordPath(
				join(root, "src", site, name),
				registrySources.exists,
			);

	return readPageRegistry(file, registrySources.read);
};

// A sweep uses the site's sample where one is declared.
// every page of its registry; a sample page the registry does not hold stops the run
export const sweepOf = (reg, sample) => {
	if (sample === null) return Object.keys(reg.pages);
	const stray = sample.filter((p) => !(p in reg.pages));
	if (stray.length)
		throw new Error(
			`the sweep names pages its registry does not hold: ${stray.join(", ")}`,
		);
	return sample;
};

// the page an address opens and its query and anchor: a query or an anchor alone (or nothing) is of `page`, the
// state's own; an address that opens with a path names its own page
export const pageAndRest = (page, address) => {
	if (OF_THE_PAGE.test(address)) return { page, rest: address };
	const at = address.search(PAGE_END);
	return at < 0
		? { page: address, rest: "" }
		: { page: address.slice(0, at), rest: address.slice(at) };
};

const url = (source, page, state = "") => {
	const at = pageAndRest(page, state);
	return pathToFileURL(source.path(at.page)).href + at.rest;
};

// a state as a registry holds it: its page and its state, for a state of one page is no state of another
export const knownAs = (s) => `${s.page}${s.state || ""}`;

// The motion a page plays on its own: the states that say what plays and the animations that no press starts.
export const listArrivalMotions = ({ states, animations = [] }) =>
	[
		...states.filter(({ plays }) => plays),
		...animations.filter(({ press }) => !press),
	].map((motion) => ({
		...motion,
		name: motion.page + (motion.state || " (plain)"),
	}));

const addressesOf = (root, site) => {
	const path = referenceSourceFile(root, site, REPOSITORY_LAYOUT.pageRegistry);
	return new Set(path ? readPageRegistry(path).states.map(knownAs) : []);
};

export const roots = (
	site,
	args,
	{
		comparison = true,
		hasPath = existsSync,
		openReference = openBuildReference,
		buildRoot = referenceBuildRoot,
		checkBuilt = requireBuiltHtml,
		readAddresses = addressesOf,
	} = {},
) => {
	const rootB = resolveCandidateRoot(flag(args, "root", undefined));
	const b = {
		name: rootB === ROOT ? "the build" : rootB,
		path: buildDistributionPath(rootB),
		address: (state) => state.state || "",
	};
	b.url = (page, state) => url(b, page, state);
	const against = flag(args, "against", "");
	const design = flag(args, "design", "");
	let reference;
	const done = () => reference?.close();
	if (!comparison) return { a: null, b, rootB, known: [], done };

	let a,
		known = new Set();
	if (!against) {
		if (!design)
			throw new Error(
				"Supply a prepared build with --against or a design folder with --design",
			);
		if (!hasPath(design)) throw new Error(`no design folder: ${design}`);
		a = { name: "the design", path: (page) => join(resolve(design), page) };
	} else {
		reference = openReference(against, rootB);
		a = {
			name: against,
			path: (page) => join(buildRoot(reference.root, site), page),
		};
		try {
			checkBuilt(a.path(site));
			known = readAddresses(reference.root, site);
		} catch (error) {
			done();
			throw error;
		}
	}
	a.address = (state) =>
		state.design && !known.has(knownAs(state))
			? state.design
			: state.state || "";
	a.url = (page, state) => url(a, page, state);
	return { a, b, rootB, known: [...known], done };
};
