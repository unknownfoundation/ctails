import { registerPlantBrowser } from "./plant-browser.mjs";
// Run the appearance rules (G10 to G18) through the same browser collector that opens registered addresses.
// Usage:

import assert from "node:assert/strict";
import { test } from "../support/register-case.mjs";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { measureVisibility } from "../support/family-rules/measure.mjs";
import { findVisibilityFindings } from "../support/family-rules/rules.mjs";

const registerRefusesDashedPhysicalLogicalBordersCases = () => {
	test("refuses dashed physical and logical borders at rest and on focus", async () => {
		const rule = "G10";
		const button =
			'<button id="press">Play</button><button id="off" disabled>Unavailable</button><div class="decoration"></div>';
		assert.deepEqual(
			await findings(
				rule,
				button,
				"button { outline: 1px dashed; } .decoration { border: 1px dashed; }",
			),
			[],
		);
		assert.deepEqual(
			await findings(rule, button, "#off { border: 1px dashed; }"),
			["#off"],
		);
		const ring =
			'#press { position:relative; } #press::after { content:""; position:absolute; inset:0; border:1px dashed; }';
		assert.deepEqual(await findings(rule, button, ring), ["#press"]);
		assert.deepEqual(
			await findings(
				rule,
				button,
				"#press:focus-visible { --edge: dashed; border-inline-end-style: var(--edge); }",
			),
			["#press"],
		);
	});

	test("refuses borders painted only while a pointer hovers or presses", async () => {
		const rule = "G10";
		const markup = '<div class="wrap"><button id="press">Play</button></div>';
		assert.deepEqual(
			await findings(
				rule,
				markup,
				"button:hover { border-block-end-style:dashed; }",
			),
			["#press"],
		);
		assert.deepEqual(
			await findings(
				rule,
				markup,
				".wrap:active button { --edge:dashed; border-style:var(--edge); }",
			),
			["#press"],
		);
		assert.deepEqual(
			await findings(rule, markup, "button:hover { outline:1px dashed; }"),
			[],
		);
	});

	test("refuses half-height corners in pixels, percentages and elliptical radii", async () => {
		const rule = "G11";
		const button = '<button id="press">Play</button>';
		assert.deepEqual(
			await findings(
				rule,
				button,
				"button { width: 40px; border-radius: 50%; }",
			),
			[],
		);
		for (const radius of ["20px", "50%", "5px / 50%", "calc(60% - 4px)"]) {
			assert.deepEqual(
				await findings(rule, button, `button { border-radius: ${radius}; }`),
				["#press"],
			);
		}
	});
};

const registerRefusesCanonicalDuplicateLinksWithinCases = () => {
	test("refuses canonical duplicate links within one section but allows the head and a section, and independent siblings", async () => {
		const rule = "G12";
		const first =
			'<a class="source-link" href="./facts.html#one" id="first">Facts</a>';
		const second =
			'<a class="source-link" href="facts.html#one" id="second">Details</a>';
		assert.deepEqual(
			await findings(rule, `<article><h2>Card</h2>${first}${second}</article>`),
			["#second"],
		);
		assert.deepEqual(
			await findings(
				rule,
				`<article><h2>Card</h2>${first}<h3>Detail</h3>${second}</article>`,
			),
			[],
		);
		assert.deepEqual(
			await findings(
				rule,
				`<article><h2>Card</h2><h3>First</h3>${first}<h3>Second</h3>${second}</article>`,
			),
			[],
		);
		assert.deepEqual(
			await findings(
				rule,
				`<article>${first}<div hidden>${second}</div></article>`,
			),
			[],
		);
	});

	test("requires the palette shadow only when the sheet leaves part of the viewport uncovered", async () => {
		const rule = "G13";
		assert.deepEqual(await findings(rule, SHEET), []);
		assert.deepEqual(
			await findings(
				rule,
				SHEET,
				".dialog-sheet { box-shadow: 3px 4px 2px var(--shadow); }",
			),
			["#sheet"],
		);
		assert.deepEqual(
			await findings(
				rule,
				SHEET,
				".dialog-sheet { position:fixed; inset:0; width:100%; height:100%; box-shadow:none; }",
			),
			[],
		);
	});

	test("puts distinct actions at the edges of one final row within the sheet", async () => {
		const rule = "G14";
		assert.deepEqual(await findings(rule, SHEET), []);
		const withPopover = SHEET.replace(
			"</dialog>",
			`<div id="plate" popover="manual"><button type="button" class="action-button">Retry</button></div>
      </dialog><script>document.getElementById('plate').showPopover()</script>`,
		);
		assert.deepEqual(
			await findings(
				rule,
				withPopover,
				"#plate { position:fixed; inset:auto 0 0; }",
			),
			[],
		);
		for (const css of [
			".dialog-sheet-actions button:last-child { background: gold; }",
			".dialog-sheet-actions { flex-direction: column; }",
			".dialog-sheet-actions { flex-direction: row-reverse; }",
			".dialog-sheet-actions { justify-content: center; }",
			".dialog-sheet-actions button:last-child { position:relative; left:24px; }",
			"footer { grid-row: 2; }",
		])
			assert.deepEqual(await findings(rule, SHEET, css), ["#sheet"], css);
	});

	test("counts empty space inside a stretched content box above the actions", async () => {
		const rule = "G15";
		assert.deepEqual(await findings(rule, SHEET), []);
		assert.deepEqual(
			await findings(rule, SHEET, "fieldset { min-height: 160px; }"),
			["#sheet"],
		);
	});
};

const registerKeepsSourceChipsShorterThanCases = () => {
	test("keeps source chips shorter than buttons and distinct from the painted answer faces", async () => {
		const rule = "G16";
		const answer =
			'<button class="choice"><span class="choice-face" style="background:gold">One</span></button>' +
			'<a id="source" class="source-link" href="#facts">Facts</a>';
		assert.deepEqual(await findings(rule, answer), []);
		assert.deepEqual(
			await findings(rule, answer, ".source-link { height:40px; }"),
			["#source"],
		);
		assert.deepEqual(
			await findings(rule, answer, ".source-link { background:gold; }"),
			["#source"],
		);
		const overlay =
			'.choice-face { position:relative; } .choice-face::after { content:""; position:absolute; inset:0; background:white; }';
		assert.deepEqual(await findings(rule, answer, overlay), ["#source"]);
	});

	test("keeps schedule faces equal to the space their longest label needs", async () => {
		const rail =
			'<div class="section-lists"><ul><li><a id="wide" class="source-link" href="#facts"><span>Long<br>label</span></a></li>' +
			'<li><a id="short" class="source-link" href="#detail">Short</a></li></ul></div>';
		const faces =
			".source-link { min-height:32px; height:auto; font-size: 15px; line-height:1.9; } ";
		assert.deepEqual(
			await findings("G16", rail, `${faces}.source-link { height:57px; }`),
			[],
		);
		assert.deepEqual(
			await findings("G16", rail, `${faces}#wide { height:57px; }`),
			["#short"],
		);
		assert.deepEqual(
			await findings("G16", rail, `${faces}.source-link { height:58px; }`),
			["#wide", "#short"],
		);
		// Both faces grow to match the changed line height. The rail still owes the family’s published leading.
		assert.deepEqual(
			await findings(
				"G16",
				rail,
				`${faces}.source-link { line-height:2; height:60px; }`,
			),
			["#wide", "#short"],
		);
	});

	test("keeps a sibling source mark on the line of the heading’s last rendered word", async () => {
		const rule = "G17";
		const title = `<div><h2>Simple <strong>Storage</strong></h2><span><a id="mark" class="section-source" href="#facts">${MARK}</a></span></div>`;
		assert.deepEqual(await findings(rule, title, "h2 { display:inline; }"), []);
		assert.deepEqual(await findings(rule, title), ["#mark"]);
	});
	test("distinguishes painted inline fragments that meet from fragments with a gap", async () => {
		const markup = '<p><a id="paint" href="#paint">Each word wraps</a></p>';
		const rules =
			"p { inline-size: 5ch; overflow-wrap: anywhere; } a { text-decoration: none; }";
		// The paragraph supplies the minimum height of each line, including the lines spanned by the link.
		for (const decoration of [
			"background: gold;",
			"outline: 1px solid black;",
			"text-decoration: underline; text-underline-offset: 3px;",
		]) {
			const paint = `${rules} a { ${decoration} }`;
			assert.deepEqual(
				await findings("G18", markup, `${paint} p { line-height: .75; }`),
				["#paint"],
			);
			assert.deepEqual(
				await findings("G18", markup, `${paint} p { line-height: 1.75; }`),
				[],
			);
		}
	});
};

const registerIgnoresClippedZeroAreaOffCases = () => {
	test("ignores clipped, zero-area and off-page text inside a painted row", async () => {
		const row =
			'<ul><li id="row"><span class="hidden"><span>Hidden words</span></span>Visible words</li></ul>';
		const rules =
			"li { position:relative; background:gold; font:16px/18px sans-serif; } " +
			".hidden { position:absolute; top:4px; left:0; white-space:nowrap; } ";
		for (const hidden of [
			"inline-size:1px; block-size:1px; overflow:hidden; clip-path:inset(50%);",
			"clip:rect(0px,0px,0px,0px);",
			"inline-size:0; block-size:0; overflow:hidden;",
		]) {
			assert.deepEqual(
				await findings("G18", row, `${rules}.hidden {${hidden}}`),
				[],
			);
		}
		const markup = '<button id="paint">Quick fox</button>';
		const wrapped =
			"#paint { width:6ch; padding:0; border:none; font:16px/5px sans-serif; }";
		assert.deepEqual(
			await findings(
				"G18",
				markup,
				`${wrapped}#paint { position:fixed; left:-1000px; }`,
			),
			[],
		);
		assert.deepEqual(
			await findings(
				"G18",
				`<div class="clipped">${markup}</div>`,
				`${wrapped}.clipped { clip-path:inset(50%); }`,
			),
			[],
		);
	});

	test("still checks wrapping below the fold on a scrollable page", async () => {
		const markup = '<button id="paint">Quick fox</button>';
		const wrapped =
			"#paint { width:6ch; margin-top:1000px; padding:0; border:none; font:16px/5px sans-serif; }";
		assert.deepEqual(await findings("G18", markup, wrapped), ["#paint"]);
	});

	test("keeps grid and flex cells separate and still finds wrapped ink inside a cell", async () => {
		const row =
			'<ul><li id="row"><div class="cells"><span>Quick fox</span>' +
			"<span>Second cell</span></div></li></ul>";
		const rules =
			"li { background:gold; } .cells { align-items:start; } " +
			".cells span + span { margin-left:-3ch; margin-top:2px; } ";
		for (const display of ["grid; grid-template-columns:6ch auto", "flex"]) {
			const layout = `${rules}.cells { display:${display}; } `;
			assert.deepEqual(
				await findings(
					"G18",
					row,
					`${layout}.cells span { white-space:nowrap; }`,
				),
				[],
			);
			assert.deepEqual(
				await findings(
					"G18",
					row,
					layout +
						".cells span:first-child { display:block; width:6ch; font:16px/5px sans-serif; }",
				),
				["#row"],
			);
		}
	});

	test("keeps anonymous grid or flex items in separate text flows", async () => {
		const row =
			'<ul><li id="row"><div>Wide word<span aria-hidden="true"></span>Another word</div></li></ul>';
		const css =
			"li { background:gold; font:16px/5px sans-serif; } li div { width:max-content; } li span { display:block; }";
		assert.deepEqual(
			await findings("G18", row, `${css}li div { display:grid; }`),
			[],
		);
		assert.deepEqual(
			await findings(
				"G18",
				row,
				`${css}li div { display:flex; flex-direction:column; }`,
			),
			[],
		);
	});
};

const VIEW = { width: 360, height: 740, mobile: true };
// the debugging port is the caller's to move, so this file never meets the visibility gate's file on one port
const PORT = Number(
	process.env.APPEARANCE_BROWSER_PORT ?? process.env.LOOK_BROWSER_PORT ?? 9728,
);
const SHADOW = "#123456";
const MARK =
	'<svg width="12" height="12" aria-hidden="true"><rect width="12" height="12"/></svg>';
const SHEET = `<dialog open class="dialog-sheet" id="sheet"><h2>Set up</h2>
  <fieldset><legend>Length</legend>
    <label><input name="length" type="radio" checked><span>Short</span></label>
    <label><input name="length" type="radio"><span>Long</span></label>
  </fieldset>
  <footer class="dialog-sheet-actions"><button class="quiet-button">Back</button><button>Start</button></footer>
</dialog>`;
const STYLES = `
  :root { --target: 40px; --window-row-gap: 16px; --shadow: ${SHADOW}; }
  * { box-sizing: border-box; }
  body { font: 16px/24px sans-serif; }
  button { width: 72px; height: 40px; border: 1px solid; border-radius: 8px; background: white; }
  .source-link, .section-source { display: inline-flex; align-items: center; height: 30px; background: white; }
  .dialog-sheet { width: 300px; display: grid; gap: var(--window-row-gap); padding: 12px; border: 1px solid;
    box-shadow: 3px 4px 0 var(--shadow); }
  h2, fieldset { margin: 0; }
  .dialog-sheet-actions { display: flex; justify-content: space-between; }
  .dialog-sheet-actions button:last-child { background: navy; }
  label > span { background: silver; }
  input:checked + span { background: gold; }`;

let folder,
	tab,
	page,
	serial = 0;

registerPlantBrowser({
	prefix: "appearance-gate-",
	port: PORT,
	view: VIEW,
	opened: (state) => {
		({ folder, tab, page } = state);
	},
});

const findings = async (rule, markup, css = "") => {
	const file = join(folder, `plant-${++serial}.html`);
	writeFileSync(
		file,
		`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
    <style>${STYLES}${css}</style>${markup}`,
	);
	const url = pathToFileURL(file).href;
	await page.open(url);
	const observations = await measureVisibility({
		page,
		view: VIEW,
		shadowToken: SHADOW,
		tab,
	});
	page.clean();
	return findVisibilityFindings(observations, {
		product: "cloudforest",
		productUrl: new URL(".", url).href,
		fieldNames: new Set(),
		listValues: new Map(),
	})
		.filter((item) => item.rule === rule)
		.map((item) => item.selector);
};

test.describe("appearance in planted browser pages", () => {
	registerRefusesDashedPhysicalLogicalBordersCases();

	registerRefusesCanonicalDuplicateLinksWithinCases();

	registerKeepsSourceChipsShorterThanCases();

	registerIgnoresClippedZeroAreaOffCases();

	test("checks ink in wrapped buttons, plates, captions and list rows", async () => {
		for (const [tag, body] of [
			["button", ""],
			["h3", ""],
			["figcaption", "figure"],
			["li", "ul"],
		]) {
			const text = `<${tag} id="paint">Quick fox</${tag}>`;
			const markup = body ? `<${body}>${text}</${body}>` : text;
			const rules =
				"#paint { width:6ch; background:gold; padding:0; border:none; font-family:sans-serif; font-size:16px; }";
			assert.deepEqual(
				await findings("G18", markup, `${rules}#paint { line-height:5px; }`),
				["#paint"],
			);
			assert.deepEqual(
				await findings("G18", markup, `${rules}#paint { line-height:24px; }`),
				[],
			);
		}
	});
});
