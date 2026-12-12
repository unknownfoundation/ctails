// Drive the main actions and Forest table states with real keyboard events.
import assert from "node:assert/strict";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
	resolveReportPath,
	writeReport,
} from "../../scripts/test/report-run.mjs";
import { addressPage } from "../addresses/page.mjs";
import { reachedState } from "../addresses/registered.mjs";
import { browser } from "../lib/browser.mjs";
import { PORT, VIEWS, builtAddress } from "./built-address.mjs";

const FOREST = "cloudforest";
const BALLOON = "cloudballoon";
const SUIT_COUNT = 4;
const SITE = fileURLToPath(new URL("../../", import.meta.url));
let tab, page, frameFolder;

before(async () => {
	const output = process.env.PAGE_KEY_FRAMES;
	if (output)
		frameFolder = resolveReportPath(output, { site: SITE, kind: "frames" });
	tab = await browser(PORT, { steady: true, watchConsole: true });
	page = addressPage(tab);
});
after(async () => {
	await tab?.close();
});

async function open(product, state, view) {
	const address = "index.html" + state;
	const preview = process.env.RULES_PREVIEW;
	const url = preview
		? new URL(product + "/" + address, preview).href
		: builtAddress(product, address);
	const mobile = view.width === VIEWS[0].width;
	await page.setViewport({ ...view, mobile });
	await page.open(url);
	await page.until(
		reachedState,
		url + " did not open",
		product,
		product + "/" + address,
		mobile,
	);
	await page.read(async () => {
		await document.fonts.ready;
	});
	await tab.settle();
}

async function frame(name, view) {
	if (!frameFolder) return;
	await tab.settle();
	const path = join(frameFolder, name + "-" + view.width + ".png");
	writeReport(path, await tab.frame(), { site: SITE, kind: "frames" });
}

async function trackClick(selector) {
	await page.read((selector) => {
		window.pageActionClicked = false;
		document.querySelector(selector).addEventListener(
			"click",
			() => {
				window.pageActionClicked = true;
			},
			{ once: true },
		);
	}, selector);
}

function readTableState() {
	const table = document.querySelector("#table");
	const suit = [...table.querySelectorAll("button[data-suit]")].filter(
		(button) => button.checkVisibility(),
	);
	return {
		cover: table.dataset.cover ?? null,
		phase: table.dataset.gstate,
		turn: table.querySelector(".seat.is-turn")?.dataset.p ?? null,
		outline: table.querySelector(".seat[aria-current=true]")?.dataset.p ?? null,
		suit: suit.map((button) => button.dataset.suit),
		focus: document.activeElement.id,
		modals: [...document.querySelectorAll("dialog:modal")].map(
			(dialog) => dialog.id,
		),
	};
}

describe("Family key actions", () => {
	for (const view of VIEWS) {
		for (const game of ["last-card", "ladder", "collect", "flash"]) {
			it(`FM.01 Enter opens ${game} at the first setting and Space takes Next at ${view.width}`, async () => {
				await open(FOREST, "", view);
				await page.read(
					(game) =>
						document.querySelector('.g-open[data-game="' + game + '"]').focus(),
					game,
				);
				await page.key("Enter");
				await page.until(
					() => document.querySelector("#set:modal")?.dataset.page === "1",
					"The first setting did not open",
				);
				assert.equal(await page.read(() => document.activeElement.id), "set-h");
				await trackClick("#set .set-next");
				if (game === "last-card")
					await frame("forest-setup-before-space", view);
				await page.key(" ");
				if (game === "last-card") await frame("forest-setup-after-space", view);
				assert.ok(
					await page.read(() => window.pageActionClicked),
					"Space did not press Next",
				);
				await page.until(
					() => document.querySelector("#set:modal")?.dataset.page === "2",
					"The second setting did not open",
				);
			});
		}

		it(`FM.01 Enter opens the standalone Rules page from the catalogue and table at ${view.width}`, async () => {
			for (const [state, selector] of [
				["", 'a[href="rules-last-card.html"]'],
				["?state=choose", "#rules-open"],
			]) {
				await open(FOREST, state, view);
				await page.read(
					(selector) => document.querySelector(selector).focus(),
					selector,
				);
				await page.key("Enter");
				await page.until(
					() =>
						location.pathname.endsWith("/rules-last-card.html") &&
						document.querySelector("main .rules-page")?.checkVisibility(),
					"The keyboard did not open Last card rules",
				);
				assert.equal(
					await page.read(() =>
						Boolean(document.querySelector("dialog:modal")),
					),
					false,
				);
			}
		});

		for (const [state, selector, label] of [
			["end", "#end .end-ordinary .again", "Start new"],
			["summit", "#end .end-summit .again", "Start new"],
		]) {
			it(`FM.02 Space presses Balloon's ${label} action at ${view.width}`, async () => {
				await open(BALLOON, "?state=" + state, view);
				assert.equal(
					await page.read(() =>
						Boolean(document.activeElement.closest("input,button,a[href]")),
					),
					false,
				);
				await page.read((selector) => {
					const action = document.querySelector(selector);
					action.scrollIntoView({ block: "center", behavior: "instant" });
					action.addEventListener(
						"click",
						() =>
							sessionStorage.setItem(
								"result-action",
								action.textContent.trim(),
							),
						{ once: true },
					);
					sessionStorage.removeItem("result-action");
				}, selector);
				await frame("balloon-" + state + "-before-space", view);
				await page.key(" ");
				await frame("balloon-" + state + "-after-space", view);
				assert.equal(
					await page.read(() => sessionStorage.getItem("result-action")),
					label,
				);
				await page.until(
					() => document.querySelector(".world").dataset.state === "question",
					label + " did not open a question",
				);
			});
		}

		it(`FM.02 Space confirms a pair only after both choices are picked at ${view.width}`, async () => {
			await open(BALLOON, "?state=picktwo&picked=1", view);
			await page.key(" ");
			assert.equal(
				await page.read(() => document.querySelector(".world").dataset.state),
				"question",
			);
			await open(BALLOON, "?state=picktwo", view);
			await page.key(" ");
			await page.until(
				() =>
					["right", "wrong"].includes(
						document.querySelector(".world").dataset.state,
					),
				"The pair was not confirmed",
			);
		});

		it(`AR.01 FM.03 Escape toggles Forest's pause, restores focus and keeps the required suit choice at ${view.width}`, async () => {
			await open(FOREST, "?state=choose", view);
			await page.read(() => document.querySelector("#pause").focus());
			const table = await page.read(readTableState);
			assert.equal(table.cover, "");
			assert.equal(table.focus, "pause");
			assert.ok(table.turn && table.outline === table.turn);
			await page.key("Escape");
			await page.until(
				() => document.activeElement.id === "cover-h",
				"Escape did not focus the pause heading",
			);
			assert.deepEqual(await page.read(readTableState), {
				...table,
				cover: "paused",
				outline: null,
				focus: "cover-h",
			});
			await page.key("Escape");
			await page.until(
				() => document.activeElement.id === "pause",
				"Escape did not restore focus to Pause",
			);
			assert.deepEqual(await page.read(readTableState), table);

			for (const [state, ready] of [
				["away", "back"],
				["back", null],
				["slept", "slept"],
			]) {
				await open(FOREST, "?state=" + state, view);
				const before = await page.read(readTableState);
				assert.equal(before.cover, state);
				assert.equal(before.focus, "cover-h");
				assert.equal(before.outline, null);
				await page.key("Escape");
				if (ready) {
					await tab.settle();
					await page.until(
						(cover) => document.querySelector("#table").dataset.cover === cover,
						"Escape did not reach the return pause",
						ready,
					);
					assert.deepEqual(await page.read(readTableState), {
						...before,
						cover: ready,
					});
					await page.key("Escape");
				}
				await page.until(
					() => document.activeElement.id === "question-heading",
					"Escape did not reopen the held question",
				);
				assert.deepEqual(
					await page.read(readTableState),
					{
						...before,
						cover: "",
						outline: before.turn,
						focus: "question-heading",
					},
					state,
				);
			}

			await open(FOREST, "?state=suit", view);
			const suit = await page.read(readTableState);
			assert.equal(suit.suit.length, SUIT_COUNT);
			await page.key("Escape");
			await tab.settle();
			assert.deepEqual(await page.read(readTableState), suit);
		});

		it(`FM.07 Escape from the family's end confirmation resumes the same table at ${view.width}`, async () => {
			await open(FOREST, "?state=choose", view);
			const before = await page.read(readTableState);
			assert.ok(await tab.press("document.querySelector('.fam-forest')"));
			await page.until(
				() => document.querySelector("#table").dataset.cover === "abandon",
				"The link did not open the end confirmation",
			);
			await page.key("Escape");
			await page.until(
				() => document.querySelector("#table").dataset.cover === "",
				"Escape did not resume the table",
			);
			assert.deepEqual(await page.read(readTableState), {
				...before,
				focus: "over",
			});
		});
	}
});
