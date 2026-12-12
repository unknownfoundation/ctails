// Fix the clock and process identity so same-stem calls test the collision retry.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { after, describe, it } from "node:test";
import { makeReportRun } from "../../../scripts/test/report-run.mjs";
import { makeTree, removeTrees } from "../checks/tree.mjs";

describe("report runs", () => {
	after(removeTrees);
	const first = new Date("2000-01-02T03:04:05.006Z");
	const last = new Date("2099-08-07T06:05:04.003Z");
	const name = "cloudsoup";
	const pid = 527;

	it("RP.04 names a run for its start time and sorts later runs after it", () => {
		const site = makeTree();
		const create = (startedAt) =>
			makeReportRun(site, "acceptance", { label: name, startedAt, pid });
		create(last);
		create(first);
		assert.deepEqual(readdirSync(join(site, "reports/acceptance")).sort(), [
			"2000-01-02T03-04-05.006Z-cloudsoup-527",
			"2099-08-07T06-05-04.003Z-cloudsoup-527",
		]);
	});

	it("RP.04 retains the first transcript when a second run has the same name", () => {
		const stem = "2000-01-02T03-04-05.006Z-cloudsoup-527";
		const site = makeTree({
			[`reports/acceptance/${stem}/accept.log`]: "first\n",
		});
		let second;
		assert.doesNotThrow(() => {
			second = makeReportRun(site, "acceptance", {
				label: name,
				startedAt: first,
				pid,
			});
		}, "a repeated name must reserve another folder");
		assert.equal(basename(second), stem + "-2");
		writeFileSync(join(second, "accept.log"), "second\n");
		assert.equal(
			readFileSync(
				join(site, "reports/acceptance", stem, "accept.log"),
				"utf8",
			),
			"first\n",
		);
		assert.equal(
			readFileSync(
				join(site, "reports/acceptance", stem + "-2", "accept.log"),
				"utf8",
			),
			"second\n",
		);
	});
});
