import assert from "node:assert/strict";
import { settleDocumentAnimations } from "../browser-session.mjs";
import { readFrameLayout } from "../frames/read-frame-layout.mjs";
import { measurePage } from "../geometry/measure.mjs";

const DOCUMENT_SETTLE_LIMIT = 5000;

const DOCUMENT_POLL_INTERVAL = 50;

// The design system host scrolls a specimen into view; sticky row labels can still cover it.
export const waitForDesignSystemSpecimenClip = async (specimen) => {
	const CLIP_SETTLE_LIMIT = 5000;
	specimen.scrollIntoView({
		block: "center",
		inline: "center",
		behavior: "instant",
	});
	const deadline = performance.now() + CLIP_SETTLE_LIMIT;
	let previous = null;
	while (performance.now() < deadline) {
		await new Promise((resolve) => requestAnimationFrame(resolve));
		const { left, top, right, bottom, width, height } =
			specimen.getBoundingClientRect();
		const visible =
			width > 0 &&
			height > 0 &&
			left >= 0 &&
			top >= 0 &&
			right <= innerWidth &&
			bottom <= innerHeight &&
			[
				[left + 1, top + 1],
				[right - 1, top + 1],
				[left + 1, bottom - 1],
				[right - 1, bottom - 1],
				[(left + right) / 2, (top + bottom) / 2],
			].every(([x, y]) => document.elementFromPoint(x, y) === specimen);
		if (!visible) {
			previous = null;
			continue;
		}
		const clip = { x: left, y: top, width, height };
		if (
			previous &&
			clip.x === previous.x &&
			clip.y === previous.y &&
			clip.width === previous.width &&
			clip.height === previous.height
		)
			return clip;
		previous = clip;
	}
	throw Error("design system specimen is clipped or covered");
};

// The same non-empty document is required for measurement and accessibility scanning.
export const waitForDesignSystemDocument = async (frame, width) => {
	const settled = await frame.waitForFunction(
		() =>
			document.readyState === "complete" &&
			document.querySelector("#specimen")?.childElementCount > 0 &&
			document,
		undefined,
		{ timeout: DOCUMENT_SETTLE_LIMIT, polling: DOCUMENT_POLL_INTERVAL },
	);
	try {
		await settled.evaluate(async (child, expectedWidth) => {
			if (innerWidth !== expectedWidth)
				throw Error("design system specimen viewport differs from request");
			await child.fonts.ready;
		}, width);
		return settled;
	} catch (error) {
		await settled.dispose();
		throw error;
	}
};

export const captureDesignSystemSpecimen = async ({
	specimen,
	frame,
	page,
	width,
}) => {
	const clip = await specimen.evaluate(waitForDesignSystemSpecimenClip);
	const settled = await waitForDesignSystemDocument(frame, width);
	try {
		// The shared loop preference also reaches drawings inside an SVG use.
		await frame.evaluate(() => {
			document.documentElement.style.setProperty("--motion-loop-name", "none");
		});
		await frame.evaluate(settleDocumentAnimations, {
			holdLoops: true,
			preservePaused: true,
		});
		const measure = await frame.evaluate(measurePage);
		const layout = await frame.evaluate(readFrameLayout);
		const png = await page.screenshot({ clip });
		const after = await specimen.evaluate((element) => {
			const {
				left,
				top,
				width: clipWidth,
				height: clipHeight,
			} = element.getBoundingClientRect();
			return { x: left, y: top, width: clipWidth, height: clipHeight };
		});
		assert.deepEqual(
			after,
			clip,
			"design system specimen moved during capture",
		);
		assert.ok(
			await settled.evaluate((child) => child === document),
			"design system specimen navigated during capture",
		);
		return { png, measure, layout };
	} finally {
		await settled.dispose();
	}
};
