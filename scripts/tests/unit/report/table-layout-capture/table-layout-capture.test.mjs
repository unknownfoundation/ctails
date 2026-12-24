import assert from "node:assert/strict";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { runTableLayoutCapture } from "../../../../report/table-layout-capture/table-layout-capture.mjs";
import { prepareGuideDocument } from "./fixtures/table-guide-values.mjs";

const UNKNOWN_TABLE_STATE_PATTERN = /Unknown table state/;

const states = ["?game=flash&state=pick", "?state=choose&seats=2"];
const registered = {
	states: states.map((state) => ({ page: "cloudforest/index.html", state })),
};
const records = {
	"page-registry.mjs": registered,
	"config/site.mjs": { firstGame: "ladder" },
	"config/table-layout/table.mjs": {
		seats: { ring: { inset: 3 } },
	},
};
const options = [
	"--base",
	"http://example.invalid/",
	"--out",
	"/prepared-table",
];

it("selects only the requested table states and sizes and draws the configured stump", async () => {
	const jobs = [];
	const writes = [];
	const guides = [];
	const lines = [];
	let game;
	let painted = false;
	const page = {
		settle: () => undefined,
		js: (code) => {
			if (code.includes("dataset.engine")) return game;
			const { document, shapes } = prepareGuideDocument({
				width: 200,
				height: 100,
				x: 0,
				y: 0,
			});
			runInNewContext(code, { document }, { timeout: 100 });
			guides.push(shapes);
			painted = true;
		},
		captureFrame: () => (painted ? "guide" : "plain"),
		errors: () => [],
	};
	await runTableLayoutCapture(
		[
			...options,
			`--state=${states[0]}`,
			`--state=${states[1]}`,
			"--size=810x610",
			"--size=810x720",
		],
		{
			readRecord: (name) => records[name],
			readDrawing: () =>
				'<svg viewBox="0 0 200 100"><ellipse class="stump-bark" cx="80" cy="50" rx="60" ry="20"/></svg>',
			readOutputPath: (path) => path,
			withPage: (_port, work) => work(page),
			load: (_page, href, { viewport: { name, width, height } }) => {
				const address = new URL(href);
				painted = false;
				game = address.searchParams.get("game") ?? "ladder";
				jobs.push({ search: address.search, name, width, height });
			},
			write: (path, image) => writes.push({ path, image }),
			writeLine: (line) => lines.push(line),
		},
	);

	assert.deepEqual(
		jobs.map(({ search, width, height }) => [search, width, height]),
		[
			[states[0], 810, 610],
			[states[0], 810, 720],
			[states[1], 810, 610],
			[states[1], 810, 720],
		],
	);
	assert.equal(new Set(jobs.map(({ name }) => name)).size, 4);
	assert.deepEqual(
		writes,
		jobs.flatMap(({ name }) => [
			{ path: `/prepared-table/${name}.png`, image: "plain" },
			{ path: `/prepared-table/${name}-guides.png`, image: "guide" },
		]),
	);
	assert.equal(guides.length, jobs.length);
	for (const shapes of guides)
		assert.deepEqual(
			shapes
				.filter(({ tag }) => tag === "ellipse")
				.map(({ attributes: { cx, cy, rx, ry } }) => [cx, cy, rx, ry]),
			[[80, 50, 57, 17]],
		);
	assert.deepEqual(lines, ["table layout: 4 tables, 8 frames written"]);
});

it("refuses an unregistered table state before opening the browser", async () => {
	await assert.rejects(
		runTableLayoutCapture(
			[...options, "--state=?state=unknown", "--size=810x610"],
			{
				readRecord: (name) => records[name],
				withPage: () =>
					assert.fail("an unregistered state must stop before opening a page"),
			},
		),
		UNKNOWN_TABLE_STATE_PATTERN,
	);
});
