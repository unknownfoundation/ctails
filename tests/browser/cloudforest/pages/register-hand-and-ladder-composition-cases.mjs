import assert from "node:assert/strict";
import { tableLayoutSettings as tableLayout } from "../../../../src/cloudforest/build/content/page-settings.mjs";
import { test } from "../../shared/support/register-case.mjs";
import { pressNext, startGame } from "../support/live-table.mjs";
import {
	openTable,
	setHandCount,
	setSeatInTurn,
	tableWithSeats,
} from "../support/table-page.mjs";

const registerKeepsRankHandTurnExposedCases = ({ liveBindings, read }) => {
	test("keeps every rank of a hand in turn exposed until the hand scrolls, and scrolls it at the same length at every seat", async () => {
		const {
			ring: { initialHandTarget, longestInTurn },
		} = tableLayout.seats;
		await openTable({
			page: liveBindings.page,
			query: tableWithSeats("?screen=table&game=last-card&state=your-turn", 4),
			width: 1288,
			height: 660,
		});
		assert.deepEqual(
			await read(() => {
				const box = document.querySelector("#table").getBoundingClientRect();
				return [box.width, box.height];
			}),
			[1288, 607],
		);
		// Both seats receive the same rank, mark width and card ID from the same face.
		await liveBindings.page.js(`(() => {
      const source=document.querySelector('.seat[data-seat="1"] .hand > li:has(.corner .rank)');
      document.querySelector('.seat[data-seat="3"] .hand').prepend(source.cloneNode(true));
    })()`);
		const unscrolledAt = {};
		for (const seat of [1, 3]) {
			await setSeatInTurn(liveBindings.page, seat);
			let unscrolled = 0;
			for (let count = initialHandTarget; count <= longestInTurn + 1; count++) {
				await setHandCount(liveBindings.page, { seat: "turn", count });
				await liveBindings.page.settle();
				const result = await read(() => {
					const hand = document.querySelector(".seat.is-turn .hand");
					const ranks = [...hand.querySelectorAll(".corner .rank")].filter(
						(e) => e.checkVisibility(),
					);
					return {
						scroll: hand.hasAttribute("data-hand-scroll"),
						ranks: ranks.filter((rank) => {
							const { x, y, width, height } = rank.getBoundingClientRect();
							return rank
								.closest("li")
								.contains(
									document.elementFromPoint(x + width / 2, y + height / 2),
								);
						}).length,
					};
				});
				if (result.scroll) break;
				assert.equal(result.ranks, count, `seat ${seat}, ${count} cards`);
				unscrolled = count;
			}
			unscrolledAt[seat] = unscrolled;
		}
		assert.ok(
			unscrolledAt[1] >= initialHandTarget,
			"a dealt hand of " +
				initialHandTarget +
				" never scrolls: " +
				JSON.stringify(unscrolledAt),
		);
		assert.equal(
			unscrolledAt[1],
			unscrolledAt[3],
			"a hand scrolls at the same length at the bottom and the top seat",
		);
	});
	test("keeps the owl at its common home on each occupied table", async () => {
		const small = tableLayout.screenClasses["small-desktop"].critters.owl;
		for (const [width, { right, top }] of [
			[1440, tableLayout.critters.owl],
			[1100, { ...tableLayout.critters.owl, ...small }],
		]) {
			for (const address of [
				"?screen=table&game=last-card&state=your-turn",
				"?screen=table&game=collect&state=your-turn",
				"?screen=table&game=ladder&state=your-turn",
				"?screen=table&game=flash&state=your-turn",
			]) {
				await openTable({
					page: liveBindings.page,
					query: address,
					width,
					height: 900,
				});
				const owlHome = await read(() => {
					const table = document
						.querySelector("#table")
						.getBoundingClientRect();
					const owl = document
						.querySelector("#table .critter-owl")
						.getBoundingClientRect();
					return [table.right - owl.right, owl.top - table.top];
				});
				assert.ok(
					Math.abs(owlHome[0] - right) <= 1 && Math.abs(owlHome[1] - top) <= 1,
					`${address} ${owlHome}`,
				);
			}
		}
	});
};

const registerAdvancesRungActingPlateFourCases = ({ liveBindings, read }) => {
	test("advances the rung on the acting plate of a four-seat fifteen-rung Ladder", async () => {
		await startGame(liveBindings.page, {
			game: "ladder",
			seats: 4,
			length: 15,
			width: 1440,
			height: 900,
		});
		const bars = () =>
			read(() =>
				[...document.querySelectorAll(".seat:not([hidden]) progress")].map(
					(bar) => [bar.value, bar.max],
				),
			);
		const opening = await bars();
		assert.deepEqual(
			opening,
			Array.from({ length: 4 }, () => [0, 15]),
		);
		assert.equal(await read(() => document.querySelector(".ladders")), null);
		for (
			let move = 0;
			move < 12 && (await bars()).every(([rung]) => rung === 0);
			move++
		)
			assert.ok(await pressNext(liveBindings.page, { settled: true }));
		assert.ok(
			(await bars()).some(([rung, target]) => rung > 0 && target === 15),
		);
		assert.equal(
			await read(() => document.querySelector(".pile").checkVisibility()),
			true,
		);
	});
	test("shows a compact head after resizing mid-turn and holds the plates when the hand grows", async () => {
		await openTable({
			page: liveBindings.page,
			query: "?screen=table&game=last-card&state=your-turn",
			width: 1440,
			height: 900,
		});
		await read(() => {
			const sample = () => {
				const plates = [
					...document.querySelectorAll(".seat:not([hidden]) .plate"),
				].map((el) => {
					const { x, y, width, height } = el.getBoundingClientRect();
					return [x, y, width, height];
				});
				const frame = JSON.stringify([
					document.documentElement.dataset.screenClass,
					plates,
				]);
				const frames = window.resizeFrames;
				if (frames.at(-1) !== frame) frames.push(frame);
				window.frameWatch = requestAnimationFrame(sample);
			};
			window.resizeFrames = [];
			sample();
		});
		await liveBindings.page.send("Emulation.setDeviceMetricsOverride", {
			width: 1100,
			height: 900,
			deviceScaleFactor: 1,
			mobile: false,
		});
		await liveBindings.page.settle();
		const frames = await read(() => {
			cancelAnimationFrame(window.frameWatch);
			return window.resizeFrames.map((frame) => JSON.parse(frame)[0]);
		});
		assert.deepEqual(frames, ["desktop", "small-desktop"]);
		assert.equal(
			await read(() => document.documentElement.dataset.screenClass),
			"small-desktop",
		);
		assert.equal(
			await read(() =>
				document
					.querySelector(".table .title .masthead-block")
					.checkVisibility(),
			),
			false,
		);
		const plates = () =>
			read(() =>
				[...document.querySelectorAll(".seat:not([hidden]) .plate")].map((el) =>
					el.getBoundingClientRect().toJSON(),
				),
			);
		const before = await plates();
		await setHandCount(liveBindings.page, { seat: "turn", count: 12 });
		assert.deepEqual(await plates(), before);
	});
};

export const registerHandAndLadderCompositionCases = ({
	read,
	liveBindings,
}) => {
	registerKeepsRankHandTurnExposedCases({ liveBindings, read });
	registerAdvancesRungActingPlateFourCases({ liveBindings, read });
	test("centres the acting hand when it fits and puts waiting names and scores on one line at 360", async () => {
		for (const game of ["last-card", "collect", "ladder"]) {
			await startGame(liveBindings.page, {
				game,
				seats: 3,
				width: 360,
				height: 740,
			});
			await setHandCount(liveBindings.page, { seat: "turn", count: 2 });
			const state = await read(() => {
				const hand = document.querySelector(".seat.is-turn .hand");
				const cards = [...hand.children].map((c) => c.getBoundingClientRect());
				const waiting = [
					...document.querySelectorAll(".seat:not([hidden],.is-turn) .plate"),
				].map((plate) => {
					const name = plate.querySelector(".who").getBoundingClientRect(),
						score = plate.querySelector(".stand").getBoundingClientRect();
					return (
						Math.max(name.top, score.top) < Math.min(name.bottom, score.bottom)
					);
				});
				return {
					offset: (cards[0].left + cards.at(-1).right - innerWidth) / 2,
					waiting,
				};
			});
			assert.ok(Math.abs(state.offset) <= 1, `${game} offset ${state.offset}`);
			assert.deepEqual(state.waiting, [true, true]);
		}
	});
};
