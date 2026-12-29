// Drive the main actions and Forest table states with real keyboard events.
import { REPORT_FOLDERS } from "../../../../scripts/shared/config/report-folders.mjs";
import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "../support/register-case.mjs";
import { fileURLToPath } from "node:url";
import {
	resolveReportPath,
	writeReport,
} from "../../../../scripts/shared/repository/report-run.mjs";
import { addressPage } from "../support/addresses/page.mjs";
import {
	openForestSetupByKey,
	waitForForestSetupStep,
} from "../support/addresses/page-keys.mjs";
import { reachedState } from "../support/addresses/registered.mjs";
import { browser } from "../support/browser-session.mjs";
import { PORT, VIEWS, builtAddress } from "../support/look/built-pages.mjs";

const prepareCreateEnterOpensFirstSettingSpaceTakesCase = () => {
	const createEnterOpensFirstSettingSpaceTakesCase =
		({ view, game }) =>
		async () => {
			await open(FOREST, "", view);
			await openForestSetupByKey(page, game, "The first setting did not open");
			assert.equal(
				await page.read(() => document.activeElement.id),
				"set-heading",
			);
			await trackClick("#set .set-next");
			if (game === "last-card") await frame("forest-setup-before-space", view);
			await page.key(" ");
			if (game === "last-card") await frame("forest-setup-after-space", view);
			assert.ok(
				await page.read(() => window.pageActionClicked),
				"Space did not press Next",
			);
			await waitForForestSetupStep(
				page,
				"2",
				"The second setting did not open",
			);
		};
	const createEnterOpensStandaloneRulesPageCatalogueCase =
		({ view }) =>
		async () => {
			for (const [state, selector] of [
				["", 'a[href="rules-last-card.html"]'],
				["?screen=table&game=last-card&state=your-turn", "#rules-open"],
			]) {
				await open(FOREST, state, view);
				await page.read(
					(targetSelector) => document.querySelector(targetSelector).focus(),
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
		};
	const createSpacePressesBalloonSActionCase =
		({ state, view, selector, label }) =>
		async () => {
			await open(
				BALLOON,
				`?screen=report${state === "summit" ? "&earlier-answers=all-right" : ""}`,
				view,
			);
			assert.equal(
				await page.read(() =>
					Boolean(document.activeElement.closest("input,button,a[href]")),
				),
				false,
			);
			await page.read((targetSelector) => {
				const action = document.querySelector(targetSelector);
				action.scrollIntoView({ block: "center", behavior: "instant" });
				action.addEventListener(
					"click",
					() =>
						sessionStorage.setItem("result-action", action.textContent.trim()),
					{ once: true },
				);
				sessionStorage.removeItem("result-action");
			}, selector);
			await frame(`balloon-${state}-before-space`, view);
			await page.key(" ");
			await frame(`balloon-${state}-after-space`, view);
			assert.equal(
				await page.read(() => sessionStorage.getItem("result-action")),
				label,
			);
			await page.until(
				() => document.querySelector(".world").dataset.state === "question",
				`${label} did not open a question`,
			);
		};
	return {
		createEnterOpensFirstSettingSpaceTakesCase,
		createEnterOpensStandaloneRulesPageCatalogueCase,
		createSpacePressesBalloonSActionCase,
	};
};

const prepareCreateSpaceConfirmsPairOnlyBothChoicesCase = () => {
	const createSpaceConfirmsPairOnlyBothChoicesCase =
		({ view }) =>
		async () => {
			await open(
				BALLOON,
				"?screen=question&state=picked&example=two-answers&answers-picked=1",
				view,
			);
			await page.key(" ");
			assert.equal(
				await page.read(() => document.querySelector(".world").dataset.state),
				"question",
			);
			await open(
				BALLOON,
				"?screen=question&state=picked&example=two-answers",
				view,
			);
			await page.key(" ");
			await page.until(
				() =>
					["right", "wrong"].includes(
						document.querySelector(".world").dataset.state,
					),
				"The pair was not confirmed",
			);
		};
	const createEscapeTogglesForestSPauseRestoresCase =
		({ view }) =>
		async () => {
			await open(FOREST, "?screen=table&game=last-card&state=your-turn", view);
			await page.read(() => document.querySelector("#pause").focus());
			const table = await page.read(readTableState);
			assert.equal(table.cover, "");
			assert.equal(table.focus, "pause");
			assert.ok(table.turn && table.outline === table.turn);
			await page.key("Escape");
			await page.until(
				() => document.activeElement.id === "cover-heading",
				"Escape did not focus the pause heading",
			);
			assert.deepEqual(await page.read(readTableState), {
				...table,
				cover: "paused",
				outline: null,
				focus: "cover-heading",
			});
			await page.key("Escape");
			await page.until(
				() => document.activeElement.id === "pause",
				"Escape did not restore focus to Pause",
			);
			assert.deepEqual(await page.read(readTableState), table);

			for (const [state, cover, ready] of [
				["tab-hidden", "away", "back"],
				["tab-returned", "back", null],
				["device-slept", "slept", null],
			]) {
				await open(
					FOREST,
					`?screen=table&game=last-card&state=question&pause=${state}`,
					view,
				);
				const before = await page.read(readTableState);
				assert.equal(before.cover, cover);
				assert.equal(before.focus, "cover-heading");
				assert.equal(before.outline, null);
				await page.key("Escape");
				if (ready) {
					await tab.settle();
					await page.until(
						(expected) =>
							document.querySelector("#table").dataset.cover === expected,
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

			await open(
				FOREST,
				"?screen=table&game=last-card&state=suit-choice",
				view,
			);
			const suit = await page.read(readTableState);
			assert.equal(suit.suit.length, SUIT_COUNT);
			await page.key("Escape");
			await tab.settle();
			assert.deepEqual(await page.read(readTableState), suit);
		};
	return {
		createSpaceConfirmsPairOnlyBothChoicesCase,
		createEscapeTogglesForestSPauseRestoresCase,
	};
};

const registerEnterOpensFirstSettingSpaceCases = ({
	createEnterOpensFirstSettingSpaceTakesCase,
	createEnterOpensStandaloneRulesPageCatalogueCase,
	createSpacePressesBalloonSActionCase,
	createSpaceConfirmsPairOnlyBothChoicesCase,
	createEscapeTogglesForestSPauseRestoresCase,
}) => {
	const createEscapeFamilySEndConfirmationResumesCase =
		({ view }) =>
		async () => {
			await open(FOREST, "?screen=table&game=last-card&state=your-turn", view);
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
		};
	for (const view of VIEWS) {
		for (const game of ["last-card", "ladder", "collect", "flash"]) {
			test(
				`Enter opens ${game} at the first setting and Space takes Next at ${view.width}`,
				createEnterOpensFirstSettingSpaceTakesCase({ view, game }),
			);
		}

		test(
			`Enter opens the standalone Rules page from the catalogue and table at ${view.width}`,
			createEnterOpensStandaloneRulesPageCatalogueCase({ view }),
		);

		for (const [state, selector, label] of [
			["end", "#end .end-ordinary .again", "Start new"],
			["summit", "#end .end-summit .again", "Start new"],
		]) {
			test(
				`Space presses Balloon's ${label} action in ${state} at ${view.width}`,
				createSpacePressesBalloonSActionCase({ state, view, selector, label }),
			);
		}

		test(
			`Space confirms a pair only after both choices are picked at ${view.width}`,
			createSpaceConfirmsPairOnlyBothChoicesCase({ view }),
		);

		test(
			`Escape toggles Forest's pause, restores focus and keeps the required suit choice at ${view.width}`,
			createEscapeTogglesForestSPauseRestoresCase({ view }),
		);

		test(
			`Escape from the family's end confirmation resumes the same table at ${view.width}`,
			createEscapeFamilySEndConfirmationResumesCase({ view }),
		);
	}
};

const FOREST = "cloudforest";

const BALLOON = "cloudballoon";

const SUIT_COUNT = 4;

const SITE = fileURLToPath(new URL("../../../../", import.meta.url));

let tab, page, frameFolder;

test.beforeAll(async () => {
	const output = process.env.PAGE_KEY_FRAMES;
	if (output)
		frameFolder = resolveReportPath(output, {
			site: SITE,
			folder: REPORT_FOLDERS.frames,
		});
	tab = await browser(PORT, { steady: true, watchConsole: true });
	page = addressPage(tab);
});

test.afterAll(async () => {
	await tab?.close();
});

const open = async (product, state, view) => {
	const address = `index.html${state}`;
	const preview = process.env.RULES_PREVIEW;
	const url = preview
		? new URL(`${product}/${address}`, preview).href
		: builtAddress(product, address);
	const mobile = view.width === VIEWS[0].width;
	await page.setViewport({ ...view, mobile });
	await page.open(url);
	await page.until(
		reachedState,
		`${url} did not open`,
		product,
		`${product}/${address}`,
		mobile,
	);
	await page.read(async () => {
		await document.fonts.ready;
	});
	await tab.settle();
};

const frame = async (name, view) => {
	if (!frameFolder) return;
	await tab.settle();
	const path = join(frameFolder, `${name}-${view.width}.png`);
	writeReport(path, await tab.captureFrame(), {
		site: SITE,
		folder: REPORT_FOLDERS.frames,
	});
};

const trackClick = async (selector) => {
	await page.read((targetSelector) => {
		window.pageActionClicked = false;
		document.querySelector(targetSelector).addEventListener(
			"click",
			() => {
				window.pageActionClicked = true;
			},
			{ once: true },
		);
	}, selector);
};

const readTableState = () => {
	const table = document.querySelector("#table");
	const suit = [...table.querySelectorAll("button[data-suit]")].filter(
		(button) => button.checkVisibility(),
	);
	return {
		cover: table.dataset.cover ?? null,
		phase: table.dataset.gameState,
		turn: table.querySelector(".seat.is-turn")?.dataset.seat ?? null,
		outline:
			table.querySelector(".seat[aria-current=true]")?.dataset.seat ?? null,
		suit: suit.map((button) => button.dataset.suit),
		focus: document.activeElement.id,
		modals: [...document.querySelectorAll("dialog:modal")].map(
			(dialog) => dialog.id,
		),
	};
};

test.describe("Family key actions", () => {
	const {
		createEnterOpensFirstSettingSpaceTakesCase,
		createEnterOpensStandaloneRulesPageCatalogueCase,
		createSpacePressesBalloonSActionCase,
	} = prepareCreateEnterOpensFirstSettingSpaceTakesCase();
	const {
		createSpaceConfirmsPairOnlyBothChoicesCase,
		createEscapeTogglesForestSPauseRestoresCase,
	} = prepareCreateSpaceConfirmsPairOnlyBothChoicesCase();
	registerEnterOpensFirstSettingSpaceCases({
		createEnterOpensFirstSettingSpaceTakesCase,
		createEnterOpensStandaloneRulesPageCatalogueCase,
		createSpacePressesBalloonSActionCase,
		createSpaceConfirmsPairOnlyBothChoicesCase,
		createEscapeTogglesForestSPauseRestoresCase,
	});
});

if (process.env.CTALES_PLAYWRIGHT) {
	const { registerFamilyShortcutObservations } = await import(
		"../support/look/family-shortcut-observations.mjs"
	);
	registerFamilyShortcutObservations();
}
