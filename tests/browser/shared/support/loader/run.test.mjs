// The loader runner removes its fixture when the supplied script cannot be read and restores the advertised bytes for a retry.
import { it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { ROOT } from "../../../../../scripts/shared/testing/roots.mjs";
import { folder } from "../../../../../scripts/shared/testing/fixtures/review-fixture.mjs";

it("removes the loader fixture when the supplied script cannot be read", (t) => {
	const scratch = folder(t);
	const loader = join(scratch, "missing-loader.js");
	const result = spawnSync(
		process.execPath,
		[
			"--input-type=module",
			"-e",
			`import { runLoader } from ${JSON.stringify(join(ROOT, "tests/browser/shared/support/loader/run.mjs"))}; process.exitCode = await runLoader(process.argv.slice(1));`,
			"--",
			`--loader=${loader}`,
		],
		{
			encoding: "utf8",
			env: { ...process.env, TMPDIR: scratch, TMP: scratch, TEMP: scratch },
		},
	);
	assert.equal(result.status, 3, result.stderr + result.stdout);
	assert.ok(result.stderr.includes("missing-loader.js"));
	assert.deepEqual(readdirSync(scratch), []);
});

it("restores the advertised bytes for retry and puts the integrity plant back afterwards", async (t) => {
	const { tamperedPart } = await import("./run.mjs");
	assert.equal(typeof tamperedPart, "function");
	const file = join(folder(t), "tampered.js");
	const broken = "unadvertised bytes";
	const correct = "the advertised bytes";
	writeFileSync(file, broken);
	let requests = 0;
	let ready = false;
	const calls = new Map([
		['requestsOf("tampered.js")', () => requests],
		['shownState("tampered")', () => (ready ? "ready" : "failed")],
		['shownRetry("tampered")', () => !ready],
		['shownReason("tampered")', () => "checksum differs"],
		[
			'askFor("tampered").then((result) => JSON.stringify(result))',
			() => {
				if (ready)
					return JSON.stringify({
						state: "ready",
						name: "tampered",
						content: { questions: ["four"] },
					});
				assert.equal(readFileSync(file, "utf8"), broken);
				requests++;
				return JSON.stringify({
					state: "failed",
					name: "tampered",
					reason: "checksum differs",
				});
			},
		],
	]);
	const page = {
		js(expression) {
			assert.ok(calls.has(expression), expression);
			return calls.get(expression)();
		},
		press(expression) {
			assert.equal(
				expression,
				'document.querySelector("[data-part=\\"tampered\\"] button")',
			);
			assert.equal(readFileSync(file, "utf8"), correct);
			ready = true;
			requests++;
			return true;
		},
	};
	const origin = {
		hitsOf(name) {
			assert.equal(name, "tampered.js");
			return requests;
		},
	};
	await tamperedPart({
		page,
		origin,
		planted: { tamperedFile: file, tamperedText: correct, wrongText: broken },
	});
	assert.equal(requests, 2);
	assert.equal(readFileSync(file, "utf8"), broken);
});
