// Browser plants for the visibility gate's samples: each page gives a finding the gate must report beside a page it must
// not, so a gate that finds nothing and a gate that finds everything both end red.
// Usage:
import { buildTestScratch } from "../../../../scripts/shared/testing/test-scratch.mjs";
import { test } from "../register-case.mjs";
import assert from "node:assert/strict";
import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { browser } from "../browser-session.mjs";
import { addressPage } from "../addresses/page.mjs";
import { measureVisibility } from "../addresses/visibility/measure.mjs";
import { findVisibilityFindings } from "../addresses/visibility/rules.mjs";

// the debugging port is the caller's to move, so two runs of this file never meet on one port
const PORT = Number(
	process.env.GATE_BROWSER_PORT ?? process.env.LOOK_BROWSER_PORT ?? 9727,
);
const VIEW = { width: 360, height: 740, mobile: true };
const BAR_HEIGHT = 52;
const SHORT_BAR_HEIGHT = 20;
// a bar this tall leaves a strip of the view free that holds a link of one line (24px); a taller one leaves too little
const TALL_BAR_HEIGHT = 700;
const BAR_LEAVING_NO_ROOM = 735;
// a link fixed this far from the top lies under a bar taller than its place
const STUCK_TOP = 10;
// the page is longer than the view, and the planted link lies far down it so that an address can scroll the page to it
const LINK_TOP = 1000;
const PAGE_HEIGHT = 2400;
// the blank after a link is about one space wide: a pull of a few pixels covers only it, a longer pull covers letters
const BLANK_PULL = 3;
const LETTER_PULL = 30;
// a planted bar or layer paints above the page's own content
const ABOVE_CONTENT = 5;
const SCROLL_BOX_HEIGHT = 200;
const BUTTON_HEIGHT = 40;
const OVERFLOWING_BOX_BUTTONS = 8;
const FITTING_BOX_BUTTONS = 4;
const SIDEWAYS_BOX_BUTTONS = 6;
const LONG_PAGE_BUTTONS = 40;
const STYLE = `*{margin:0}body{font:16px/24px serif;height:${PAGE_HEIGHT}px}
.bar{position:fixed;inset:0 0 auto;background:#ccc;z-index:${ABOVE_CONTENT}}
.bar.foot{inset:auto 0 0}
.visually-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
a{color:#00c}`;

let folder,
	tab,
	page,
	plantCount = 0;

test.beforeAll(async () => {
	folder = buildTestScratch("visibility-gate-");
	tab = await browser(PORT, { watchConsole: true });
	page = addressPage(tab);
	await page.setViewport(VIEW);
});

test.afterAll(async () => {
	await tab?.close();
	if (folder) rmSync(folder, { recursive: true, force: true });
});

// The findings of one rule on a planted page, by the selector of the element each names.
const findingsOf = async (rule, body, hash = "") => {
	const file = join(folder, `plant-${++plantCount}.html`);
	writeFileSync(
		file,
		`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>${STYLE}</style>${body}`,
	);
	await page.open(pathToFileURL(file).href + hash);
	const observations = await measureVisibility(page, VIEW);
	page.clean();
	return findVisibilityFindings(observations, {
		productUrl: pathToFileURL(folder).href + "/",
		fieldNames: new Set(),
		listValues: new Map(),
	})
		.filter((finding) => finding.rule === rule)
		.map(({ selector }) => selector);
};

const pressFindings = (body, hash) => findingsOf("G1", body, hash);

const buttonsIn = (box, count) =>
	`<div id="${box.id}" style="${box.style}">` +
	Array.from(
		{ length: count },
		(_, index) =>
			`<button id="b${index + 1}" style="display:block;height:${BUTTON_HEIGHT}px">Button ${index + 1}</button>`,
	).join("") +
	"</div>";

test.describe("the visibility gate on planted pages", () => {
	test("G2 measures a modal’s own actions and lets a popover give its actions a separate surface", async () => {
		const findings = await findingsOf(
			"G2",
			`
      <dialog id="window" style="position:fixed;inset:40px 10px auto;margin:0">
        <h2>Setup</h2>
        <button id="outside" style="position:fixed;top:200px">Outside the window</button>
        <div id="plate" popover="manual" style="position:fixed;inset:auto 10px 10px;margin:0">
          <button id="retry">Retry</button>
        </div>
      </dialog>
      <script>document.getElementById('window').showModal(); document.getElementById('plate').showPopover()</script>`,
		);
		assert.deepEqual(findings, ["#outside"]);
	});

	test("FM3.05 samples new content but does not duplicate it when Sunset artwork replays on scroll", async () => {
		const file = join(folder, "scrolling-artwork.html");
		writeFileSync(
			file,
			`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
      <style>${STYLE}</style><main>
        <svg aria-hidden="true" focusable="false" width="20" height="20"><circle r="4"/></svg>
        <p id="new-reading" hidden>New text from a scroll handler.</p>
        <button style="position:absolute;top:${LINK_TOP}px">Reveal more</button>
        <button style="position:absolute;bottom:0">Reach the end</button>
      </main>
      <script>
        addEventListener('scroll', () => {
          document.querySelector('svg').classList.toggle('is-play');
          document.querySelector('#new-reading').hidden = false;
        });
      </script>`,
		);
		await page.open(pathToFileURL(file).href);
		const { scrollObservations } = await measureVisibility(page, VIEW);
		assert.equal(
			scrollObservations.length,
			1,
			"only the reading change needs a fresh snapshot",
		);
		assert.ok(
			scrollObservations[0].elements.some(
				(element) => element.selector === "#new-reading",
			),
		);
	});

	test("does not find a link whose trailing blank is covered by the next word of its line, and finds one whose letters are", async () => {
		const line = (id, pull) =>
			`<p style="padding:200px 16px 0"><a id="${id}" href="#x">Fraunces font <span class="visually-hidden">(opens a new tab)</span></a> ` +
			`<span style="position:relative;margin-left:-${pull}px;background:#fc0">Copyright credit of the font</span></p>`;
		const blank = await pressFindings(line("blank", BLANK_PULL));
		assert.deepEqual(blank, []);
		const letters = await pressFindings(line("letters", LETTER_PULL));
		assert.deepEqual(letters, ["#letters"]);
	});

	test("does not find a link a fixed bar covers at load, whole or in part, that the scroll below the bar uncovers", async () => {
		// the address names the link, so the page loads scrolled to it and the bar lies over its place
		const link = (id) =>
			`<a id="${id}" href="#${id}" style="position:absolute;top:${LINK_TOP}px;left:16px">A link under the bar</a>`;
		const behind = await pressFindings(
			`<div class="bar" style="height:${BAR_HEIGHT}px"></div>${link("behind")}`,
			"#behind",
		);
		assert.deepEqual(behind, []);
		const half = await pressFindings(
			`<div class="bar" style="height:${SHORT_BAR_HEIGHT}px"></div>${link("half")}`,
			"#half",
		);
		assert.deepEqual(half, []);
	});

	test("does not find a link a tall fixed bar covers, at load or where the centre of the view leaves it, when the strip the bar leaves free uncovers it", async () => {
		const link = (id) =>
			`<a id="${id}" href="#${id}" style="position:absolute;top:${LINK_TOP}px;left:16px">A link in the strip</a>`;
		const bar = `<div class="bar" style="height:${TALL_BAR_HEIGHT}px"></div>`;
		assert.deepEqual(
			await pressFindings(`${bar}${link("landed")}`, "#landed"),
			[],
		);
		assert.deepEqual(await pressFindings(`${bar}${link("centred")}`), []);
		const foot = `<div class="bar foot" style="height:${TALL_BAR_HEIGHT}px"></div>`;
		assert.deepEqual(
			await pressFindings(`${foot}${link("under-the-foot")}`),
			[],
		);
	});

	test("finds a link a tall fixed bar covers when the strip it leaves free cannot hold the link, at load and where the centre of the view leaves it", async () => {
		const link = (id) =>
			`<a id="${id}" href="#${id}" style="position:absolute;top:${LINK_TOP}px;left:16px">A link the strip cannot hold</a>`;
		const bar = (height) =>
			`<div class="bar" style="height:${height}px"></div>`;
		assert.deepEqual(
			await pressFindings(
				`${bar(BAR_LEAVING_NO_ROOM)}${link("landed")}`,
				"#landed",
			),
			["#landed"],
		);
		assert.deepEqual(
			await pressFindings(`${bar(BAR_LEAVING_NO_ROOM)}${link("centred")}`),
			["#centred"],
		);
		assert.deepEqual(
			await pressFindings(`${bar(VIEW.height)}${link("whole-view")}`),
			["#whole-view"],
		);
	});

	test("finds a link a fixed bar covers at every scroll position, because the link is fixed under it", async () => {
		const stuck = `<div class="bar" style="height:${BAR_HEIGHT}px"></div><a id="stuck" href="#stuck" style="position:fixed;top:${STUCK_TOP}px;left:16px">A link fixed under the bar</a>`;
		assert.deepEqual(await pressFindings(stuck), ["#stuck"]);
	});

	test("still finds a link a fixed layer covers after the gate scrolls the link into view", async () => {
		const layer = `<div style="position:fixed;inset:0;background:#fff;z-index:${ABOVE_CONTENT}"></div>`;
		const covered = await pressFindings(
			`${layer}<a id="covered" href="#covered" style="position:absolute;top:${LINK_TOP}px;left:16px">Under the layer</a>`,
			"#covered",
		);
		assert.deepEqual(covered, ["#covered"]);
	});

	test("finds each control a box that scrolls by itself inside the page cuts, and no control that stays whole", async () => {
		const box = {
			id: "card",
			style: `height:${SCROLL_BOX_HEIGHT}px;overflow:auto`,
		};
		assert.deepEqual(
			await findingsOf("G9", buttonsIn(box, OVERFLOWING_BOX_BUTTONS)),
			["#b6", "#b7", "#b8"],
		);
	});

	test("does not find a box that scrolls by itself when its content fits, nor a sideways scroller, nor a box inside a window or a panel pinned to the view", async () => {
		const vertical = {
			id: "card",
			style: `height:${SCROLL_BOX_HEIGHT}px;overflow:auto`,
		};
		assert.deepEqual(
			await findingsOf("G9", buttonsIn(vertical, FITTING_BOX_BUTTONS)),
			[],
		);
		const sideways =
			'<div id="row" style="width:150px;overflow-x:auto;white-space:nowrap">' +
			Array.from(
				{ length: SIDEWAYS_BOX_BUTTONS },
				(_, index) =>
					`<button id="s${index + 1}">Sideways ${index + 1}</button>`,
			).join("") +
			"</div>";
		assert.deepEqual(await findingsOf("G9", sideways), []);
		assert.deepEqual(
			await findingsOf(
				"G9",
				`<dialog open>${buttonsIn(vertical, OVERFLOWING_BOX_BUTTONS)}</dialog>`,
			),
			[],
		);
		assert.deepEqual(
			await findingsOf(
				"G9",
				`<div role="dialog" aria-label="Window">${buttonsIn(vertical, OVERFLOWING_BOX_BUTTONS)}</div>`,
			),
			[],
		);
		for (const position of ["fixed", "sticky"]) {
			assert.deepEqual(
				await findingsOf(
					"G9",
					`<aside style="position:${position};top:0;left:0;width:200px">${buttonsIn(vertical, OVERFLOWING_BOX_BUTTONS)}</aside>`,
				),
				[],
				position + " panel",
			);
		}
	});

	test("does not find a page whose own scroll reaches every control, however long it is, nor a body that is the page's scroller", async () => {
		assert.deepEqual(
			await findingsOf(
				"G9",
				buttonsIn({ id: "page", style: "" }, LONG_PAGE_BUTTONS),
			),
			[],
		);
		const bodyScrolls =
			"<style>html{height:100%;overflow:hidden}body{height:100%;overflow:auto}</style>";
		assert.deepEqual(
			await findingsOf(
				"G9",
				bodyScrolls + buttonsIn({ id: "page", style: "" }, LONG_PAGE_BUTTONS),
			),
			[],
		);
	});

	test("gives the tab a focused window, so :focus matches the control that holds the focus", async () => {
		await pressFindings('<button id="held">Held</button>');
		const matches = await page.read(() => {
			const button = document.getElementById("held");
			button.focus();
			return button.matches(":focus");
		});
		assert.equal(matches, true);
	});
});

test("FR.24 finds a margin that collapses differently between repeated headings and the first line", async () => {
	const line = (heading, text, margin) =>
		`<section><h2 style="margin-bottom:8px">${heading}</h2><p style="margin-top:${margin}px">${text}</p></section>`;
	const clean = `<article id="series">${line("First", "Some text", 8)}${line("Second", "More text", 8)}</article>`;
	const plant = `<article id="series">${line("First", "Some text", 8)}${line("Second", "More text", 24)}</article>`;
	assert.deepEqual(await findingsOf("FR.24", clean), []);
	assert.deepEqual(await findingsOf("FR.24", plant), ["#series"]);
});
