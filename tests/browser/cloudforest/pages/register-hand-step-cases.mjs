import assert from "node:assert/strict";
import { test } from "../../shared/support/register-case.mjs";
import { openTablePreview } from "../support/table-preview.mjs";
import { openTable } from "../support/table-page.mjs";

const measureHandsHandGap = () => {
	const shadowsOf = (style) =>
		(style.boxShadow.match(/(?:rgba?\([^)]*\)|[^,])+/g) ?? [])
			.filter((text) => text.trim() !== "none")
			.map((text) => {
				const [x, y, blur, spread] = (
					text.match(/-?\d+(?:\.\d+)?px/g) ?? []
				).map(parseFloat);
				return {
					x,
					y,
					blur: blur ?? 0,
					spread: spread ?? 0,
					inset: /\binset\b/.test(text),
				};
			});
	const painted = (card) => {
		const box = card.getBoundingClientRect();
		const reach = {
			left: box.left,
			right: box.right,
			top: box.top,
			bottom: box.bottom,
		};
		for (const shadow of shadowsOf(getComputedStyle(card)).filter(
			(row) => !row.inset,
		)) {
			const grow = shadow.spread + shadow.blur;
			reach.left = Math.min(reach.left, box.left + shadow.x - grow);
			reach.right = Math.max(reach.right, box.right + shadow.x + grow);
			reach.top = Math.min(reach.top, box.top + shadow.y - grow);
			reach.bottom = Math.max(reach.bottom, box.bottom + shadow.y + grow);
		}
		return { box, reach };
	};
	return [...document.querySelectorAll(".seat")]
		.filter((seat) => seat.checkVisibility())
		.flatMap((seat) => {
			const hand = seat.querySelector(".hand");
			if (!hand.checkVisibility()) return [];
			const faces = [...hand.querySelectorAll("li:not(.gone,.drawn) .card")];
			const captionGaps = faces.slice(0, -1).flatMap((card, index) => {
				const caption = card.querySelector(".caption .icon-backing");
				return caption
					? [
							faces[index + 1].getBoundingClientRect().left -
								caption.getBoundingClientRect().right,
						]
					: [];
			});
			const isTurn = seat.classList.contains("is-turn");
			const coveredControls =
				isTurn && !hand.hasAttribute("data-hand-scroll")
					? faces
							.flatMap((card) =>
								[...card.querySelectorAll(".caption .icon-backing, .corner")]
									.filter((mark) => mark.checkVisibility())
									.map((mark) => {
										const { left, right, top, height } =
											mark.getBoundingClientRect();
										return [left + (right - left) / 2, right - 2].some((x) => {
											const first = document
												.elementsFromPoint(x, top + height / 2)
												.map((node) => node.closest(".hand > li"))
												.find(Boolean);
											return first !== card.closest(".hand > li");
										});
									}),
							)
							.filter(Boolean).length
					: 0;
			const tilted = [...hand.children].map((li) => [
				li,
				li.style.rotate,
				li.style.transition,
			]);
			for (const [li] of tilted) {
				li.style.rotate = "none";
				li.style.transition = "none";
			}
			const cards = [...hand.querySelectorAll("li .card")]
				.map((card) => ({
					...painted(card),
					shift:
						parseFloat(
							getComputedStyle(card.closest("li")).getPropertyValue(
								"--hand-shift",
							),
						) || 0,
				}))
				.sort((a, b) => a.box.left - b.box.left);
			const horizontal = [],
				steps = [];
			let rows = 0;
			cards.forEach((card, index) => {
				const next = cards[index + 1];
				if (next && Math.abs(next.box.top - card.box.top) < 2) {
					horizontal.push(next.box.left - card.reach.right);
					steps.push(next.box.left - next.shift - card.box.left + card.shift);
				}
				if (
					cards.some(
						(other) =>
							other.box.top > card.box.bottom - 2 &&
							other.box.left < card.box.right &&
							other.box.right > card.box.left,
					)
				)
					rows++;
			});
			const width = cards[0]?.box.width ?? 0;
			const captionEdge = Math.max(
				...[...hand.querySelectorAll("li:not(:last-child) .card")].map(
					(card) =>
						card.querySelector(".caption .icon-backing").getBoundingClientRect()
							.right - card.getBoundingClientRect().left,
				),
			);
			for (const [li, rotate, transition] of tilted) {
				li.style.rotate = rotate;
				li.style.transition = transition;
			}
			return [
				{
					turn: isTurn,
					coveredControls,
					count: cards.length,
					horizontal,
					steps,
					rowsBelow: rows,
					width,
					captionEdge,
					captionGaps,
					scrolls: hand.hasAttribute("data-hand-scroll"),
				},
			];
		});
};

const registerShowPxStripOneOverlappedCases = ({
	liveBindings,
	collectWithLargestHands,
	measureHandsHandGap: currentMeasureHandsHandGap,
	cardsToMeasureAtLeast,
	visibleStrip,
	caseRounding,
	stackedWidths,
	wideWidths,
}) => {
	test.describe("The steps in a hand", () => {
		openTablePreview((preview) => {
			liveBindings.page = preview;
		});
		const createShowPxStripOneOverlappedRowCase =
			({ width }) =>
			async () => {
				await openTable({
					page: liveBindings.page,
					query: collectWithLargestHands,
					width,
				});
				await liveBindings.page.press(
					"document.querySelector('.seat:not(.is-turn) .hand-toggle')",
				);
				const hands = await liveBindings.page.js(
					`(${currentMeasureHandsHandGap})()`,
				);
				assert.ok(
					hands.some((hand) => hand.turn),
					"a hand in turn",
				);
				assert.ok(
					hands.some((hand) => !hand.turn),
					"a waiting hand is open",
				);
				for (const hand of hands)
					assert.equal(hand.rowsBelow, 0, "a hand wraps to a second row");
				const strips = hands.flatMap((hand) => hand.steps);
				assert.ok(strips.length > cardsToMeasureAtLeast, "cards to measure");
				for (const strip of strips)
					assert.ok(
						Math.abs(strip - visibleStrip) <= caseRounding,
						`unequal strips: ${JSON.stringify(hands)}`,
					);
				for (const hand of hands)
					assert.ok(
						hand.captionEdge <= visibleStrip + caseRounding,
						"a card covers a caption",
					);
			};
		for (const width of stackedWidths) {
			test(
				`show a 40 px strip on one overlapped row in every hand at ${width}`,
				createShowPxStripOneOverlappedRowCase({ width }),
			);
		}
		const createAreEvenHandWideTableKeepCase =
			({ width }) =>
			async () => {
				await openTable({
					page: liveBindings.page,
					query: collectWithLargestHands,
					width,
				});
				await liveBindings.page.settle();
				const hands = await liveBindings.page.js(
					`(${currentMeasureHandsHandGap})()`,
				);
				const [turn] = hands.filter((hand) => hand.turn);
				assert.ok(
					turn.count > cardsToMeasureAtLeast,
					"the hand in turn has cards to measure",
				);
				for (const hand of hands) {
					assert.equal(hand.rowsBelow, 0, "a hand lies in more than one row");
					assert.ok(hand.steps.length > 0, "steps to measure");
					for (const step of hand.steps)
						assert.ok(
							Math.abs(step - hand.steps[0]) <= caseRounding,
							`an uneven step: ${JSON.stringify(hand.steps)}`,
						);
					const [step] = hand.steps;
					assert.ok(
						step >= hand.captionEdge - caseRounding,
						"a card covers a caption",
					);
					assert.ok(hand.captionGaps.length > 0, "caption gaps to measure");
					assert.ok(
						hand.captionGaps.every((gap) => gap >= -caseRounding),
						"a tilted card covers a caption: " +
							JSON.stringify(hand.captionGaps),
					);
					assert.equal(
						hand.coveredControls,
						0,
						"a card overshadows the hit target at a caption or rank",
					);
					if (hand.scrolls)
						assert.ok(
							step >= hand.captionEdge - caseRounding,
							"a scrolled row covers a service icon",
						);
				}
			};
		for (const width of wideWidths) {
			test(
				"are even in every hand on the wide table and keep each caption clear, at " +
					width,
				createAreEvenHandWideTableKeepCase({ width }),
			);
		}
	});
};

export const registerHandStepCases = ({
	rounding: caseRounding,
	liveBindings,
}) => {
	// Usage:
	// Measure the stacked hand's exposed strips and the wide hand's even steps and painted caption clearance.
	const COLLECT_WITH_LARGEST_HANDS =
		"?screen=table&game=collect&state=your-turn";
	const STACKED_WIDTHS = [360, 650];
	const WIDE_WIDTHS = [1024, 1440];

	const VISIBLE_STRIP = 40;
	const CARDS_TO_MEASURE_AT_LEAST = 2;

	// Check the wide hand's painted caption clearance before straightening the cards to measure their underlying step.

	registerShowPxStripOneOverlappedCases({
		liveBindings,
		collectWithLargestHands: COLLECT_WITH_LARGEST_HANDS,
		measureHandsHandGap,
		cardsToMeasureAtLeast: CARDS_TO_MEASURE_AT_LEAST,
		visibleStrip: VISIBLE_STRIP,
		caseRounding,
		stackedWidths: STACKED_WIDTHS,
		wideWidths: WIDE_WIDTHS,
	});
};
