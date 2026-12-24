// Entry spacing must detect coincident boxes, missing evidence and unequal gaps in their own groups.
import assert from "node:assert/strict";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { checkEntrySpacing } from "./zoom-geometry.mjs";
import { builtDocument } from "../../../fixtures/shared/built-document.mjs";

const ENTRY_TILES_NO_GAP_PATTERN = /entry tiles.*no .*gap/i;

const ENTRY_HEAD_OVERLAP_PATTERN = /entry head.*overlap/i;

const JOIN_6PX_PATTERN = /entry head.*6px/i;

const ENTRY_LINKS_OVERLAP_PATTERN = /entry links.*overlap/i;

const ENTRY_LINKS_EXPECTED_PATTERN = /entry links.*expected/i;

const JOIN_6PX_EXPRESSION = /entry links.*6px/i;

const ENTRY_TILES_OVERLAP_PATTERN = /entry tiles.*overlap/i;

const measure = (html, address, positions) => {
	const document = builtDocument(html);
	for (const [selector, points] of positions) {
		document.querySelectorAll(selector).forEach((element, index) => {
			const point = points[index];
			const [left, top] = point ?? [0, 0];
			const rect = {
				left,
				right: left + 10,
				top,
				bottom: top + 10,
				width: 10,
				height: 10,
			};
			element.getClientRects = () => (point ? [rect] : []);
			element.getBoundingClientRect = () => rect;
		});
	}
	return runInNewContext(`(${checkEntrySpacing})(document, address)`, {
		document,
		address,
		getComputedStyle: () => ({
			display: "flex",
			rowGap: "4px",
			columnGap: "4px",
			visibility: "visible",
		}),
	});
};

const head =
	'<div id="qldb"><div class="row-head"><div class="row-main"><b class="row-name">QLDB</b>' +
	'<div class="row-metadata"><b class="row-when">Ends</b><b class="row-move">Move to</b></div></div></div></div>';

const headFields = ".row-name, .row-when, .row-move";

it("measures both gaps in the narrow entry head and rejects an overlap or extra name margin", () => {
	const spacing = (points) => measure(head, "#qldb", [[headFields, points]]);
	assert.equal(
		spacing([
			[0, 0],
			[0, 14],
			[0, 28],
		]).read,
		2,
	);
	assert.equal(
		spacing([
			[0, 0],
			[0, 14],
			[0, 28],
		]).findings.length,
		0,
	);
	assert.match(
		spacing([
			[0, 0],
			[0, 0],
			[0, 14],
		]).findings.join(),
		ENTRY_HEAD_OVERLAP_PATTERN,
	);
	assert.match(
		spacing([
			[0, 0],
			[0, 16],
			[0, 30],
		]).findings.join(),
		JOIN_6PX_PATTERN,
	);
});

const list =
	'<ul class="rows"><li>First</li><li>Second</li></ul><div class="ends-bar">' +
	"<button>One</button><button>Two</button><button>Three</button><button>Four</button><button>Five</button></div>";

it("measures entry tiles separately from period tiles and rejects coincident list rows", () => {
	const spacing = (points) =>
		measure(list, "", [
			[".rows > li", points],
			[
				".ends-bar > button",
				[
					[0, 0],
					[14, 0],
					[28, 0],
					[42, 0],
					[56, 0],
				],
			],
		]);
	assert.equal(
		spacing([
			[0, 0],
			[0, 14],
		]).findings.length,
		0,
	);
	assert.match(
		spacing([
			[0, 0],
			[0, 0],
		]).findings.join(),
		ENTRY_TILES_OVERLAP_PATTERN,
	);
	assert.match(spacing([[0, 0]]).findings.join(), ENTRY_TILES_NO_GAP_PATTERN);
});

const links =
	'<div id="snowball-edge"><div class="card"><div class="source-links">' +
	["Cloud Soup", "AWS page", "Announcement", "Migration guide"]
		.map((name) => `<a href="#source">${name}</a>`)
		.join("") +
	"</div></div></div>";

it("measures each entry link and rejects coincident links, displaced links and links outside the group", () => {
	const spacing = (points, html = links) =>
		measure(html, "#snowball-edge", [[".card a", points]]);
	const good = [
		[0, 0],
		[14, 0],
		[28, 0],
		[42, 0],
	];
	assert.equal(spacing(good).read, 3);
	assert.equal(spacing(good).findings.length, 0);
	assert.match(
		spacing([
			[0, 0],
			[0, 0],
			[14, 0],
			[28, 0],
		]).findings.join(),
		ENTRY_LINKS_OVERLAP_PATTERN,
	);
	assert.match(
		spacing([
			[0, 0],
			[16, 0],
			[30, 0],
			[44, 0],
		]).findings.join(),
		JOIN_6PX_EXPRESSION,
	);
	assert.match(
		spacing([
			[0, 0],
			[14, 0],
			[28, 0],
			[44, 0],
		]).findings.join(),
		JOIN_6PX_EXPRESSION,
	);
	assert.match(
		spacing(
			good,
			links.replace(
				'<a href="#source">Migration guide</a></div>',
				'</div><a href="#source">Migration guide</a>',
			),
		).findings.join(),
		ENTRY_LINKS_EXPECTED_PATTERN,
	);
});
