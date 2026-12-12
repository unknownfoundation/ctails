// The publication check reads review links and executable query readers from the built tree.
import { readSiteBuild } from "../../../scripts/build/places.mjs";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, after, it } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { productPageBundle } from "../../../scripts/build/page-script.mjs";
import { ROOT } from "../../lib/roots.mjs";
import { makeTree, removeTrees } from "./tree.mjs";

const CHECK = fileURLToPath(
	new URL("../../../scripts/check/review-addresses.mjs", import.meta.url),
);
const AGGREGATE = fileURLToPath(
	new URL("../../../scripts/check/all.mjs", import.meta.url),
);
const PUBLIC_DATE = "new URL(location.href).searchParams.get('at');";
const REVIEW_READER = 'new URLSearchParams(location.search).has("peck");';

function publication(product = "cloudsunset", param = "peck") {
	const page = product + "/index.html";
	const registry = {
		pages: { [page]: { params: { [param]: "Review fixture" } } },
		states: [{ page, state: "?" + param }],
	};
	const root = makeTree({ ["src/" + product + "/pages.json"]: registry });
	const output = join(root, "dist", page);
	function put(path, body) {
		mkdirSync(dirname(path), { recursive: true });
		writeFileSync(path, body);
	}
	return {
		output,
		page: (body) => put(output, "<!doctype html><title>Home</title>" + body),
		script: (body) => put(join(dirname(output), "app.js"), body),
		run: ({ aggregate = false } = {}) =>
			spawnSync(
				process.execPath,
				[
					...(aggregate ? [AGGREGATE, "--check=review-addresses"] : [CHECK]),
					product,
					"--root=" + root,
				],
				{ encoding: "utf8" },
			),
	};
}

function expectCount(result, count, diagnostic) {
	assert.equal(result.status, Number(count > 0), result.stdout + result.stderr);
	assert.match(result.stdout, new RegExp("\\b" + count + " finding"));
	if (diagnostic) assert.match(result.stdout, diagnostic);
}

describe("review-addresses", () => {
	after(removeTrees);

	it("RR.01 rejects relative review links in each public scope through the aggregate", () => {
		for (const [product, param] of [
			["cloudsoup", "search"],
			["cloudballoon", "state"],
			["cloudforest", "state"],
			["cloudsunset", "peck"],
		]) {
			const build = publication(product, param);
			build.page('<a href="index.html?' + param + '">Review</a>');
			expectCount(
				build.run({ aggregate: true }),
				1,
				/index\.html.*review link uses /,
			);
		}
	});

	it("RR.01 rejects a same-site absolute file link and admits an external query and the public date", () => {
		const build = publication();
		build.page('<a href="' + pathToFileURL(build.output) + '?peck">Review</a>');
		expectCount(build.run(), 1, /index\.html.*review link uses peck/);
		build.page(
			'<a href="https://example.org/cloudsunset/index.html?peck">External</a><a href="?at=2027-01">Date</a>',
		);
		build.script(PUBLIC_DATE);
		expectCount(build.run(), 0);
	});

	it("RR.01 checks same-origin HTTP and network-path links when the page declares its origin", () => {
		const build = publication();
		build.page(
			'<link rel="canonical" href="https://beans.example/cloudsunset/index.html">' +
				'<a href="//beans.example/cloudsunset/index.html?peck">Review</a>',
		);
		expectCount(build.run(), 1, /index\.html.*review link uses peck/);
	});

	it("RR.01 rejects a live inline query reader and ignores an inert data script", () => {
		const build = publication();
		build.page("<script>" + REVIEW_READER + "</script>");
		expectCount(build.run(), 1, /index\.html.*reads a review query/);
		build.page(
			'<script type="application/json">{"text":"location.search"}</script>',
		);
		expectCount(build.run(), 0);
	});

	it("RR.01 rejects a linked query reader and ignores matching comments and strings", () => {
		const build = publication();
		build.page('<script src="app.js"></script>');
		build.script(REVIEW_READER);
		expectCount(build.run(), 1, /app\.js.*reads a review query/);
		build.script(
			'// location.search\n/* new URLSearchParams(location.search) */\nconst example = "location.search";\n' +
				PUBLIC_DATE,
		);
		expectCount(build.run(), 0);
	});

	it("refuses a review key in the minified public date reader", () => {
		const build = publication();
		build.page('<script src="app.js"></script>');
		const { scripts } = readSiteBuild("cloudsunset");
		const { text } = productPageBundle(ROOT, "cloudsunset", scripts, {});
		build.script(text);
		expectCount(build.run(), 0);
		const planted = text.replace(
			/(new URLSearchParams\(location.search\)\.get\([\w$]+\.)at\)/,
			"$1peck)",
		);
		assert.notEqual(planted, text, "the public date read must be present");
		build.script(planted);
		expectCount(build.run(), 1, /app\.js.*reads a review query/);
	});

	it("RR.01 refuses an absent or empty product even when another product has pages", () => {
		const build = publication("cloudforest", "state");
		expectCount(build.run(), 1, /missing published product/);
		mkdirSync(dirname(build.output), { recursive: true });
		expectCount(build.run(), 1, /missing published page/);
		build.page("<p>Home</p>");
		expectCount(build.run(), 0);
	});
});

it("judges a sibling product query consistently in full and focused publication checks", () => {
	const products = ["cloudsoup", "cloudballoon", "cloudforest", "cloudsunset"];
	const root = makeTree(
		Object.fromEntries(
			products.flatMap((product) => {
				const page = product + "/index.html";
				return [
					[
						"src/" + product + "/pages.json",
						{
							pages: {
								[page]: {
									params: product === "cloudsoup" ? { search: "Review" } : {},
								},
							},
							states: [],
						},
					],
					[
						"dist/" + page,
						product === "cloudballoon"
							? '<a href="../cloudsoup/index.html?search=x">Review</a>'
							: "<p>Home</p>",
					],
				];
			}),
		),
	);
	for (const args of [[], ["cloudballoon"]]) {
		const result = spawnSync(
			process.execPath,
			[CHECK, "--root=" + root, ...args],
			{ encoding: "utf8" },
		);
		expectCount(
			result,
			1,
			/cloudballoon\/index\.html:1: review link uses search/,
		);
	}
});
