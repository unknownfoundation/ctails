// Measure the quiz's visible controls and drive its actions in the browser.
import { balloonStaticReading } from "./balloon-static-reading.mjs";

import { balloonReviewCases } from "./verdict-links.mjs";
import { coveredReadingLinks } from "../../shared/support/addresses/read-covered-links.mjs";
import { buildBalloonEvidenceAndSavedAnswerCases } from "./build-balloon-evidence-and-saved-answer-cases.mjs";
import { buildBalloonArtworkAndClockCases } from "./build-balloon-artwork-and-clock-cases.mjs";
import { buildBalloonChoiceAndRecoveryCases } from "./build-balloon-choice-and-recovery-cases.mjs";
import { readPixelsOfFirstRow } from "./read-first-row-pixels.mjs";

const PART_SCRIPT_PATTERN = /,"([^"]+)"/;

const STORAGE_PATTERN = /Storage/;

// the phone view's width, where the scene and the page take their narrow forms
const PHONE_VIEW_WIDTH = 360;

const TIMER_WARNING_SECONDS = Object.freeze([60, 30, 10]);

const BAR_SAMPLE_SHARES = [0, 0.5, 1];

// the card's own ground lies this many pixels outside a row's edge, in its padding
const EDGE_PROBE = 4;

// a channel's difference, of 255 levels, from the card's ground under which a pixel is the ground's own rim
const VISIBLE_DIFFERENCE = 16;

export const wholeBalloonControl = (element) => {
	if (
		!element?.checkVisibility({ visibilityProperty: true }) ||
		element.closest("[hidden]")
	)
		return false;
	const { left, top, right, bottom, width, height } =
		element.getBoundingClientRect();
	const viewport = window.visualViewport;
	return (
		left >= 0 &&
		top >= 0 &&
		right <= viewport.width &&
		bottom <= viewport.height &&
		width > 0 &&
		height > 0
	);
};

const BALLOON_ACTIONS = Object.freeze([
	...balloonReviewCases,
	...buildBalloonEvidenceAndSavedAnswerCases({
		partScriptPattern: PART_SCRIPT_PATTERN,
		storagePattern: STORAGE_PATTERN,
	}),
	...buildBalloonArtworkAndClockCases({
		timerWarningSeconds: TIMER_WARNING_SECONDS,
		barSampleShares: BAR_SAMPLE_SHARES,
	}),
	...buildBalloonChoiceAndRecoveryCases({
		phoneViewWidth: PHONE_VIEW_WIDTH,
		edgeProbe: EDGE_PROBE,
		visibleDifference: VISIBLE_DIFFERENCE,
		wholeBalloonControl,
	}),
]);

export const balloonActionCount = BALLOON_ACTIONS.length;

// The pixels, as [red, green, blue] lists, of a PNG one row high that the browser writes (8-bit RGB or RGBA). With no
// row above, a filter reduces to adding the pixel on the left, or half of it.

export { coveredReadingLinks };

// Script execution is disabled before navigation so the first render is the reading order.
export const checkBalloonReading = async (tab, page, url) => {
	const disable = async (value) => {
		const result = await tab.send("Emulation.setScriptExecutionDisabled", {
			value,
		});
		if (result.message) throw new Error(result.message);
	};
	const wordmarks = () =>
		[...document.querySelectorAll(".fam-item")].map((item) => ({
			width: item.getBoundingClientRect().width,
			size: getComputedStyle(item.querySelector(".fam-name")).fontSize,
		}));
	await page.open(url);
	await page.until(
		() => document.documentElement.classList.contains("controls-ready"),
		"the interactive bar did not start",
	);
	const interactiveBar = await page.read(wordmarks);
	await disable(true);
	try {
		await tab.send("Page.navigate", { url: "about:blank" });
		await page.until(
			() => location.href === "about:blank",
			"the tab did not leave the scripted document",
		);
		const target = await tab.send("Page.navigate", { url });
		if (!target.loaderId || target.errorText)
			throw new Error(target.errorText ?? "The static reading did not load");
		await page.until(
			() =>
				document.readyState === "complete" &&
				document.documentElement.classList.contains("script-not-ready"),
			"the quiz did not open with scripts off",
		);
		if (!(await page.read(balloonStaticReading)))
			throw new Error(
				"the eight static questions and marked sources must read in order",
			);
		const covered = await page.read(coveredReadingLinks, "#dialog-about");
		if (covered.length)
			throw new Error(
				`the drawing covers links of About: ${covered.join(" ")}`,
			);
		const staticBar = await page.read(wordmarks);
		if (JSON.stringify(interactiveBar) !== JSON.stringify(staticBar)) {
			throw new Error(
				"disabling scripts changed the sibling wordmarks or their cell widths",
			);
		}
	} finally {
		await disable(false);
	}
};

export const balloonActionCases = ({ tab, page, url, reachedState, width }) => {
	const open = async (state, storage) => {
		const address = new URL(state, url).href;
		await page.open(address, storage);
		await page.until(
			reachedState,
			"the action case did not reach its state",
			"cloudballoon",
			address,
		);
	};
	const press = async (selector, { scroll = false } = {}) => {
		const point = await page.read(
			(target, measure, bringIntoView) => {
				const element = document.querySelector(target);
				// At the viewport edge fractional scroll rounding can cut a control by part of a pixel.
				if (bringIntoView)
					element?.scrollIntoView({ block: "center", behavior: "instant" });
				if (!measure(element)) return null;
				const {
					left,
					top,
					width: measuredWidth,
					height,
				} = element.getBoundingClientRect();
				const x = left + measuredWidth / 2,
					y = top + height / 2;
				return element.contains(document.elementFromPoint(x, y))
					? { x, y }
					: null;
			},
			selector,
			wholeBalloonControl,
			scroll,
		);
		if (!point)
			throw new Error(`${selector} does not have an uncovered hit target`);
		for (const type of ["mousePressed", "mouseReleased"]) {
			await tab.send("Input.dispatchMouseEvent", {
				type,
				...point,
				button: "left",
				clickCount: 1,
			});
		}
	};
	const rowHasColour = async ({ y, left, right, colour }) => {
		const x = Math.ceil(left);
		const shot = await tab.captureFrame({
			clip: { x, y, width: Math.floor(right) - x, height: 1, scale: 1 },
			captureBeyondViewport: true,
		});

		return readPixelsOfFirstRow(shot).some((pixel) =>
			pixel.every((channel, index) => channel === colour[index]),
		);
	};
	const context = { tab, page, open, press, width, url, rowHasColour };
	return BALLOON_ACTIONS.map(([name, run]) => [name, () => run(context)]);
};
