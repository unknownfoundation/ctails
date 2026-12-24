// Read the sidebar, card controls and source list at both widths and browser colour preferences.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { addressPage } from "../../shared/support/addresses/page.mjs";
import { browser } from "../../shared/support/browser-session.mjs";
import {
	builtAddress,
	PHONE,
	PORT,
	VIEWS,
} from "../../shared/support/look/catalogue-page.mjs";
import { openPreviewSession } from "../../shared/support/preview-fixture.mjs";
import { test } from "../../shared/support/register-case.mjs";
import {
	checkServiceRowAndTilePaint,
	checkReadTitle,
	checkCardSourcesAndNavigation,
	AURORA,
	frames,
	TOLERANCE,
} from "./service-card-layout-checks.mjs";

const registerBackReturnsReadingPositionCases = ({
	registerCardCase,
	read,
	stepState,
}) => {
	registerCardCase({
		id: "even-section-spacing",
		title:
			"the steps have the same space above and below as adjacent card sections",
		path: AURORA,
		selector: ".soup-bar",
		check: async () => {
			const gaps = await read(() => {
				const box = (selector) =>
					document.querySelector(selector).getBoundingClientRect();
				const last = box(".source-list");
				const cost = box('.panel[data-kind="cost"]');
				const steps = box(".soup-bar");
				return {
					between: last.top - cost.bottom,
					above: steps.top - last.bottom,
					below: box("#foot").top - steps.bottom,
				};
			});
			assert.ok(
				gaps.between > 0 &&
					Math.max(
						Math.abs(gaps.above - gaps.between),
						Math.abs(gaps.below - gaps.between),
					) <= TOLERANCE,
				`Section gap ${gaps.between}px, above steps ${gaps.above}px, below steps ${gaps.below}px`,
			);
		},
	});

	const createBackReturnsReadingPositionCase =
		({ view, sibling }) =>
		async () => {
			const reading = new URL(HISTORY_CARD, HISTORY_ROOT).href;
			const page = addressPage(stepState.tab);
			await page.setViewport({ ...view, mobile: view === PHONE });
			assert.ok(await stepState.tab.load(reading, view), reading);
			const { position, nearby } = await read(() => {
				const step = document.querySelector("#previous, #prev");
				step.scrollIntoView({ block: "center", behavior: "instant" });
				return { position: scrollY, nearby: step.href };
			});
			const { currentIndex, entries } = await stepState.tab.send(
				"Page.getNavigationHistory",
			);
			const destination = sibling
				? new URL(SIBLING_PRODUCT, HISTORY_ROOT).href
				: nearby;
			await stepState.tab.send("Page.navigate", { url: destination });
			await page.until(
				(url) => location.href === url && document.readyState === "complete",
				"The destination did not load",
				destination,
			);
			await stepState.tab.send("Page.navigateToHistoryEntry", {
				entryId: entries[currentIndex].id,
			});
			await page.until(
				(url) => location.href === url && document.readyState === "complete",
				"Back did not return to the card",
				reading,
			);
			await stepState.tab.settle({ holdLoops: true });
			const restored = await read(() => scrollY);
			assert.ok(
				Math.abs(restored - position) <= TOLERANCE,
				`Back returned to ${restored} from ${position}`,
			);
			assert.ok(position > 0);
		};
	for (const view of VIEWS)
		for (const sibling of [false, true]) {
			test(
				"Back returns to the reading position at " +
					view.width +
					" from " +
					(sibling ? "a sibling product" : "another Soup card"),
				createBackReturnsReadingPositionCase({ view, sibling }),
			);
		}
};

const HISTORY_ROOT = new URL(
	process.env.SOUP_HISTORY_ROOT ?? "../../../../dist/",
	import.meta.url,
);

const HISTORY_CARD = "cloudsoup/storage/amazon-s3/index.html";

const SIBLING_PRODUCT = "cloudballoon/index.html";

const root = process.env.SOUP_CARD_LAYOUT_URL
	? new URL(process.env.SOUP_CARD_LAYOUT_URL)
	: null;

const address = (path) =>
	root ? new URL(path, root).href : builtAddress("cloudsoup", path);

test.describe("Cloud Soup service card layout", () => {
	const browserSession = openPreviewSession(() =>
		browser(PORT, { settled: true, steady: true }),
	);

	const read = async (measure, ...args) => {
		const { result, exceptionDetails } = await browserSession.tab.send(
			"Runtime.evaluate",
			{
				expression: `(${measure})(...${JSON.stringify(args)})`,
				awaitPromise: true,
				returnByValue: true,
			},
		);
		if (exceptionDetails)
			throw new Error(
				exceptionDetails.exception?.description ?? exceptionDetails.text,
			);
		return result.value;
	};

	const capture = async (name, selector) => {
		if (!frames) return;
		await read(async (target) => {
			document
				.querySelector(target)
				.scrollIntoView({ block: "center", behavior: "instant" });
			const visibleImages = [...document.images].filter((image) => {
				const box = image.getBoundingClientRect();
				return (
					image.checkVisibility() && box.bottom > 0 && box.top < innerHeight
				);
			});
			await Promise.all(
				visibleImages.map(async (image) => {
					image.loading = "eager";
					await image.decode();
				}),
			);
		}, selector);
		await browserSession.tab.settle({ holdLoops: true });
		mkdirSync(frames, { recursive: true });
		writeFileSync(
			join(frames, `${name}.png`),
			await browserSession.tab.captureFrame(),
		);
	};

	const registerCardCase = ({ id, title, path, selector, check }) => {
		const createPxCase =
			({ view, name }) =>
			async () => {
				if (root?.protocol === "http:")
					await browserSession.tab.send("Storage.clearDataForOrigin", {
						origin: root.origin,
						storageTypes: "all",
					});
				await browserSession.tab.load(address(path), view);
				try {
					await check(view, (pagePath) =>
						browserSession.tab.load(address(pagePath), view),
					);
				} finally {
					await capture(name, selector);
				}
			};
		for (const view of VIEWS) {
			const name = `${id}-${view.width}`;
			test(`${title} at ${view.width}px`, createPxCase({ view, name }));
		}
	};

	checkServiceRowAndTilePaint({
		registerCardCase,
		read,
		stepState: browserSession,
	});

	checkReadTitle({ registerCardCase, read });

	checkCardSourcesAndNavigation({
		registerCardCase,
		read,
		stepState: browserSession,
	});

	registerBackReturnsReadingPositionCases({
		registerCardCase,
		read,
		stepState: browserSession,
	});

	registerCardCase({
		id: "cost-icon-outline",
		title: "the Cost menu icon has no black outline",
		path: AURORA,
		selector: ".marks",
		check: async () => {
			const icons = await read(() =>
				[...document.querySelectorAll(".marks a .mark")].map((icon) => {
					const shape = getComputedStyle(icon, "::before");
					return {
						kind: icon.dataset.kind,
						shadow: shape.boxShadow,
						outline: shape.outlineStyle,
					};
				}),
			);
			assert.deepEqual(
				icons.find((icon) => icon.kind === "cost"),
				{ kind: "cost", shadow: "none", outline: "none" },
				"Cost must use the same unoutlined glyph treatment as the other menu icons",
			);
			assert.ok(
				icons.length > 1 &&
					icons.every(
						(icon) => icon.shadow === "none" && icon.outline === "none",
					),
			);
		},
	});
});
