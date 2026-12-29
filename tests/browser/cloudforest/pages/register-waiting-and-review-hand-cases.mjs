import assert from "node:assert/strict";
import { tableLayoutSettings as tableLayout } from "../../../../src/cloudforest/build/content/page-settings.mjs";
import { test } from "../../shared/support/register-case.mjs";
import { openTable, setHandCount } from "../support/table-page.mjs";
import {
	openTablePreview,
	runTableReviewAtWidths,
} from "../support/table-preview.mjs";

const registerOverlapsSixCardsLastCardCases = () => {
	const TOLERANCE = 1;
	const near = (actual, expected, tolerance = TOLERANCE) =>
		Math.abs(actual - expected) <= tolerance;
	const handGeometry = () => {
		const hand = document.querySelector(".seat.is-turn .hand");
		const faces = [...hand.querySelectorAll(":scope > li")];
		const clip = hand.getBoundingClientRect();
		const corners = faces.map((face) => {
			const box = face.querySelector(".corner").getBoundingClientRect();
			const x = box.left + box.width / 2,
				y = box.top + box.height / 2;
			return document.elementFromPoint(x, y)?.closest("li") === face;
		});
		const canScroll =
			getComputedStyle(hand).overflowX === "auto" &&
			hand.scrollWidth > hand.clientWidth;
		return {
			scroll: canScroll,
			width: clip.width,
			face: faces[0].querySelector(".card").offsetWidth,
			step:
				faces[1].getBoundingClientRect().left -
				faces[0].getBoundingClientRect().left,
			tilted: faces.some(
				(face) => !["0deg", "none"].includes(getComputedStyle(face).rotate),
			),
			corners,
		};
	};

	const registerReviewHandOverlap = () => {
		test.describe("Cloud Forest waiting and active hands", () => {
			const atWidths = runTableReviewAtWidths();
			test(
				"overlaps six cards before the Last card rail scrolls",
				atWidths(async (width, { page: activePage, open, read }) => {
					await open(
						"?screen=table&game=last-card&state=your-turn&seats=2",
						width,
					);
					await setHandCount(activePage, {
						seat: "turn",
						count: 6,
						playable: true,
					});
					const hand = await read(handGeometry);
					assert.ok(
						!hand.scroll &&
							(width === 1440
								? hand.tilted &&
									hand.step < hand.face &&
									hand.corners.every(Boolean)
								: near(hand.width, 336) && near(hand.step, 40)),
						JSON.stringify(hand),
					);
					for (const count of [3, 4, 11, 12]) {
						await setHandCount(activePage, {
							seat: "turn",
							count,
							playable: true,
						});
						const lane = await read(handGeometry);
						// the hand scrolls only past the least step of its lane, which is one lane at every seat: eleven cards are past it at both widths
						assert.equal(lane.scroll, count >= 11, JSON.stringify(lane));
						const focus = await activePage.js(`(async () => {
        const hand=document.querySelector('.seat.is-turn .hand');
        const cards=[...hand.querySelectorAll('.pick:enabled')];
        const focused=[];
        for (const card of [cards[0],cards.at(-1)]) {
          card.focus();
          await new Promise(resolve=>requestAnimationFrame(resolve));
          const face=card.getBoundingClientRect();
          const corner=card.querySelector('.corner').getBoundingClientRect();
          const hit=document.elementFromPoint(corner.left+corner.width/2,corner.top+corner.height/2);
          focused.push({reached:document.activeElement===card && card.contains(hit),inside:face.left>=0 && face.right<=innerWidth});
        }
        return focused;
      })()`);
						assert.deepEqual(
							focus,
							[
								{ reached: true, inside: true },
								{ reached: true, inside: true },
							],
							"the focus reaches both faces at " +
								width +
								" with " +
								count +
								" cards",
						);
						if (!lane.scroll)
							assert.ok(lane.corners.every(Boolean), JSON.stringify(lane));
					}
				}),
			);
		});
	};

	const WIDTHS = [360, 1440];
	const PHONE = WIDTHS[0];
	const DESKTOP = WIDTHS[1];
	return {
		near,
		registerReviewHandOverlap,
		widths: WIDTHS,
		phone: PHONE,
		desktop: DESKTOP,
	};
};

const registerMakesActingHandLargerThanCases = ({ phone, desktop, near }) => {
	const rows = (selector) => {
		return [...document.querySelectorAll(selector)].map((element) =>
			element.getBoundingClientRect().toJSON(),
		);
	};
	const collect = "?screen=table&game=collect&state=your-turn";

	const registerReviewHandScale = () => {
		test.describe("Cloud Forest waiting and active hands", () => {
			const atWidths = runTableReviewAtWidths();
			test(
				"makes the acting hand larger than the stock and waiting faces",
				atWidths(async (width, { page: activePage, open, read }) => {
					await open(
						"?screen=table&game=last-card&state=your-turn&turn=2",
						width,
					);
					const sizes = await activePage.js(
						`['.seat.is-turn .hand .card','.seat:not(.is-turn) .hand .card','.pile-stack','.heap .stack .card-back'].map(selector=>document.querySelector(selector)?.offsetWidth)`,
					);
					assert.ok(
						sizes[2] > 0 &&
							sizes[0] > sizes[2] &&
							(width === phone || sizes[0] > sizes[1]),
						JSON.stringify(sizes),
					);
					// the hand in turn is a tenth larger than a waiting hand where that larger row fits its lane
					if (width === desktop)
						assert.ok(
							near(sizes[1] * tableLayout.turnCardShare, sizes[0]),
							JSON.stringify(sizes),
						);
					else {
						const stacks = await read(rows, ".heap .pile-stack, .heap .stack");
						assert.equal(stacks.length, 2);
						assert.ok(
							stacks.every((stack) => stack.left >= 0 && stack.right <= width),
						);
					}
					await open("?screen=table&game=last-card&state=joker-ready", width);
					const joker = await activePage.js(
						"document.querySelector('.seat.is-turn .hand .card[data-suit=joker]')?.offsetWidth",
					);
					const [pile] = await read(rows, ".heap .pile-stack");
					assert.ok(
						joker > pile.width,
						"the offered joker is larger than the pile",
					);
					await open(collect, width);
					const [acting, waiting] = await activePage.js(
						"['.seat.is-turn .hand .card','.seat:not(.is-turn) .hand .card'].map(selector=>document.querySelector(selector).offsetWidth)",
					);
					if (width === 360) assert.equal(acting, 96);
					else
						assert.ok(
							near(acting, waiting) ||
								near(acting, waiting * tableLayout.turnCardShare),
							`${acting} against ${waiting}`,
						);
				}),
			);
		});
	};

	// Usage:
	// A waiting hand is a fan that reads as waiting, not as disabled: muted a little, its cards' colours legible.
	// a waiting hand keeps at least this share of its cards' light, so the suit colours and the caption's words stay legible
	const WAITING_LIGHT_AT_LEAST = 0.7;
	const FULL = 1;
	// run in the page: the light and the opacity of each waiting seat's hand, the hand of the seat in turn left out
	const WAITING_HANDS = `(() => [...document.querySelectorAll('.seat:not([aria-current]) .hand')].filter(hand => hand.checkVisibility()).map(hand => {
  const style = getComputedStyle(hand);
  const light = style.filter.match(/brightness\\(([\\d.]+)\\)/);
  return {light:light ? Number(light[1]) : 1,opacity:Number(style.opacity),cards:hand.children.length};
}))()`;
	return {
		registerReviewHandScale,
		waitingLightAtLeast: WAITING_LIGHT_AT_LEAST,
		full: FULL,
		waitingHands: WAITING_HANDS,
	};
};

const registerKeepMostTheirLightAllCases = ({
	liveBindings,
	caseLastCardTable,
	waitingHands,
	waitingLightAtLeast,
	full,
	widths,
	registerReviewHandOverlap,
	registerReviewHandScale,
}) => {
	test.describe("The waiting hands", () => {
		openTablePreview((preview) => {
			liveBindings.page = preview;
		});
		const createKeepMostTheirLightAllTheirCase =
			({ width }) =>
			async () => {
				await openTable({
					page: liveBindings.page,
					query: caseLastCardTable,
					width,
				});
				if (width < 768)
					await liveBindings.page.press(
						"document.querySelector('.seat:not(.is-turn) .hand-toggle')",
					);
				const hands = await liveBindings.page.js(waitingHands);
				assert.ok(hands.length >= 1, "waiting hands to compare");
				for (const hand of hands) {
					assert.ok(
						hand.light >= waitingLightAtLeast,
						`a waiting hand keeps ${hand.light} of its light`,
					);
					assert.equal(hand.opacity, full);
				}
			};
		for (const width of widths) {
			test(
				"keep most of their light and all of their opacity, so they read as waiting and not as disabled, at " +
					width,
				createKeepMostTheirLightAllTheirCase({ width }),
			);
		}
	});

	registerReviewHandOverlap();
	registerReviewHandScale();
};

export const registerWaitingAndReviewHandCases = ({
	lastCardTable: caseLastCardTable,
	liveBindings,
}) => {
	const {
		near,
		registerReviewHandOverlap,
		widths: WIDTHS,
		phone: PHONE,
		desktop: DESKTOP,
	} = registerOverlapsSixCardsLastCardCases();

	const {
		registerReviewHandScale,
		waitingLightAtLeast: WAITING_LIGHT_AT_LEAST,
		full: FULL,
		waitingHands: WAITING_HANDS,
	} = registerMakesActingHandLargerThanCases({
		phone: PHONE,
		desktop: DESKTOP,
		near,
	});

	registerKeepMostTheirLightAllCases({
		liveBindings,
		caseLastCardTable,
		waitingHands: WAITING_HANDS,
		waitingLightAtLeast: WAITING_LIGHT_AT_LEAST,
		full: FULL,
		widths: WIDTHS,
		registerReviewHandOverlap,
		registerReviewHandScale,
	});
};
