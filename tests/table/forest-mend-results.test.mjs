// The review's remaining table, deck and ending cases in the built browser.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { openPage } from "../../scripts/look/page.mjs";
import { tableClock } from "../../src/cloudforest/shared/table-clock.mjs";
import {
	forestOrigin,
	forestIndex,
	openTable,
	setHandCount,
	tableWithSeats,
} from "./table-page.mjs";
import { layoutTable } from "../../src/cloudforest/features/table/managers/table-layout.mjs";
import { pressNext, startGame } from "./live-table.mjs";

const PHONE = 360;
const DESKTOP = 1440;
const WIDTHS = [PHONE, DESKTOP];
const SEAT_COUNTS = [2, 3, 4];
const NEXT_TURN_PRESSES = 12;
const LIVE_DEAL_SEEDS = [1, 3];
const COURT_PICTURES = {
	jack: "#gi-fox-head",
	queen: "#gi-boar",
	king: "#gi-wolf-howl",
	ace: "#gi-oak",
};
const FLASH = "?game=flash&state=pick";
const END = "?screen=end";
const ENDINGS = [END, END + "&seats=3", END + "&seats=2", END + "&game=flash"];

let page;
const read = (measure, ...args) =>
	page.js("(" + measure + ")(..." + JSON.stringify(args) + ")");
const open = (query, width) => openTable(page, query, width);
const visible = (selector) =>
	read(
		(value) =>
			[...document.querySelectorAll(value)].filter((node) =>
				node.checkVisibility(),
			).length,
		selector,
	);
const near = (actual, expected) => Math.abs(actual - expected) <= 1;

function flashGrid() {
	const board = document.querySelector(".flash-board");
	const box = board.getBoundingClientRect();
	const cards = [...board.children].map((card) => ({
		x: card.offsetLeft,
		y: card.offsetTop,
		width: card.offsetWidth,
		points: card.querySelector(".worth")?.checkVisibility(),
	}));
	const first = cards.filter((card) => card.y === cards[0].y);
	const last = cards.filter((card) => card.y === cards.at(-1).y);
	return {
		columns: first.length,
		gap: first[1].x - first[0].x - first[0].width,
		cardWidth: first[0].width,
		width: box.width,
		count: cards.length,
		points: cards.every((card) => card.points),
		lastCount: last.length,
		lastCentre: (last.at(-1).x + last.at(-1).width + last[0].x) / 2,
		firstCentre: (first.at(-1).x + first.at(-1).width + first[0].x) / 2,
		sideways: document.documentElement.scrollWidth - innerWidth,
		plateGaps: [...document.querySelectorAll(".seat .plate")]
			.filter((plate) => plate.checkVisibility())
			.map((plate) => {
				const edge = plate.getBoundingClientRect();
				return Math.hypot(
					Math.max(0, box.left - edge.right, edge.left - box.right),
					Math.max(0, box.top - edge.bottom, edge.top - box.bottom),
				);
			}),
	};
}

function endSeats() {
	return [...document.querySelectorAll(".end-seat")].map((seat) => {
		const figure = seat.querySelector(".end-figure").getBoundingClientRect();
		const name = seat.querySelector(".end-seat-name").getBoundingClientRect();
		return {
			place: Number(seat.dataset.place),
			centre: (figure.left + figure.right) / 2,
			bottom: figure.bottom,
			height: name.height,
			inside: name.left >= 0 && name.right <= innerWidth,
		};
	});
}

function inks() {
	return [...document.querySelectorAll(".seat:not([hidden]) .portrait")]
		.filter((portrait) => portrait.checkVisibility())
		.map((portrait) => {
			const style = getComputedStyle(portrait);
			const plate = getComputedStyle(portrait.closest(".plate"));
			const box = portrait.getBoundingClientRect(),
				image = portrait.firstElementChild.getBoundingClientRect();
			return {
				seat: portrait.closest(".seat").dataset.p,
				acting:
					portrait.closest(".seat").getAttribute("aria-current") === "true",
				portraitRing: style.outlineStyle !== "none",
				width:
					plate.outlineStyle === "solid" ? parseFloat(plate.outlineWidth) : 0,
				color: plate.outlineColor,
				opacity: getComputedStyle(portrait.parentElement).opacity,
				centred:
					Math.abs(box.left + box.right - image.left - image.right) <= 2 &&
					Math.abs(box.top + box.bottom - image.top - image.bottom) <= 2,
			};
		});
}

function physicalFaces() {
	return [...document.querySelectorAll(".last-card-face")].map((face) => ({
		kind: face.dataset.kind,
		suit: face.dataset.suit,
		centre: face.querySelector(".art use")?.getAttribute("href"),
		corner: face.querySelector(".corner .sign use")?.getAttribute("href"),
		seal: !!face.querySelector(".field .sp"),
		accessibleName: face.matches('[role="img"]')
			? face.getAttribute("aria-label")
			: null,
		pattern: getComputedStyle(face, "::before").backgroundImage,
	}));
}

async function openRules(game, width) {
	assert.ok(
		await page.load(new URL("rules-" + game + ".html", forestIndex).href, {
			width,
			height: width === PHONE ? 740 : 900,
			wait: 300,
			origin: forestOrigin,
		}),
		game,
	);
}
// the layout module's answer for the large Flash board the page lays, from the layout the page carries
async function modelledLargeBoard() {
	const config = await page.js(
		"JSON.parse(document.querySelector('#game-data').textContent).layout",
	);
	const box = await page.js(
		"(()=>{const {width,height}=document.querySelector('#table').getBoundingClientRect();return {width,height};})()",
	);
	const layout = layoutTable(config, {
		game: "flash",
		seatCount: 3,
		box,
		turn: 0,
		counts: [0, 0, 0],
		boardPlaces: 30,
	});
	return {
		columns: layout.board.columns,
		cardWidth: layout.cardWidth,
		wideColumnChoices: config.games.flash.board.large.wideColumnChoices,
	};
}

describe("Cloud Forest review mends for cards and results", () => {
	before(async () => {
		page = await openPage(process.env.FOREST_BROWSER_PORT);
	});
	after(async () => {
		await page?.close();
	});

	it("FM.20 matches each visible rung to its progress bar", async () => {
		for (const width of WIDTHS)
			for (const seats of SEAT_COUNTS) {
				for (const state of ["choose", "up", "down"]) {
					const query = "?game=ladder&state=" + state;
					await open(
						seats === 4 && state !== "choose"
							? query
							: tableWithSeats(query, seats),
						width,
					);
					const scores = await read(() => {
						return [...document.querySelectorAll(".seat:not([hidden]) .score")]
							.filter((score) => score.closest(".plate").checkVisibility())
							.map((score) => [
								score.checkVisibility() ? score.textContent : null,
								score.closest(".plate").querySelector("progress").value,
							]);
					});
					// the plate names the rung and the table's target: "Rung N of T"
					assert.deepEqual(
						scores.map(([score]) => score?.replace(/ of \d+$/, "")),
						scores.map(([, rung]) => "Rung " + rung),
						width + " " + seats + " " + state,
					);
					assert.ok(
						scores.every(([score]) => /^Rung \d+ of \d+$/.test(score)),
						width + " " + seats + " " + state,
					);
					assert.ok(scores.length);
					if (state === "choose")
						assert.ok(
							scores.every(([score]) => score.startsWith("Rung 0 of ")),
						);
				}
			}
	});

	it("FM.21 paints suit, court beast and ace tree on physical faces", async () => {
		for (const width of WIDTHS) {
			const byKind = new Map();
			for (const state of [
				"special-miss",
				"reverse",
				"choose",
				"queen",
				"jack",
				"king",
				"suit",
			]) {
				await open("?state=" + state, width);
				const faces = await read(physicalFaces);
				for (const face of faces)
					if (face.kind !== "joker") byKind.set(face.kind, face);
			}
			const { centre } = byKind.get("king");
			assert.match(centre, /^#gi-/, width + " king centre");
			for (const kind of ["jack", "queen", "king", "ace"]) {
				const face = byKind.get(kind);
				assert.equal(face.centre, COURT_PICTURES[kind]);
				assert.match(face.pattern, /repeating-linear-gradient/);
				assert.ok(face.accessibleName);
				assert.equal(face.corner, "#s-" + face.suit);
				assert.equal(face.seal, false);
			}
			const number = byKind.get("number");
			assert.equal(number.centre, "#s-" + number.suit);
			// The follow badge stands on the deck's top-right corner.
			assert.equal(await visible(".sp-suit"), 0);
			const playedRanks = new Set();
			for (const seed of LIVE_DEAL_SEEDS) {
				await startGame(page, { game: "last-card", seats: 4, width, seed });
				for (const face of await read(physicalFaces)) {
					playedRanks.add(face.kind);
					if (Object.hasOwn(COURT_PICTURES, face.kind))
						assert.equal(face.centre, COURT_PICTURES[face.kind], String(seed));
				}
			}
			assert.ok(
				Object.keys(COURT_PICTURES).every((kind) => playedRanks.has(kind)),
				[...playedRanks].join(", "),
			);
		}
	});

	it("FM.22 lays a wide count of columns on the desktop and four phone columns on 6 px gaps", async () => {
		for (const width of [DESKTOP, PHONE])
			for (const seats of [3, 2, 4]) {
				await open(tableWithSeats(FLASH, seats), width);
				const grid = await read(flashGrid);
				if (width === PHONE || seats === 3)
					assert.ok(
						near(grid.gap, 6),
						width + " " + seats + " gap " + grid.gap,
					);
				assert.equal(grid.count, seats === 3 ? 30 : 20);
				assert.ok(grid.points && grid.sideways === 0, JSON.stringify(grid));
				if (width === DESKTOP && seats === 3) {
					const modelled = await modelledLargeBoard();
					assert.ok(
						modelled.wideColumnChoices.includes(grid.columns),
						grid.columns + " columns",
					);
					assert.equal(grid.columns, modelled.columns);
					assert.ok(
						near(grid.cardWidth, modelled.cardWidth) &&
							near(
								grid.width,
								grid.columns * grid.cardWidth + (grid.columns - 1) * 6,
							),
						JSON.stringify(grid),
					);
					assert.ok(
						grid.plateGaps.length === 3 &&
							grid.plateGaps.every((gap) => gap >= 16 - 1),
						JSON.stringify(grid),
					);
				} else if (width === PHONE) {
					assert.equal(grid.columns, 4);
					if (seats === 3)
						assert.ok(
							grid.lastCount === 2 && near(grid.lastCentre, grid.firstCentre),
						);
				}
				if (seats === 4) {
					assert.equal(
						await page.js(
							"document.querySelector('.c-fig').dataset.boardCount",
						),
						"2",
					);
					await open("?game=flash&state=board-two&seats=4", width);
					assert.equal((await read(flashGrid)).count, 20);
				}
			}
	});

	it("FM.23 keeps the winner’s cheer and final beat at their places in the ceremony", async () => {
		const timings = [
			[END, [2800, 4200], 5000],
			[END + "&seats=3", [1400, 3200], 4400],
			[END + "&seats=2", [1400, 3200], 4400],
		];
		for (const [query, starts, finish] of timings) {
			await open(query + "&ceremony=1", DESKTOP);
			const score = await read(() => {
				const end = document.querySelector("#end");
				const animations = end.getAnimations({ subtree: true });
				const beats = animations.filter((animation) =>
					/^award-(leaf|cloud|card|cheer|all)$/.test(animation.animationName),
				);
				const start = beats
					.map((animation) => Math.round(animation.effect.getTiming().delay))
					.sort((a, b) => a - b);
				return {
					start,
					finish: Math.round(
						Math.max(
							...animations.map(
								(animation) => animation.effect.getComputedTiming().endTime,
							),
						),
					),
				};
			});
			assert.deepEqual(
				[...new Set(score.start)],
				[...new Set(starts)],
				query + " beat starts",
			);
			assert.equal(score.finish, finish, query);
		}
		await open(END + "&ceremony=1", PHONE);
		const phone = await read(
			() =>
				document
					.querySelector(".w-who")
					.getAnimations()
					.find((animation) => animation.animationName === "winner-hop")
					?.effect.getTiming().duration,
		);
		assert.ok(
			phone === 900 ||
				(await read(() =>
					[
						...document.querySelectorAll('.end-seat[data-place="1"] .w-who'),
					].some((figure) =>
						figure
							.getAnimations()
							.some(
								(animation) =>
									animation.animationName === "winner-hop" &&
									animation.effect.getTiming().duration === 900,
							),
					),
				)),
		);
		await page.key(" ");
		assert.equal(
			await page.js("document.querySelector('main').dataset.screen"),
			"end",
		);
		assert.equal(await visible(".end.end-animated"), 0);
		assert.equal(
			await visible('.end-seat[data-place="1"] .end-winner-ring'),
			0,
		);
	});

	it("FM.24 places the winner between tied runners-up on desktop", async () => {
		for (const width of [DESKTOP, PHONE])
			for (const ceremony of ["", "&ceremony=1"]) {
				await open(END + "&game=flash" + ceremony, width);
				if (ceremony) await page.key(" ");
				const seats = await read(endSeats);
				const winner = seats.find((seat) => seat.place === 1);
				const others = seats.filter((seat) => seat.place === 2);
				if (width === DESKTOP) {
					assert.ok(
						others.some((seat) => seat.centre < winner.centre) &&
							others.some((seat) => seat.centre > winner.centre),
						JSON.stringify(seats),
					);
				} else assert.ok(near(winner.centre, 180), JSON.stringify(seats));
				assert.equal(others.length, 3);
				assert.ok(seats.every((seat) => seat.inside));
			}
	});

	it("FM.25 aligns the desktop stumps and the name rows for a shared second", async () => {
		for (const width of [DESKTOP, PHONE])
			for (const query of [END + "&seats=3", END, END + "&seats=2"]) {
				await open(query, width);
				for (const long of [false, true]) {
					if (long)
						await page.js(
							"document.querySelector('.end-seat-name').textContent='AlexandertheForester'",
						);
					const seats = await read(endSeats);
					if (width === DESKTOP) {
						assert.ok(
							seats.every(
								(seat) =>
									near(seat.height, seats[0].height) &&
									near(seat.bottom, seats[0].bottom),
							),
							JSON.stringify(seats),
						);
					}
					assert.ok(seats.every((seat) => seat.inside));
				}
			}
	});

	it("FM.26 begins phone runner-up rows with stumps and retains spoken places", async () => {
		for (const width of WIDTHS)
			for (const query of ENDINGS) {
				await open(query, width);
				const badges = await visible(
					'.end-place:not([data-place="1"]) :is(.end-place-badge,.end-tied-badge)',
				);
				const sharedGroups = await visible(
					".end-place[data-shared-second] .end-seat-list",
				);
				if (width === PHONE)
					assert.equal(
						badges,
						sharedGroups,
						query + " one label for shared second",
					);
				else assert.ok(badges > 0, query + " visible runner-up badges");
				if (width === PHONE)
					assert.ok(
						await read(() =>
							[
								...document.querySelectorAll(
									'.end-place:not([data-place="1"]) .end-seat',
								),
							].every((seat) => {
								const portrait = seat.querySelector(".end-figure");
								return (
									portrait.checkVisibility() &&
									Math.abs(
										portrait.getBoundingClientRect().left -
											seat.getBoundingClientRect().left,
									) < 1 &&
									seat.querySelector(".end-seat-details .vh")?.textContent
										.length
								);
							}),
						),
					);
			}
	});

	it("FM.27 puts static elapsed time after the game name and above the standings", async () => {
		for (const width of WIDTHS)
			for (const query of ENDINGS) {
				await open(query, width);
				const time = await read(() => {
					const clock = document.querySelector(".end-time"),
						name = document.querySelector(".end-game");
					return {
						header:
							clock.closest(".end-heading") === name.closest(".end-heading"),
						order: !!(
							name.compareDocumentPosition(clock) &
							Node.DOCUMENT_POSITION_FOLLOWING
						),
						above:
							clock.getBoundingClientRect().bottom <=
							document.querySelector(".end-places").getBoundingClientRect().top,
						text: clock.textContent,
						animations: clock.getAnimations({ subtree: true }).length,
						seatTimes: [...document.querySelectorAll(".end-seat")].every(
							(seat) =>
								/\bin turns\b/i.test(
									seat.querySelector(".end-seat-time").textContent,
								),
						),
					};
				});
				assert.ok(
					time.header && time.order && time.above,
					JSON.stringify(time),
				);
				assert.match(time.text, /\b\d+:\d\d\b/);
				assert.equal(time.animations, 0);
				assert.ok(time.seatTimes);
			}
		assert.equal(tableClock(3599000), "59:59");
		assert.equal(tableClock(3661000), "1:01:01");
	});

	it("FM.28 frames Collect card icons in cream with a 6 px radius and a 2 px frame drawn over the icon's edges", async () => {
		for (const width of WIDTHS) {
			await open("?game=collect&state=ready", width);
			if (width === DESKTOP)
				await setHandCount(page, { seat: "turn", count: 12 });
			const frames = await read(() =>
				[...document.querySelectorAll(".collect-face .caption .ib")]
					.filter((icon) => icon.checkVisibility())
					.map((icon) => {
						const card = icon.closest(".card");
						const style = getComputedStyle(icon);
						const slot = card.closest(".hand > li");
						const covered = Boolean(
							slot?.matches(":not(:nth-last-child(1 of :not(.gone,.drawn)))"),
						);
						const sizer = document.createElement("span");
						sizer.style.inlineSize = "var(--collect-icon-size)";
						card.append(sizer);
						const iconSize = sizer.getBoundingClientRect().width;
						sizer.remove();
						// the cream frame is drawn over the icon, so the icon's edges always stand behind it whatever the rounding
						const outline = getComputedStyle(icon, "::after");
						const box = icon.getBoundingClientRect(),
							art = icon.querySelector("img,svg").getBoundingClientRect();
						const under = Math.max(
							Math.abs(art.left - box.left),
							Math.abs(art.top - box.top),
							Math.abs(art.right - box.right),
							Math.abs(art.bottom - box.bottom),
						);
						return {
							radius: parseFloat(style.borderRadius),
							surface: outline.borderTopColor,
							padding: parseFloat(outline.borderTopWidth),
							drawnOver:
								outline.position === "absolute" && outline.content !== "none",
							under,
							width: icon.offsetWidth,
							iconSize,
							covered,
						};
					}),
			);
			assert.ok(
				frames.length > 0 && frames.every((frame) => near(frame.radius, 6)),
				JSON.stringify(frames),
			);
			assert.ok(
				frames.some((frame) => !frame.covered),
				"The sample includes an uncovered card",
			);
			assert.ok(
				frames.every(
					(frame) =>
						frame.surface === "rgb(251, 246, 234)" &&
						frame.padding === 2 &&
						frame.drawnOver &&
						frame.under <= 0.5 &&
						near(frame.width, frame.iconSize),
				),
				JSON.stringify(frames),
			);
			await open("?game=collect&state=ready", width);
			assert.ok(
				await read(() =>
					[...document.querySelectorAll(".collect-aim .ib")].every(
						(icon) =>
							getComputedStyle(icon).backgroundColor === "rgba(0, 0, 0, 0)",
					),
				),
			);
		}
	});

	it("FM.29 separates exported verdict facts and keeps their order and sources", async () => {
		const verdicts = [
			[
				"back",
				"Maximum read throughput: 3 to 5 GiBps. EFS Archive support: no",
				"../cloudsoup/storage/amazon-efs/index.html#amazon-efs_2f_bursting_3a_maximum-read-throughput-regional-general-purpose",
				"https://docs.aws.amazon.com/efs/latest/ug/performance.html",
			],
			[
				"explanation",
				"Durability: 99.8% to 99.9% durability. Maximum IOPS per volume: 40 to 200 IOPS. Maximum throughput per volume: 40 to 90 MiB/s. Maximum volume size: 1 TiB. Supports boot volume: yes",
				"../cloudsoup/storage/amazon-ebs/index.html#amazon-ebs_2f_magnetic_3a_durability",
				"https://docs.aws.amazon.com/ebs/latest/userguide/what-is-ebs.html",
			],
		];
		for (const width of WIDTHS)
			for (const [face, explanation, soup, source] of verdicts) {
				await open("?state=wrong&face=" + face, width);
				const verdict = await read(() => {
					const why = document.querySelector("#question-window .why");
					const facts = why.querySelector(".from");
					return {
						explanation: facts.textContent,
						visible: facts.checkVisibility(),
						sources: [...why.querySelectorAll("a")]
							.filter((link) =>
								/^(Cloud Soup|AWS page)$/.test(link.textContent.trim()),
							)
							.map((link) => link.getAttribute("href")),
					};
				});
				assert.equal(verdict.explanation, explanation, width + " " + face);
				assert.equal(verdict.visible, true, width + " " + face);
				assert.deepEqual(verdict.sources, [soup, source], width + " " + face);
			}
	});

	it("FM.30 keeps the question kind off both the selectable Flash face and its question", async () => {
		for (const width of WIDTHS) {
			for (const state of ["question", "shown", "late"]) {
				await open("?game=flash&state=" + state, width);
				assert.equal(
					await visible('#question-window [data-label^="kind."]'),
					0,
					state,
				);
				assert.equal(await visible("#question-heading"), 1);
			}
			await open(FLASH + "&seats=3", width);
			assert.equal(
				await visible('.flash-board .field [data-label^="kind."]'),
				0,
			);
			const face = await read(
				() =>
					document.querySelector(".flash-board button").closest("li").dataset
						.recordId,
			);
			await page.js("document.querySelector('.flash-board button').click()");
			assert.equal(
				await page.js(
					"document.querySelector('#question-window .question-panel').dataset.card",
				),
				face,
			);
		}
	});

	it("FM.32 puts the only gold outline on the active plate and draws every portrait alike", async () => {
		for (const width of WIDTHS)
			for (const query of [
				"?game=collect&state=ready",
				"?game=ladder&state=choose",
				FLASH + "&seats=3",
				"?state=choose",
			]) {
				await open(query, width);
				const verifyRing = async () => {
					const marks = await read(inks);
					assert.deepEqual(
						marks.filter((mark) => mark.width > 0).map((mark) => mark.acting),
						[true],
						query + " " + width,
					);
					const actor = marks.find((mark) => mark.acting);
					const gold = await read(() => {
						const probe = document.createElement("span");
						probe.style.color = "var(--gold)";
						document.querySelector("#table").append(probe);
						const color = getComputedStyle(probe).color;
						probe.remove();
						return color;
					});
					assert.ok(
						near(actor.width, 3) &&
							actor.color === gold &&
							marks.every(
								(mark) =>
									mark.centred && !mark.portraitRing && mark.opacity === "1",
							),
						JSON.stringify(marks),
					);
					return actor.seat;
				};
				const first = await verifyRing();
				let next = first;
				for (
					let press = 0;
					press < NEXT_TURN_PRESSES && next === first;
					press++
				) {
					assert.ok(
						await pressNext(page, { settled: true }),
						query + " has a move to the next seat",
					);
					next = await read(
						() =>
							document.querySelector('.seat[aria-current="true"]')?.dataset.p,
					);
				}
				assert.ok(next && next !== first, query + " passes the turn");
				assert.equal(await verifyRing(), next);
			}
	});

	it("FM.33 leaves the Ladder stock uncaptioned and Last card discard empty", async () => {
		for (const width of WIDTHS) {
			await open("?game=ladder&state=choose", width);
			assert.equal(await visible(".heap .lbl"), 0);
			assert.equal(await visible(".deck .stack"), 1);
			await open("?state=choose", width);
			assert.equal(await visible(".pile-stack .card, .pile-stack .under"), 0);
		}
	});

	it("FM.34 uses drawn Set A signs on effect corners and rule specimens", async () => {
		for (const width of WIDTHS) {
			await open("?state=reverse", width);
			const sign = await read(() =>
				document
					.querySelector('.last-card-face[data-kind="ace"] .effect-corner use')
					?.getAttribute("href"),
			);
			assert.equal(sign, "#effect-reverse");
			await openRules("last-card", width);
			const marks = await read(() => [
				...new Map(
					[...document.querySelectorAll(".game-cards .card [data-effect]")].map(
						(mark) => [
							mark.dataset.effect,
							[
								mark.dataset.effect,
								mark.querySelector("use")?.getAttribute("href") ??
									mark.textContent,
							],
						],
					),
				).values(),
			]);
			assert.deepEqual(marks, [
				["jack", "#effect-skip"],
				["queen", "−1"],
				["king", "+2"],
				["ace", "#effect-reverse"],
			]);
			const joker = await read(() => {
				const card = document.querySelector(
					'.game-cards .card[data-kind="joker"]',
				);
				return {
					stars: card.querySelector(".corner").textContent.trim(),
					effects: card.querySelectorAll("[data-effect], .corner .sign").length,
					art: card.querySelector(".field .art use").getAttribute("href"),
				};
			});
			assert.deepEqual(joker, { stars: "★", effects: 0, art: "#gi-moth" });
			await open("?state=reverse&seats=2", width);
			assert.equal(
				await read(() =>
					document
						.querySelector(".pile .effect-sign use")
						?.getAttribute("href"),
				),
				"#effect-again",
			);
		}
	});

	it("FM.35 gives the painted ladybird six legs and two feelers", async () => {
		for (const width of WIDTHS) {
			await open("?state=played", width);
			const limbs = await read(() =>
				["legs", "feelers"].map(
					(part) =>
						document.querySelectorAll(
							'#gi-ladybird [data-part="' + part + '"] path',
						).length,
				),
			);
			assert.deepEqual(limbs, [6, 2]);
			if (width === PHONE) {
				assert.ok(await pressNext(page), "Advance the opening question");
				await page.js(`(() => {
          const seat=[...document.querySelectorAll('.seat:not([hidden])')].find(el=>el.querySelector('.art[data-art="ladybird"]'));
          const toggle=seat?.querySelector('.hand-toggle');
          if (toggle?.checkVisibility() && toggle.getAttribute('aria-expanded')==='false') toggle.click();
        })()`);
			}
			assert.equal(
				await visible('.last-card-face .art[data-art="ladybird"]'),
				1,
			);
		}
	});

	it("FM.36 names and opens the warning at 30 seconds in each game", async () => {
		for (const width of WIDTHS)
			for (const game of ["collect", "ladder", "flash", "last-card"]) {
				const query =
					(game === "last-card" ? "?" : "?game=" + game + "&") +
					"state=signal30";
				await open(query, width);
				assert.equal(
					await read(() =>
						document
							.querySelector("#question-window .t-word")
							?.textContent.trim(),
					),
					"30 s left",
					query,
				);
			}
	});

	it("FM.37 fits the entire desktop Management word inside the Flash band", async () => {
		for (const width of [DESKTOP, PHONE]) {
			await open(FLASH + "&seats=3", width);
			const sizing = await read(() => {
				const text = [
					...document.querySelectorAll(".flash-board .caption-text"),
				].find((label) => label.textContent.trim() === "Management");
				const range = document.createRange(),
					band = text.closest(".caption"),
					card = band.closest(".card");
				range.selectNodeContents(text);
				return {
					width: card.offsetWidth,
					band: band.offsetWidth,
					content: text.getBoundingClientRect().width,
					ink: range.getBoundingClientRect().width,
				};
			});
			assert.ok(
				sizing.ink <= sizing.content + 0.1 && sizing.band === sizing.width,
				JSON.stringify(sizing),
			);
			if (width === DESKTOP)
				assert.ok(near(sizing.width, (await modelledLargeBoard()).cardWidth));
		}
	});
});
