// A data file whose records are checked one by one: a record that fails its schema, and every record that refers to one that is left out, is left out, so the build goes on with what holds.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { checkRecord } from "./schema.mjs";
import { ROOT } from "./source-files.mjs";

const leadingPunctuationPattern = /^[.:\s]+/;

export const LEFT_OUT_REPORT_FILE = "reports/build/left-out-records.json";

/**
 * @typedef {object} LeftOutEntry a record left out of a file
 * @property {string} file
 * @property {string} id
 * @property {string} [error] the schema's finding: the field and the rule
 * @property {string[]} [followed] the left-out records it referred to
 */
/** @typedef {{site: string, leftOut: LeftOutEntry[]}} LeftOutReport what one site's build left out of its data */
/** @typedef {{id: string, reason: string}} LeftOutRecord a record left out, by its identity, and why */
/**
 * @typedef {object} CheckedList the records of one list of one file, after the schema has judged them
 * @property {string} label what the report calls the list
 * @property {unknown[]} records every record the list holds, in file order
 * @property {Map<number, string>} failures the schema's reasons, by the index of each record that failed
 */
/**
 * @typedef {CheckedList & {
 *   identify: (record: any) => string,
 *   references?: (record: any) => string[]
 * }} ListToSettle identify gives the identity a record is known by, unique among the lists settled together; references gives the identities a record refers to
 */
/** @typedef {{kept: unknown[], leftOut: LeftOutRecord[]}} SettledList */

/** @param {string} text */
const formatEscapedPattern = (text) =>
	text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** @param {unknown} value @param {string} listPath */
const readListAt = (value, listPath) =>
	listPath
		? listPath
				.split(".")
				.reduce((part, key) => /** @type {any} */ (part)[key], value)
		: value;

// A finding names its record by `file[index]` or `file.list[index]`; a finding with no record belongs to the whole file.
/** @param {string} file @param {string} listPath */
const buildRecordFindingPattern = (file, listPath) =>
	new RegExp(
		`^${formatEscapedPattern(file + (listPath ? `.${listPath}` : ""))}\\[(\\d+)\\](.*)$`,
		"s",
	);

/** @param {unknown} record @param {number} index @param {(record: any) => unknown} identify */
const formatRecordIdentity = (record, index, identify) =>
	String(identify(record) ?? `#${index}`);

/**
 * Checks a file against its schema once and hands each finding to the list whose record it names.
 * @param {object} input
 * @param {string} input.file the name the findings carry
 * @param {object} input.schema the schema of the whole file
 * @param {unknown} input.value the parsed file
 * @param {string[]} input.listPaths where each record list stands in the file; an empty path means the file is the list
 * @param {string[]} [input.ignore] schema keywords that annotate and need no judging
 * @returns {CheckedList[]} one entry for each list path, in order
 */
export const checkRecordLists = ({
	file,
	schema,
	value,
	listPaths,
	ignore = [],
}) => {
	const findings = checkRecord(schema, value, {
		root: file,
		ignore: /** @type {never[]} */ (ignore),
	});
	const patterns = listPaths.map((listPath) =>
		buildRecordFindingPattern(file, listPath),
	);
	const lists = listPaths.map((listPath) => ({
		label: listPath ? `${file}.${listPath}` : file,
		records: /** @type {unknown[]} */ (readListAt(value, listPath)),
		failures: /** @type {Map<number, string>} */ (new Map()),
	}));
	/** @type {string[]} */
	const wholeFileFindings = [];
	for (const finding of findings) {
		const position = patterns.findIndex((pattern) => pattern.test(finding));
		const matched = patterns[position]?.exec(finding);
		if (!matched) {
			wholeFileFindings.push(finding);
			continue;
		}
		const index = Number(matched[1]);
		const reason = matched[2].replace(leadingPunctuationPattern, "").trim();
		const { failures } = lists[position];
		failures.set(
			index,
			failures.has(index) ? `${failures.get(index)}; ${reason}` : reason,
		);
	}
	if (wholeFileFindings.length) throw new Error(wholeFileFindings.join("\n"));
	return lists;
};

/**
 * Leaves out the records that failed their schema and then, until nothing changes, every record that refers to an identity no kept record holds.
 * @param {ListToSettle[]} lists the lists whose identities refer to one another
 * @param {object} [options]
 * @param {Iterable<string>} [options.knownIds] identities that hold outside these lists
 * @param {Pick<LeftOutReport, "leftOut">} [options.report] where each record left out is kept, with the schema's finding or the records it followed
 * @returns {SettledList[]} one entry for each list, in order
 */
export const selectHeldLists = (lists, { knownIds = [], report } = {}) => {
	const settled = lists.map(({ records, failures, identify, label }) => {
		/** @type {LeftOutRecord[]} */
		const leftOut = [];
		/** @type {unknown[]} */
		const kept = [];
		records.forEach((record, index) => {
			if (failures.has(index)) {
				const id = formatRecordIdentity(record, index, identify);
				const error = String(failures.get(index));
				leftOut.push({ id, reason: error });
				report?.leftOut.push({ file: label, id, error });
			} else kept.push(record);
		});
		return { kept, leftOut };
	});
	const outside = new Set(knownIds);
	let changed = true;
	while (changed) {
		changed = false;
		const held = new Set(outside);
		for (const [position, { kept }] of settled.entries()) {
			for (const record of kept) held.add(lists[position].identify(record));
		}
		for (const [position, list] of settled.entries()) {
			const { identify, references = () => [], label } = lists[position];
			const stillKept = [];
			for (const record of list.kept) {
				const followed = [
					...new Set(
						references(record).filter((referenceId) => !held.has(referenceId)),
					),
				];
				if (followed.length === 0) {
					stillKept.push(record);
					continue;
				}
				const id = String(identify(record));
				list.leftOut.push({
					id,
					reason: `refers to ${followed.join(", ")}, which no kept record holds`,
				});
				report?.leftOut.push({ file: label, id, followed });
				changed = true;
			}
			list.kept = stillKept;
		}
	}
	return settled;
};

/**
 * @param {object} input
 * @param {string} input.file the name the findings carry
 * @param {object} input.schema the schema of the whole file
 * @param {unknown} input.value the parsed file
 * @param {string} [input.listPath] where the record list stands in the file; empty when the file is the list
 * @param {(record: any) => string} input.identify the identity a record is known by
 * @param {(record: any) => string[]} [input.references] the identities a record refers to, held in the list or among the known identities
 * @param {Iterable<string>} [input.knownIds] the identities that hold outside this list
 * @param {Pick<LeftOutReport, "leftOut">} [input.report]
 * @returns {SettledList}
 */
export const selectHeldRecords = ({
	file,
	schema,
	value,
	listPath = "",
	identify,
	references,
	knownIds = [],
	report,
}) => {
	const [list] = checkRecordLists({
		file,
		schema,
		value,
		listPaths: [listPath],
	});
	const [settled] = selectHeldLists(
		[{ ...list, label: file, identify, references }],
		{ knownIds, report },
	);
	return settled;
};

/**
 * A file whose records refer to no other file: each record of each list is checked against the schema, and one that fails is left out.
 * @param {object} input
 * @param {string} input.file the name the findings carry
 * @param {object} input.schema the schema of the whole file
 * @param {any} input.value the parsed file
 * @param {Record<string, (record: any) => string>} input.lists the identity of a record, by where each record list stands in the file; an empty path means the file is the list
 * @param {string[]} [input.ignore] schema keywords that annotate and need no judging
 * @param {Pick<LeftOutReport, "leftOut">} [input.report]
 * @returns {any} the file with each list reduced to the records that hold
 */
export const selectHeldFile = ({
	file,
	schema,
	value,
	lists,
	ignore = [],
	report,
}) => {
	const listPaths = Object.keys(lists);
	const settled = selectHeldLists(
		checkRecordLists({ file, schema, value, listPaths, ignore }).map(
			(list, position) => ({
				...list,
				identify: lists[listPaths[position]],
			}),
		),
		{ report },
	);
	if (listPaths.length === 1 && listPaths[0] === "") return settled[0].kept;
	return {
		...value,
		...Object.fromEntries(
			listPaths.map((listPath, position) => [listPath, settled[position].kept]),
		),
	};
};

/** @type {Map<string, LeftOutReport>} */
const reports = new Map();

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
	try {
		return JSON.parse(readFileSync(join(root, LEFT_OUT_REPORT_FILE), "utf8"));
	} catch {
		return {};
	}
};

/**
 * Writes the site's report into the shared file, leaving the other sites' reports as they stand.
 * @param {string} site
 * @param {string} [root] the tree being built
 */
export const writeLeftOutReport = (site, root = ROOT) => {
	const sites = readLeftOutReport(root);
	const { leftOut } = reports.get(site) ?? { leftOut: [] };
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
