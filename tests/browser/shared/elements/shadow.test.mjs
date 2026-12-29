import { registerForestCardShadows } from "../support/remaining-family-observations.mjs";
import assert from "node:assert/strict";
import { test, usingBrowser } from "../support/register-case.mjs";
import {
	openTablePreview,
	runTableReviewAtWidths,
} from "../../cloudforest/support/table-preview.mjs";
import { openTable } from "../../cloudforest/support/table-page.mjs";
import { pixelsAt } from "../../../../scripts/shared/testing/pixels.mjs";

const SHADOW_12PX_0PX_PATTERN = /^rgb\(\d+, \d+, \d+\) 12px 12px 0px 0px$/;

const GAMES = [
	["Last card", "?screen=table&game=last-card&state=your-turn"],
	["Last card, a played card", "?screen=table&game=last-card&state=question"],
	["Collect", "?screen=table&game=collect&state=your-turn"],
	["Ladder", "?screen=table&game=ladder&state=your-turn"],
	["Flash", "?screen=table&game=flash&state=your-turn"],
];

const WIDTHS = [360, 1440];

// run in the page: the colour and offset of the one outer shadow of a thing, as the computed style gives them, and the colours of every outer
// shadow of everything on the table's bark (not the windows: the question window, the dialogs, the cover)
const measureShadows = () => {
	const outerShadows = (element) =>
		(
			getComputedStyle(element).boxShadow.match(/(?:rgba?\([^)]*\)|[^,])+/g) ??
			[]
		)
			.map((text) => text.trim())
			.filter((text) => text !== "none" && !/\binset\b/.test(text))
			.map((text) => ({
				colour: text.match(/rgba?\([^)]*\)/)[0],
				offset: text.replace(/rgba?\([^)]*\)/, "").trim(),
			}));
	const first = (selector) => {
		const element = [...document.querySelectorAll(selector)].find((each) =>
			each.checkVisibility(),
		);
		return element ? (outerShadows(element)[0] ?? null) : null;
	};
	// These colours read as black on the bark: the night's deepest tone and pure black.
	const colourOf = (value) => {
		const sample = document.createElement("i");
		sample.style.color = value;
		document.querySelector("#table").append(sample);
		const colour = getComputedStyle(sample).color;
		sample.remove();
		return colour;
	};
	const blacks = [colourOf("var(--night-deep)"), colourOf("#000")];
	const black = [];
	for (const element of document.querySelectorAll("#table *")) {
		if (
			element.closest("#question-window, dialog, .cover, .opening-table") ||
			!element.checkVisibility()
		)
			continue;
		for (const shadow of outerShadows(element))
			if (blacks.includes(shadow.colour))
				black.push(
					(element.className.baseVal ?? element.className) +
						": " +
						shadow.colour,
				);
	}
	return {
		plate: first(".plate"),
		card: first(".seat .card"),
		black: [...new Set(black)],
	};
};

let page;

test.describe("The shadow of the things on the table", () => {
	openTablePreview((preview) => {
		page = preview;
	});
	const createOneColourOffsetPlateCardBlackCase =
		({ query, width }) =>
		async () => {
			await openTable({ page, query, width });
			const { plate, card, black } = await page.js(`(${measureShadows})()`);
			assert.ok(plate, "a plate with a shadow");
			assert.equal(
				plate.colour,
				card?.colour ?? plate.colour,
				"the plate's shadow is not the card's colour",
			);
			if (card)
				assert.equal(
					plate.offset,
					card.offset,
					"the plate's shadow is not at the card's offset",
				);
			assert.deepEqual(black, [], "a black shadow on the bark");
		};
	for (const [name, query] of GAMES)
		for (const width of WIDTHS) {
			test(
				"is one colour and offset for a plate and a card, and black for nothing on the bark: " +
					name +
					" at " +
					width,
				createOneColourOffsetPlateCardBlackCase({ query, width }),
			);
		}
});

if (process.env.CTALES_PLAYWRIGHT) registerForestCardShadows();

const FLOOR_CONTRAST = 1.15;

const cast = (selector) => {
	const sheet = document.querySelector(selector);
	return {
		shadow: getComputedStyle(sheet).boxShadow,
		backdrop: getComputedStyle(sheet, "::backdrop").backgroundColor,
		bounds: sheet.getBoundingClientRect().toJSON(),
		viewport: [innerWidth, innerHeight],
	};
};

const castPoints = (bounds, [width, height]) => {
	const points = [[], []];
	const castCentre = 6;
	for (const share of [0.2, 0.35, 0.5, 0.65, 0.8]) {
		const right = [
			bounds.right + castCentre,
			bounds.top + bounds.height * share,
		].map(Math.floor);
		const bottom = [
			bounds.left + bounds.width * share,
			bounds.bottom + castCentre,
		].map(Math.floor);
		if (right[0] < width && right[1] >= 0 && right[1] < height)
			points[0].push(right);
		if (bottom[1] < height && bottom[0] >= 0 && bottom[0] < width)
			points[1].push(bottom);
	}
	return points;
};

const luminance = (rgb) =>
	rgb
		.map((channel) => {
			const share = channel / 255;
			return share <= 0.04045
				? share / 12.92
				: ((share + 0.055) / 1.055) ** 2.4;
		})
		.reduce(
			(total, channel, index) =>
				total + channel * [0.2126, 0.7152, 0.0722][index],
			0,
		);

const contrast = (a, b) => {
	const [first, second] = [luminance(a), luminance(b)].sort(
		(light, dark) => dark - light,
	);
	return (first + 0.05) / (second + 0.05);
};

const checkShadowPixels = async (
	activePage,
	{ selector, bounds, viewport, shadow },
	caseContext,
) => {
	const paint = await activePage.captureFrame();
	const color = shadow.match(/\d+/g).slice(0, 3).map(Number);
	await activePage.js(
		`document.querySelector(${JSON.stringify(selector)}).style.boxShadow='none'`,
	);
	const ground = await activePage.captureFrame();
	for (const [edgeIndex, edge] of castPoints(bounds, viewport).entries()) {
		const samples = pixelsAt(paint, edge)
			.map((pixel, index) => [pixel, index])
			.filter(([pixel]) => pixel.every((channel, i) => channel === color[i]));
		assert.ok(
			samples.length > 0,
			`${selector} has solid cast pixels on both exposed edges`,
		);
		const beneath = pixelsAt(ground, edge);
		caseContext.diagnostic(
			JSON.stringify({
				selector,
				edge: edgeIndex === 0 ? "right" : "bottom",
				samples: samples.map(([pixel, index]) => ({
					point: edge[index],
					cast: pixel,
					ground: beneath[index],
					contrast: contrast(pixel, beneath[index]),
				})),
			}),
		);
		for (const [pixel, index] of samples)
			assert.ok(
				contrast(pixel, beneath[index]) > FLOOR_CONTRAST,
				JSON.stringify({
					selector,
					point: edge[index],
					cast: pixel,
					ground: beneath[index],
					contrast: contrast(pixel, beneath[index]),
				}),
			);
	}
};

const registerReviewShadow = () => {
	test.describe("Cloud Forest card shadows", () => {
		const atWidths = runTableReviewAtWidths();
		test(
			"casts a single solid 12 px shadow over wood",
			usingBrowser(async (caseContext) =>
				atWidths(async (width, { page: activePage, open, read }) => {
					for (const [query, selector] of [
						["?screen=table&game=last-card&state=question", "#question-window"],
						["?screen=table&game=last-card&state=suit-choice", ".name-suit"],
					]) {
						await open(query, width);
						const paint = await read(cast, selector);
						assert.match(
							paint.shadow,
							SHADOW_12PX_0PX_PATTERN,
							`${query} ${paint.shadow}`,
						);
						if (selector === "#question-window")
							assert.equal(paint.backdrop, "rgba(0, 0, 0, 0)");
						if (width > 640)
							await checkShadowPixels(
								activePage,
								{ selector, ...paint },
								caseContext,
							);
					}
				})(),
			),
		);
	});
};

registerReviewShadow();
