// The owners’ Forest cases observed in the two published layouts.
import { initializePageInputs } from "../../src/cloudforest/pages/page-inputs.mjs";
import { resolveSourceUrl } from "../lib/roots.mjs";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { runInNewContext } from "node:vm";
import { pixelsAt } from "../lib/pixels.mjs";
import { openPage } from "../../scripts/look/page.mjs";
import { openTable, setHandCount } from "./table-page.mjs";
import { TABLE_LAYOUT } from "../../src/cloudforest/pages/page-settings.mjs";

initializePageInputs();

const games = ["last-card", "ladder", "collect", "flash"];
const ready = ["choose", "choose", "ready", "pick"];
const question = ["played", "question", "question", "question"];
const verdict = ["special-miss", "up", "wrong", "late"];
const address = (game, state) => `?game=${game}&state=${state}`;
const table = "?state=choose";
const WINDOW_PAINT_TIME = 900;
let page;

function read(measure, ...args) {
	return page.js(`(${measure})(...${JSON.stringify(args)})`);
}

function remark(id, title, query, check) {
	for (const width of [360, 1440])
		it(`${id} ${title} at ${width}`, async () => {
			await openTable(page, query, width);
			await page.settle();
			const frames = process.env.FOREST_REMARK_FRAMES;
			if (frames)
				writeFileSync(join(frames, `${id}-${width}.png`), await page.frame());
			await check(width);
			assert.deepEqual(page.errors(), []);
		});
}

function owlAndSpeech() {
	const owl = document.querySelector(".c-owl");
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
}

function portraitLights() {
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
}

function clockAnimations() {
	return [...document.querySelectorAll("time,.t-fig")]
		.flatMap((clock) => clock.getAnimations({ subtree: true }))
		.filter((animation) => /colon/.test(animation.animationName ?? "")).length;
}

function dragCoordinates() {
	const box = document
		.querySelector(".seat.is-turn .hand")
		.getBoundingClientRect();
	return [
		Math.round(box.right - 18),
		Math.round(box.left + 18),
		Math.round(box.top + box.height / 2),
	];
}

function windowPaintSample(windowSelector) {
	const table = document.querySelector("#table");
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
		const state = table.dataset[field];
		delete table.dataset[field];
		void sheet.offsetWidth;
		table.dataset[field] = state;
	}
	const { left, right, top, bottom } = sheet.getBoundingClientRect();
	const tableBox = table.getBoundingClientRect();
	// Hold a round announcement over the window as it can be during a quick press.
	table.classList.add("m-round");
	table.style.setProperty("--rx", `${(left + right) / 2 - tableBox.left}px`);
	table.style.setProperty("--ry", `${(top + bottom) / 2 - tableBox.top}px`);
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
}

describe("Forest owners’ remarks", () => {
	before(async () => {
		page = await openPage(process.env.FOREST_BROWSER_PORT);
	});
	after(async () => {
		await page?.close();
	});

	remark(
		"RM.02",
		"FW.01 gives every suit its sign in the joker\u2019s corner and keeps its name accessible",
		"?state=suit",
		async (width) => {
			for (const [index, suit] of [
				"mushroom",
				"cone",
				"leaf",
				"acorn",
			].entries()) {
				if (index) await openTable(page, "?state=suit", width);
				const namingSeat = await read(
					() => document.querySelector(".seat.is-turn").dataset.p,
				);
				await read(
					(suit) =>
						document.querySelector('.suits [data-suit="' + suit + '"]').click(),
					suit,
				);
				await page.settle();
				const badge = await read(() => {
					const card = document.querySelector(".pile-stack .top-card .card");
					const sign = card.querySelector(".corner .sign");
					const label = card.closest(".pile").getAttribute("aria-label");
					const face = card.getBoundingClientRect(),
						box = sign.getBoundingClientRect();
					return {
						kind: card.dataset.kind,
						named: sign.dataset.suit,
						size: [box.width, box.height],
						inside:
							box.top >= face.top &&
							box.left >= face.left &&
							box.right <= face.left + face.width / 2,
						visible: sign.checkVisibility({ visibilityProperty: true }),
						marks: document.querySelectorAll(".follow-mark").length,
						label,
					};
				});
				assert.equal(badge.kind, "joker", suit);
				assert.equal(badge.named, suit);
				assert.ok(badge.size[0] > 0 && badge.size[0] === badge.size[1], suit);
				assert.equal(badge.visible && badge.inside, true, suit);
				assert.equal(
					badge.marks,
					0,
					"no second mark beside the joker\u2019s corner",
				);
				assert.ok(badge.label.toLowerCase().endsWith(suit), badge.label);
				const hand = await read(() => {
					const seat = document.querySelector(".seat.is-turn");
					return {
						seat: seat.dataset.p,
						cards: [...seat.querySelectorAll(".hand li[data-card]")].map(
							(row) => {
								const face = row.querySelector(".card");
								return {
									suit: face.dataset.suit,
									enabled: !row.querySelector("button").disabled,
								};
							},
						),
					};
				});
				assert.notEqual(hand.seat, namingSeat);
				assert.ok(hand.cards.length > 0);
				for (const card of hand.cards)
					assert.equal(
						card.enabled,
						card.suit === suit || card.suit === "joker",
						suit,
					);
			}
		},
	);
	remark("FW.02", "keeps the speech beside its owl", table, async (width) => {
		assert.equal(await read(owlAndSpeech), true);
		for (const [index, game] of games.slice(1).entries()) {
			await openTable(page, address(game, ready[index + 1]), width);
			assert.equal(await read(owlAndSpeech), true, game);
		}
	});
	remark(
		"FW.03",
		"scrolls long hands from the start of their lane, keeping the acting hand larger",
		table,
		async (width) => {
			if (width === 1440) {
				for (const seat of ["1", "2", "3", "4"])
					await setHandCount(page, { seat, count: 12 });
				await page.settle();
				const hands = await read(() =>
					[...document.querySelectorAll(".seat .hand")].map((hand) => {
						const box = hand.getBoundingClientRect();
						return {
							scrolls: hand.hasAttribute("data-hand-scroll"),
							turn: hand.closest(".seat").classList.contains("is-turn"),
							face: parseFloat(
								getComputedStyle(hand.querySelector("li .card")).width,
							),
							startsInLane:
								hand.firstElementChild.getBoundingClientRect().left >=
								box.left - 1,
						};
					}),
				);
				assert.equal(hands.length, 4);
				assert.ok(
					hands.every((hand) => hand.scrolls),
					"a hand of twelve scrolls at every seat: " + JSON.stringify(hands),
				);
				const acting = hands.filter((hand) => hand.turn),
					waiting = hands.filter((hand) => !hand.turn);
				assert.equal(acting.length, 1);
				assert.equal(
					new Set(waiting.map((hand) => hand.face)).size,
					1,
					"one waiting card size: " + JSON.stringify(hands),
				);
				assert.ok(
					Math.abs(
						acting[0].face - waiting[0].face * TABLE_LAYOUT.turnCardShare,
					) <= 0.5,
					JSON.stringify(hands),
				);
				assert.ok(hands.every((hand) => hand.startsInLane));
			} else
				assert.equal(
					await read(() =>
						document.querySelector(".seat.is-turn .hand").checkVisibility(),
					),
					true,
				);
		},
	);
	remark(
		"FW.04",
		"swipes and drags only an overflowing hand",
		table,
		async (width) => {
			const state = () =>
				read(() => {
					const hand = document.querySelector(".seat.is-turn .hand");
					return {
						scroll: hand.scrollLeft,
						rail: hand.hasAttribute("data-hand-scroll"),
						width: hand.scrollWidth,
						client: hand.clientWidth,
					};
				});
			assert.equal((await state()).rail, false);
			if (width === 1440) return;
			await setHandCount(page, { seat: "turn", count: 12 });
			assert.equal((await state()).rail, true);
			const [start, end, y] = await read(dragCoordinates);
			await page.send("Emulation.setTouchEmulationEnabled", { enabled: false });
			await page.send("Input.dispatchMouseEvent", {
				type: "mousePressed",
				x: start,
				y,
				button: "left",
				buttons: 1,
				clickCount: 1,
			});
			const pressedAt = (await state()).scroll;
			await page.send("Input.dispatchMouseEvent", {
				type: "mouseMoved",
				x: end,
				y,
				button: "left",
				buttons: 1,
			});
			const draggedTo = (await state()).scroll;
			await page.send("Input.dispatchMouseEvent", {
				type: "mouseReleased",
				x: end,
				y,
				button: "left",
				buttons: 0,
				clickCount: 1,
			});
			assert.ok(draggedTo > pressedAt, "mouse drag moves the rail");
			await read(() => {
				document.querySelector(".seat.is-turn .hand").scrollLeft = 0;
			});
			await page.send("Emulation.setTouchEmulationEnabled", {
				enabled: true,
				maxTouchPoints: 1,
			});
			try {
				await page.send("Input.dispatchTouchEvent", {
					type: "touchStart",
					touchPoints: [{ x: start, y }],
				});
				await page.send("Input.dispatchTouchEvent", {
					type: "touchMove",
					touchPoints: [{ x: Math.round((start + end) / 2), y }],
				});
				await page.send("Input.dispatchTouchEvent", {
					type: "touchMove",
					touchPoints: [{ x: end, y }],
				});
				await page.send("Input.dispatchTouchEvent", {
					type: "touchEnd",
					touchPoints: [],
				});
				assert.ok((await state()).scroll > 0, "touch swipe moves the rail");
			} finally {
				await page.send("Emulation.setTouchEmulationEnabled", {
					enabled: false,
				});
			}
		},
	);
	remark(
		"FW.05",
		"keeps the cloud drawing proportional and casts a shadow",
		table,
		async () => {
			const drawings = await read(() => {
				const dropsShadow = (cloud) =>
					getComputedStyle(cloud).filter.startsWith("drop-shadow(");
				return {
					separate: [...document.querySelectorAll(".hog-cloud,.grove")].map(
						(cloud) => ({
							name: cloud.getAttribute("class"),
							proportional:
								cloud.getAttribute("preserveAspectRatio") !== "none",
							shadow: dropsShadow(cloud),
						}),
					),
					moss: [...document.querySelectorAll(".moss use")].map((cloud) => {
						const drawing = cloud.getBBox(),
							rendered = cloud.getBoundingClientRect();
						const scaleX = rendered.width / drawing.width,
							scaleY = rendered.height / drawing.height;
						return {
							x: cloud.transform.baseVal.getItem(0).matrix.e,
							scaleX,
							scaleY,
							shadow: dropsShadow(cloud),
						};
					}),
				};
			});
			assert.ok(
				drawings.separate.length &&
					drawings.separate.every(
						(cloud) => cloud.proportional && cloud.shadow,
					),
				JSON.stringify(drawings.separate),
			);
			assert.ok(
				drawings.moss.length &&
					drawings.moss.every(
						(cloud) =>
							Math.abs(cloud.scaleX / cloud.scaleY - 1) < 0.02 && cloud.shadow,
					),
				JSON.stringify(drawings.moss),
			);
		},
	);
	remark(
		"FW.06",
		"lights the active plate in yellow and keeps portraits alike",
		table,
		async (width) => {
			assert.ok((await read(portraitLights)).every(Boolean));
			for (const [index, game] of games.slice(1).entries()) {
				await openTable(page, address(game, ready[index + 1]), width);
				assert.ok((await read(portraitLights)).every(Boolean), game);
			}
		},
	);
	remark(
		"FW.07",
		"gives the game choices the window’s shadow",
		"?step=2",
		async (width) => {
			const shadow = await read(() => {
				const sample = document.createElement("span");
				sample.style.boxShadow = "var(--window-shadow-on-veil)";
				document.body.append(sample);
				const value = getComputedStyle(sample).boxShadow;
				sample.remove();
				return value;
			});
			await openTable(page, "?step=1", width);
			assert.deepEqual(
				await read(() => [
					...new Set(
						[...document.querySelectorAll(".games .game")].map(
							(game) => getComputedStyle(game).boxShadow,
						),
					),
				]),
				[shadow],
			);
		},
	);
	remark("FW.08", "keeps colons steady", table, async (width) => {
		assert.equal(await read(clockAnimations), 0);
		for (const query of ["?state=paused", "?state=signal30", "?screen=end"]) {
			await openTable(page, query, width);
			assert.equal(await read(clockAnimations), 0, query);
		}
	});
	remark(
		"FW.09",
		"shows the elapsed clock and counts decks in Last card, Ladder and Collect",
		table,
		async (width) => {
			assert.equal(
				await read(
					() => document.querySelector(".title .game-elapsed").textContent,
				),
				"00:00:00",
			);
			assert.ok(
				await read(
					() =>
						parseFloat(
							getComputedStyle(document.querySelector(".title .game-elapsed"))
								.fontSize,
						) >
						parseFloat(
							getComputedStyle(document.querySelector(".title .clock"))
								.fontSize,
						),
				),
			);
			const decks = () =>
				read(() => {
					const reading = document.querySelector(".title .decks-left");
					const clock = document
						.querySelector(".title .game-clock")
						.getBoundingClientRect();
					return {
						visible: reading.checkVisibility(),
						count: reading.querySelector(".decks-count").textContent.trim(),
						below: reading.getBoundingClientRect().top >= clock.bottom,
					};
				});
			assert.deepEqual(await decks(), {
				visible: true,
				count: "2 of 2",
				below: true,
			});
			await openTable(page, "?game=ladder&state=choose", width);
			assert.deepEqual(await decks(), {
				visible: true,
				count: "2 of 2",
				below: true,
			});
			await openTable(page, "?game=collect&state=ready", width);
			assert.deepEqual(await decks(), {
				visible: true,
				count: "2 of 2",
				below: true,
			});
			await openTable(page, "?game=flash&state=pick", width);
			assert.equal((await decks()).visible, false);
			const title = { textContent: "" },
				pause = { textContent: "" };
			const source = readFileSync(
				resolveSourceUrl(
					"src/cloudforest/features/table/managers/clock-display.mjs",
				),
				"utf8",
			);
			const paint = runInNewContext(source + "\npaintTableClock", {
				DATA: { shared: { timer: { signals: [], lastTicks: [] } } },
				CLOCK_MINUTE: 60,
				MS_PER_S: 1000,
				table: {},
				$: (selector) => (selector.startsWith(".title") ? title : pause),
			});
			for (const [activeMs, label, dateTime] of [
				[1859999, "00:30:59", "PT0H30M59S"],
				[1860000, "00:31:00", "PT0H31M0S"],
				[1919999, "00:31:59", "PT0H31M59S"],
				[3600000, "01:00:00", "PT1H0M0S"],
				[360000000, "100:00:00", "PT100H0M0S"],
			]) {
				paint({ activeMs });
				assert.deepEqual(
					[title.textContent, title.dateTime],
					[label, dateTime],
				);
				assert.deepEqual(
					[pause.textContent, pause.dateTime],
					[label, dateTime],
				);
			}
			assert.equal(await read(clockAnimations), 0);
		},
	);
	remark(
		"FW.10",
		"puts the three named actions in one row on the paused table",
		"?state=paused",
		async () => {
			const info = await read(() => {
				const actions = [...document.querySelectorAll(".pause-actions > *")];
				const boxes = actions.map((action) => action.getBoundingClientRect());
				return {
					labels: actions.map((action) => action.textContent.trim()),
					rows: new Set(boxes.map((box) => box.top)).size,
					inside: boxes.every(
						(box) =>
							box.left >= 0 &&
							box.right <= innerWidth &&
							box.bottom <= innerHeight,
					),
					focused: document.activeElement.id,
				};
			});
			assert.deepEqual(info, {
				labels: ["End game", "Rules", "Play on"],
				rows: 1,
				inside: true,
				focused: "cover-h",
			});
		},
	);
	remark(
		"FW.11",
		"places Ladder speech by the owl and replays its eight-second fade",
		"?game=ladder&state=choose",
		async (_width) => {
			const timing = () =>
				read(() => {
					const speech = document.querySelector(".table-speech");
					const owl = document.querySelector(".c-owl").getBoundingClientRect();
					const bubble = speech.getBoundingClientRect();
					const animation = speech
						.getAnimations()
						.find(
							(animation) =>
								animation.effect.getComputedTiming().endTime === 8000,
						);
					return {
						above:
							bubble.bottom <= owl.top &&
							bubble.right > owl.left &&
							bubble.left < owl.right,
						beside:
							bubble.right <= owl.left &&
							bubble.top < owl.bottom &&
							bubble.bottom > owl.top,
						timed: !!animation,
					};
				});
			const expected = { above: false, beside: true, timed: true };
			assert.deepEqual(await timing(), expected);
			await read(() => {
				document
					.querySelector(".table-speech")
					.getAnimations()
					.forEach((animation) => {
						animation.finish();
					});
			});
			assert.equal(
				await read(
					() =>
						getComputedStyle(document.querySelector(".table-speech")).opacity,
				),
				"0",
			);
			const target = await read(() => {
				const owl = document.querySelector(".c-owl"),
					box = owl.getBoundingClientRect();
				return owl.contains(
					document.elementFromPoint(
						box.x + box.width / 2,
						box.y + box.height / 2,
					),
				);
			});
			assert.equal(target, true);
			await page.press("document.querySelector('.c-owl')");
			assert.deepEqual(await timing(), expected);
		},
	);
	remark(
		"FW.12",
		"uses one question window form without a coloured strip",
		"?game=ladder&state=question",
		async (width) => {
			const heading = () =>
				read(
					() =>
						document
							.querySelector("#question-window .question-band .band")
							?.checkVisibility() ?? false,
				);
			assert.equal(await heading(), false);
			for (const [index, game] of games.entries()) {
				await openTable(page, address(game, question[index]), width);
				assert.equal(await heading(), false, game);
			}
		},
	);
	remark(
		"FW.13",
		"gives the answer and explanation the verdict space",
		"?game=ladder&state=up",
		async (width) => {
			const form = () =>
				read(() => {
					const panel = document.querySelector(".question-content");
					const ask = panel.querySelector(".ask"),
						answer = panel.querySelector(".ans b"),
						why = panel.querySelector(".why");
					const style = getComputedStyle(ask),
						said = panel.querySelector(".said");
					// the question stands on a ground of its own
					// the answer keeps the question's size in a heavier weight: the fonts the window used before (OW.11)
					const shown = getComputedStyle(answer ?? ask);
					return (
						!!answer &&
						parseFloat(shown.fontSize) >= parseFloat(style.fontSize) &&
						Number(shown.fontWeight) > Number(style.fontWeight) &&
						style.backgroundColor !== "rgba(0, 0, 0, 0)" &&
						(!said || getComputedStyle(said).whiteSpace === "nowrap") &&
						!/\btakes \d+ cards?\b/i.test(panel.textContent) &&
						why &&
						getComputedStyle(why).rowGap ===
							getComputedStyle(why.querySelector(".source-links")).columnGap &&
						!document.querySelector('.question-band [data-label^="kind."]')
					);
				});
			assert.equal(await form(), true);
			for (const [index, game] of games.entries()) {
				await openTable(page, address(game, verdict[index]), width);
				assert.equal(await form(), true, game);
			}
		},
	);
	remark(
		"FW.14",
		"labels the spoken and selected actions",
		"?state=played&answers=aloud",
		async (width) => {
			assert.equal(
				await read(() =>
					document.querySelector(".show-ans")?.textContent.trim(),
				),
				"Say",
			);
			await openTable(page, "?state=picked", width);
			assert.equal(
				await read(() =>
					document.querySelector(".confirm")?.textContent.trim(),
				),
				"Choose",
			);
		},
	);
	remark(
		"FW.15",
		"limits names before they reach a plate or podium",
		"?step=2",
		async () => {
			assert.equal(
				await read(() => {
					const field = document.querySelector(".players .name-in");
					return field.maxLength > 0 && field.maxLength <= 14;
				}),
				true,
			);
		},
	);
	remark("FW.16", "keeps setup paging on its buttons", "?step=2", async () => {
		await page.key("ArrowRight");
		await read(() => {
			const dialog = document.querySelector("#set");
			for (const [type, x] of [
				["touchstart", 300],
				["touchend", 30],
			]) {
				dialog.dispatchEvent(
					new TouchEvent(type, {
						bubbles: true,
						changedTouches: [
							new Touch({
								identifier: 1,
								target: dialog,
								clientX: x,
								clientY: 100,
							}),
						],
					}),
				);
			}
		});
		assert.equal(
			await read(() => document.querySelector("#set").dataset.page),
			"1",
		);
		await read(() => document.querySelector("#set .set-next").click());
		assert.equal(
			await read(() => document.querySelector("#set").dataset.page),
			"2",
		);
	});
	remark(
		"FW.17",
		"offers a short pool of mild programming names",
		"?step=2",
		async () => {
			const names = await read(() =>
				document.querySelector("#set").dataset.names.split("|"),
			);
			assert.ok(
				names.length >= 20 &&
					names.length <= 30 &&
					names.every(
						(name) =>
							name.split(/\s+/).length <= 2 &&
							!/^(?:Dead\b|Yak Shave$|Null$)/i.test(name),
					),
			);
			for (const name of ["Closure", "Event Loop", "Kafka", "Undefined"])
				assert.ok(names.includes(name), name);
		},
	);
	remark(
		"FW.18",
		"centres the podium as one group",
		"?screen=end&seats=2",
		async (width) => {
			for (const [count, query] of [
				[2, "?screen=end&seats=2"],
				[3, "?screen=end&seats=3"],
				[4, "?screen=end"],
			]) {
				if (count !== 2) {
					await openTable(page, query, width);
					await page.settle();
				}
				const layout = await read(() => {
					const boxes = [
						...document.querySelectorAll(".end-places .end-seat"),
					].map((seat) => seat.getBoundingClientRect());
					const left = Math.min(...boxes.map((box) => box.left));
					const right = Math.max(...boxes.map((box) => box.right));
					return {
						count: boxes.length,
						centre: (left + right) / 2,
						pageCentre: document.documentElement.clientWidth / 2,
						listedBelow: boxes.slice(1).every((box) => box.top > boxes[0].top),
					};
				});
				assert.equal(layout.count, count, query);
				assert.ok(
					Math.abs(layout.centre - layout.pageCentre) <= 1,
					query + " " + JSON.stringify(layout),
				);
				if (width === 360)
					assert.ok(
						layout.listedBelow,
						query + " lists the other seats below the winner",
					);
			}
		},
	);
	remark(
		"FW.20",
		"shows every collection list in its plate slot",
		"?game=collect&state=ready",
		async (width) => {
			const slots = await read(() =>
				[...document.querySelectorAll(".seat:not([hidden]) .plate")].map(
					(plate) => {
						const list = plate.querySelector(".collect-aim"),
							p = plate.getBoundingClientRect(),
							r = list.getBoundingClientRect();
						return {
							offset: r.top - p.bottom,
							centre: r.left + r.width / 2 - p.left - p.width / 2,
							inside: r.left >= p.left && r.right <= p.right,
							visible: list.checkVisibility() && r.height > 0,
						};
					},
				),
			);
			assert.ok(slots.length && slots.every((s) => s.visible));
			for (const slot of slots) {
				if (width === 1440) {
					assert.ok(Math.abs(slot.offset - 4) <= 1);
					assert.ok(Math.abs(slot.centre) <= 1);
				} else assert.ok(slot.inside);
			}
		},
	);
	remark(
		"FW.21",
		"shows one moss cloud to the left and one, the front one, to the right",
		table,
		async () => {
			const counts = await read(() => {
				const stump = document.querySelector(".stump");
				const clouds = [...stump.querySelectorAll(".moss use")].filter(
					(cloud) => cloud.checkVisibility(),
				);
				const left = clouds.filter(
					(cloud) =>
						cloud.transform.baseVal.getItem(0).matrix.e <
						stump.viewBox.baseVal.width / 2,
				).length;
				return [left, clouds.length - left];
			});
			assert.deepEqual(counts, [1, 1]);
		},
	);
	remark(
		"FN.07 FW.22",
		"paints each window above the table and full hands",
		"?state=paused",
		async (width) => {
			const windows = [
				["?state=paused", "#cover"],
				["?state=played", "#question-window"],
				["?state=right", "#question-window"],
				["?state=suit", ".name-suit"],
			];
			for (const [query, selector] of windows) {
				await openTable(page, query, width);
				for (const seat of ["1", "2", "3", "4"])
					await setHandCount(page, { seat, count: 12 });
				await read(() =>
					document.querySelectorAll(".seat").forEach((seat) => {
						seat.setAttribute("data-hand-open", "");
					}),
				);
				await page.settle();
				await page.hold(0);
				const frames = process.env.FULL_TABLE_WINDOW_FRAMES;
				if (frames && selector === "#cover") {
					mkdirSync(frames, { recursive: true });
					writeFileSync(
						join(frames, `FN.07-${selector.slice(1)}-${width}.png`),
						await page.frame(),
					);
				}
				const { points, counts } = await read(windowPaintSample, selector);
				const plant = process.env.FULL_TABLE_WINDOW_FAULT;
				if (plant === selector)
					await read((windowSelector) => {
						const window = document.querySelector(windowSelector);
						if (windowSelector === "#cover") window.style.zIndex = "0";
						else window.style.background = "transparent";
					}, selector);
				await page.hold(WINDOW_PAINT_TIME);
				const above = pixelsAt(await page.frame(), points);
				await read((windowSelector) => {
					const sheet = document.querySelector(windowSelector);
					for (const part of document.querySelector("#table").children) {
						// A question or suit stays below the live Pause, Rules and End game controls.
						if (
							part.contains(sheet) ||
							(windowSelector !== "#cover" && part.classList.contains("tools"))
						)
							continue;
						part.style.opacity = "0";
					}
				}, selector);
				const isolated = pixelsAt(await page.frame(), points);
				const changed = above.filter((pixel, index) =>
					pixel.some((channel, i) => channel !== isolated[index][i]),
				).length;
				assert.equal(
					changed,
					0,
					query + " " + selector + " must paint above the full hands",
				);
				assert.deepEqual(counts, [12, 12, 12, 12], query + " " + selector);
				assert.ok(points.length, query + " " + selector);
			}
		},
	);
	remark(
		"FW.25",
		"opens End the game? with no focus ring on its first action unless the keyboard opened it",
		table,
		async () => {
			// a script's press, as Back or the bar's link opens the window, with no key used
			await read(() => document.getElementById("over").click());
			await page.js("new Promise(resolve=>setTimeout(resolve,400))");
			const ring = await read(() => {
				const focused = document.activeElement;
				const style = getComputedStyle(focused);
				return {
					inWindow: Boolean(focused.closest("dialog[open]")),
					ring:
						style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0,
				};
			});
			assert.deepEqual(ring, { inWindow: true, ring: false });
		},
	);
	remark(
		"FW.26",
		"keeps the table's Play on as green as the other tools while the game is held",
		"?state=paused",
		async () => {
			const faces = await read(() => {
				const face = (id) =>
					getComputedStyle(
						document.getElementById(id).querySelector(":scope > span"),
					).backgroundColor;
				return {
					play: face("pause"),
					rules: face("rules-open") ?? face("over"),
					over: face("over"),
				};
			});
			assert.equal(faces.play, faces.over, JSON.stringify(faces));
		},
	);
	remark(
		"FW.24",
		"frames every owl bubble in the gold of the turn, at the table and on the pause, before and after a press",
		"?state=paused",
		async () => {
			const edge = () =>
				read(() => {
					const bubble = document.querySelector(".pause-bubble"),
						probe = document.createElement("span");
					probe.style.color = "var(--gold)";
					document.body.append(probe);
					const gold = getComputedStyle(probe).color;
					probe.remove();
					const style = getComputedStyle(bubble);
					return {
						text: bubble.textContent.trim() !== "",
						gold: style.outlineColor === gold,
						width: parseFloat(style.outlineWidth),
					};
				});
			const shown = await edge();
			assert.ok(
				!shown.text || (shown.gold && shown.width > 0),
				"the bubble shown with the pause has the gold edge " +
					JSON.stringify(shown),
			);
			await read(() => document.querySelector(".pause-owl").click());
			const pressed = await edge();
			assert.ok(
				pressed.text && pressed.gold && pressed.width > 0,
				"the bubble of a pressed owl has the gold edge " +
					JSON.stringify(pressed),
			);
		},
	);
	remark(
		"FW.23",
		"lets the pause owl look for three seconds when pressed",
		"?state=paused",
		async () => {
			const delay = await read(() => {
				const timeout = window.setTimeout;
				let wakeDelay;
				window.setTimeout = (callback, delay, ...args) => {
					wakeDelay = delay;
					return timeout(callback, delay, ...args);
				};
				try {
					document.querySelector(".pause-owl").click();
				} finally {
					window.setTimeout = timeout;
				}
				return wakeDelay;
			});
			assert.equal(delay, 3000);
			assert.equal(
				await read(() => document.querySelector(".pause-art").dataset.owlMood),
				"wake",
			);
			await page.js("new Promise(resolve=>setTimeout(resolve,3000))");
			assert.equal(
				await read(() =>
					document.querySelector(".pause-art").hasAttribute("data-owl-mood"),
				),
				false,
			);
		},
	);
});
