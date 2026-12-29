// Usage:
// A player who cannot save the game can see and read the notice action at both widths.
import assert from "node:assert/strict";
import { test } from "../../shared/support/register-case.mjs";
import { openTablePreview } from "../support/table-preview.mjs";
import { openTable } from "../support/table-page.mjs";
import { buildSync } from "esbuild";
import { fileURLToPath } from "node:url";

const noticesSource = buildSync({
	entryPoints: [
		fileURLToPath(
			new URL(
				"../../../../src/shared/windows/bind-notices.mjs",
				import.meta.url,
			),
		),
	],
	bundle: true,
	format: "iife",
	globalName: "noticeBinding",
	write: false,
}).outputFiles[0].text;

const WIDTHS = [360, 1440];

const CONTRAST_AT_LEAST = 4.5;

const readNotice = () => {
	const toChannels = (colourText) => colourText.match(/[\d.]+/g).map(Number);
	const luminance = ([r, g, b]) => {
		const [lr, lg, lb] = [r, g, b].map((channel) => {
			const value = channel / 255;
			return value <= 0.03928
				? value / 12.92
				: ((value + 0.055) / 1.055) ** 2.4;
		});
		return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
	};
	const notice = document.querySelector(".page-notice:popover-open");
	const action = notice.querySelector(".notice-action:not([hidden])");
	const face = action.querySelector(":scope > span");
	const [light, dark] = face
		? [
				toChannels(getComputedStyle(face).color),
				toChannels(getComputedStyle(face).backgroundColor),
			]
				.map(luminance)
				.sort((a, b) => b - a)
		: [1, 1];
	const rect = notice.getBoundingClientRect();
	const button = action.getBoundingClientRect();
	const text = notice.querySelector(".notice-words").getBoundingClientRect();
	const hit = document.elementFromPoint(
		button.x + button.width / 2,
		button.y + button.height / 2,
	);
	return {
		right: innerWidth - rect.right,
		bottom: innerHeight - rect.bottom,
		width: rect.width,
		pageOverflow: getComputedStyle(document.documentElement).overflowY,
		barPosition: getComputedStyle(document.querySelector(".fam")).position,
		holdsFocus: notice.contains(document.activeElement),
		below: button.top >= text.bottom,
		pressable: action.contains(hit),
		faceWords: face?.textContent.trim() ?? "",
		hasFace: Boolean(face),
		contrast: (light + 0.05) / (dark + 0.05),
	};
};

let page;

test.describe("The notice for a game the browser cannot save", () => {
	openTablePreview((preview) => {
		page = preview;
	});
	test("keeps only the newest waiting information and ignores a replaced retry result", async () => {
		await openTable({ page, query: "", width: 1440 });
		const observed = await page.js(
			`(() => { ${noticesSource}; return (${async (bind) => {
				const host = document.getElementById("page-notices");
				host.replaceWith(host.cloneNode(true));
				const notices = bind(document);
				const plate = document.querySelector(".page-notice");
				const retry = plate.querySelector("[data-notice-retry]");
				const close = plate.querySelector(".notice-close");
				const words = () => plate.querySelector(".notice-words").textContent;
				const records = [];
				let finish,
					calls = 0;
				notices.show({ owner: "store", words: "Game storage" });
				notices.show({
					owner: "first",
					words: "Could not load",
					retry: () => {
						calls++;
						return new Promise((resolve) => {
							finish = resolve;
						});
					},
				});
				retry.click();
				retry.click();
				records.push([retry.getAttribute("aria-disabled"), calls]);
				notices.show({ owner: "history", words: "History storage" });
				notices.show({ owner: "other", words: "Other tab" });
				notices.withdraw("other");
				notices.show({
					owner: "second",
					words: "Could not load",
					retry: () => {
						calls += 2;
						return Promise.resolve();
					},
				});
				finish();
				await Promise.resolve();
				records.push([words(), calls, plate.inert]);
				close.click();
				records.push([plate.inert, plate.dataset.kind]);
				notices.show({
					owner: "first",
					words: "Could not load",
					retry: () => Promise.resolve(),
				});
				notices.show({ owner: "history", words: "History storage" });
				await retry.click();
				await Promise.resolve();
				records.push([words(), plate.dataset.kind]);
				return records;
			}})(noticeBinding.bindNotices); })()`,
		);
		assert.deepEqual(observed, [
			["true", 1],
			["Could not load", 1, false],
			[true, "error"],
			["History storage", "info"],
		]);
	});
	const createShowsWordsActionFaceTheirOwnCase =
		({ width }) =>
		async () => {
			await openTable({
				page,
				query: "?screen=home&notice=storage-unavailable",
				width,
			});
			await page.js(
				"Promise.all(document.querySelector('.page-notice').getAnimations().map(motion => motion.finished))",
			);
			const found = await page.js(`(${readNotice})()`);
			assert.equal(found.hasFace, true, "the action has no face for its words");
			assert.equal(found.faceWords, "Got it");
			assert.equal(found.bottom, width === 360 ? 8 : 24);
			assert.equal(found.right, width === 360 ? 8 : 24);
			assert.equal(found.width, width === 360 ? 344 : 384);
			assert.equal(found.below, width === 360);
			assert.ok(found.pressable);
			assert.notEqual(
				found.pageOverflow,
				"hidden",
				"a standalone notice does not lock the page",
			);
			assert.notEqual(
				found.barPosition,
				"fixed",
				"a standalone notice does not pin the bar",
			);
			assert.equal(
				found.holdsFocus,
				false,
				"a standalone notice does not take focus",
			);
			await page.press('document.querySelector("[data-notice-acknowledge]")');
			await page.js(
				"Promise.all(document.querySelector('.page-notice').getAnimations().map(motion => motion.finished))",
			);
			assert.equal(
				await page.js(
					'Boolean(document.querySelector(".page-notice:popover-open"))',
				),
				false,
			);
			assert.ok(
				found.contrast >= CONTRAST_AT_LEAST,
				`the words are at ${found.contrast.toFixed(2)}:1 on their face`,
			);
		};
	for (const width of WIDTHS) {
		test(
			"shows the words of its action on a face of their own, legible, at " +
				width,
			createShowsWordsActionFaceTheirOwnCase({ width }),
		);
	}
});
