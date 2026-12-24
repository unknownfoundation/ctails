import assert from "node:assert/strict";
import { linkSync, readFileSync, readdirSync } from "node:fs";
import { basename, join } from "node:path";
import { describe, it } from "node:test";
import { REPORT_FOLDERS } from "../../../../shared/config/report-folders.mjs";
import { calculateTextOrder } from "../../../../shared/repository/calculate-text-order.mjs";
import {
	buildReportRun,
	resolveReportPath,
	writeReport,
} from "../../../../shared/repository/report-run.mjs";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../shared/testing/fixtures/check-tree.mjs";

const OUTPUT_MUST_BE_IN_REPORTS_ACCEPTANCE_PATTERN =
	/output must be in reports\/acceptance/;

const checkSite = "/report-site";

const otherSite = "/different-site";

const folder = REPORT_FOLDERS.acceptance;

const reports = join(checkSite, folder);

const label = "cloudsoup";

const first = new Date("2000-01-02T03:04:05.006Z");

const last = new Date("2099-08-07T06:05:04.003Z");

const pid = 527;

const buildReportValues = (entries = new Map()) => {
	const hasEntry = (path) =>
		path === checkSite || path === reports || entries.has(path);
	const realPath = (path) => entries.get(path)?.target ?? path;
	const readPath = (path, { site, folder: category }) =>
		resolveReportPath(path, { site, folder: category, hasEntry, realPath });
	const createFolder = (path, options) => {
		if (options.recursive) {
			entries.set(path, entries.get(path) ?? {});
			return;
		}
		assert.equal(options.mode, 0o700);
		if (entries.has(path))
			throw Object.assign(new Error("Already exists"), { code: "EEXIST" });
		entries.set(path, {});
	};
	return {
		readPath,
		build: (startedAt) =>
			buildReportRun(checkSite, folder, {
				label,
				pid,
				startedAt,
				createFolder,
				readPath,
			}),
	};
};

describe("report runs", () => {
	it("resolves reports beneath the real checkout and refuses paths that leave the report folder", () => {
		const report = join(reports, "kept.log");
		const link = join(reports, "external");
		const { readPath } = buildReportValues(
			new Map([
				[report, { text: "kept" }],
				[link, { target: otherSite }],
			]),
		);
		const settings = { site: checkSite, folder };

		assert.equal(readPath(report, settings), report);
		assert.throws(
			() => readPath(join(otherSite, "evidence.log"), settings),
			OUTPUT_MUST_BE_IN_REPORTS_ACCEPTANCE_PATTERN,
		);
		assert.throws(
			() => readPath(`${reports}/../evidence.log`, settings),
			OUTPUT_MUST_BE_IN_REPORTS_ACCEPTANCE_PATTERN,
		);
		assert.throws(
			() => readPath(join(link, "evidence.log"), settings),
			OUTPUT_MUST_BE_IN_REPORTS_ACCEPTANCE_PATTERN,
		);
	});

	it("names a run for its start time and sorts later runs after it", () => {
		const entries = new Map();
		const { build } = buildReportValues(entries);
		build(last);
		build(first);
		assert.deepEqual(
			[...entries.keys()]
				.filter((path) => path !== reports)
				.map((path) => basename(path))
				.sort(calculateTextOrder),
			[
				"2000-01-02T03-04-05.006Z-cloudsoup-527",
				"2099-08-07T06-05-04.003Z-cloudsoup-527",
			],
		);
	});

	it("retains the first transcript when a second run has the same name", () => {
		const stem = "2000-01-02T03-04-05.006Z-cloudsoup-527";
		const initial = join(reports, stem);
		const entries = new Map([[initial, { text: "first\n" }]]);
		const { build } = buildReportValues(entries);
		const second = build(first);

		assert.equal(basename(second), `${stem}-2`);
		entries.set(second, { text: "second\n" });
		assert.equal(entries.get(initial).text, "first\n");
		assert.equal(entries.get(second).text, "second\n");
	});
});

it("replaces a report directory entry and keeps the original linked bytes", (t) => {
	t.after(stopFixtureTrees);
	const site = buildCheckFixtureTree({
		"reference.txt": "original bytes",
		[`${folder}/other.txt`]: "another report",
	});
	const link = join(site, folder, "result.txt");
	const original = join(site, "reference.txt");
	linkSync(original, link);
	assert.equal(readFileSync(link, "utf8"), "original bytes");

	writeReport(link, "replacement bytes", { site, folder });

	assert.equal(readFileSync(link, "utf8"), "replacement bytes");
	assert.equal(readFileSync(original, "utf8"), "original bytes");
	assert.deepEqual(readdirSync(join(site, folder)).sort(calculateTextOrder), [
		"other.txt",
		"result.txt",
	]);
});
