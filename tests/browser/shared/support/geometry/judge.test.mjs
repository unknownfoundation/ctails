// Unit tests of the judging of a page's geometry: `judgeMeasure({ width, measure })` takes what the browser measured of one
// state at one width and says what is wrong with it. Claims, from the rule of the geometry test ("no sideways scroll at 360,
// 768 and 1440; on every element marked data-field the content is no larger than its box: nothing cut, nothing hidden"):
//   2. An element marked data-field whose content is wider or taller than its own box, by more than the one pixel the
//      browser rounds by, is a finding that names its data-field, its place and both sizes.
//   3. An element whose content is as large as its box, or one pixel larger, is no finding; two pixels larger is.
//   4. A box that scrolls on an axis (overflow auto or scroll) shows its content by scrolling: no finding on that axis,
//      and a finding still on the other.
//   5. An element clipped by an ancestor that hides its overflow, by more than one pixel, is a finding that names the
//      ancestor and the size hidden.
//   6. An element that is not seen (shown on no screen on purpose: no box, aria-hidden, a pixel for a screen reader) is
//      counted unseen, named, and judged by nothing; the measure leaves no element unseen for being clipped away or
//      collapsed, so one of those reaches the judge as seen and is a finding.
//   7. An inline element has no box of its own (null): only a clip by an ancestor can fault it.
//   8. The judging counts the elements it read, those seen; and says nothing for a page with none.
import { it } from "node:test";
import assert from "node:assert/strict";
import { judgeMeasure } from "./judge.mjs";

const TALLER_THAN_BOX_CONTENT_PATTERN =
	/taller than its box: its content is 120 px in a box of 0 px/;

const CUT_PATTERN = /cut/;

const SIDEWAYS_SCROLL_PATTERN = /sideways scroll/;

const MATCH_TEXT_PATTERN = /361/;

const MATCH_TEXT_EXPRESSION = /360/;

const MATCH_TEXT_TEXT_PATTERN = /320/;

const MATCH_TEXT_MATCH = /200/;

const WIDER_PATTERN = /wider/;

const TALLER_PATTERN = /taller/;

const MATCH_TEXT_MARKUP_PATTERN = /120/;

const MATCH_TEXT_PATTERN_2 = /40/;

const MATCH_TEXT_PATTERN_3 = /30/;

const VIEW = 360;

const FROM = "areas/storage.json#services[0].name";

const WHERE = "p.name";

const box = (overrides = {}) => ({
	width: 200,
	height: 40,
	contentWidth: 200,
	contentHeight: 40,
	scrollsX: false,
	scrollsY: false,
	...overrides,
});

const element = (overrides = {}) => ({
	from: FROM,
	where: WHERE,
	seen: true,
	box: box(),
	clip: null,
	...overrides,
});

const measure = (overrides = {}) => ({
	scrollWidth: VIEW,
	elements: [element()],
	...overrides,
});

const judge = (overrides = {}, width = VIEW) =>
	judgeMeasure({ width, measure: measure(overrides) });

it("a document as wide as its view does not scroll sideways, and one a pixel wider does, naming both widths", () => {
	assert.deepEqual(judge({ scrollWidth: VIEW }).findings, []);
	const { findings } = judge({ scrollWidth: VIEW + 1 });
	assert.equal(findings.length, 1);
	assert.match(findings[0], SIDEWAYS_SCROLL_PATTERN);
	assert.match(findings[0], MATCH_TEXT_PATTERN);
	assert.match(findings[0], MATCH_TEXT_EXPRESSION);
});

it("content as large as its box, or a pixel larger, is no finding; two pixels larger is", () => {
	assert.deepEqual(
		judge({ elements: [element({ box: box({ contentWidth: 200 }) })] })
			.findings,
		[],
	);
	assert.deepEqual(
		judge({ elements: [element({ box: box({ contentWidth: 201 }) })] })
			.findings,
		[],
	);
	assert.equal(
		judge({ elements: [element({ box: box({ contentWidth: 202 }) })] }).findings
			.length,
		1,
	);
	assert.deepEqual(
		judge({ elements: [element({ box: box({ contentHeight: 41 }) })] })
			.findings,
		[],
	);
	assert.equal(
		judge({ elements: [element({ box: box({ contentHeight: 42 }) })] }).findings
			.length,
		1,
	);
});

it("content wider than its box is a finding that names its data-field, its place and both sizes", () => {
	const { findings } = judge({
		elements: [element({ box: box({ contentWidth: 320 }) })],
	});
	assert.equal(findings.length, 1);
	assert.ok(findings[0].includes(FROM));
	assert.ok(findings[0].includes(WHERE));
	assert.match(findings[0], MATCH_TEXT_TEXT_PATTERN);
	assert.match(findings[0], MATCH_TEXT_MATCH);
	assert.match(findings[0], WIDER_PATTERN);
});

it("content taller than its box is a finding that says taller, with both heights", () => {
	const { findings } = judge({
		elements: [element({ box: box({ contentHeight: 120 }) })],
	});
	assert.equal(findings.length, 1);
	assert.match(findings[0], TALLER_PATTERN);
	assert.match(findings[0], MATCH_TEXT_MARKUP_PATTERN);
	assert.match(findings[0], MATCH_TEXT_PATTERN_2);
});

it("a box that scrolls sideways has no finding for its width, and a finding for its height", () => {
	const wide = element({ box: box({ contentWidth: 900, scrollsX: true }) });
	assert.deepEqual(judge({ elements: [wide] }).findings, []);
	const both = element({
		box: box({ contentWidth: 900, contentHeight: 120, scrollsX: true }),
	});
	const { findings } = judge({ elements: [both] });
	assert.equal(findings.length, 1);
	assert.match(findings[0], TALLER_PATTERN);
});

it("a box that scrolls down has no finding for its height, and a finding for its width", () => {
	const tall = element({ box: box({ contentHeight: 900, scrollsY: true }) });
	assert.deepEqual(judge({ elements: [tall] }).findings, []);
	const both = element({
		box: box({ contentWidth: 900, contentHeight: 900, scrollsY: true }),
	});
	const { findings } = judge({ elements: [both] });
	assert.equal(findings.length, 1);
	assert.match(findings[0], WIDER_PATTERN);
});

it("an element clipped by an ancestor is a finding that names the ancestor and the size hidden", () => {
	const clipped = element({
		box: null,
		clip: { by: "div.frame", hiddenX: 30, hiddenY: 0 },
	});
	const { findings } = judge({ elements: [clipped] });
	assert.equal(findings.length, 1);
	assert.ok(findings[0].includes("div.frame"));
	assert.match(findings[0], MATCH_TEXT_PATTERN_3);
	assert.match(findings[0], CUT_PATTERN);
});

it("a clip of one pixel is no finding, of two pixels is, on either axis", () => {
	assert.deepEqual(
		judge({
			elements: [
				element({
					box: null,
					clip: { by: "div.frame", hiddenX: 1, hiddenY: 1 },
				}),
			],
		}).findings,
		[],
	);
	assert.equal(
		judge({
			elements: [
				element({
					box: null,
					clip: { by: "div.frame", hiddenX: 2, hiddenY: 0 },
				}),
			],
		}).findings.length,
		1,
	);
	assert.equal(
		judge({
			elements: [
				element({
					box: null,
					clip: { by: "div.frame", hiddenX: 0, hiddenY: 2 },
				}),
			],
		}).findings.length,
		1,
	);
});

it("an element that is not seen is judged by nothing and counted unseen", () => {
	const hidden = element({
		seen: false,
		box: box({ contentWidth: 900 }),
		clip: { by: "div.frame", hiddenX: 90, hiddenY: 0 },
	});
	const result = judge({ elements: [hidden, element()] });
	assert.deepEqual(result.findings, []);
	assert.equal(result.read, 1);
	assert.equal(result.unseen, 1);
	assert.deepEqual(result.unseenNames, [`data-field "${FROM}" (${WHERE})`]);
});

it("an element clipped away whole (wholly below its frame) is a finding, and so is one collapsed to no height", () => {
	const away = element({
		box: null,
		clip: { by: "div.card", hiddenX: 0, hiddenY: 40 },
	});
	const collapsed = element({ box: box({ height: 0, contentHeight: 120 }) });
	assert.equal(judge({ elements: [away] }).findings.length, 1);
	const { findings } = judge({ elements: [collapsed] });
	assert.equal(findings.length, 1);
	assert.match(findings[0], TALLER_THAN_BOX_CONTENT_PATTERN);
});

it("the elements read are those seen, and a page with none reads none", () => {
	assert.equal(
		judge({ elements: [element(), element(), element({ seen: false })] }).read,
		2,
	);
	assert.equal(judge({ elements: [] }).read, 0);
	assert.deepEqual(judge({ elements: [] }).findings, []);
});

it("a finding for each fault: two faults of one element and a sideways scroll are three findings", () => {
	const faulty = element({
		box: box({ contentWidth: 400, contentHeight: 100 }),
	});
	assert.equal(
		judge({ scrollWidth: VIEW + 40, elements: [faulty] }).findings.length,
		3,
	);
});

it("the view the judging is made at is the one it is given", () => {
	assert.deepEqual(judge({ scrollWidth: 768 }, 768).findings, []);
	assert.equal(judge({ scrollWidth: 769 }, 768).findings.length, 1);
});
