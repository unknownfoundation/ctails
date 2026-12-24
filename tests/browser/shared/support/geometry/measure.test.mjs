import assert from "node:assert/strict";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { judgeMeasure } from "./judge.mjs";
import { measurePage } from "./measure.mjs";

const CUT_PATTERN = /cut by/;

const WIDER_THAN_BOX_PATTERN = /wider than its box/;

const TALLER_THAN_BOX_PATTERN = /taller than its box/;

const view = 360;

const defaults = {
	display: "block",
	position: "static",
	visibility: "visible",
	overflowX: "visible",
	overflowY: "visible",
	clipPath: "none",
	clip: "auto",
	whiteSpace: "normal",
	textOverflow: "clip",
};

const box = ({
	parent = null,
	tag = "div",
	width = 100,
	height = 20,
	contentWidth = width,
	contentHeight = height,
	style = {},
	areaCaption = false,
	marked = false,
} = {}) => {
	const children = [];
	const element = {
		parentElement: parent,
		tagName: tag,
		classList: [],
		clientLeft: 0,
		clientTop: 0,
		clientWidth: width,
		clientHeight: height,
		scrollWidth: contentWidth,
		scrollHeight: contentHeight,
		style: { ...defaults, ...style },
		children,
		getBoundingClientRect: () => ({
			left: 0,
			top: 0,
			right: width,
			bottom: height,
			width,
			height,
		}),
		getClientRects: () => [{}],
		getAttribute: () => "field",
		matches: (selector) => (selector === "[data-field]" ? marked : areaCaption),
		closest: () => null,
		querySelectorAll: () => children,
	};
	parent?.children.push(element);
	return element;
};

const observe = (marked) => {
	const measure = runInNewContext(`(${measurePage})()`, {
		document: {
			documentElement: { scrollWidth: view },
			querySelectorAll: () => [marked],
		},
		getComputedStyle: (element) => element.style,
	});
	return judgeMeasure({ width: view, measure });
};

it("a marked table heading inside its clipped screen-reader header is unseen", () => {
	const header = box({
		tag: "thead",
		width: 1,
		height: 1,
		style: {
			position: "absolute",
			overflowX: "hidden",
			overflowY: "hidden",
			clipPath: "inset(50%)",
		},
	});
	const result = observe(box({ parent: header, tag: "th", marked: true }));
	assert.equal(result.unseen, 1);
	assert.equal(result.read, 0);
	assert.deepEqual(result.findings, []);
});

it("a heading clipped by a small ordinary box remains a finding", () => {
	const parent = box({
		width: 1,
		height: 1,
		style: { overflowX: "hidden", overflowY: "hidden" },
	});
	const result = observe(box({ parent, tag: "th", marked: true }));
	assert.equal(result.read, 1);
	assert.equal(result.unseen, 0);
	assert.equal(result.findings.length, 1);
	assert.match(result.findings[0], CUT_PATTERN);
});

it("a rotated screen-reader suit span is unseen while an ordinary overflow is read", () => {
	const marked = box({ marked: true });
	const span = box({
		parent: marked,
		tag: "span",
		width: 1,
		height: 1,
		contentWidth: 37,
		contentHeight: 24,
		style: {
			position: "absolute",
			overflowX: "hidden",
			overflowY: "hidden",
			clipPath: "inset(50%)",
		},
	});
	span.getBoundingClientRect = () => ({
		left: 0,
		top: 0,
		right: 1.14,
		bottom: 1.14,
		width: 1.14,
		height: 1.14,
	});
	const ordinary = box({
		parent: marked,
		style: { overflowX: "hidden", overflowY: "hidden" },
		contentWidth: 140,
	});
	assert.equal(ordinary.clientWidth, 100);
	const result = observe(marked);
	assert.equal(result.read, 2);
	assert.equal(result.unseen, 1);
	assert.equal(result.findings.length, 1);
	assert.match(result.findings[0], WIDER_THAN_BOX_PATTERN);
});

const ellipsis = {
	whiteSpace: "nowrap",
	overflowX: "hidden",
	overflowY: "hidden",
	textOverflow: "ellipsis",
};

it("only the Forest area caption's horizontal ellipsis is accepted", () => {
	const marked = box({ marked: true });
	box({
		parent: marked,
		areaCaption: true,
		style: ellipsis,
		contentWidth: 140,
	});
	const result = observe(marked);
	assert.deepEqual(result.findings, []);
	assert.equal(result.read, 2);
});

it("an area caption still fails for vertical overflow and unapproved horizontal clipping", () => {
	const marked = box({ marked: true });
	box({
		parent: marked,
		areaCaption: true,
		style: ellipsis,
		contentWidth: 140,
		contentHeight: 40,
	});
	box({
		parent: marked,
		areaCaption: true,
		style: { ...ellipsis, textOverflow: "clip" },
		contentWidth: 140,
	});
	box({ parent: marked, style: ellipsis, contentWidth: 140 });
	const result = observe(marked);
	assert.equal(result.read, 4);
	assert.equal(result.findings.length, 3);
	assert.match(result.findings[0], TALLER_THAN_BOX_PATTERN);
	assert.match(result.findings[1], WIDER_THAN_BOX_PATTERN);
	assert.match(result.findings[2], WIDER_THAN_BOX_PATTERN);
});
