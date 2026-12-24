import assert from "node:assert/strict";
import { test } from "../../shared/register-case.mjs";
import { runTableReviewAtWidths } from "./table-preview.mjs";
import { pixelsAt } from "../../../../scripts/shared/testing/pixels.mjs";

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
	page,
	selector,
	{ bounds, viewport, shadow },
) => {
	const paint = await page.frame();
	const color = shadow.match(/\d+/g).slice(0, 3).map(Number);
	await page.js(
		`document.querySelector(${JSON.stringify(selector)}).style.boxShadow='none'`,
	);
	const ground = await page.frame();
	for (const edge of castPoints(bounds, viewport)) {
		const samples = pixelsAt(paint, edge)
			.map((pixel, index) => [pixel, index])
			.filter(([pixel]) => pixel.every((channel, i) => channel === color[i]));
		assert.ok(
			samples.length > 0,
			selector + " has solid cast pixels on both exposed edges",
		);
		const beneath = pixelsAt(ground, edge);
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

export const registerReviewShadow = () => {
	test.describe("Cloud Forest review mends", () => {
		const atWidths = runTableReviewAtWidths();
		test(
			"FM.08 casts a single solid 12 px shadow over wood",
			atWidths(async (width, { page, open, read }) => {
				for (const [query, selector] of [
					["?state=played", "#question-window"],
					["?state=suit", ".name-suit"],
				]) {
					await open(query, width);
					const paint = await read(cast, selector);
					assert.match(
						paint.shadow,
						/^rgb\(\d+, \d+, \d+\) 12px 12px 0px 0px$/,
						query + " " + paint.shadow,
					);
					if (selector === "#question-window")
						assert.equal(paint.backdrop, "rgba(0, 0, 0, 0)");
					if (width > 640) await checkShadowPixels(page, selector, paint);
				}
			}),
		);
	});
};
