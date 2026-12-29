import assert from "node:assert/strict";
import { test } from "../../shared/support/register-case.mjs";
import { openTablePreview } from "../support/table-preview.mjs";
import {
	openTable,
	setSeatInTurn,
	setHandCount,
	tableWithSeats,
	SEAT_NUMBERS,
} from "../support/table-page.mjs";
import { readSourceRecord } from "../../../../src/shared/build/source-record.mjs";
import { resolveSourceUrl } from "../../../../scripts/shared/testing/roots.mjs";
import { readFileSync } from "node:fs";
const measureHands = (pixelTolerance) => {
	const markCoveredAt = ({ px, py, clip, hand, slotUnderMark }) => {
		if (
			clip &&
			(px < clip.left || px >= clip.right || py < clip.top || py >= clip.bottom)
		)
			return false;
		let hit;
		for (const node of document.elementsFromPoint(px, py)) {
			const slot = node.closest(".hand > li");
			if (slot?.parentElement === hand) {
				hit = slot;
				break;
			}
		}
		return hit && hit !== slotUnderMark;
	};
	const box = (element) => element.getBoundingClientRect().toJSON();
	const shown = (selector) =>
		[...document.querySelectorAll(selector)].filter((element) =>
			element.checkVisibility({ visibilityProperty: true }),
		);
	const centre = shown(
		".heap .deck, .heap .pile, .heap .timer, .heap .rule, .heap .deck-label, .heap .time",
	).map((element) => ({
		name: element.className.split(" ")[0],
		...box(element),
	}));
	const bark = box(document.querySelector(".stump-bark"));
	const table = box(document.querySelector("#table"));
	const seats = shown(".seat").map((seat) => {
		const hand = seat.querySelector(".hand");
		const scrolls =
			["auto", "scroll"].includes(getComputedStyle(hand).overflowX) &&
			hand.scrollWidth > hand.clientWidth + pixelTolerance;
		const clip = scrolls ? box(hand) : null;
		const lis = hand.checkVisibility()
			? [...hand.querySelectorAll(":scope > li:not(.gone,.drawn):has(.card)")]
			: [];
		const inSight = (rect) =>
			clip
				? {
						...rect,
						left: Math.max(rect.left, clip.left),
						right: Math.min(rect.right, clip.right),
						width: Math.max(
							0,
							Math.min(rect.right, clip.right) - Math.max(rect.left, clip.left),
						),
					}
				: rect;
		const cards = lis.map((li) => inSight(box(li.querySelector(".card"))));
		const marks = lis.map((li) =>
			[...li.querySelectorAll('.corner,[data-caption="service"]')].filter(
				(mark) => mark.offsetWidth,
			),
		);
		const markStep = Math.max(
			0,
			...marks
				.slice(0, -1)
				.flat()
				.map((mark) => mark.offsetLeft + mark.offsetWidth + 1),
		);
		const covered = marks.flatMap((cardMarks, index) =>
			cardMarks
				.filter((mark) => {
					const { x, y, width, height } = box(mark);
					return [0.2, 0.5, 0.8].some((across) =>
						[0.2, 0.5, 0.8].some((down) => {
							const px = x + width * across,
								py = y + height * down;
							return markCoveredAt({
								px,
								py,
								clip,
								hand,
								slotUnderMark: lis[index],
							});
						}),
					);
				})
				.map((mark) => ({ index, mark: mark.className })),
		);
		const turned = lis.map((li) => [
			li,
			li.style.rotate,
			li.style.transition,
			li.style.getPropertyValue("--hand-shift"),
		]);
		for (const [li] of turned) {
			li.style.rotate = "none";
			li.style.transition = "none";
			li.style.setProperty("--hand-shift", "0px");
		}
		const flat = lis.map((li) => box(li.querySelector(".card")));
		for (const [li, rotate, transition, shift] of turned) {
			li.style.rotate = rotate;
			li.style.transition = transition;
			li.style.setProperty("--hand-shift", shift);
		}
		const plate = box(seat.querySelector(".plate"));
		const rail = box(hand);
		return {
			id: seat.dataset.seat,
			place: seat.dataset.place,
			turn: seat.classList.contains("is-turn"),
			scrolls: Boolean(clip),
			cards,
			flat,
			plate,
			rail,
			markStep,
			covered,
		};
	});
	return {
		centre,
		seats,
		table,
		bark: {
			x: bark.left + bark.width / 2,
			y: bark.top + bark.height / 2,
			rx: bark.width / 2,
			ry: bark.height / 2,
		},
	};
};
const distance = (a, b) =>
	Math.hypot(
		Math.max(0, a.left - b.right, b.left - a.right),
		Math.max(0, a.top - b.bottom, b.top - a.bottom),
	);
const isOnBark = (bark, card) =>
	[
		[card.left, card.top],
		[card.right, card.top],
		[card.left, card.bottom],
		[card.right, card.bottom],
	].every(
		([x, y]) =>
			((x - bark.x) / bark.rx) ** 2 + ((y - bark.y) / bark.ry) ** 2 <= 1,
	);
const prepareSetHandCountLiveBindingsPageSeatCount = async ({
	liveBindings,
	seat,
	measureHands: currentMeasureHands,
	rounding,
	leastStepShare,
	problems,
	oneRowTolerance,
	stepState,
}) => {
	await setHandCount(liveBindings.page, { seat, count: stepState.count });
	await liveBindings.page.settle();
	const measured = await liveBindings.page.js(
		`(${currentMeasureHands})(${rounding})`,
	);
	const { centre, seats } = measured;
	const turn = seats.find((row) => row.turn);
	assert.equal(turn.id, String(seat), "the seat in turn");
	assert.equal(
		turn.cards.length,
		stepState.count,
		`the hand holds ${stepState.count} cards`,
	);
	assert.ok(
		centre.length >= 3,
		"the middle has its deck, lantern and their labels",
	);
	const cardWidth = turn.flat[0]?.width ?? 0,
		leastStep = Math.max(cardWidth * leastStepShare, turn.markStep);
	if (
		turn.scrolls &&
		(stepState.count - 1) * leastStep + cardWidth < turn.rail.width - rounding
	)
		problems.push(`${stepState.count} cards scroll though the least step fits`);
	const tops = turn.cards.map((card) => card.top);
	if (Math.max(...tops) - Math.min(...tops) > oneRowTolerance)
		problems.push(`${stepState.count} cards stand in more than one row`);
	if (!turn.scrolls && stepState.count > 1) {
		const steps = turn.flat
			.slice(1)
			.map((card, index) => card.left - turn.flat[index].left);
		if (steps.some((step) => Math.abs(step - steps[0]) > rounding))
			problems.push(
				stepState.count +
					" cards stand at uneven steps: " +
					steps.map((step) => step.toFixed(1)),
			);
		if (steps[0] < leastStep - rounding)
			problems.push(
				`${stepState.count} cards leave less than ${leastStep} px exposed`,
			);
	}
	return { measured, centre, seats };
};
const prepareRowCoveredLengthProblemsPush = ({
	row,
	problems,
	isOnBark: currentIsOnBark,
	measured,
	rounding,
	stepState,
}) => {
	if (row.covered.length)
		problems.push(
			"with " +
				stepState.count +
				" cards, seat " +
				row.id +
				" has covered marks " +
				JSON.stringify(row.covered),
		);
	const edge = ["left", "right"].includes(row.place) && row.place;
	if (edge && !currentIsOnBark(measured.bark, row.plate))
		problems.push(`seat ${row.id} plate leaves the bark`);
	if (edge && row.flat.length) {
		const cardEdge =
			edge === "left"
				? Math.min(...row.flat.map((card) => card.left))
				: Math.min(
						row.rail.right,
						Math.max(...row.flat.map((card) => card.right)),
					);
		if (Math.abs(cardEdge - row.plate[edge]) > rounding)
			problems.push(
				"with " +
					stepState.count +
					" cards, seat " +
					row.id +
					" does not reach the " +
					edge +
					" plate edge",
			);
	}
	return { edge };
};
const checkIndexCardRowCardsEntries = ({
	row,
	measured,
	problems,
	edge,
	isOnBark: currentIsOnBark,
	centre,
	distance: currentDistance,
	handToMiddle,
	rounding,
	stepState,
}) => {
	for (const [index, card] of row.cards.entries()) {
		if (card.width > 0) {
			if (
				card.left < measured.table.left ||
				card.top < measured.table.top ||
				card.right > measured.table.right ||
				card.bottom > measured.table.bottom
			)
				problems.push(
					"with " +
						stepState.count +
						" cards, seat " +
						row.id +
						" card " +
						index +
						" is outside the table",
				);
			if (edge && !currentIsOnBark(measured.bark, card))
				problems.push(
					"with " +
						stepState.count +
						" cards, seat " +
						row.id +
						" card " +
						index +
						" leaves the bark",
				);
		}
		for (const object of centre)
			if (currentDistance(card, object) < handToMiddle - rounding)
				problems.push(
					"with " +
						stepState.count +
						" cards, seat " +
						row.id +
						" card " +
						index +
						" is too close to the " +
						object.name,
				);
	}
};
const registerSeatsXSeatTurnHandCases = ({
	games,
	seatCounts,
	windows,
	createSeatsXSeatTurnHandOneCase,
}) => {
	for (const game of games)
		for (const seatCount of seatCounts)
			for (const { width, height } of windows) {
				for (const seat of SEAT_NUMBERS[seatCount]) {
					test(
						game.name +
							" with " +
							seatCount +
							" seats at " +
							width +
							"x" +
							height +
							", seat " +
							seat +
							" in turn: its hand of one to " +
							game.most +
							" cards lies in one row at one even step, scrolls only past the least step, and every hand clears the middle and fits the table",
						createSeatsXSeatTurnHandOneCase({
							game,
							seatCount,
							width,
							height,
							seat,
						}),
					);
				}
			}
};
const prepareGames = () => {
	const GAMES = [
		{
			name: "Last card",
			query: "?screen=table&game=last-card&state=your-turn",
			most: 12,
		},
		{
			name: "Ladder",
			query: "?screen=table&game=ladder&state=your-turn",
			most: 6,
		},
		{
			name: "Collect",
			query: "?screen=table&game=collect&state=your-turn",
			most: 7,
		},
	];
	const SEAT_COUNTS = [2, 3, 4];
	const WINDOWS = [
		{ width: 1440, height: 900 },
		{ width: 1440, height: 780 },
		{ width: 1024, height: 768 },
		{ width: 1440, height: 1020 },
	];
	// the tilt of a laid card and its shadow make the painted row a few pixels taller than a card; a second row is a card's height away
	const ONE_ROW_TOLERANCE = 12;
	const ROUNDING = 1;
	// the least step shows every corner tab whole
	const { leastStepShare: LEAST_STEP_SHARE } = readSourceRecord(
		readFileSync(
			resolveSourceUrl("src/cloudforest/config/table-layout/table.mjs"),
			"utf8",
		),
	);
	const HAND_TO_MIDDLE = 25;
	return {
		games: GAMES,
		seatCounts: SEAT_COUNTS,
		windows: WINDOWS,
		oneRowTolerance: ONE_ROW_TOLERANCE,
		rounding: ROUNDING,
		leastStepShare: LEAST_STEP_SHARE,
		handToMiddle: HAND_TO_MIDDLE,
	};
};

export const registerHandsAndStumpCases = ({ liveBindings }) => {
	// Usage:
	// Each acting hand lies in one row. It scrolls only where its cards at the least step would not fit its lane. The visible faces must
	// clear the middle and stay inside the table.
	// A side seat's hand and plate must fit the painted bark and share their outer edge.
	// Last card's hand has no limit; twelve cards is twice its deal. Ladder opens with six cards and Collect with seven.
	const {
		games: GAMES,
		seatCounts: SEAT_COUNTS,
		windows: WINDOWS,
		oneRowTolerance: ONE_ROW_TOLERANCE,
		rounding: ROUNDING,
		leastStepShare: LEAST_STEP_SHARE,
		handToMiddle: HAND_TO_MIDDLE,
	} = prepareGames();
	// run in the page: the boxes a card must stay clear of, the window and the bark, and the cards of every hand in sight, as laid and with the
	// small tilt of a laid card and its sideways shift switched off (each card keeps its own tilt, which would make equal steps look unequal)
	test.describe("The hands and the middle of the table", () => {
		openTablePreview((preview) => {
			liveBindings.page = preview;
		});
		const createSeatsXSeatTurnHandOneCase =
			({ game, seatCount, width, height, seat }) =>
			async () => {
				await openTable({
					page: liveBindings.page,
					query: tableWithSeats(game.query, seatCount),
					width,
					height,
				});
				await setSeatInTurn(liveBindings.page, seat);
				const problems = [];
				for (let count = 1; count <= game.most; count++) {
					const { measured, centre, seats } =
						await prepareSetHandCountLiveBindingsPageSeatCount({
							liveBindings,
							seat,
							measureHands,
							rounding: ROUNDING,
							leastStepShare: LEAST_STEP_SHARE,
							problems,
							oneRowTolerance: ONE_ROW_TOLERANCE,
							stepState: Object.defineProperties(
								{},
								{
									count: {
										get: () => {
											return count;
										},
										enumerable: true,
										configurable: true,
									},
								},
							),
						});
					for (const row of seats) {
						const { edge } = prepareRowCoveredLengthProblemsPush({
							row,
							problems,
							isOnBark,
							measured,
							rounding: ROUNDING,
							stepState: Object.defineProperties(
								{},
								{
									count: {
										get: () => {
											return count;
										},
										enumerable: true,
										configurable: true,
									},
								},
							),
						});
						checkIndexCardRowCardsEntries({
							row,
							measured,
							problems,
							edge,
							isOnBark,
							centre,
							distance,
							handToMiddle: HAND_TO_MIDDLE,
							rounding: ROUNDING,
							stepState: Object.defineProperties(
								{},
								{
									count: {
										get: () => {
											return count;
										},
										enumerable: true,
										configurable: true,
									},
								},
							),
						});
					}
				}
				assert.deepEqual(problems, []);
			};
		registerSeatsXSeatTurnHandCases({
			games: GAMES,
			seatCounts: SEAT_COUNTS,
			windows: WINDOWS,
			createSeatsXSeatTurnHandOneCase,
		});
	});
	return { rounding: ROUNDING };
};
