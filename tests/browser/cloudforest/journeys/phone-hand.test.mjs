// Usage:
// On a phone the open hand is one row that scrolls sideways: its cards keep a size at which the corner, the picture and the caption are read,
// it never wraps to a second row and never shrinks its cards to fit, the cut edge of the next card shows that more follow (the last card in
// sight is never flush with the edge while more exist), the row snaps to a card's start, the page's own vertical scroll is not caught by it,
// each card is reachable by keyboard, and nothing else on the phone, nor the page, scrolls sideways.
import assert from "node:assert/strict";
import { test } from "../../shared/support/register-case.mjs";
import { sleep } from "../../shared/support/browser-session.mjs";
import { openTablePreview } from "../support/table-preview.mjs";
import { openTable, setHandCount } from "../support/table-page.mjs";

const prepareOpenTablePreview = () => {
	openTablePreview((preview) => {
		page = preview;
	});
	const createLeavesPixelsCardOneRowHandsCase =
		({ game }) =>
		async () => {
			await openTable({ page, query: game.query, width: WIDTH });
			for (const count of [
				...new Set(
					COUNTS.map((each) => Math.min(each, game.most)).concat(game.most),
				),
			]) {
				await setHandCount(page, { seat: "turn", count });
				const hand = await page.js(`(${measureHand})()`);
				const label = `${game.name} with ${count} cards`;
				assert.equal(hand.cards.length, count, label);
				assert.ok(
					hand.cards.every(
						(card) => Math.abs(card.top - hand.cards[0].top) <= ROUNDING,
					),
					`${label}: more than one row`,
				);
				assert.equal(
					hand.clientWidth,
					HAND_WIDTH,
					`${label}: the rail is not 336 pixels wide`,
				);
				assert.ok(
					hand.cards
						.slice(1)
						.every(
							(card, index) =>
								Math.abs(card.left - hand.cards[index].left - CARD_STEP) <=
								ROUNDING,
						),
					`${label}: each overlapped card must leave a 40 pixel strip`,
				);
				if (game.cardWidth) {
					assert.ok(
						hand.cards.every(
							(card) => Math.abs(card.width - game.cardWidth) <= ROUNDING,
						),
						`${label}: card width`,
					);
				} else {
					assert.ok(
						hand.cards.every((card) => card.width >= LEAST_CARD_WIDTH),
						`${label}: a card shrank to ${hand.cards[0].width}`,
					);
				}
				assert.ok(
					hand.faceWidths.every(
						(width, index) =>
							Math.abs(width - hand.cards[index].width) <= ROUNDING,
					),
					`${label}: the painted face must fill its card slot`,
				);
				assert.equal(
					hand.cards.every(
						(card) => Math.abs(card.width - hand.cards[0].width) <= ROUNDING,
					),
					true,
					`${label}: cards of different sizes`,
				);
				assert.equal(hand.overflowX, "auto", label);
				assert.equal(
					hand.overflowY,
					"hidden",
					`${label}: the row would catch the page's vertical scroll`,
				);
				assert.match(
					hand.snap,
					INLINE_PATTERN,
					`${label}: no snapping to a card`,
				);
				assert.equal(
					hand.page <= hand.window,
					true,
					`${label}: the page scrolls sideways`,
				);
				const isOutOfSight = hand.cards.some(
					(card) => card.right > hand.box.right,
				);
				assert.equal(
					hand.scrollWidth > hand.clientWidth,
					isOutOfSight,
					`${label}: the row scrolls only where cards are out of sight`,
				);
				if (isOutOfSight) {
					const first = hand.cards.find((card) => card.right > hand.box.right);
					assert.ok(
						first.left < hand.box.right - ROUNDING,
						`${label}: no cut edge of the next card shows`,
					);
				}
			}
		};
	return { createLeavesPixelsCardOneRowHandsCase };
};

const registerLeavesPixelsCardOneRowCases = ({
	createLeavesPixelsCardOneRowHandsCase,
}) => {
	const createReachesCardRealScrollCardsNeverCase =
		({ game }) =>
		async () => {
			await openTable({ page, query: game.query, width: WIDTH });
			await setHandCount(page, { seat: "turn", count: game.most });
			const before = await page.js(`(${measureHand})()`);
			if (before.scrollWidth <= before.clientWidth) return;
			let reachedLast = false;
			for (let step = 0; step < 200 && !reachedLast; step++) {
				await page.js(
					`(() => { document.querySelector('.seat.is-turn .hand').scrollBy({left:${SCROLL_STEP},behavior:'instant'}); })()`,
				);
				await sleep(40);
				const hand = await page.js(`(${measureHand})()`);
				reachedLast = hand.cards.at(-1).right <= hand.box.right + ROUNDING;
			}
			assert.equal(reachedLast, true, "the last card was reached");
			await page.js(
				"document.querySelector('.seat.is-turn .hand').scrollTo({left:0,behavior:'instant'})",
			);
			await sleep(40);
			assert.equal(
				hasFlushEdge(await page.js(`(${measureHand})()`)),
				false,
				"the last card in sight is flush with the edge at rest",
			);
		};
	const createGivesCardOpenHandKeyboardScrollsCase =
		({ game }) =>
		async () => {
			await openTable({ page, query: game.query, width: WIDTH });
			const count = Math.min(game.most, 6);
			await setHandCount(page, { seat: "turn", count, playable: true });
			const picks = await page.js(
				"document.querySelectorAll('.seat.is-turn .hand .pick').length",
			);
			assert.equal(picks, count, "a pick for each card");
			for (let index = 0; index < picks; index++) {
				await page.js(
					`document.querySelectorAll('.seat.is-turn .hand .pick')[${index}].focus()`,
				);
				await sleep(SCROLL_SETTLE);
				const seen = await page.js(`(() => {
          const hand = document.querySelector('.seat.is-turn .hand'), pick = document.querySelectorAll('.seat.is-turn .hand .pick')[${index}];
          const box = pick.getBoundingClientRect(), edge = hand.getBoundingClientRect();
          return {focused:document.activeElement === pick,inSight:box.left >= edge.left-1 && box.right <= edge.right+1};
        })()`);
				assert.equal(
					seen.focused && seen.inSight,
					true,
					"card " +
						index +
						" is not focused whole in sight: " +
						JSON.stringify(seen),
				);
			}
		};
	for (const game of GAMES) {
		test(
			"leaves 40 pixels of each card in one row in " +
				game.name +
				", with hands of two, four, six and " +
				game.most +
				" cards",
			createLeavesPixelsCardOneRowHandsCase({ game }),
		);
		test(
			"reaches every card by a real scroll in " +
				game.name +
				" with " +
				game.most +
				" cards, and never rests with the last card in sight flush with the edge",
			createReachesCardRealScrollCardsNeverCase({ game }),
		);
		test(
			"gives every card of the open hand the keyboard in " +
				game.name +
				" and scrolls a focused card into sight",
			createGivesCardOpenHandKeyboardScrollsCase({ game }),
		);
	}
};

const INLINE_PATTERN = /x|inline/;

const WIDTH = 360;

const CARD_STEP = 40;

const HAND_WIDTH = 336;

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
		most: 7,
		cardWidth: 96,
	},
];

// a card of the phone's hand is at least this wide: the corner, the picture and the caption stay read (the widest word of a service's name fits its caption)
const LEAST_CARD_WIDTH = 100;

const ROUNDING = 1;

const SCROLL_STEP = 37;

// the time a scroll to a focused card takes to come to rest, snapping included
const SCROLL_SETTLE = 300;

const COUNTS = [2, 4, 6, 9];

// run in the page: the open hand's box, its cards' boxes and what the scroll gives
const measureHand = () => {
	const hand = document.querySelector(".seat.is-turn .hand");
	const box = hand.getBoundingClientRect();
	const slots = [...hand.querySelectorAll(":scope > li")];
	const cards = slots.map((slot) => slot.getBoundingClientRect());
	const faceWidths = slots.map(
		(slot) => slot.querySelector(".card").getBoundingClientRect().width,
	);
	const style = getComputedStyle(hand);
	return {
		box: box.toJSON(),
		cards: cards.map((card) => card.toJSON()),
		faceWidths,
		scrollWidth: hand.scrollWidth,
		clientWidth: hand.clientWidth,
		scrollLeft: hand.scrollLeft,
		snap: style.scrollSnapType,
		overflowX: style.overflowX,
		overflowY: style.overflowY,
		page: document.scrollingElement.scrollWidth,
		window: innerWidth,
	};
};

const hasFlushEdge = ({ box, cards }) => {
	const inSight = cards.filter(
		(card) =>
			card.right > box.left + ROUNDING && card.left < box.right - ROUNDING,
	);
	const last = inSight.at(-1);
	return (
		Boolean(last) &&
		cards.indexOf(last) < cards.length - 1 &&
		Math.abs(last.right - box.right) <= ROUNDING
	);
};

let page;

test.describe("The open hand on a phone", () => {
	const { createLeavesPixelsCardOneRowHandsCase } = prepareOpenTablePreview();
	registerLeavesPixelsCardOneRowCases({
		createLeavesPixelsCardOneRowHandsCase,
	});
});
