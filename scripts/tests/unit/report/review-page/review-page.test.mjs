import assert from "node:assert/strict";
import { it, describe } from "node:test";
import { writeReview } from "../../../../report/review-page/review-page.mjs";
import {
	preparePair,
	prepareReviewIndex,
} from "./fixtures/review-index-values.mjs";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { Script } from "node:vm";
import {
	parseHtml,
	listMarkupNodes,
} from "../../../../../src/shared/build/html.mjs";
import { reviewIndex } from "../../../../report/review-page/review-index.mjs";
import { ROOT } from "../../../../shared/testing/roots.mjs";
import {
	context,
	frame,
} from "../../../../../tests/support/review-fixture.mjs";
import { reportFixture } from "../../../../shared/testing/fixtures/report-fixture.mjs";

const root = "/prepared-review";
const preparePage = (index = prepareReviewIndex()) => {
	const candidates = [];
	const writes = [];
	const effects = {
		readOutputPath: (path) => path,
		readReviewIndex: () => index,
		isFrame: (path, name) => {
			candidates.push({ path, name });
			return true;
		},
		style: ".frame { display: block; }",
		write: (path, html) => writes.push({ path, html }),
	};
	return { candidates, writes, effects };
};

it("writes one offline group for matching frame differences and retains both pair anchors", () => {
	const pairs = [
		preparePair(1),
		{ ...preparePair(2), state: "terms & sources" },
	];
	const ready = preparePage({
		...prepareReviewIndex(pairs),
		run: "a & b",
		omitted: 1,
	});
	assert.equal(
		writeReview(root, ready.effects),
		`review: 2 pairs, 1 groups, 1 omitted (10000-byte limit) — ${root}/review.html`,
	);
	assert.deepEqual(
		ready.candidates.map(({ name }) => name),
		pairs.flatMap(({ a, b, highlight }) => [a, b, highlight]),
	);
	assert.equal(ready.writes.length, 1);
	assert.equal(ready.writes[0].path, root + "/review.html");
	const { html } = ready.writes[0];
	assert.match(html, /data-run="a &amp; b"/);
	assert.match(html, /Difference · 2 occurrences/);
	assert.match(html, /<section id="pair-1"/);
	assert.match(html, /#pair-2.+terms &amp; sources/);
	assert.match(html, /pair-2-diff\.png/);
	assert.match(html, /<style>\.frame \{ display: block; \}<\/style>/);
});

it("refuses an unavailable frame or redirected output before writing the review", () => {
	const ready = preparePage();
	assert.throws(
		() => writeReview(root, { ...ready.effects, isFrame: () => false }),
		/expected a frame in the run folder: pair-1-A\.png/,
	);
	assert.throws(
		() =>
			writeReview(root, {
				...ready.effects,
				readOutputPath: (path) =>
					path === root ? path : "/redirected/review.html",
			}),
		/expected review\.html in the run folder/,
	);
	assert.deepEqual(ready.writes, []);
});

it("titles an unsteady reference separately from an ordinary difference", () => {
	const pairs = [preparePair(1), { ...preparePair(2), kind: "unsteady" }];
	const ready = preparePage(prepareReviewIndex(pairs));
	assert.equal(
		writeReview(root, ready.effects),
		`review: 2 pairs, 2 groups, 0 omitted — ${root}/review.html`,
	);
	const html = ready.writes[0].html;
	assert.match(html, /Unsteady reference/);
	assert.match(html, /Difference/);
	assert.match(html, /A \(first take\)/);
	assert.match(html, /A \(second take\)/);
});

const reviewPage = join(ROOT, "scripts/report/review-page/review-page.mjs");

describe("review page", () => {
	it("creates an empty offline review for a clean run", (t) => {
		const dir = reportFixture(t, "frames");
		reviewIndex(dir, "presses");
		const run = spawnSync(process.execPath, [reviewPage, dir], {
			encoding: "utf8",
		});
		assert.equal(run.status, 0);
		const html = readFileSync(join(dir, "review.html"), "utf8");
		assert.match(html, /0 pairs, 0 groups, 0 omitted/);
		const script = [...listMarkupNodes(parseHtml(html))].find(
			(node) => node.name === "script",
		);
		const count = { textContent: "" };
		new Script(script.children[0].text).runInNewContext({
			document: {
				body: { dataset: { run: "empty" } },
				querySelectorAll: () => [],
				querySelector: (selector) =>
					selector === "#count" ? count : { addEventListener: () => undefined },
			},
			window: {
				localStorage: { getItem: () => null },
				addEventListener: () => undefined,
			},
		});
		assert.equal(count.textContent, "0 of 0 groups shown");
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
			...listMarkupNodes(
				parseHtml(readFileSync(join(dir, "review.html"), "utf8")),
			),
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
