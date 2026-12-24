// The registry command reads the cascade on a four-page fixture and writes one row per text button.
// Usage:
import { buildTestScratch } from "../../../../scripts/shared/testing/test-scratch.mjs";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { test, usingBrowser } from "../support/register-case.mjs";
import { runButtonRegistry } from "../support/button-review/button-registry.mjs";

const BUTTON_REGISTRY_VIEWS_MEASURED_PATTERN =
	/button-registry: 8 of 8 views measured, 8 buttons read, 0 failed views/;

const run = promisify(execFile);
const tool = fileURLToPath(
	new URL("../support/button-review/button-registry.mjs", import.meta.url),
);
const [PHONE, DESKTOP] = [360, 1440];
const [BLOCK_PADDING, PHONE_INLINE_PADDING, DESKTOP_INLINE_PADDING] = [
	8, 16, 20,
];
const DATE_SPAN = 300;
const NOT_FOUND = 404;
const HIDDEN_LABEL_POSITION = "50%";
const date = "2026-01-01";
const sunsetWords = {
	checkedOn: date,
	start: date,
	span: DATE_SPAN,
	months: ["January"],
	day: "{day} {month} {year}",
};
const fixture = {
	"cloudsoup/index.html": "<main><h1>Review</h1></main>",
	"cloudballoon/index.html":
		'<div class="world settled" data-state="home"><div id="home"><button data-area="review">Quiz</button></div></div>',
	"cloudforest/rules-last-card.html":
		'<main data-engine="last-card"><h1>Last card</h1><section class="rules-page">Rules</section></main>',
	"cloudsunset/index.html":
		'<main><h2>Register</h2></main><input id="when" type="range" value="0">' +
		'<time class="dial-date" datetime="' +
		date +
		'">1 January 2026</time>' +
		'<script type="application/json" id="sunset-words">' +
		JSON.stringify(sunsetWords) +
		"</script>",
};
const styles = `
@layer buttons {
  .action-button > span { display: inline-flex; padding: 8px 16px; }
  @media (min-width: 48rem) {
    #next > span { padding-inline: var(--room, 20px); }
  }
}
.visually-hidden { position: absolute; clip-path: inset(${HIDDEN_LABEL_POSITION}); }
`;
const buttons =
	'<a class="action-button" id="next" href="#next"><span>Next<span class="visually-hidden">hidden label</span></span></a>' +
	'<button class="action-button" aria-label="Close"><span><svg width="20" height="20"></svg></span></button>';

test(
	"writes every visible text button with the winning padding selectors at both widths",
	usingBrowser(async (t) => {
		const root = buildTestScratch("button-registry-");
		t.after(() => rmSync(root, { recursive: true, force: true }));
		for (const page of Object.keys(fixture)) {
			const site = page.split("/")[0];
			const app = join(root, "src", site);
			mkdirSync(app, { recursive: true });
			writeFileSync(
				join(app, "page-registry.json"),
				JSON.stringify({
					pages: { [page]: {} },
					states: [{ page, state: "" }],
				}),
			);
		}
		const server = createServer((request, response) => {
			const page = request.url.slice(1);
			if (!Object.hasOwn(fixture, page)) {
				response.writeHead(NOT_FOUND).end();
				return;
			}
			response.setHeader("Content-Type", "text/html");
			response.end(
				'<!doctype html><html class="is-live"><meta name="viewport" content="width=device-width">' +
					"<title>Review</title><style>" +
					styles +
					"</style>" +
					fixture[page] +
					buttons,
			);
		});
		t.after(() => new Promise((resolve) => server.close(resolve)));
		await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
		const port = server.address().port;
		const output = join(root, ".tmp", "output");
		const args = [
			output,
			`--root=${root}`,
			`--origin=http://127.0.0.1:${port}`,
		];
		const summaries = [];
		if (process.env.CTALES_PLAYWRIGHT) {
			assert.equal(
				await runButtonRegistry(args, {
					write: (summary) => summaries.push(summary),
				}),
				0,
			);
		} else {
			const { stdout } = await run(process.execPath, [tool, ...args]);
			summaries.push(stdout);
		}
		const recorded = JSON.parse(
			readFileSync(join(output, "button-registry.json"), "utf8"),
		);
		const keys = (rows) =>
			rows
				.map(({ page, state, width }) => [page, state, width].join(" "))
				.sort();
		const expected = Object.keys(fixture).flatMap((page) =>
			[PHONE, DESKTOP].map((width) => ({ page, state: "", width })),
		);
		assert.deepEqual(keys(recorded.rows), keys(expected));
		assert.deepEqual(keys(recorded.views), keys(expected));
		assert.deepEqual(recorded.failures, []);
		for (const row of recorded.rows) {
			const wide = row.width === DESKTOP;
			const inlinePadding = wide
				? DESKTOP_INLINE_PADDING
				: PHONE_INLINE_PADDING;
			assert.equal(row.words, "Next");
			assert.deepEqual(row.padding, {
				top: BLOCK_PADDING,
				right: inlinePadding,
				bottom: BLOCK_PADDING,
				left: inlinePadding,
			});
			assert.equal(
				row.rules.left[0].selector,
				wide ? "#next > span" : ".action-button > span",
			);
			assert.equal(row.rules.top[0].selector, ".action-button > span");
		}
		assert.match(summaries.join("\n"), BUTTON_REGISTRY_VIEWS_MEASURED_PATTERN);
	}),
);
