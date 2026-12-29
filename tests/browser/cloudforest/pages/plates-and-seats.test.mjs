// Forest plate, hand and window presentation at both published widths.

import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { sleep } from "../../shared/support/browser-session.mjs";
import { loadPreviewPage } from "../../shared/support/load-preview-page.mjs";
import { test } from "../../shared/support/register-case.mjs";
import { openTable } from "../support/table-page.mjs";
import { openTablePreview } from "../support/table-preview.mjs";
import { registerClockPauseAndAnswerCases } from "./register-clock-pause-and-answer-cases.mjs";
import { registerNamesPodiumAndOwlCases } from "./register-names-podium-and-owl-cases.mjs";
import { registerSeatLayoutCases } from "./register-seat-layout-cases.mjs";
import { registerSuitHandAndPlateCases } from "./register-suit-hand-and-plate-cases.mjs";
import { registerTableFinishCases } from "./register-table-finish-cases.mjs";
import { registerTurnPlateCases } from "./register-turn-plate-cases.mjs";

const INITIAL_CAPITAL_PATTERN = /^[A-Z]/;

const RUNG_PATTERN = /\||Rung \d/i;

const HOW_WORKS_WHAT_WHICH_PATTERN =
	/How it works|What it is|Which to pick|When to use/i;

const FIRST_PLACE_PATTERN = /1st/;

const PLACE_LEADER_LEADS_PATTERN = /place|leader|leads/;

const THEN_START_PATTERN = /then Start\./;

const WHITESPACE_PATTERN = /\s+/;

const DEAD_YAK_SHAVE_NULL_PATTERN = /^(?:Dead\b|Yak Shave$|Null$)/i;

const COMMA_PATTERN = /,/;

readPageInputs();

const games = ["last-card", "ladder", "collect", "flash"];

const ready = games.map(() => "your-turn");

const question = games.map(() => "question");

const verdict = ["king-missed", "rung-up", "wrong", "time-up"];

const address = (game, state) => `?screen=table&game=${game}&state=${state}`;

const table = "?screen=table&game=last-card&state=your-turn";

const WINDOW_PAINT_TIME = 900;

const liveBindings = { page: undefined };

const read = (measure, ...args) => {
	return liveBindings.page.js(`(${measure})(...${JSON.stringify(args)})`);
};

const registerCase = ({ id, title, query, check }) => {
	const createPlatesSeatsWidthCase =
		({ width }) =>
		async () => {
			await openTable({ page: liveBindings.page, query, width });
			await liveBindings.page.settle();
			const frames = process.env.FOREST_LAYOUT_FRAMES;
			if (frames)
				writeFileSync(
					join(frames, `${id}-${width}.png`),
					await liveBindings.page.captureFrame(),
				);
			await check(width);
			assert.deepEqual(liveBindings.page.errors(), []);
		};
	for (const width of [360, 1440])
		test(`${title} at ${width}`, createPlatesSeatsWidthCase({ width }));
};

const owlAndSpeech = () => {
	const owl = document.querySelector(".critter-owl");
	const speech = document.querySelector(".table-speech");
	const a = owl.getBoundingClientRect(),
		b = speech.getBoundingClientRect();
	return (
		owl.checkVisibility() &&
		Math.max(
			a.left - b.right,
			b.left - a.right,
			a.top - b.bottom,
			b.top - a.bottom,
		) <= 16
	);
};

const portraitLights = () => {
	const seats = [...document.querySelectorAll(".seat:not([hidden])")];
	return seats.map((seat) => {
		const portrait = seat.querySelector(".portrait");
		const { outlineStyle } = getComputedStyle(portrait);
		const plate = getComputedStyle(seat.querySelector(".plate"));
		const probe = document.createElement("span");
		probe.style.color = "var(--gold)";
		seat.append(probe);
		const gold = getComputedStyle(probe).color;
		probe.remove();
		return (
			outlineStyle === "none" &&
			(seat.matches("[aria-current=true]")
				? plate.outlineColor === gold
				: plate.outlineStyle === "none") &&
			getComputedStyle(portrait.parentElement).opacity === "1"
		);
	});
};

const clockAnimations = () => {
	return [...document.querySelectorAll("time,.timer-figure")]
		.flatMap((clock) => clock.getAnimations({ subtree: true }))
		.filter((animation) => /colon/.test(animation.animationName ?? "")).length;
};

const dragCoordinates = () => {
	const box = document
		.querySelector(".seat.is-turn .hand")
		.getBoundingClientRect();
	return [
		Math.round(box.right - 18),
		Math.round(box.left + 18),
		Math.round(box.top + box.height / 2),
	];
};

const windowPaintSample = (windowSelector) => {
	const currentTable = document.querySelector("#table");
	const sheet = document.querySelector(windowSelector);
	// An opaque probe separates the cover's stacking order from the table visible through its tint.
	if (windowSelector === "#cover")
		sheet.style.backgroundColor = "var(--night-deep)";
	if (sheet instanceof HTMLDialogElement) {
		const modal = sheet.matches(":modal");
		sheet.close();
		if (modal) sheet.showModal();
		else sheet.show();
	} else {
		const field = windowSelector === "#cover" ? "cover" : "state";
		const state = currentTable.dataset[field];
		delete currentTable.dataset[field];
		sheet.getBoundingClientRect();
		currentTable.dataset[field] = state;
	}
	const { left, right, top, bottom } = sheet.getBoundingClientRect();
	const tableBox = currentTable.getBoundingClientRect();
	// Hold a round announcement over the window as it can be during a quick press.
	currentTable.classList.add("m-round");
	currentTable.style.setProperty(
		"--rx",
		`${(left + right) / 2 - tableBox.left}px`,
	);
	currentTable.style.setProperty(
		"--ry",
		`${(top + bottom) / 2 - tableBox.top}px`,
	);
	const points = [];
	for (
		let y = Math.ceil(Math.max(top + 8, 0));
		y < Math.min(bottom - 8, innerHeight);
		y += 4
	) {
		for (
			let x = Math.ceil(Math.max(left + 8, 0));
			x < Math.min(right - 8, innerWidth);
			x += 4
		)
			points.push([x, y]);
	}
	const counts = [
		...document.querySelectorAll("#table .seat:not([hidden]) .hand"),
	].map((hand) => hand.children.length);
	return { points, counts };
};

test.describe("Forest plates, hands, clocks and windows", () => {
	openTablePreview((preview) => {
		liveBindings.page = preview;
	});

	registerSuitHandAndPlateCases({
		registerCase,
		read,
		table,
		owlAndSpeech,
		games,
		address,
		ready,
		dragCoordinates,
		portraitLights,
		liveBindings: liveBindings,
	});
	registerClockPauseAndAnswerCases({
		registerCase,
		table,
		read,
		clockAnimations,
		games,
		address,
		question,
		verdict,
		liveBindings: liveBindings,
	});
	registerNamesPodiumAndOwlCases({
		registerCase,
		read,
		whitespacePattern: WHITESPACE_PATTERN,
		deadYakShaveNullPattern: DEAD_YAK_SHAVE_NULL_PATTERN,
		table,
		windowPaintSample,
		windowPaintTime: WINDOW_PAINT_TIME,
		liveBindings: liveBindings,
	});
});

// Open the owl's speech through its own button and inspect the portrait and address at phone width.
const PHONE = 360;

const BUBBLE = ".table-speech .owl-line";

test("the owl addresses the acting seat with a portrait and capitalised words at 360", async () => {
	const activePage = await loadPreviewPage(process.env.FOREST_BROWSER_PORT);
	try {
		await openTable({
			page: activePage,
			query: "?screen=table&game=collect&state=your-turn",
			width: PHONE,
		});
		assert.ok(await activePage.press("document.querySelector('.critter-owl')"));
		const measured = await activePage.js(`(() => {
      const line=document.querySelector(${JSON.stringify(BUBBLE)});
      const portrait=line.firstElementChild;
      const words=portrait.nextElementSibling;
      const image=portrait.getBoundingClientRect();
      const text=words.getBoundingClientRect();
      const seat=document.querySelector('.seat.is-turn .plate img');
      return { portrait:portrait.localName, words:words.textContent.trim(), image:image.width,
        sameSeat:portrait.src===seat.src, clear:text.left>=image.right,
        opens:parseFloat(getComputedStyle(line.closest('.table-speech')).opacity)>0 };
    })()`);
		assert.equal(measured.portrait, "img");
		assert.match(measured.words, INITIAL_CAPITAL_PATTERN);
		assert.doesNotMatch(measured.words, COMMA_PATTERN);
		assert.ok(
			measured.image > 0 &&
				measured.sameSeat &&
				measured.clear &&
				measured.opens,
			JSON.stringify(measured),
		);
		const folder = process.env.FOREST_OWL_FRAMES;
		if (folder) {
			mkdirSync(folder, { recursive: true });
			writeFileSync(
				join(folder, "owl-collect-360.png"),
				await activePage.captureFrame(),
			);
		}
		assert.deepEqual(activePage.errors(), []);
	} finally {
		await activePage.close();
	}
});

// Usage:
// A seat's place mark on its portrait is drawn only when the seats' places differ.
const WIDTHS = [360, 1440];

const EQUAL_PLACES = "?screen=table&game=last-card&state=your-turn";

const DIFFERENT_PLACES = "?screen=table&game=last-card&state=right";

const SETUP_OF_FOUR = "?screen=setup&step=game&game=last-card&seats=4";

const START_SETTLE = 600;

const MARKS =
	"[...document.querySelectorAll('.seat .place-mark')].filter(mark=>mark.checkVisibility()).length";

const seats =
	"[...document.querySelectorAll('.seat')].filter(seat=>seat.checkVisibility()).length";

test.describe("The place mark on a seat's portrait", () => {
	openTablePreview((preview) => {
		liveBindings.page = preview;
	});
	const createNotDrawnStartGameSeatStandsCase =
		({ width }) =>
		async () => {
			await openTable({ page: liveBindings.page, query: EQUAL_PLACES, width });
			assert.equal(await liveBindings.page.js(seats), 4);
			assert.equal(await liveBindings.page.js(MARKS), 0);
		};
	const createDrawnSeatOncePlacesDifferCase =
		({ width }) =>
		async () => {
			await openTable({
				page: liveBindings.page,
				query: DIFFERENT_PLACES,
				width,
			});
			assert.equal(await liveBindings.page.js(seats), 4);
			assert.equal(await liveBindings.page.js(MARKS), 4);
		};
	const createNotDrawnTableJustStartedSetupCase =
		({ width }) =>
		async () => {
			await openTable({ page: liveBindings.page, query: SETUP_OF_FOUR, width });
			assert.ok(
				await liveBindings.page.press("document.querySelector('#start')"),
			);
			await sleep(START_SETTLE);
			assert.equal(
				await liveBindings.page.js(
					"document.querySelector('#table').dataset.game",
				),
				"last-card",
			);
			assert.equal(await liveBindings.page.js(seats), 4);
			assert.equal(await liveBindings.page.js(MARKS), 0);
		};
	for (const width of WIDTHS) {
		test(
			"is not drawn at the start of a game, when every seat stands equal, at " +
				width,
			createNotDrawnStartGameSeatStandsCase({ width }),
		);
		test(
			`is drawn on every seat once the places differ at ${width}`,
			createDrawnSeatOncePlacesDifferCase({ width }),
		);
		test(
			`is not drawn on a table just started from the setup at ${width}`,
			createNotDrawnTableJustStartedSetupCase({ width }),
		);
	}
});

registerSeatLayoutCases({
	liveBindings: liveBindings,
});

registerTableFinishCases({
	howWorksWhatWhichPattern: HOW_WORKS_WHAT_WHICH_PATTERN,
	placeLeaderLeadsPattern: PLACE_LEADER_LEADS_PATTERN,
	thenStartPattern: THEN_START_PATTERN,
	initialCapitalPattern: INITIAL_CAPITAL_PATTERN,
	rungPattern: RUNG_PATTERN,
	firstPlacePattern: FIRST_PLACE_PATTERN,
	liveBindings: liveBindings,
});

registerTurnPlateCases({
	widths: WIDTHS,
	liveBindings: liveBindings,
});
