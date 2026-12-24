import { registerStumpObservations } from "./stump-observations.mjs";
import { startPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { test, usingBrowser } from "../../shared/register-case.mjs";
import assert from "node:assert/strict";
import { openTablePreview } from "./table-preview.mjs";
import {
	openTable,
	setHandCount,
	setSeatInTurn,
	tableWithSeats,
} from "./table-page.mjs";
import { tableLayout } from "../../../../src/cloudforest/build/content/page-settings.mjs";
import { calculateDeckArrowBox as deckArrowBox } from "../../../../src/cloudforest/features/table/engine/layout/table-heap.mjs";
import { startGame, pressNext } from "./live-table.mjs";
import { registerReviewHandScale } from "./review-hand-scale.mjs";
startPageInputs();
test.describe("The playing table composition", () => {
	let page;
	openTablePreview((preview) => {
		page = preview;
	});
	const read = (fn) => page.js("(" + fn.toString() + ")()");
	for (const [width, height] of [
		[360, 780],
		[1440, 847],
	]) {
		for (const [game, state] of [
			["last-card", "choose"],
			["ladder", "choose"],
			["collect", "ready"],
			["flash", "pick"],
		]) {
			test(
				"shows the footer under the " +
					game +
					" table at " +
					width +
					", below its first screenful",
				async () => {
					await openTable(
						page,
						"?state=" + state + (game === "last-card" ? "" : "&game=" + game),
						width,
						height,
					);
					assert.equal(
						await page.js("document.querySelector('main').dataset.screen"),
						"play",
					);
					assert.equal(
						await page.js(
							"document.querySelector('footer.foot').checkVisibility()",
						),
						true,
					);
					const { footTop, tableBottom } = await read(() => ({
						footTop:
							document.querySelector("footer.foot").getBoundingClientRect()
								.top + scrollY,
						tableBottom:
							document.querySelector(".table").getBoundingClientRect().bottom +
							scrollY,
					}));
					assert.ok(
						footTop >= tableBottom - 1,
						"the footer lies over the table",
					);
				},
			);
		}
	}
	for (const [game, state] of [
		["collect", "ready"],
		["collect", "must-take"],
		["flash", "pick"],
	]) {
		test(
			"keeps the owl clear of the title and plates in " +
				game +
				" " +
				state +
				" on a phone",
			async () => {
				await openTable(page, "?game=" + game + "&state=" + state, 360, 780);
				const collisions = await read(() => {
					const speech = document
						.querySelector(".table-speech")
						.getBoundingClientRect();
					return [...document.querySelectorAll(".table .title,.seat .plate")]
						.filter((el) => el.checkVisibility())
						.filter((el) => {
							const box = el.getBoundingClientRect();
							return (
								box.left < speech.right &&
								box.right > speech.left &&
								box.top < speech.bottom &&
								box.bottom > speech.top
							);
						})
						.map((el) => el.className);
				});
				assert.deepEqual(collisions, []);
			},
		);
	}
	for (const [width, height] of [
		[360, 780],
		[768, 900],
		[1024, 768],
		[1440, 847],
	]) {
		for (const state of [
			"?state=must-take",
			"?state=king-take",
			"?game=collect&state=must-take",
			"?game=ladder&state=must-take",
		]) {
			test(
				"clears the title, tools, owl, speech and every plate through the deck arrow’s travel at " +
					width +
					" " +
					state,
				usingBrowser(async (t) => {
					await openTable(page, state, width, height);
					const { deck, neighbours, extremes, topBack } = await read(() => {
						const rect = (element) => element.getBoundingClientRect().toJSON();
						const arrow = document.querySelector(".deck-arrow"),
							[bob] = arrow.getAnimations();
						bob.pause();
						const extremes = [0, bob.effect.getTiming().duration].map(
							(time) => {
								bob.currentTime = time;
								return rect(arrow);
							},
						);
						const neighbours = [
							...document.querySelectorAll(
								".table > .title,.table > .tools,.table .creature-owl,.table-speech,.seat .plate",
							),
						]
							.filter((el) => el.checkVisibility())
							.map((el) => [el.getAttribute("class"), rect(el)]);
						// the arrow stands over the top back, which lies one stack step up and to the left of the stack's box
						const step = -parseFloat(
							getComputedStyle(arrow).translate.split(" ").at(-1),
						);
						return {
							deck: rect(document.querySelector(".deck .stack")),
							neighbours,
							extremes,
							topBack: step,
						};
					});
					assert.ok(
						topBack > 0,
						"the top back stands up and left of the stack",
					);
					const swept = deckArrowBox(tableLayout, {
						...deck,
						x: deck.x - topBack,
						y: deck.y - topBack,
					});
					assert.ok(
						Math.abs(extremes[0].bottom - swept.y - swept.height) < 0.2,
					);
					assert.ok(
						Math.abs(extremes[1].top - swept.y) < 0.2,
						JSON.stringify({ extremes, swept }),
					);
					for (const box of extremes) {
						assert.ok(
							Math.abs(box.x - swept.x) < 0.2 &&
								Math.abs(box.width - swept.width) < 0.2,
						);
					}
					const gaps = neighbours.map(([name, box]) => [
						name,
						Math.hypot(
							Math.max(
								0,
								box.left - swept.x - swept.width,
								swept.x - box.right,
							),
							Math.max(
								0,
								box.top - swept.y - swept.height,
								swept.y - box.bottom,
							),
						),
					]);
					for (const name of [
						"title",
						"tools",
						"creature-owl",
						"table-speech",
						"plate",
					]) {
						assert.ok(
							gaps.some(([classes]) => classes.split(" ").includes(name)),
							name,
						);
					}
					for (const [name, gap] of gaps)
						assert.ok(gap >= tableLayout.air - 0.1, name + " gap " + gap);
					t.diagnostic(
						"Arrow gaps at " +
							width +
							"×" +
							height +
							" " +
							state +
							" " +
							gaps.map(([name, gap]) => name + " " + gap.toFixed(1)).join(", "),
					);
				}),
			);
		}
	}
	test("fits the painted stump to the model box on each desktop", async () => {
		for (const [width, height] of [
			[1440, 847],
			[1288, 607],
			[1024, 768],
			[1100, 700],
		]) {
			await openTable(page, "?state=choose", width, height + 53);
			const measured = await read(() => {
				const table = document.querySelector("#table").getBoundingClientRect();
				const stump = document.querySelector(".stump").getBoundingClientRect();
				const root = getComputedStyle(document.documentElement);
				return [
					table.width,
					table.height,
					stump.x - table.x,
					stump.y - table.y,
					stump.width,
					stump.height,
					root.getPropertyValue("--stump-width").trim(),
					root.getPropertyValue("--gutter").trim(),
				];
			});
			assert.deepEqual(measured, [
				width,
				height,
				0,
				0,
				width,
				height,
				"100%",
				"1.5rem",
			]);
		}
	});
	test("keeps the suit keys at their reference spacing across phone widths", async () => {
		for (const [width, padding, gap] of [
			[320, 8, 8],
			[359, 8, 8],
			[360, 16, 12],
			[391, 16, 12],
			[392, 16, 12],
		]) {
			await openTable(page, "?state=suit", width);
			const suit = await read(() => {
				const sheet = document.querySelector(".name-suit");
				return [
					sheet.checkVisibility(),
					parseFloat(getComputedStyle(sheet).paddingInlineStart),
					parseFloat(getComputedStyle(sheet.querySelector(".suits")).gap),
				];
			});
			assert.deepEqual(suit, [true, padding, gap], String(width));
		}
	});
	test("gives tablet hands the full stacked-table width at their approved face size", async () => {
		for (const [width, face] of [
			[767, 104],
			[768, 72.5],
			[900, 85],
			[999, 94.4],
		]) {
			await openTable(page, "?state=choose", width);
			const measured = await read(() => {
				const seat = document.querySelector(".seat.is-turn");
				const hand = seat.querySelector(".hand");
				return {
					width: hand.getBoundingClientRect().width,
					face: parseFloat(getComputedStyle(hand.querySelector(".card")).width),
					display: getComputedStyle(hand).display,
				};
			});
			assert.ok(
				Math.abs(measured.face - face) <= 0.15,
				width + " px viewport, " + measured.face + " px face",
			);
			assert.ok(measured.width >= width - 24, JSON.stringify(measured));
			assert.equal(measured.display, "flex");
		}
	});
	for (const [width, height] of [
		[360, 740],
		[767, 900],
		[768, 900],
		[999, 900],
		[1000, 900],
		[1024, 768],
		[1199, 800],
		[1200, 800],
		[1280, 800],
		[1440, 900],
		[1920, 1080],
	]) {
		test(`J2 and J3 keep hand marks and plate words uncovered at ${width}×${height}`, async () => {
			for (const address of [
				"?state=choose",
				"?game=ladder&state=choose",
				"?game=collect&state=ready",
				"?game=flash&state=pick&seats=4",
			]) {
				await openTable(page, address, width, height);
				await page.settle();
				const marks = await read(async () => {
					await document.fonts.ready;
					const rows = [...document.querySelectorAll(".seat .hand")];
					const slides = rows
						.flatMap((row) => row.getAnimations({ subtree: true }))
						.filter((animation) =>
							Number.isFinite(animation.effect.getComputedTiming().endTime),
						);
					await Promise.all(
						slides.map((animation) =>
							animation.finished.catch((error) => {
								if (error.name !== "AbortError") throw error;
							}),
						),
					);
					const hits = (owner, box) =>
						[0.2, 0.5, 0.8].every((share) =>
							owner.contains(
								document.elementFromPoint(
									box.left + box.width * share,
									box.top + box.height / 2,
								),
							),
						);
					const failures = [];
					const plates = [
						...document.querySelectorAll(".seat:not([hidden]) .plate"),
					];
					for (const plate of plates) {
						plate.scrollIntoView({ block: "center" });
						const outer = plate.getBoundingClientRect();
						const walker = document.createTreeWalker(
							plate,
							NodeFilter.SHOW_TEXT,
						);
						for (let node = walker.nextNode(); node; node = walker.nextNode()) {
							if (
								!node.textContent.trim() ||
								node.parentElement.closest(".visually-hidden,[hidden]") ||
								!node.parentElement.checkVisibility()
							)
								continue;
							const range = document.createRange();
							range.selectNodeContents(node);
							for (const box of range.getClientRects()) {
								if (
									box.left < outer.left - 1 ||
									box.right > outer.right + 1 ||
									!hits(plate, box)
								)
									failures.push(node.textContent);
							}
						}
					}
					const hands = [
						...document.querySelectorAll(".seat:not([hidden]) .hand"),
					].filter((hand) => hand.checkVisibility());
					const corners = hands.flatMap((hand) => [
						...hand.querySelectorAll("li:not(.gone,.drawn) .corner"),
					]);
					for (const corner of corners) {
						const owner = corner.closest("li");
						const rail = corner.closest(".hand");
						corner.scrollIntoView({
							block: "center",
							inline: "center",
							behavior: "instant",
						});
						if (rail.hasAttribute("data-hand-scroll")) {
							const mark = corner.getBoundingClientRect(),
								track = rail.getBoundingClientRect();
							rail.scrollLeft +=
								(mark.left + mark.right - track.left - track.right) / 2;
						}
						const bounds = corner.getBoundingClientRect();
						const comparable = owner.parentElement.querySelector(
							"li:not(.gone,.drawn):last-child .corner",
						);
						const sameSize =
							!comparable ||
							getComputedStyle(comparable).fontSize ===
								getComputedStyle(corner).fontSize;
						if (!sameSize || !hits(owner, bounds))
							failures.push(corner.closest(".card").getAttribute("aria-label"));
					}
					return { plates: plates.length, corners: corners.length, failures };
				});
				assert.equal(marks.plates, 4, address);
				if (!address.includes("game=flash"))
					assert.ok(marks.corners > 1, address);
				assert.deepEqual(marks.failures, [], address);
			}
		});
	}
	test("uses the phone Flash grid up to 767 and the five-column tablet grid through 999", async () => {
		for (const [width, columns, gap] of [
			[767, 4, 6],
			[768, 5, 8],
			[900, 5, 8],
			[999, 5, 8],
		]) {
			await openTable(page, "?game=flash&state=pick", width);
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
			await openTable(page, tableWithSeats("?state=choose", 4), width, height);
			for (const [count, shouldScroll] of [
				[4, false],
				[20, true],
			]) {
				await setHandCount(page, { seat: "turn", count });
				await page.settle();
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
					width + " px, " + count + " cards: the scroll",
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
	test("keeps the twenty Flash faces one size, the largest that leaves endPlateAir to the top and foot plates with the board midway, and every plate clear of it", async () => {
		const {
			endPlateAir,
			cardWidth,
			board: { rows },
		} = tableLayout.games.flash;
		await openTable(
			page,
			tableWithSeats("?game=flash&state=pick", 4),
			1440,
			900,
		);
		const { widths, gaps, vertical } = await read(() => {
			const board = document
				.querySelector(".flash-board")
				.getBoundingClientRect();
			const widths = [
				...document.querySelectorAll(".flash-board > li .card"),
			].map((card) => parseFloat(getComputedStyle(card).width));
			const plates = [...document.querySelectorAll(".seat .plate")].filter(
				(plate) => plate.checkVisibility(),
			);
			const gaps = plates.map((plate) => {
				const box = plate.getBoundingClientRect();
				return Math.hypot(
					Math.max(0, box.left - board.right, board.left - box.right),
					Math.max(0, box.top - board.bottom, board.top - box.bottom),
				);
			});
			const box = (at) =>
				document
					.querySelector('.seat[data-at="' + at + '"] .plate')
					.getBoundingClientRect();
			return {
				widths,
				gaps,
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
			"no card wider than the tall table's " + cardWidth.tall,
		);
		assert.equal(gaps.length, 4);
		assert.ok(
			gaps.every((gap) => gap >= tableLayout.air - 0.1),
			String(gaps),
		);
		assert.ok(
			vertical.top >= endPlateAir - 0.1 && vertical.foot >= endPlateAir - 0.1,
			"endPlateAir above and below " + JSON.stringify(vertical),
		);
		assert.ok(
			Math.abs(vertical.top - vertical.foot) <= 1,
			"the board stands midway " + JSON.stringify(vertical),
		);
		// one pixel more of card width would take half of the board's added height from each of the two gaps
		assert.ok(
			Math.min(vertical.top, vertical.foot) - endPlateAir <
				(rows * tableLayout.cardHeightShare) / 2 + 0.5,
			"a larger card would still clear " + JSON.stringify(vertical),
		);
	});
	test("switches the game catalogue from one column to two at the phone class boundary", async () => {
		for (const [width, columns] of [
			[767, 1],
			[768, 2],
		]) {
			await openTable(page, "?screen=setup", width, 900);
			const positions = await read(() =>
				[...document.querySelectorAll(".games .game")].map(
					(game) => game.getBoundingClientRect().left,
				),
			);
			assert.equal(positions.length, 4);
			assert.equal(
				new Set(positions).size,
				columns,
				"game columns at " + width,
			);
		}
	});
	test("keeps every rank of a hand in turn exposed until the hand scrolls, and scrolls it at the same length at every seat", async () => {
		const {
			ring: { dealtHand, longestInTurn },
		} = tableLayout;
		await openTable(page, tableWithSeats("?state=choose", 4), 1288, 660);
		assert.deepEqual(
			await read(() => {
				const box = document.querySelector("#table").getBoundingClientRect();
				return [box.width, box.height];
			}),
			[1288, 607],
		);
		// Both seats receive the same rank, mark width and card ID from the same face.
		await page.js(`(() => {
      const source=document.querySelector('.seat[data-seat="1"] .hand > li:has(.corner .rank)');
      document.querySelector('.seat[data-seat="3"] .hand').prepend(source.cloneNode(true));
    })()`);
		const unscrolledAt = {};
		for (const seat of [1, 3]) {
			await setSeatInTurn(page, seat);
			let unscrolled = 0;
			for (let count = dealtHand; count <= longestInTurn + 1; count++) {
				await setHandCount(page, { seat: "turn", count });
				await page.settle();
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
				assert.equal(
					result.ranks,
					count,
					"seat " + seat + ", " + count + " cards",
				);
				unscrolled = count;
			}
			unscrolledAt[seat] = unscrolled;
		}
		assert.ok(
			unscrolledAt[1] >= dealtHand,
			"a dealt hand of " +
				dealtHand +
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
		const small = tableLayout.screenClasses.find(
			(screenClass) => screenClass.name === "small-desktop",
		).table.creatures.owl;
		for (const [width, { right, top }] of [
			[1440, tableLayout.creatures.owl],
			[1100, { ...tableLayout.creatures.owl, ...small }],
		]) {
			for (const address of [
				"?state=choose",
				"?game=collect&state=ready",
				"?game=ladder&state=choose",
				"?game=flash&state=pick",
			]) {
				await openTable(page, address, width, 900);
				const home = await read(() => {
					const table = document
						.querySelector("#table")
						.getBoundingClientRect();
					const owl = document
						.querySelector("#table .creature-owl")
						.getBoundingClientRect();
					return [table.right - owl.right, owl.top - table.top];
				});
				assert.ok(
					Math.abs(home[0] - right) <= 1 && Math.abs(home[1] - top) <= 1,
					address + " " + home,
				);
			}
		}
	});
	test("advances the rung on the acting plate of a four-seat fifteen-rung Ladder", async () => {
		await startGame(page, {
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
			assert.ok(await pressNext(page, { settled: true }));
		assert.ok(
			(await bars()).some(([rung, target]) => rung > 0 && target === 15),
		);
		assert.equal(
			await read(() => document.querySelector(".pile").checkVisibility()),
			true,
		);
	});
	test("shows a compact head after resizing mid-turn and holds the plates when the hand grows", async () => {
		await openTable(page, "?state=choose", 1440, 900);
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
		await page.send("Emulation.setDeviceMetricsOverride", {
			width: 1100,
			height: 900,
			deviceScaleFactor: 1,
			mobile: false,
		});
		await page.settle();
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
		await setHandCount(page, { seat: "turn", count: 12 });
		assert.deepEqual(await plates(), before);
	});
	test("centres the acting hand when it fits and puts waiting names and scores on one line at 360", async () => {
		for (const game of ["last-card", "collect", "ladder"]) {
			await startGame(page, { game, seats: 3, width: 360, height: 740 });
			await setHandCount(page, { seat: "turn", count: 2 });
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
			assert.ok(Math.abs(state.offset) <= 1, game + " offset " + state.offset);
			assert.deepEqual(state.waiting, [true, true]);
		}
	});
});
registerStumpObservations();
registerReviewHandScale();
