import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { sleep } from "../support/browser-session.mjs";
import {
	cropFrame,
	sameFramePixels,
	where,
} from "../../../../scripts/shared/testing/pixels.mjs";
import { readFrameLayout } from "../support/frames/read-frame-layout.mjs";
import { PHONE, builtAddress } from "../support/look/catalogue-page.mjs";
import { inspect } from "../support/look/measure-bar-overlap.mjs";
import { format } from "node:util";

const checkTypeMousePressedMouseReleasedLiveBindingsTab = async ({
	liveBindings,
	sound,
}) => {
	for (const type of ["mousePressed", "mouseReleased"]) {
		await liveBindings.tab.send("Input.dispatchMouseEvent", {
			type,
			x: sound.x,
			y: sound.y,
			button: "left",
			clickCount: 1,
		});
	}
};

const prepareLabel = async ({
	product,
	name,
	view,
	liveBindings,
	read,
	selector,
	openWindow,
	testCase,
	testInfo,
	caseWindowOpenTries,
	caseWindowOpenStep,
	scrollInside,
}) => {
	const label = `${product}-${name}-${view.width}`;
	const frames = process.env.BAR_WINDOW_FRAMES;

	await liveBindings.tab.load(builtAddress(product, ""), view);
	await liveBindings.tab.send("Input.dispatchMouseEvent", {
		type: "mouseMoved",
		x: view.width - 1,
		y: view.height - 1,
	});

	const closed = await read(inspect, selector);
	const closedFrame = await liveBindings.tab.captureFrame();
	const closedLayout = await read(readFrameLayout, ".fam");

	if (frames && name === "about")
		writeFileSync(
			join(frames, `${product}-closed-${view.width}.png`),
			closedFrame,
		);
	await openWindow(testCase, product, view);

	const opened = await read(inspect, selector);
	const openFrame = await liveBindings.tab.captureFrame();
	const openedLayout = await read(readFrameLayout, ".fam");

	if (frames) writeFileSync(join(frames, `${label}.png`), openFrame);
	assert.ok(opened.window, "the requested window did not open");

	const closedBar = cropFrame(closedFrame, closed.bar);
	const openedBar = cropFrame(openFrame, opened.bar);
	const sameLayout = isDeepStrictEqual(closedLayout, openedLayout);
	const sameBar = sameFramePixels(closedBar, openedBar, sameLayout);
	const changedBarPixels = where(closedBar, openedBar)?.pixels;
	if (!sameBar) {
		await testInfo.attach("closed bar", {
			body: closedBar,
			contentType: "image/png",
		});
		await testInfo.attach("opened bar", {
			body: openedBar,
			contentType: "image/png",
		});
		await testInfo.attach("bar layouts", {
			body: JSON.stringify({ closed: closedLayout, opened: openedLayout }),
			contentType: "application/json",
		});
	}

	if (name === "search") {
		await liveBindings.tab.send("Input.insertText", { text: "amazon" });
		const overflow = () =>
			read(() => {
				const search = document.querySelector("#search");

				return search.scrollHeight > search.clientHeight;
			});
		for (
			let attempt = 0;
			attempt < caseWindowOpenTries && !(await overflow());
			attempt++
		)
			await sleep(caseWindowOpenStep);
		assert.equal(
			await overflow(),
			true,
			"the search produced enough results to scroll",
		);
	}

	const scrolled = await scrollInside(selector, view);
	const afterScroll = await read(inspect, selector);
	const focus = await read(() => {
		// Some engines do not support inertness through CSS.
		document.querySelector(".fam > ul").style.interactivity = "auto";

		const original = document.activeElement;
		const sound = document.querySelector(".fam-sound");

		sound.focus({ preventScroll: true });

		return {
			tookFocus: sound === document.activeElement,
			keptFocus: original === document.activeElement,
		};
	});
	const sound = await read(() => {
		const button = document.querySelector(".fam-sound");
		const { x, y, width, height } = button.getBoundingClientRect();

		return {
			x: x + width / 2,
			y: y + height / 2,
			pressed: button.getAttribute("aria-pressed"),
		};
	});
	return {
		label,
		frames,
		opened,
		sameBar,
		changedBarPixels,
		scrolled,
		afterScroll,
		focus,
		sound,
	};
};

const checkBarWindowGeometry = ({
	opened,
	sameBar,
	changedBarPixels,
	casePixel,
	isNotice,
	view,
	findings,
}) => {
	if (
		opened.bar.top !== 0 ||
		opened.bar.left !== 0 ||
		opened.bar.right !== opened.viewport[0]
	)
		findings.push("bar bounds");
	if (!opened.clear.every(Boolean)) findings.push("bar hit points");
	if (!sameBar)
		findings.push(
			changedBarPixels === undefined
				? "bar frame dimensions differ"
				: `${changedBarPixels} bar pixels changed`,
		);
	if (opened.window.top < opened.bar.bottom - casePixel)
		findings.push("window overlaps the bar");
	if (
		opened.backdrop !== null &&
		Math.abs(parseFloat(opened.backdrop) - opened.bar.bottom) > casePixel
	)
		findings.push("backdrop overlaps the bar");
	if (
		!isNotice &&
		view.width === PHONE.width &&
		(Math.abs(opened.window.top - opened.bar.bottom) > casePixel ||
			Math.abs(opened.window.bottom - opened.viewport[1]) > casePixel ||
			opened.window.left !== 0 ||
			opened.window.right !== opened.viewport[0])
	)
		findings.push("phone window does not fill the screen below the bar");
};

const checkSoundYTypeMousePressedMouseReleased = async ({
	sound,
	liveBindings,
	read,
	frames,
	label,
	opened,
	scrolled,
	changedBarPixels,
	focus,
	selector,
	sameBar,
	casePixel,
	view,
	afterScroll,
}) => {
	if (sound.y >= 0) {
		await checkTypeMousePressedMouseReleasedLiveBindingsTab({
			liveBindings,
			sound,
		});
	}

	const pressed = await read(() =>
		document.querySelector(".fam-sound").getAttribute("aria-pressed"),
	);

	if (frames)
		process.stdout.write(
			`${format(label, JSON.stringify({ opened, scrolled, changedBarPixels, focus }))}\n`,
		);

	// a notice is a plate, not a window: it keeps the bar above it and leaves the page and the bar usable
	const isNotice = selector === ".page-notice:popover-open";
	const findings = [];

	checkBarWindowGeometry({
		opened,
		sameBar,
		changedBarPixels,
		casePixel,
		isNotice,
		view,
		findings,
	});
	if (scrolled.hasOverflow && scrolled.inner === 0)
		findings.push("the window did not scroll");
	if (
		!isNotice &&
		(scrolled.page !== scrolled.initial ||
			scrolled.edgePage !== scrolled.initial ||
			afterScroll.bar.top !== opened.bar.top)
	)
		findings.push("scroll moved the page or the bar");
	if (!isNotice && (focus.tookFocus || !focus.keptFocus))
		findings.push("the bar accepted focus");
	if (
		!isNotice &&
		(sound.pressed !== pressed || !(await read(inspect, selector)).window)
	)
		findings.push("pressing the bar acted on the page");
	if (isNotice && !focus.tookFocus)
		findings.push("the bar is locked under a notice");
	if (isNotice && opened.pageOverflow === "hidden")
		findings.push("the notice locks document scrolling");
	assert.deepEqual(findings, []);
	assert.deepEqual(liveBindings.tab.errors(), []);
};

const checkSearchRetryRetryReadButtonDocument = async ({
	searchRetry,
	read,
	liveBindings,
	caseWindowOpenTries,
	caseWindowOpenStep,
	name,
	caseFocusSettle,
}) => {
	if (searchRetry) {
		const retry = await read(() => {
			const button = document.querySelector(
				".page-notice:popover-open button:not([hidden])",
			);

			if (!button) return null;

			const { x, y, width, height } = button.getBoundingClientRect();

			button.focus();

			return {
				focusable: document.activeElement === button,
				reachable: button.contains(
					document.elementFromPoint(x + width / 2, y + height / 2),
				),
			};
		});
		assert.deepEqual(
			retry,
			{ focusable: true, reachable: true },
			"the failed index offers an actionable Retry",
		);
		assert.ok(
			await liveBindings.tab.press(
				'document.querySelector(".page-notice:popover-open [data-notice-retry]")',
			),
		);
		const indexReady = () =>
			read(() => document.getElementById("drop").dataset.partState === "ready");
		for (
			let attempt = 0;
			attempt < caseWindowOpenTries && !(await indexReady());
			attempt++
		)
			await sleep(caseWindowOpenStep);
		assert.equal(
			await indexReady(),
			true,
			"Retry loads the index once it is available again",
		);
	}
	if (name === "about") {
		await liveBindings.tab.key("Escape");
		await sleep(caseFocusSettle);
		assert.equal(
			await read(() =>
				document.activeElement.matches('.about-open,[data-opens="about"]'),
			),
			true,
			"Escape restores the opener",
		);
	}
};

export const registerBarWindowScrollCases = ({
	read,
	openWindow,
	windowOpenTries: caseWindowOpenTries,
	windowOpenStep: caseWindowOpenStep,
	scrollInside,
	pixel: casePixel,
	focusSettle: caseFocusSettle,
	liveBindings,
}) => {
	const createLeavesBarAboveWindowCase =
		({ product, name, view, selector, testCase, searchRetry }) =>
		async ({ browserSession: _session }, testInfo) => {
			const {
				label,
				frames,
				opened,
				sameBar,
				changedBarPixels,
				scrolled,
				afterScroll,
				focus,
				sound,
			} = await prepareLabel({
				product,
				name,
				view,
				liveBindings,
				read,
				selector,
				openWindow,
				testCase,
				testInfo,
				caseWindowOpenTries,
				caseWindowOpenStep,
				scrollInside,
			});

			await checkSoundYTypeMousePressedMouseReleased({
				sound,
				liveBindings,
				read,
				frames,
				label,
				opened,
				scrolled,
				changedBarPixels,
				focus,
				selector,
				sameBar,
				casePixel,
				view,
				afterScroll,
			});
			await checkSearchRetryRetryReadButtonDocument({
				searchRetry,
				read,
				liveBindings,
				caseWindowOpenTries,
				caseWindowOpenStep,
				name,
				caseFocusSettle,
			});
		};
	return { createLeavesBarAboveWindowCase };
};
