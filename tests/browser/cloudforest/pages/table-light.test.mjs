// Usage:
// The lantern and the hands share one crisp pool shape.

import assert from "node:assert/strict";
import { tableLayoutSettings as tableLayout } from "../../../../src/cloudforest/build/content/page-settings.mjs";
import { readPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { test } from "../../shared/support/register-case.mjs";
import {
	pressNext,
	startGame,
	waitForReadyTable,
} from "../support/live-table.mjs";
import {
	openTable,
	SEAT_NUMBERS,
	setHandCount,
	setSeatInTurn,
	tableWithSeats,
} from "../support/table-page.mjs";
import { openTablePreview } from "../support/table-preview.mjs";
import { prepareReviewTurnLight } from "./prepare-review-turn-light.mjs";
import { registerHandAndDeckLightCases } from "./register-hand-and-deck-light-cases.mjs";
import { registerLanternAndClockCases } from "./register-lantern-and-clock-cases.mjs";
import { registerLightSpacingCases } from "./register-light-spacing-cases.mjs";
import {
	checkEqual,
	checkHeldLightAssertEqualPreviousLightSeat,
	checkHeldLightUndefined,
	ROUNDING,
	TILT_LEAN,
} from "./turn-light-checks.mjs";

const registerFollowsActiveHandAcrossHandCases = () => {
	openTablePreview((preview) => {
		previewSession.page = preview;
	});
	const createFollowsActiveHandAcrossHandSizesCase =
		({ game, seatCount, width, height }) =>
		async () => {
			await openTable({
				page: previewSession.page,
				query: tableWithSeats(game.query, seatCount),
				width,
				height,
			});
			for (const seat of SEAT_NUMBERS[seatCount])
				for (const count of [1, game.most]) {
					await setSeatInTurn(previewSession.page, seat);
					await setHandCount(previewSession.page, { seat, count });
					await previewSession.page.settle();
					await previewSession.page.js(
						"window.dispatchEvent(new Event('resize'))",
					);
					await waitForSpotlight(previewSession.page);
					const { pool, row } = await previewSession.page.js(
						`(${measurePool})()`,
					);
					const label = `seat ${seat} with ${count} cards`;
					assert.ok(
						Math.abs(pool.height / pool.width - poolHeightShare) <=
							poolHeightShare * FLATNESS_TOLERANCE,
						`${label} has the shared shape`,
					);
					assert.ok(
						pool.left <= row.left + ROUNDING &&
							pool.right >= row.left + row.width - ROUNDING,
						`${label} covers the row across`,
					);
					assert.ok(
						pool.top <= row.top + ROUNDING &&
							pool.bottom >= row.top + row.height - ROUNDING,
						`${label} covers the row down`,
					);
					assert.ok(
						Math.abs(row.left + row.width / 2 - pool.left - pool.width / 2) <=
							ROUNDING,
						`${label} centred across the row`,
					);
					assert.ok(
						Math.abs(row.top + row.height / 2 - pool.top - pool.height / 2) <=
							TILT_LEAN,
						`${label} centred down the row`,
					);
				}
		};
	for (const game of GAMES)
		for (const seatCount of [2, 3, 4])
			for (const { width, height } of WINDOWS.slice(0, 2)) {
				test(
					"follows the active hand across hand sizes: " +
						game.name +
						" with " +
						seatCount +
						" seats at " +
						width +
						"x" +
						height +
						", each seat in turn with one card and with " +
						game.most,
					createFollowsActiveHandAcrossHandSizesCase({
						game,
						seatCount,
						width,
						height,
					}),
				);
			}
};

const assertOpenTurnHand = (rows) => {
	assert.equal(
		rows.filter((row) => row.open).length,
		1,
		`one open hand: ${JSON.stringify(rows)}`,
	);
	const [open] = rows.filter((row) => row.open);
	for (const row of rows.filter((each) => each.outlined))
		assert.equal(
			row.seat,
			open.seat,
			"the outline is on the seat with the open hand",
		);
	return open;
};

const checkTurnLight = ({ game, owners, open, light, lightState }) => {
	if (game === "last-card" && owners.length) {
		checkHeldLightAssertEqualPreviousLightSeat({
			open,
			light,
			stepState: lightState,
		});
	} else {
		checkHeldLightUndefined({ open, light, stepState: lightState });
	}
};

const SHADE_PATTERN = /0\.26\)$/;

const CLOCK_TEXT_PATTERN = /^\d+:\d\d$/;

const CLOCK_TEXT_EXPRESSION = /\d+:\d\d$/;

readPageInputs();

const WINDOWS = [
	{ width: 1440, height: 900 },
	{ width: 1440, height: 780 },
	{ width: 1024, height: 768 },
	{ width: 360, height: 740 },
];

const FLATNESS_TOLERANCE = 0.02;

const NOTHING = 0;

const LIGHT_BOX =
	"document.querySelector('.turn-light').getBoundingClientRect().toJSON()";

const GAMES = [
	{
		name: "Last card",
		query: "?screen=table&game=last-card&state=your-turn",
		most: 9,
	},
	{
		name: "Ladder",
		query: "?screen=table&game=ladder&state=your-turn",
		most: 3,
	},
	{
		name: "Collect",
		query: "?screen=table&game=collect&state=your-turn",
		most: 6,
	},
];

// the table in each of its kinds of state: a live table, a question, the pause, and every game's own table
const EVERY_STATE = [
	"?screen=table&game=last-card&state=your-turn",
	"?screen=table&game=last-card&state=question",
	"?screen=table&game=last-card&state=question&pause=pressed",
	"?screen=table&game=collect&state=your-turn",
	"?screen=table&game=ladder&state=your-turn",
	"?screen=table&game=flash&state=your-turn",
];

const PRESSES_IN_A_ROUND = 40;

const SEATS_IN_A_ROUND = 4;

const { poolHeightShare } = tableLayout.turnLight;

// run in the page: whose question's window is open, by the portraits it shows (none where no window is open)
const WINDOW_OWNERS = `(() => {
  const sheet = document.querySelector('#question-window');
  if (!sheet || sheet.hidden || !sheet.checkVisibility()) return [];
  return [...sheet.querySelectorAll('.question-portraits img')].map(img => img.getAttribute('src').split('/').pop());
})()`;

// run in the page: while the turn passes, where the pool stands (its middle and how much of it shows) in every frame
const WATCH_THE_POOL = (duration) => `new Promise(done => {
  const frames = [], start = performance.now(), pool = document.querySelector('.turn-light');
  const step = () => {
    const box = pool.getBoundingClientRect();
    frames.push({x:box.left+box.width/2,y:box.top+box.height/2,opacity:Number(getComputedStyle(pool).opacity)});
    if (performance.now()-start < ${duration}) requestAnimationFrame(step); else done(frames);
  };
  step();
})`;

// run in the page: the drawn height and width of each light shape
const measureLights = () => {
	const shapes = [
		[".turn-light", null],
		[".glow", null],
	].flatMap(([selector, pseudo]) =>
		[...document.querySelectorAll(selector)]
			.filter((element) => element.checkVisibility())
			.map((element) => {
				const style = getComputedStyle(element, pseudo);
				return {
					shape: selector + (pseudo ?? ""),
					width: parseFloat(style.width),
					height: parseFloat(style.height),
					elliptical: style.borderRadius === "50%",
				};
			}),
	);
	return {
		shapes,
		centrePools: document.querySelectorAll('[class*="centre-light"]').length,
	};
};

// run in the page: every element of the page and its two pseudo-elements that paints a gradient, a blur, a backdrop blur or a shadow with a blur radius
const findSoftLight = () => {
	const blurOf = (shadow) =>
		[
			...shadow.matchAll(
				/(?:rgba?\([^)]*\))\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+([\d.]+)px/g,
			),
		].map((match) => Number(match[3]));
	const softLightReasons = (style) => {
		const reasons = [];
		if (/gradient/.test(style.backgroundImage)) reasons.push("gradient");
		if (/blur/.test(style.filter)) reasons.push("blur filter");
		if (style.backdropFilter !== "none" && style.backdropFilter !== undefined)
			reasons.push("backdrop filter");
		if (blurOf(style.boxShadow).some((blur) => blur > 0))
			reasons.push("soft box shadow");
		if (blurOf(style.textShadow).some((blur) => blur > 0))
			reasons.push("soft text shadow");
		if (
			/drop-shadow\([^)]*\)/.test(style.filter) &&
			blurOf(style.filter.replace(/drop-shadow\(([^)]*)\)/g, "$1")).some(
				(blur) => blur > 0,
			)
		)
			reasons.push("soft drop shadow");
		return reasons;
	};

	const soft = [];
	let count = 0;
	for (const element of document.querySelectorAll(
		".turn-light, .glow, .stump, .stump *, .table-shade, .table-shade *, .lantern, .lantern *",
	))
		for (const pseudo of [null, "::before", "::after"]) {
			const style = getComputedStyle(element, pseudo);
			count++;
			const reasons = softLightReasons(style);
			if (reasons.length)
				soft.push(
					(element.id ||
						element.className?.baseVal ||
						element.className ||
						element.localName) +
						(pseudo ?? "") +
						": " +
						reasons.join(", "),
				);
		}
	return { count, soft: [...new Set(soft)] };
};

// run in the page: the pool under the hand in turn and that hand's row of cards, as boxes. The hand's own box also holds the room
// for a lifted card above its cards (at the places where a card lifts) and for their shadow below, which no light follows; a card
// tilts about its middle, so the row's height is a card's layout height around the middle of the cards' tilted boxes.
const measurePool = () => {
	const box = (element) => element.getBoundingClientRect().toJSON();
	const hand = document.querySelector(".seat.is-turn .hand");
	const cards = [...hand.querySelectorAll("li:not(.gone,.drawn) .card")];
	const boxes = cards.map(box);
	const middle =
		(Math.min(...boxes.map((card) => card.top)) +
			Math.max(...boxes.map((card) => card.bottom))) /
		2;
	const { left, width } = box(hand);
	return {
		pool: box(document.querySelector(".turn-light")),
		row: {
			left,
			width,
			top: middle - cards[0].offsetHeight / 2,
			height: cards[0].offsetHeight,
		},
	};
};

const readTurn = () => {
	const pool = document.querySelector(".turn-light").getBoundingClientRect();
	return [...document.querySelectorAll(".seat")]
		.filter((seat) => seat.checkVisibility())
		.map((seat) => {
			const hand = seat.querySelector(".hand");
			const clip = hand.getBoundingClientRect();
			const cards = [...hand.querySelectorAll("li:not(.gone,.drawn) .card")]
				.map((card) => card.getBoundingClientRect())
				.map((card) =>
					clip
						? {
								left: Math.max(card.left, clip.left),
								right: Math.min(card.right, clip.right),
							}
						: card,
				);
			const middle = cards.length
				? (Math.min(...cards.map((c) => c.left)) +
						Math.max(...cards.map((c) => c.right))) /
					2
				: null;
			return {
				seat: seat.dataset.seat,
				outlined: seat.getAttribute("aria-current") === "true",
				open: seat.classList.contains("is-turn"),
				animal: seat
					.querySelector(".portrait img")
					?.getAttribute("src")
					.split("/")
					.pop(),
				offset:
					middle === null
						? null
						: Math.abs(middle - (pool.left + pool.width / 2)),
			};
		});
};

const waitForSpotlight = async (activePage, { follow = false } = {}) => {
	const settled = await activePage.js(`(async () => {
    const pool=document.querySelector('.turn-light');
    const deadline=performance.now()+5000;
    while (performance.now()<deadline) {
      const turn=(${readTurn})().find(row=>row.open);
      const held=document.querySelector('#question-window').open && document.querySelector('#table').dataset.game==='last-card';
      const aligned = !${follow} || held || turn?.offset===null || turn?.offset<=${TILT_LEAN};
      if (aligned && !pool.hasAttribute('data-out') && !document.querySelector('.in-flight,.dealing-card')) return true;
      await new Promise(resolve=>requestAnimationFrame(resolve));
    }
    return false;
  })()`);
	assert.ok(settled, "the hand spotlight settled after the turn");
};

const previewSession = { page: undefined };

test.describe("The table's light", () => {
	openTablePreview((preview) => {
		previewSession.page = preview;
	});
	registerHandAndDeckLightCases({
		measureLights,
		nothing: NOTHING,
		poolHeightShare,
		flatnessTolerance: FLATNESS_TOLERANCE,
		windows: WINDOWS,
		everyState: EVERY_STATE,
		findSoftLight,
		readTurn,
		watchThePool: WATCH_THE_POOL,
		liveBindings: previewSession,
	});
	registerLanternAndClockCases({
		windows: WINDOWS,
		clockTextPattern: CLOCK_TEXT_PATTERN,
		clockTextExpression: CLOCK_TEXT_EXPRESSION,
		liveBindings: previewSession,
	});

	registerLightSpacingCases({
		games: GAMES,
		waitForSpotlight,
		liveBindings: previewSession,
	});
});

test.describe("The pool of light under the hand in turn", () => {
	registerFollowsActiveHandAcrossHandCases();
	const createFollowsOneSeatMustActThroughCase =
		({ game }) =>
		async () => {
			await startGame(previewSession.page, {
				game,
				seats: SEATS_IN_A_ROUND,
				width: 1440,
				height: 900,
				seed: 11,
			});
			await waitForReadyTable(previewSession.page);
			await waitForSpotlight(previewSession.page, { follow: true });
			const seen = new Set();
			const lightState = {
				previousLight: undefined,
				heldLight: undefined,
				heldQuestions: 0,
			};
			for (let presses = 0; presses < PRESSES_IN_A_ROUND; presses++) {
				if (
					await previewSession.page.js(
						"document.querySelector('#main').dataset.screen === 'end'",
					)
				)
					break;
				const rows = await previewSession.page.js(`(${readTurn})()`);
				const open = assertOpenTurnHand(rows);
				// the signals stand on the seat whose question's window is open, never on another seat while that window is open
				const owners = await previewSession.page.js(WINDOW_OWNERS);
				checkEqual({ open, owners, rows });
				const light = await previewSession.page.js(LIGHT_BOX);
				checkTurnLight({ game, owners, open, light, lightState });
				seen.add(open.seat);
				if (!(await pressNext(previewSession.page, { settled: true }))) break;
				if (
					!(await previewSession.page.js(
						"document.querySelector('#main').dataset.screen==='end'",
					))
				)
					await waitForSpotlight(previewSession.page, { follow: true });
			}
			assert.ok(
				seen.size >= 2,
				`the turn passed through at least two seats: ${[...seen]}`,
			);
			if (game === "last-card")
				assert.ok(
					lightState.heldQuestions > 0,
					"a thrown card opened a held question",
				);
		};
	for (const { name, game } of [
		{ name: "Last card", game: "last-card" },
		{ name: "Ladder", game: "ladder" },
		{ name: "Collect", game: "collect" },
	]) {
		test(
			"follows the one seat that must act, through a round of " +
				name +
				": outline, open hand and pool agree after every press",
			createFollowsOneSeatMustActThroughCase({ game }),
		);
	}
});

const { registerReviewTurnLight } = prepareReviewTurnLight({
	shadePattern: SHADE_PATTERN,
});

registerReviewTurnLight();
