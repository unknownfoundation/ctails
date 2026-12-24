import assert from "node:assert/strict";
import { it } from "node:test";
import { buildSourceFileReader } from "../../../../../src/shared/build/source-files.mjs";
import {
	listMarkupNodes,
	parseHtml,
} from "../../../../../src/shared/build/html.mjs";
import { buildSpecimens } from "../../../../shared/design-system/build-specimens.mjs";
import { buildProductSpecimens } from "../../../../shared/design-system/build-product-specimens.mjs";
import { renderDrawing } from "../../../../../src/cloudballoon/build/content/drawings.mjs";

const DIALOG_CLASS_SHEET_PATTERN = /<dialog class="dialog-sheet/;

const CLASS_PAGE_NOTICE_PATTERN = /class="page-notice/;

const DATA_ENTER_PATTERN = /data-enter/;

const DATA_LEAVE_PATTERN = /data-leave/;

const DATA_STATE_RIGHT_PATTERN = /data-state="right"/;

const SPECIMEN_FOCUS_PATTERN = /specimen-focus/;

const BOUNDARY_HREF_HTTPS_PATTERN = /<a\b[^>]*href="https?:/;

const AUTOFOCUS_PATTERN = /\bautofocus\b/;

for (const product of [
	"cloudsoup",
	"cloudballoon",
	"cloudforest",
	"cloudsunset",
]) {
	it(`${product} isolated specimens do not take focus on load`, () => {
		const sources = buildSourceFileReader();
		const familyRows = buildSpecimens({
			product,
			read: (path) => sources.read(path, "utf8"),
			embedAsset: () => "data:image/svg+xml;base64,AA==",
		});
		const rows = [
			...familyRows,
			...buildProductSpecimens({
				product,
				logo: "data:image/svg+xml;base64,AA==",
			}),
		];
		const exposed = [];
		for (const row of rows) {
			for (const state of row.states) {
				for (const node of listMarkupNodes(parseHtml(state.markup))) {
					if (!Object.hasOwn(node.attributes ?? {}, "autofocus")) continue;
					let ancestor = node.parent;
					while (ancestor && ancestor.name !== "dialog")
						ancestor = ancestor.parent;
					if (!ancestor) exposed.push(`${row.name} · ${state.name}`);
				}
			}
		}
		assert.deepEqual(exposed, []);
		const quiet = familyRows.find(({ name }) => name === "Quiet button");
		assert.match(
			quiet.states.find(({ name }) => name === "Focus").markup,
			SPECIMEN_FOCUS_PATTERN,
		);
		const confirmation = familyRows.find(
			({ name }) => name === "Confirmation window",
		);
		assert.match(
			confirmation.states.find(({ name }) => name === "Normal").markup,
			AUTOFOCUS_PATTERN,
		);
	});
}

it("draws the renderer's states and gives sample links inert addresses", () => {
	const sources = buildSourceFileReader();
	const rows = buildSpecimens({
		product: "cloudsoup",
		read: (path) => sources.read(path, "utf8"),
		embedAsset: () => "data:image/svg+xml;base64,AA==",
	});
	const choice = rows.find(({ name }) => name === "Choice");
	assert.match(
		choice.states.find(({ name }) => name === "Right").markup,
		DATA_STATE_RIGHT_PATTERN,
	);
	assert.match(
		choice.states.find(({ name }) => name === "Focus").markup,
		SPECIMEN_FOCUS_PATTERN,
	);
	const markup = rows
		.flatMap(({ states }) => states.map((state) => state.markup))
		.join("");
	assert.doesNotMatch(markup, BOUNDARY_HREF_HTTPS_PATTERN);
	assert.match(markup, DIALOG_CLASS_SHEET_PATTERN);
	assert.match(markup, CLASS_PAGE_NOTICE_PATTERN);
	const notice = rows.find(({ name }) => name === "Notice");
	assert.match(
		notice.states.find(({ name }) => name === "Entering").markup,
		DATA_ENTER_PATTERN,
	);
	assert.match(
		notice.states.find(({ name }) => name === "Leaving").markup,
		DATA_LEAVE_PATTERN,
	);
	const links = rows.find(({ name }) => name === "Source links");
	assert.equal(
		links.states.find(({ name }) => name === "Wrapped selection").behavior,
		"selection",
	);
});

it("the letter-tile specimen follows the owning drawing renderer", () => {
	const sources = buildSourceFileReader();
	const rows = buildSpecimens({
		product: "cloudballoon",
		read: (path) =>
			path.endsWith("/letter-tile.svg")
				? "<svg>Direct asset read</svg>"
				: sources.read(path, "utf8"),
		embedAsset: () => "data:image/svg+xml;base64,AA==",
	});
	const tile = rows.find(({ name }) => name === "Letter tile").states[0].markup;
	assert.equal(
		tile,
		'<span class="service-icon letter-tile">' +
			renderDrawing("letter-tile", { letter: "S" }) +
			"\n</span>",
	);
});
