// Read a registered state at rest, then observe what focus and scrolling expose.
import { measureBorderGestures } from "./border-gestures.mjs";
import { createControlReader } from "./controls.mjs";
import { readVisibleContent } from "./content.mjs";
import { readForestEllipsis } from "../addresses/forest-ellipsis.mjs";
import { createLayoutReader } from "./layout.mjs";
import { readInlineFragments } from "./read-inline-fragments.mjs";
import { createAppearanceReader } from "./read-appearance.mjs";

// biome-ignore lint/complexity/useMaxParams: serialized into the page by addressPage.read, which passes function arguments positionally and drops functions inside objects
const measureInBrowser = async (
	view,
	makeLayout,
	makeControls,
	readContent,
	makeAppearance,
	readLinePaint,
	shadowToken,
	readEllipsis,
) => {
	// Three equal animation-frame samples let resize and scroll callbacks from one frame affect the following one.
	const QUIET_FRAMES = 3;
	// Allow the page's final entrance to settle while keeping a changing viewport from stalling the suite.
	const QUIET_LIMIT_MS = 5_000;
	const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
	const layout = makeLayout(view);
	const controls = makeControls(layout);
	const appearanceReader = makeAppearance(layout, controls, shadowToken);
	const scrollIntoView = (element) =>
		element.scrollIntoView({
			block: "center",
			inline: "nearest",
			behavior: "instant",
		});
	const canScroll = (element) =>
		layout.root.scrollHeight > view.height ||
		[...layout.clipAncestors(element)].some(
			(clip) => clip.scrollsX || clip.scrollsY,
		);
	const positionChanged = (positions) =>
		positions.some(
			({ element, left, top }) =>
				element.scrollLeft !== left || element.scrollTop !== top,
		);

	// The box of the pinned bar that covers a control where the page landed it or where the gate centred it, or null where
	// none does.
	const pinnedBar = (...measures) =>
		measures
			.filter(Boolean)
			.flatMap(({ points }) => points)
			.find((point) => point.cover)?.cover.box ?? null;
	// Scroll a control into view below its bar, the bar's height as the margin: a bar along the top keeps the control
	// below its lower edge, one along the foot keeps it above its upper edge.
	const scrollClearOfBar = (element, bar) => {
		const atTop = bar.top <= view.height - bar.bottom;
		const margin = atTop ? "scrollMarginTop" : "scrollMarginBottom";
		const before = element.style[margin];
		element.style[margin] = `${atTop ? bar.bottom : view.height - bar.top}px`;
		element.scrollIntoView({
			block: atTop ? "start" : "end",
			inline: "nearest",
			behavior: "instant",
		});
		element.style[margin] = before;
	};

	const layoutSignature = () => {
		const visible = [
			...document.querySelectorAll(
				'main, header, dialog[open], [role="dialog"], [role="alertdialog"]',
			),
			...controls.all(),
		].filter(layout.isPainted);
		return JSON.stringify([
			layout.root.scrollTop,
			layout.root.scrollLeft,
			layout.root.scrollHeight,
			layout.scrollWidth(),
			...visible.map((element) => layout.rectangle(element)),
		]);
	};

	const waitForQuiet = async () => {
		await document.fonts.ready;
		const until = performance.now() + QUIET_LIMIT_MS;
		let previous = "";
		let repeats = 0;
		while (performance.now() < until) {
			await frame();
			const signature = layoutSignature();
			repeats = signature === previous ? repeats + 1 : 1;
			if (repeats === QUIET_FRAMES) return;
			previous = signature;
		}
		throw new Error(
			"Registered state did not reach three equal layout frames after fonts loaded",
		);
	};

	// The text the reader finds in a scroll box and the controls the same boxes hold are the cuts one rule judges.
	const readPageContent = () => {
		const content = readContent(layout, controls.isControl, readEllipsis);
		return {
			...content,
			scrollCuts: [
				...content.scrollCuts,
				...controls.all().flatMap(controls.readScrollCuts),
			],
		};
	};
	const readViewport = () => ({
		width: view.width,
		height: view.height,
		scrollWidth: layout.scrollWidth(),
	});
	const positionedElements = () =>
		[...document.body.querySelectorAll("*")].filter(
			(element) =>
				["fixed", "sticky"].includes(layout.style(element).position) &&
				!layout.isDecorative(element),
		);

	await waitForQuiet();
	const previousFocus = document.activeElement;
	controls.readModal();
	const candidates = controls.all();
	const seenControls = new Set(candidates);
	const content = readPageContent();
	const wrappedPaint = readLinePaint(layout);
	const appearance = appearanceReader.read();
	const viewport = readViewport();
	const windows = controls.measureWindows();
	const landing = new Map();
	const presses = candidates
		.filter(controls.isAvailable)
		.map((element) => {
			const measured = controls.measureControl(element, "initial");
			if (measured) landing.set(element, measured);
			return measured;
		})
		.filter(Boolean);
	const focus = [];
	const scrollWidths = new Set();
	const moved = new Map();
	const scrollObservations = [];
	let positioned = positionedElements();
	let previousWindows = JSON.stringify(windows);
	let changed = false;
	// Sunset replays these drawings on scroll. Their animation classes do not change their boxes,
	// controls or text. Re-reading the whole register at each replay overwhelms the debugging socket.
	const changesReading = ({ type, target, attributeName, oldValue }) => {
		if (
			type !== "attributes" ||
			attributeName !== "class" ||
			!target.matches('svg[aria-hidden="true"][focusable="false"]')
		)
			return true;
		const readingClasses = (classes) =>
			(classes ?? "")
				.split(/\s+/)
				.filter((name) => name && name !== "is-play" && name !== "is-peck")
				.sort()
				.join(" ");
		return (
			readingClasses(oldValue) !== readingClasses(target.getAttribute("class"))
		);
	};
	const observer = new MutationObserver((records) => {
		changed ||= records.some(changesReading);
	});
	observer.observe(document.body, {
		childList: true,
		characterData: true,
		attributes: true,
		subtree: true,
		attributeOldValue: true,
		attributeFilter: [
			"hidden",
			"inert",
			"open",
			"class",
			"style",
			"aria-hidden",
			"aria-disabled",
			"href",
			"target",
			"rel",
		],
	});

	const readScrollExcursions = (control) => {
		for (const element of [control, ...positioned]) {
			if (!layout.isPainted(element) || layout.isDecorative(element)) continue;
			const measured = layout.visibleWidthBox(element);
			if (!measured) continue;
			const selector = layout.selector(element);
			const old = moved.get(selector);
			const excursion = (box) => Math.max(0, -box.left, box.right - view.width);
			if (excursion(measured) > (old ? excursion(old.box) : 0)) {
				moved.set(selector, {
					selector,
					box: measured,
					inert: Boolean(element.closest("[inert]")),
					clipX: layout.clipSpanX(element),
				});
			}
		}
	};

	const readScrolledLayout = (control) => {
		const pending = observer.takeRecords();
		changed ||= pending.some(changesReading);
		scrollWidths.add(layout.scrollWidth());
		if (changed) {
			// A scroll callback can reveal or insert a control. Add it to the same pass and read the resulting page.
			layout.clearSelectors();
			controls.readModal();
			for (const element of controls.all()) {
				if (seenControls.has(element)) continue;
				seenControls.add(element);
				candidates.push(element);
			}
			const measuredWindows = controls.measureWindows();
			scrollObservations.push({
				...readPageContent(),
				viewport: readViewport(),
				windows: measuredWindows,
				appearance: appearanceReader.read(),
				wrappedPaint: readLinePaint(layout),
			});
			previousWindows = JSON.stringify(measuredWindows);
			positioned = positionedElements();
			changed = false;
		} else {
			const measuredWindows = controls.measureWindows();
			const signature = JSON.stringify(measuredWindows);
			if (signature !== previousWindows) {
				scrollObservations.push({
					viewport: readViewport(),
					windows: measuredWindows,
					elements: [],
					textClips: [],
					lists: [],
					rows: [],
				});
				previousWindows = signature;
			}
		}
		readScrollExcursions(control);
	};

	const canVisitControl = (element) =>
		element.isConnected &&
		element.getClientRects().length &&
		controls.isAvailable(element);
	const usesFocusLanding = ({ scrolledOnFocus, focused, element }) =>
		scrolledOnFocus && focused && controls.isInView(element);

	const readScrolledControl = ({ element, positions }) => {
		layout.restoreUnscrollable(positions);
		readScrolledLayout(element);
		const measured = controls.measureControl(element, "scrolled");
		if (measured) presses.push(measured);
		layout.restoreScroll(positions);
		return measured;
	};

	const startControlFocus = (element) => {
		const positions = layout.scrollPositions(element);
		if (document.activeElement === element) element.blur();
		if (typeof element.focus === "function") element.focus();
		const scrolledOnFocus = positionChanged(positions);
		return { positions, scrolledOnFocus };
	};
	const readClearedControl = (element, positions) => {
		const cleared = controls.measureControl(element, "cleared");
		if (cleared) presses.push(cleared);
		layout.restoreScroll(positions);
	};
	const restorePreviousFocus = () => {
		if (previousFocus !== document.body && previousFocus?.isConnected)
			previousFocus.focus({ preventScroll: true });
		else document.activeElement?.blur();
	};

	const readFocusedControl = (element, focused) => {
		if (!focused) return;
		appearance.controls.push(...appearanceReader.readControl(element, "focus"));
		if (element.getClientRects().length > 1)
			wrappedPaint.push(...readLinePaint(layout, element));
		for (const label of element.labels ?? [])
			appearance.controls.push(...appearanceReader.readControl(label, "focus"));
		const measured = controls.measureControl(element, "focus");
		if (measured) focus.push(measured);
		else
			for (const label of element.labels ?? []) {
				const face = controls.measureControl(label, "focus");
				if (face) focus.push(face);
			}
	};

	try {
		// Start each focus from the registered position so the browser chooses the scroll offset.
		for (const element of candidates) {
			if (!canVisitControl(element)) continue;
			const { positions, scrolledOnFocus } = startControlFocus(element);
			if (scrolledOnFocus) await frame();
			const focused = document.activeElement === element;
			readFocusedControl(element, focused);
			// When focus brought the whole control into view, use the same position for the scrolled hit test.
			if (!usesFocusLanding({ scrolledOnFocus, focused, element })) {
				layout.restoreScroll(positions);
				if (!(canScroll(element) && layout.isPainted(element))) continue;
				scrollIntoView(element);
				if (positionChanged(positions)) await frame();
			}
			// A box that only clips is never scrolled by the visitor, so a window is read where the page leaves it.
			const measured = readScrolledControl({ element, positions });
			// A control a pinned bar covers where the page landed or where the gate centred it is judged again where the
			// visitor's scroll below the bar leaves it, in the strip the bar leaves free.
			const bar = pinnedBar(landing.get(element), measured);
			if (bar) {
				scrollClearOfBar(element, bar);
				if (positionChanged(positions)) await frame();
				readClearedControl(element, positions);
			}
		}
	} finally {
		observer.disconnect();
		restorePreviousFocus();
	}

	return {
		...content,
		appearance,
		wrappedPaint,
		viewport,
		windows,
		presses,
		focus,
		scrollWidths: [...scrollWidths],
		moved: [...moved.values()],
		scrollObservations,
	};
};

export const measureVisibility = async ({
	page,
	view,
	shadowToken,
	tab,
	builtGestures = [],
}) => {
	const observations = await page.read(
		measureInBrowser,
		view,
		createLayoutReader,
		createControlReader,
		readVisibleContent,
		createAppearanceReader,
		readInlineFragments,
		shadowToken ?? null,
		readForestEllipsis,
	);
	if (tab && observations.appearance) {
		observations.appearance.controls.push(
			...(await measureBorderGestures({ page, tab, view, builtGestures })),
		);
	}
	return observations;
};
