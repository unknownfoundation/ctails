// The build records and reports what it left out, across sites.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { ROOT } from "./source-files.mjs";

export const LEFT_OUT_REPORT_FILE = "reports/build/left-out-records.json";

/**
 * @typedef {object} LeftOutEntry a record left out of a file
 * @property {string} file
 * @property {string} id
 * @property {string} [error] the schema's finding: the field and the rule
 * @property {string[]} [followed] the left-out records it referred to
 */
/** @typedef {{site: string, leftOut: LeftOutEntry[]}} LeftOutReport what one site's build left out of its data */
/** @type {Map<string, LeftOutReport>} */
const reports = new Map();

export const formatRecordListLabel = (file, list) =>
	list ? `${file}.${list}` : file;

/**
 * @param {string} site
 * @returns {LeftOutReport} the report this build keeps for the site
 */
export const buildLeftOutReport = (site) => {
	/** @type {LeftOutReport} */
	const report = { site, leftOut: [] };
	reports.set(site, report);
	return report;
};

/**
 * @param {string} root the tree being built
 * @returns {Record<string, any>} the report file's content by site, or nothing when there is none
 */
export const readLeftOutReport = (root = ROOT) => {
	const file = join(root, LEFT_OUT_REPORT_FILE);
	try {
		return JSON.parse(readFileSync(file, "utf8"));
	} catch (error) {
		if (error instanceof Error && "code" in error && error.code === "ENOENT")
			return {};
		throw new Error(
			`Cannot read left-out report ${file}: ${error instanceof Error ? error.message : String(error)}`,
			{
				cause: error,
			},
		);
	}
};

/**
 * Writes the site's report into the shared file, leaving the other sites' reports as they stand.
 * @param {string} site
 * @param {string} [root] the tree being built
 */
export const writeLeftOutReport = (site, root = ROOT) => {
	const sites = readLeftOutReport(root);
	const { leftOut } = reports.get(site);
	/** @type {Record<string, object[]>} */
	const files = {};
	for (const { file, ...entry } of leftOut) {
		files[file] ??= [];
		files[file].push(entry);
	}
	sites[site] = { leftOutCount: leftOut.length, files };
	const file = join(root, LEFT_OUT_REPORT_FILE);
	mkdirSync(dirname(file), { recursive: true });
	writeFileSync(file, `${JSON.stringify(sites, null, "\t")}\n`);
};

/**
 * The ids the report file names for one list of a site's data: the records the build left out. The pages stage writes the file, and the stages and checks that run after it, each in a process of its own, read it.
 * @param {string} site
 * @param {string} label the list as the report names it: the file inside the site's data, then the list inside the file
 * @param {string} [root]
 * @returns {Set<string>}
 */
export const listLeftOutIds = (site, label, root = ROOT) =>
	new Set(
		(readLeftOutReport(root)[site]?.files?.[label] ?? []).map(({ id }) => id),
	);

/**
 * @param {string[]} sites the sites the block names
 * @param {string} [root] the tree that was built
 * @returns {string[]} the lines of the one block the build prints: a single line when nothing is left out
 */
export const formatLeftOutBlock = (sites, root = ROOT) => {
	const report = readLeftOutReport(root);
	const named = sites.filter((site) => report[site]?.leftOutCount > 0);
	if (named.length === 0) return ["build: left out 0"];
	const lines = [];
	for (const site of named) {
		lines.push(`build: ${site}: ${report[site].leftOutCount} records left out`);
		for (const [file, entries] of Object.entries(report[site].files))
			for (const { id, error, followed } of entries)
				lines.push(
					`build:   ${site} ${file} ${id}: ${error ?? `follows ${followed.join(", ")}`}`,
				);
	}
	lines.push(`build: report ${LEFT_OUT_REPORT_FILE}`);
	return lines;
};
