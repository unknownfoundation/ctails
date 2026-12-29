import assert from "node:assert/strict";
import { tableLayoutSettings as tableLayout } from "../../../../src/cloudforest/build/content/page-settings.mjs";
import { test } from "../../shared/support/register-case.mjs";
import {
	openTable,
	setHandCount,
	tableWithSeats,
} from "../support/table-page.mjs";

const registerUsesPhoneFlashGridUpCases = ({ liveBindings, read }) => {
	test("uses the phone Flash grid up to 767 and the five-column tablet grid through 1023", async () => {
		for (const [width, columns, gap] of [
			[767, 4, 6],
			[768, 5, 8],
			[900, 5, 8],
			[999, 5, 8],
			[1023, 5, 8],
		]) {
			await openTable({
				page: liveBindings.page,
				query: "?screen=table&game=flash&state=your-turn",
				width,
			});
			const grid = await read(() => {
				const board = document.querySelector(".flash-board"),
					first = board.firstElementChild;
				return [
					[...board.children].filter(
						(card) => card.offsetTop === first.offsetTop,
					).length,
					parseFloat(getComputedStyle(board).gap),
				];
			});
			assert.deepEqual(grid, [columns, gap], String(width));
		}
	});
	test("keeps the hand in turn a tenth larger than a waiting hand, including when it scrolls", async () => {
		const { turnCardShare } = tableLayout;
		for (const [width, height] of [
			[1288, 660],
			[1440, 900],
		]) {
			await openTable({
				page: liveBindings.page,
				query: tableWithSeats(
					"?screen=table&game=last-card&state=your-turn",
					4,
				),
				width,
				height,
			});
			for (const [count, shouldScroll] of [
				[4, false],
				[20, true],
			]) {
				await setHandCount(liveBindings.page, { seat: "turn", count });
				await liveBindings.page.settle();
				const [turn, waiting, scrolls] = await read(() => {
					const face = (selector) =>
						parseFloat(
							getComputedStyle(document.querySelector(selector)).width,
						);
					return [
						face(".seat.is-turn .hand li:not(.gone,.drawn) .card"),
						face(".seat:not(.is-turn) .hand li:not(.gone,.drawn) .card"),
						document
							.querySelector(".seat.is-turn .hand")
							.hasAttribute("data-hand-scroll"),
					];
				});
				assert.equal(
					scrolls,
					shouldScroll,
					`${width} px, ${count} cards: the scroll`,
				);
				assert.ok(
					Math.abs(turn - waiting * turnCardShare) <= 0.5,
					width +
						" px, " +
						count +
						" cards: " +
						turn +
						" px against " +
						waiting +
						" px",
				);
			}
		}
	});
};

const registerKeepsTwentyFlashFacesOneCases = ({ liveBindings, read }) => {
	test("keeps the twenty Flash faces one size, the largest that leaves endPlateAir to the top and foot plates with the board midway, and every plate clear of it", async () => {
		const { endPlateAir, cardWidth, rows } = tableLayout.games.flash.board;
		await openTable({
			page: liveBindings.page,
			query: tableWithSeats("?screen=table&game=flash&state=your-turn", 4),
			width: 1440,
			height: 900,
		});
		const { widths, gaps, vertical } = await read(() => {
			const board = document
				.querySelector(".flash-board")
				.getBoundingClientRect();
			const viewportWidths = [
				...document.querySelectorAll(".flash-board > li .card"),
			].map((card) => parseFloat(getComputedStyle(card).width));
			const plates = [...document.querySelectorAll(".seat .plate")].filter(
				(plate) => plate.checkVisibility(),
			);
			const plateGaps = plates.map((plate) => {
				const box = plate.getBoundingClientRect();
				return Math.hypot(
					Math.max(0, box.left - board.right, board.left - box.right),
					Math.max(0, box.top - board.bottom, board.top - box.bottom),
				);
			});
			const box = (at) =>
				document
					.querySelector(`.seat[data-at="${at}"] .plate`)
					.getBoundingClientRect();
			return {
				widths: viewportWidths,
				gaps: plateGaps,
				vertical: {
					top: board.top - box("top").bottom,
					foot: box("bottom").top - board.bottom,
				},
			};
		});
		assert.equal(widths.length, 20);
		assert.equal(new Set(widths).size, 1, "one card size on the board");
		assert.ok(
			widths[0] <= cardWidth.tall,
			`no card wider than the tall table's ${cardWidth.tall}`,
		);
		assert.equal(gaps.length, 4);
		assert.ok(
			gaps.every((gap) => gap >= tableLayout.air - 0.1),
			String(gaps),
		);
		assert.ok(
			vertical.top >= endPlateAir - 0.1 && vertical.foot >= endPlateAir - 0.1,
			`endPlateAir above and below ${JSON.stringify(vertical)}`,
		);
		assert.ok(
			Math.abs(vertical.top - vertical.foot) <= 1,
			`the board stands midway ${JSON.stringify(vertical)}`,
		);
		// one pixel more of card width would take half of the board's added height from each of the two gaps
		assert.ok(
			Math.min(vertical.top, vertical.foot) - endPlateAir <
				(rows * tableLayout.cardHeightShare) / 2 + 0.5,
			`a larger card would still clear ${JSON.stringify(vertical)}`,
		);
	});
	test("switches the game catalogue from one column to two at the phone class boundary", async () => {
		for (const [width, columns] of [
			[767, 1],
			[768, 2],
		]) {
			await openTable({
				page: liveBindings.page,
				query: "?screen=setup&step=players&game=last-card",
				width,
				height: 900,
			});
			const positions = await read(() =>
				[...document.querySelectorAll(".games .game")].map(
					(game) => game.getBoundingClientRect().left,
				),
			);
			assert.equal(positions.length, 4);
			assert.equal(
				new Set(positions).size,
				columns,
				`game columns at ${width}`,
			);
		}
	});
};

export const registerFlashGridAndCatalogueCases = ({ read, liveBindings }) => {
	registerUsesPhoneFlashGridUpCases({ liveBindings, read });
	registerKeepsTwentyFlashFacesOneCases({ liveBindings, read });
};
