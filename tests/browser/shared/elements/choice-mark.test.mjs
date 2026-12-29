// The mark of a choice stands on the middle of its row whatever the count of lines in the row, the same on every product:
// the family's row holds the rule once, and the rows a product draws for itself keep it.
// Usage:
import { registerChoiceMarkObservations } from "../support/choice-mark-observations.mjs";
import assert from "node:assert/strict";
import { test } from "../support/register-case.mjs";
import { browser } from "../support/browser-session.mjs";
import { PORT, VIEWS, builtAddress } from "../support/look/built-pages.mjs";
import { openPreviewFixture } from "../support/preview-fixture.mjs";

const PRODUCTS = ["cloudballoon", "cloudforest"];

// Soup and Sunset ask nothing with a marked choice: their filters and option lists are chips and tabs, so the family's
// choice row is not in their stylesheet, and no page of theirs shows a mark to centre
const PRODUCTS_WITHOUT_MARKED_CHOICES = {
	cloudsoup: [
		"index.html",
		"storage/amazon-efs/index.html",
		"index.html?search=storage",
	],
	cloudsunset: ["index.html", "index.html?search=glacier"],
};

const MARK =
	".choice-mark, input[type=radio], input[type=checkbox], [role=radio], [role=checkbox]";

const MOST_LINES = 4;

const LINES = [1, 2, 3, MOST_LINES];

const MIN_PRODUCT_MARKS = 3;

const MARKED_STATES = ["picked", "right", "wrong", "answer"];

const SHAPES = ["radio", "checkbox"];

// the rows a product draws for itself, at the address that shows them
const PRODUCT_ROWS = {
	cloudballoon: [
		"index.html?screen=question",
		"index.html?screen=question&state=right",
		"index.html?screen=question&state=wrong",
	],
	cloudforest: ["index.html?screen=table&game=last-card&state=picked"],
};

// a mark within half a pixel of the middle is on the middle: the browser lays boxes on a fraction of a pixel
const HALF_PIXEL = 0.5;

// rows of the family's choice of one to four lines, for each shape and each marked state, put on a built page
const putPageChoices = (lines, shapes, states) => {
	const linesOf = (count) =>
		Array.from(
			{ length: count },
			(_, index) => `Line ${index + 1} of a choice`,
		).join("<br>");
	const rows = shapes.flatMap((shape) =>
		states.flatMap((state) =>
			lines.map(
				(count) => `<li><button class="choice" type="button" role="${shape}"
    aria-checked="true" data-state="${state}" data-lines="${count}"><span class="choice-face"><span class="choice-mark"></span>
    <span class="choice-text">${linesOf(count)}</span></span></button></li>`,
			),
		),
	);
	const list = document.createElement("ul");
	list.className = "choices";
	list.innerHTML = rows.join("");
	document.body.prepend(list);
	return [...list.querySelectorAll(".choice")].map((row) => {
		const face = row.querySelector(".choice-face").getBoundingClientRect(),
			mark = row.querySelector(".choice-mark").getBoundingClientRect();
		return {
			shape: row.getAttribute("role"),
			state: row.dataset.state,
			lines: Number(row.dataset.lines),
			height: face.height,
			off: mark.top + mark.height / 2 - (face.top + face.height / 2),
		};
	});
};

const readMarkOffsets = () => {
	return [...document.querySelectorAll(".choice-mark")]
		.filter((mark) => mark.getBoundingClientRect().height > 0)
		.map((mark) => {
			const row = (
					mark.closest(".choice-face") ?? mark.closest("li")
				).getBoundingClientRect(),
				box = mark.getBoundingClientRect();
			return {
				rowHeight: row.height,
				off: box.top + box.height / 2 - (row.top + row.height / 2),
			};
		});
};

let tab;

test.describe("The mark of a choice", () => {
	openPreviewFixture(
		() => browser(PORT, { settled: true, steady: true }),
		(preview) => {
			tab = preview;
		},
	);
	const createStandsMiddleFamilyRowOneFourCase =
		({ product, view }) =>
		async () => {
			assert.ok(await tab.load(builtAddress(product, "index.html"), view));
			const rows = await tab.js(
				`(${putPageChoices.toString()})(${JSON.stringify(LINES)}, ${JSON.stringify(SHAPES)}, ${JSON.stringify(MARKED_STATES)})`,
			);
			assert.equal(
				rows.length,
				LINES.length * SHAPES.length * MARKED_STATES.length,
			);
			assert.ok(
				rows.some(
					(row) =>
						row.lines === MOST_LINES &&
						row.height > rows.find((other) => other.lines === 1).height,
				),
				"a row of four lines is taller than a row of one",
			);
			assert.deepEqual(
				rows
					.filter((row) => Math.abs(row.off) > HALF_PIXEL)
					.map(
						(row) => `${row.shape} ${row.state} ${row.lines} lines: ${row.off}`,
					),
				[],
			);
		};
	for (const product of PRODUCTS) {
		for (const view of VIEWS) {
			test(
				`stands on the middle of a family row of one to four lines, in every state, for ${product} at ${view.width}`,
				createStandsMiddleFamilyRowOneFourCase({ product, view }),
			);
		}
	}

	const createShownNoPageWhichHasNoCase =
		({ addresses, product }) =>
		async () => {
			for (const address of addresses) {
				assert.ok(await tab.load(builtAddress(product, address), VIEWS[0]));
				assert.equal(
					await tab.js(
						`document.querySelectorAll(${JSON.stringify(MARK)}).length`,
					),
					0,
					`${product} ${address}`,
				);
			}
		};
	for (const [product, addresses] of Object.entries(
		PRODUCTS_WITHOUT_MARKED_CHOICES,
	)) {
		test(
			`is shown by no page of ${product}, which has no row with a mark`,
			createShownNoPageWhichHasNoCase({ addresses, product }),
		);
	}

	const createStandsMiddleRowDrawsItselfCase =
		({ addresses, product, view }) =>
		async () => {
			for (const address of addresses) {
				assert.ok(await tab.load(builtAddress(product, address), view));
				const marks = await tab.js(`(${readMarkOffsets.toString()})()`);
				assert.ok(
					marks.length >= MIN_PRODUCT_MARKS,
					`${product} ${address} shows its marks`,
				);
				assert.deepEqual(
					marks
						.filter((mark) => Math.abs(mark.off) > HALF_PIXEL)
						.map(
							(mark) => `${address}: ${mark.off} on a row of ${mark.rowHeight}`,
						),
					[],
				);
			}
		};
	for (const [product, addresses] of Object.entries(PRODUCT_ROWS)) {
		for (const view of VIEWS) {
			test(
				`stands on the middle of each row ${product} draws itself, at ${view.width}`,
				createStandsMiddleRowDrawsItselfCase({ addresses, product, view }),
			);
		}
	}
});

if (process.env.CTALES_PLAYWRIGHT) registerChoiceMarkObservations();
