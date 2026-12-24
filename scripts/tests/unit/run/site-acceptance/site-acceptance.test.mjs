// An acceptance step passes only on its own rule, and the verdict names the refused step.
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { stopFixtureTrees } from "../../../../shared/testing/fixtures/check-tree.mjs";
import { acceptProduct } from "../../../../run/site-acceptance/site-acceptance.mjs";
import {
	judgeAddressesStep as judgeAddressWork,
	judgeChecksStep,
	judgeUnitStep,
	planSteps,
} from "../../../../shared/repository/acceptance-step-plan.mjs";

import {
	addressWork,
	ADDRESSES,
	ok,
} from "../../../integration/run/site-acceptance/fixtures/accept-fixture.mjs";

const TRAILING_REFUSED_SHARED_PATTERN = /REFUSED \(shared\)$/;
const TRAILING_REFUSED_ADDRESSES_PATTERN = /REFUSED \(addresses\)$/;
const TRAILING_REFUSED_CHECKS_PATTERN = /REFUSED \(checks\)$/;
const MISSING_SUMMARY_LINE_PATTERN = /missing summary line/;
const TRAILING_REFUSED_CHECKS_2_PATTERN = /: REFUSED \(checks\)$/;

after(stopFixtureTrees);

const UNIT = "# tests 159\n# suites 3\n# pass 159\n# fail 0\n# cancelled 0\n";

const CHECKS = "check\texit\tcount\nall: 26 checks run, 0 failed\n";

const SHARED = "# tests 40\n# pass 40\n# fail 0\n";

const judgeAddressesStep = (result) =>
	judgeAddressWork(result, { plan: addressWork });

const steps = planSteps("cloudsoup", {
	files: ["one.test.mjs"],
	groupFiles: ["shared.test.mjs"],
	addressWork,
});

const stub = (outputs) => (_command) =>
	outputs.shift() ?? { status: 1, stdout: "", stderr: "" };

const accept = async (outputs, options = {}) => {
	const lines = [];
	const result = await acceptProduct("cloudsoup", {
		steps,
		run: stub(outputs),
		log: (line) => lines.push(line),
		...options,
	});
	return { ...result, lines };
};

describe("a step passes only on its own rule", () => {
	it("accepts a complete 16-pass TAP transcript with CRLF line endings", () => {
		const transcript = [
			"TAP version 13",
			"1..16",
			"# tests 16",
			"# suites 2",
			"# pass 16",
			"# fail 0",
			"# cancelled 0",
			"# skipped 0",
			"# todo 0",
			"# duration_ms 45.11",
			"",
		].join("\r\n");
		assert.deepEqual(judgeUnitStep(ok(transcript)), {
			passed: true,
			summary: "# tests 16\n# pass 16\n# fail 0",
			figures: "unit 16/16",
		});
	});
	it("reads the three tools' pass lines", () => {
		assert.equal(judgeUnitStep(ok(UNIT)).passed, true);
		assert.equal(judgeChecksStep(ok(CHECKS)).passed, true);
		assert.equal(judgeAddressesStep(ok(ADDRESSES)).passed, true);
	});
	it("refuses a non-zero exit even when the summary line reads as a pass", () => {
		for (const judge of [
			[judgeUnitStep, UNIT],
			[judgeChecksStep, CHECKS],
			[judgeAddressesStep, ADDRESSES],
		]) {
			assert.equal(judge[0]({ status: 1, stdout: judge[1] }).passed, false);
		}
	});
	it("refuses a missing summary line with exit 0", () => {
		for (const judge of [judgeUnitStep, judgeChecksStep, judgeAddressesStep]) {
			const verdict = judge(ok("nothing useful\n"));
			assert.equal(verdict.passed, false);
			assert.match(verdict.summary, MISSING_SUMMARY_LINE_PATTERN);
		}
	});
	it("refuses a summary line that reports a failure with exit 0", () => {
		assert.equal(
			judgeUnitStep(
				ok(
					UNIT.replace("# pass 159", "# pass 158").replace(
						"# fail 0",
						"# fail 1",
					),
				),
			).passed,
			false,
		);
		assert.equal(
			judgeUnitStep(ok("# tests 0\n# pass 0\n# fail 0\n")).passed,
			false,
		);
		assert.equal(
			judgeChecksStep(ok(CHECKS.replace("0 failed", "2 failed"))).passed,
			false,
		);
		assert.equal(
			judgeChecksStep(ok("all: 0 checks run, 0 failed\n")).passed,
			false,
		);
		assert.equal(
			judgeAddressesStep(ok(ADDRESSES.replace("0 findings", "3 findings")))
				.passed,
			false,
		);
	});
	it("acceptance reads TAP and identifies the spec reporter as a refusal", () => {
		assert.equal(judgeUnitStep(ok(UNIT)).passed, true);
		const verdict = judgeUnitStep(ok("ℹ tests 159\nℹ pass 159\nℹ fail 0\n"));
		assert.equal(verdict.passed, false);
		assert.equal(
			verdict.summary,
			"(expected TAP test summary, received spec output)",
		);
	});
});

it("accepts when every step passes", async () => {
	const { accepted, line, lines } = await accept([
		ok(UNIT),
		ok(SHARED),
		ok(CHECKS),
		ok(ADDRESSES),
	]);
	assert.equal(accepted, true);
	assert.equal(
		line,
		`cloudsoup: unit 159/159, shared 40/40, checks 26 run 0 failed, addresses 1 0 findings: ACCEPTED`,
	);
	assert.ok(lines.includes("cloudsoup checks: all: 26 checks run, 0 failed"));
	assert.ok(lines.includes("cloudsoup checks: exit 0"));
});

it("names the refused step", async () => {
	const { accepted, line } = await accept([
		ok(UNIT),
		ok(SHARED),
		{ status: 1, stdout: "all: 26 checks run, 1 failed\n", stderr: "" },
		ok(ADDRESSES),
	]);
	assert.equal(accepted, false);
	assert.match(line, TRAILING_REFUSED_CHECKS_2_PATTERN);
});

it("refuses a planted failure of the shared tests and still runs the later steps", async () => {
	const { accepted, line, lines } = await accept([
		ok(UNIT),
		ok(
			SHARED.replace("# pass 40", "# pass 39").replace("# fail 0", "# fail 1"),
		),
		ok(CHECKS),
		ok(ADDRESSES),
	]);
	assert.equal(accepted, false);
	assert.equal(
		line,
		`cloudsoup: unit 159/159, shared 39/40, checks 26 run 0 failed, addresses 1 0 findings: REFUSED (shared)`,
	);
	assert.ok(lines.includes("cloudsoup addresses: exit 0"));
});

it("refuses when the shared step exits non-zero or prints no summary line", async () => {
	assert.match(
		(
			await accept([
				ok(UNIT),
				{ status: 1, stdout: SHARED, stderr: "" },
				ok(CHECKS),
				ok(ADDRESSES),
			])
		).line,
		TRAILING_REFUSED_SHARED_PATTERN,
	);
	assert.match(
		(await accept([ok(UNIT), ok(""), ok(CHECKS), ok(ADDRESSES)])).line,
		TRAILING_REFUSED_SHARED_PATTERN,
	);
});

it("uses a shared verdict handed in, without running or printing it again", async () => {
	const shared = planSteps("cloudsoup", {
		files: ["one.test.mjs"],
		groupFiles: [],
		addressWork,
		cachedCrossProductTests: { status: 0, stdout: SHARED },
	});
	const lines = [],
		outputs = [ok(UNIT), ok(CHECKS), ok(ADDRESSES)];
	const { line } = await acceptProduct("cloudsoup", {
		steps: shared,
		run: () => outputs.shift(),
		log: (text) => lines.push(text),
	});
	assert.equal(
		line,
		`cloudsoup: unit 159/159, shared 40/40, checks 26 run 0 failed, addresses 1 0 findings: ACCEPTED`,
	);
	assert.equal(
		lines.some((text) => text.startsWith("cloudsoup shared")),
		false,
	);
	const refused = planSteps("cloudsoup", {
		files: [],
		groupFiles: [],
		addressWork,
		cachedCrossProductTests: { status: 1, stdout: SHARED },
	});
	const remaining = [ok(UNIT), ok(CHECKS), ok(ADDRESSES)];
	const result = await acceptProduct("cloudsoup", {
		steps: refused,
		run: stub(remaining),
		log: () => undefined,
	});
	assert.match(result.line, TRAILING_REFUSED_SHARED_PATTERN);
});

it("refuses a step that printed no summary line", async () => {
	const { accepted, line } = await accept([
		ok(UNIT),
		ok(SHARED),
		ok(CHECKS),
		ok(""),
	]);
	assert.equal(accepted, false);
	assert.match(line, TRAILING_REFUSED_ADDRESSES_PATTERN);
});

it("never says ACCEPTED when the browser step is skipped, and does not run it", async () => {
	const ran = [],
		outputs = [ok(UNIT), ok(SHARED), ok(CHECKS)];
	const { accepted, line } = await accept([], {
		skipBrowser: true,
		run: (_command, args) => {
			ran.push(args);
			return outputs.shift();
		},
	});
	assert.equal(accepted, true);
	assert.equal(ran.length, 3);
	assert.equal(
		line,
		"cloudsoup: unit 159/159, shared 40/40, checks 26 run 0 failed, addresses skipped: ACCEPTED WITHOUT BROWSER",
	);
});

it("still refuses with the browser skipped when a step fails", async () => {
	assert.match(
		(
			await accept(
				[ok(UNIT), ok(SHARED), { status: 1, stdout: CHECKS, stderr: "" }],
				{ skipBrowser: true },
			)
		).line,
		TRAILING_REFUSED_CHECKS_PATTERN,
	);
});

it("runs the steps one after another, in the order unit, shared, checks and addresses", async () => {
	const calls = [];
	const outputs = [UNIT, SHARED, CHECKS, ADDRESSES];
	const { accepted } = await accept([], {
		run: (_command, args) => {
			calls.push(args.find((arg) => !arg.startsWith("--")));
			return ok(outputs.shift());
		},
	});
	assert.equal(accepted, true);
	assert.deepEqual(calls, [
		"one.test.mjs",
		"shared.test.mjs",
		"scripts/check/all/all.mjs",
		"tests/browser/shared/support/addresses/run.mjs",
	]);
});
