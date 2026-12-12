// A repeated pixel change has one verdict, every occurrence is reachable, and the review travels with its frames.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { Script } from "node:vm";
import { parse, walk } from "../../../scripts/check/html.mjs";
import { reviewIndex } from "../../lib/review-index.mjs";
import { ROOT } from "../../lib/roots.mjs";
import { context, frame } from "./review-fixture.mjs";

import { reportFixture } from "../../lib/report-fixture.mjs";

const reviewPage = join(ROOT, "tests/lib/review-page.mjs");

describe("review page", () => {
	it("creates an empty offline review for a clean run", (t) => {
		const dir = reportFixture(t, "frames");
		reviewIndex(dir, "presses");
		const run = spawnSync(process.execPath, [reviewPage, dir], {
			encoding: "utf8",
		});
		assert.equal(run.status, 0);
		assert.match(
			readFileSync(join(dir, "review.html"), "utf8"),
			/0 pairs, 0 groups, 0 omitted/,
		);
	});

	it("refuses a frame outside the run folder before writing the page", (t) => {
		const dir = reportFixture(t, "frames");
		reviewIndex(dir, "motion").keep(context, frame([0]), frame([255]));
		const path = join(dir, "index.json"),
			index = JSON.parse(readFileSync(path));
		index.pairs[0].a = "../elsewhere.png";
		writeFileSync(path, JSON.stringify(index));
		const run = spawnSync(process.execPath, [reviewPage, dir], {
			encoding: "utf8",
		});
		assert.equal(run.status, 2);
		assert.match(run.stderr, /invalid review pair 1/);
		assert.equal(existsSync(join(dir, "review.html")), false);
	});

	it("groups near-identical pixel changes across states and separates different positions, masks and colours", (t) => {
		const dir = reportFixture(t, "frames"),
			writer = reviewIndex(dir, "frames");
		const changes = [
			[
				[0, 0, 0, 0],
				[200, 200, 0, 200],
			],
			[
				[0, 0, 25, 0],
				[201, 201, 25, 201],
			],
			[
				[0, 0, 0, 0],
				[200, 0, 200, 200],
			],
			[
				[0, 0, 0, 0],
				[80, 80, 0, 80],
			],
			[
				[0, 0, 0, 0],
				[0, 200, 0, 200],
			],
		];
		changes.forEach(([a, b], i) => {
			writer.keep({ ...context, state: "<scene>&" + i }, frame(a), frame(b));
		});
		const run = spawnSync(process.execPath, [reviewPage, dir], {
			encoding: "utf8",
		});
		assert.equal(run.status, 0, run.stderr);
		assert.match(run.stdout, /5 pairs, 4 groups/);
		const nodes = [
			...walk(parse(readFileSync(join(dir, "review.html"), "utf8"))),
		];
		const tags = (name) => nodes.filter((n) => n.name === name);
		assert.equal(tags("article").length, 4);
		assert.equal(tags("textarea").length, 4);
		assert.equal(tags("select").length, 7);
		assert.equal(tags("img").length, 15);
		assert.equal(
			tags("span").filter((n) => n.attributes.class === "box").length,
			10,
		);
		assert.equal(
			tags("section").filter((n) => !("hidden" in n.attributes)).length,
			4,
		);
		assert.deepEqual(
			tags("select")
				.slice(0, 3)
				.map((n) => n.attributes["data-filter"]),
			["site", "width", "runner"],
		);
		assert.equal(tags("scene").length, 0);
		assert.equal(
			tags("a").filter((n) => n.attributes.href?.startsWith("#pair-")).length,
			5,
		);
		assert.ok(
			tags("img").every((n) =>
				/^pair-\d+-(A|B|diff)\.png$/.test(n.attributes.src),
			),
		);
		assert.equal(tags("script").filter((n) => n.attributes.src).length, 0);
		assert.doesNotThrow(() => new Script(tags("script")[0].children[0].text));
	});
});
