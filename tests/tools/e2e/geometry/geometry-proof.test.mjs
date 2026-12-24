// Exercise the real proof entry with geometry child transcripts from a planted site.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../scripts/shared/testing/fixtures/check-tree.mjs";

const widths = [360, 768, 1440];
const findings = {
	sideways: "sideways scroll: the page is 908 px wide",
	"cut-away": 'data-field "title" (p): cut by div.card',
	collapsed:
		'data-field "title" (p): taller than its box: its content is 20 px in a box of 0 px',
	"cut-by-child":
		'data-field "title" (span.clip "title" inside p "title"): wider than its box: its content is 60 px in a box of 50 px',
	"cut-width": 'data-field "title" (p): wider than its box',
	"cut-height": 'data-field "title" (p): taller than its box',
	spill: 'data-field "title" (p): wider than its box',
	"cut-by-ancestor": 'data-field "title" (p): cut by div.frame',
};
const views = [...Object.keys(findings), "clean", "lookalikes"].flatMap(
	(page) =>
		widths.map((width) => ({
			identity: `planted/${page}.html at ${width}`,
			finding:
				page === "sideways" && width === 1440 ? undefined : findings[page],
		})),
);

function prove(
	reportedViews,
	{
		stray = [],
		status = 1,
		port = 9800,
		flags = [],
		found = views,
		summary = {},
		signal,
	} = {},
) {
	const files = {};
	for (const path of [
		"tests/e2e/geometry/prove.mjs",
		"scripts/shared/testing/roots.mjs",
		"scripts/shared/testing/build-reference.mjs",
		"scripts/shared/repository/product-discovery.mjs",
	]) {
		files[path] = readFileSync(
			new URL("../../../../" + path, import.meta.url),
			"utf8",
		);
	}
	const lines = [
		...reportedViews.map((view) => "MEASURED " + view.identity),
		...found
			.filter((view) => view.finding)
			.map((view) => "FOUND   " + view.identity + ": " + view.finding),
		...stray,
	];
	if (summary) {
		const {
			states = 10,
			widths = 3,
			findings = found.filter((view) => view.finding).length,
		} = summary;
		lines.push(
			`geometry: planted: ${states} states × ${widths} views, 30 data-field elements read, 0 unseen, ${findings} findings`,
		);
	}
	files["tests/e2e/geometry/run.mjs"] = `
    if (!process.argv.includes('--port=${port}')) { console.error('wrong geometry port'); process.exit(3); }
    if (${JSON.stringify(signal ?? "")}) process.kill(process.pid, ${JSON.stringify(signal ?? "")});
    if (${status} > 1) { console.error('geometry: planted: browser closed'); process.exit(${status}); }
    console.log(${JSON.stringify(lines.join("\n"))});
    process.exitCode = ${status};
  `;
	const root = buildCheckFixtureTree(files);
	return spawnSync(
		process.execPath,
		[join(root, "tests/e2e/geometry/prove.mjs"), ...flags],
		{ encoding: "utf8" },
	);
}

describe("geometry proof", () => {
	after(stopFixtureTrees);

	it("R03 refuses all seven missing clean observations even with every planted finding", () => {
		const result = prove(views.filter((view) => view.finding));
		assert.equal(result.status, 1, result.stdout + result.stderr);
		assert.match(
			result.stdout,
			/planted\/clean\.html at 360: missing measurement/,
		);
		assert.match(
			result.stdout,
			/23 page views, 23 planted faults red, 0 clean views green, 7 problems/,
		);
	});

	it("R03 identifies the duplicate and missing clean identities when the total is unchanged", () => {
		const repeated = views.find(
			(view) => view.identity === "planted/clean.html at 360",
		);
		const result = prove(
			views.map((view) =>
				view.identity === "planted/clean.html at 768" ? repeated : view,
			),
		);
		assert.equal(result.status, 1, result.stdout + result.stderr);
		assert.match(
			result.stdout,
			/planted\/clean\.html at 360: duplicate measurement/,
		);
		assert.match(
			result.stdout,
			/planted\/clean\.html at 768: missing measurement/,
		);
		assert.match(
			result.stdout,
			/29 page views, 23 planted faults red, 5 clean views green, 2 problems/,
		);
	});

	it("N054 credits a clipped descendant and its clean neighbours from the same complete run", () => {
		const result = prove(views);
		assert.equal(result.status, 0, result.stdout + result.stderr);
		assert.match(
			result.stdout,
			/30 page views, 23 planted faults red, 7 clean views green, 0 problems/,
		);
		const faulty = prove(views, {
			found: views.map((view) =>
				view.identity !== "planted/cut-by-child.html at 360"
					? view
					: { ...view, finding: 'data-field "title" (p): wider than its box' },
			),
		});
		assert.equal(faulty.status, 1, faulty.stdout + faulty.stderr);
		assert.match(
			faulty.stdout,
			/planted\/cut-by-child\.html at 360: expected 1 finding.*got 1: data-field "title" \(p\)/,
		);
	});

	it("R03 refuses measurements and findings at an undeclared width of a known page", () => {
		const result = prove(views, {
			stray: [
				"MEASURED planted/clean.html at 999",
				"FOUND   planted/clean.html at 999: spill",
			],
		});
		assert.equal(result.status, 1, result.stdout + result.stderr);
		assert.match(
			result.stdout,
			/planted\/clean\.html at 999: unexpected measurement/,
		);
		assert.match(
			result.stdout,
			/planted\/clean\.html at 999: unexpected finding/,
		);
	});

	it("R03 forwards the requested port and refuses a child that never completed the proof", () => {
		const result = prove(views, {
			status: 3,
			port: 9815,
			flags: ["--port=9815"],
		});
		assert.equal(result.status, 1, result.stdout + result.stderr);
		assert.match(
			result.stdout,
			/^geometry proof: the run did not complete \(exit 3\): geometry: planted:/,
		);
		assert.doesNotMatch(result.stdout, /wrong geometry port|clean views green/);
		const unfinished = prove(views, { summary: null });
		assert.equal(unfinished.status, 1, unfinished.stdout + unfinished.stderr);
		assert.match(
			unfinished.stdout,
			/geometry proof: missing terminal geometry count for planted/,
		);
	});

	it("SV.03 preserves the signal that stopped the geometry child", () => {
		const result = prove(views, { signal: "SIGTERM" });
		assert.equal(result.status, 1, result.stdout + result.stderr);
		assert.match(
			result.stdout,
			/geometry proof: the run did not complete \(signal SIGTERM\)/,
		);
	});

	it("R03 refuses a terminal state, width or finding count inconsistent with the proof", () => {
		for (const summary of [{ states: 9 }, { widths: 2 }, { findings: 22 }]) {
			const result = prove(views, { summary });
			assert.equal(result.status, 1, result.stdout + result.stderr);
			assert.match(
				result.stdout,
				/terminal geometry count conflicts with the planted view plan or 23 reported findings/,
			);
		}
	});

	it("R03 refuses a successful process exit that contradicts its planted findings", () => {
		const result = prove(views, { status: 0 });
		assert.equal(result.status, 1, result.stdout + result.stderr);
		assert.match(result.stdout, /exit 0 conflicts with 23 reported findings/);
		const onlyOne = prove(views, {
			found: views.filter(
				(view) => view.identity === "planted/cut-by-child.html at 360",
			),
		});
		assert.equal(onlyOne.status, 1);
		assert.match(
			onlyOne.stdout,
			/30 page views, 1 planted faults red, 7 clean views green, 22 problems/,
		);
		assert.doesNotMatch(onlyOne.stdout, /exit 1 conflicts/);
		const noFindings = prove(views, { status: 0, found: [] });
		assert.equal(noFindings.status, 1);
		assert.match(
			noFindings.stdout,
			/30 page views, 0 planted faults red, 7 clean views green, 23 problems/,
		);
		assert.doesNotMatch(noFindings.stdout, /exit 0 conflicts/);
	});
});
