import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pixelsAt } from "../../../../scripts/shared/testing/pixels.mjs";
import { openTable, setHandCount } from "../support/table-page.mjs";

const registerPlayerNameCases = ({
	registerCase,
	read,
	liveBindings,
	caseWhitespacePattern,
	caseDeadYakShaveNullPattern,
}) => {
	registerCase({
		id: "bounded-player-names",
		title: "limits names before they reach a plate or podium",
		query: "?screen=setup&step=players&game=last-card",
		check: async () => {
			assert.equal(
				await read(() => {
					const field = document.querySelector(".players .name-in");
					return field.maxLength > 0 && field.maxLength <= 14;
				}),
				true,
			);
		},
	});
	registerCase({
		id: "setup-paging-buttons",
		title: "keeps setup paging on its buttons",
		query: "?screen=setup&step=players&game=last-card",
		check: async () => {
			await liveBindings.page.key("ArrowRight");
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
		},
	});
	registerCase({
		id: "programming-name-pool",
		title: "offers a short pool of mild programming names",
		query: "?screen=setup&step=players&game=last-card",
		check: async () => {
			const names = await read(() =>
				document.querySelector("#set").dataset.names.split("|"),
			);
			assert.ok(
				names.length >= 20 &&
					names.length <= 30 &&
					names.every(
						(name) =>
							name.split(caseWhitespacePattern).length <= 2 &&
							!caseDeadYakShaveNullPattern.test(name),
					),
			);
			for (const name of ["Closure", "Event Loop", "Kafka", "Undefined"])
				assert.ok(names.includes(name), name);
		},
	});
};

const registerPodiumPlateAndCloudCases = ({
	registerCase,
	liveBindings,
	read,
	table,
}) => {
	registerCase({
		id: "centred-podium",
		title: "centres the podium as one group",
		query: "?screen=end&game=last-card&seats=2",
		check: async (width) => {
			for (const [count, query] of [
				[2, "?screen=end&game=last-card&seats=2"],
				[3, "?screen=end&game=last-card&seats=3"],
				[4, "?screen=end&game=last-card"],
			]) {
				if (count !== 2) {
					await openTable({ page: liveBindings.page, query, width });
					await liveBindings.page.settle();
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
					`${query} ${JSON.stringify(layout)}`,
				);
				if (width === 360)
					assert.ok(
						layout.listedBelow,
						`${query} lists the other seats below the winner`,
					);
			}
		},
	});
	registerCase({
		id: "collection-list-plate",
		title: "shows every collection list in its plate slot",
		query: "?screen=table&game=collect&state=your-turn",
		check: async (width) => {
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
	});
	registerCase({
		id: "moss-cloud-order",
		title:
			"shows one moss cloud to the left and one, the front one, to the right",
		query: table,
		check: async () => {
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
	});
};

const registerWindowStackAndFocusCases = ({
	registerCase,
	liveBindings,
	read,
	windowPaintSample,
	caseWindowPaintTime,
	table,
}) => {
	registerCase({
		id: "windows-above-hands",
		title: "paints each window above the table and full hands",
		query: "?screen=table&game=last-card&state=question&pause=pressed",
		check: async (width) => {
			const windows = [
				["?screen=table&game=last-card&state=question&pause=pressed", "#cover"],
				["?screen=table&game=last-card&state=question", "#question-window"],
				["?screen=table&game=last-card&state=right", "#question-window"],
				["?screen=table&game=last-card&state=suit-choice", ".name-suit"],
			];
			for (const [query, selector] of windows) {
				await openTable({ page: liveBindings.page, query, width });
				for (const seat of ["1", "2", "3", "4"])
					await setHandCount(liveBindings.page, { seat, count: 12 });
				await read(() => {
					for (const seat of document.querySelectorAll(".seat")) {
						seat.setAttribute("data-hand-open", "");
					}
				});
				await liveBindings.page.settle();
				await liveBindings.page.hold(0);
				const frames = process.env.FULL_TABLE_WINDOW_FRAMES;
				if (frames && selector === "#cover") {
					mkdirSync(frames, { recursive: true });
					writeFileSync(
						join(
							frames,
							`windows-above-hands-${selector.slice(1)}-${width}.png`,
						),
						await liveBindings.page.captureFrame(),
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
				await liveBindings.page.hold(caseWindowPaintTime);
				const above = pixelsAt(
					await liveBindings.page.captureFrame({ holdLoops: false }),
					points,
				);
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
				const isolated = pixelsAt(
					await liveBindings.page.captureFrame({ holdLoops: false }),
					points,
				);
				const changed = above.filter((pixel, index) =>
					pixel.some((channel, i) => channel !== isolated[index][i]),
				).length;
				assert.equal(
					changed,
					0,
					`${query} ${selector} must paint above the full hands`,
				);
				assert.deepEqual(counts, [12, 12, 12, 12], `${query} ${selector}`);
				assert.ok(points.length, `${query} ${selector}`);
			}
		},
	});
	registerCase({
		id: "end-dialog-focus",
		title:
			"opens End the game? with no focus ring on its first action unless the keyboard opened it",
		query: table,
		check: async () => {
			// a script's press, as Back or the bar's link opens the window, with no key used
			await read(() => document.getElementById("over").click());
			await liveBindings.page.js(
				"new Promise(resolve=>setTimeout(resolve,400))",
			);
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
	});
};

const registerPauseControlsAndOwlCases = ({
	registerCase,
	read,
	liveBindings,
}) => {
	registerCase({
		id: "play-on-colour",
		title:
			"keeps the table's Play on as green as the other tools while the game is held",
		query: "?screen=table&game=last-card&state=question&pause=pressed",
		check: async () => {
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
	});
	registerCase({
		id: "owl-bubble-gold",
		title:
			"frames every owl bubble in the gold of the turn, at the table and on the pause, before and after a press",
		query: "?screen=table&game=last-card&state=question&pause=pressed",
		check: async () => {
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
	});
	registerCase({
		id: "pause-owl-look",
		title: "lets the pause owl look for three seconds when pressed",
		query: "?screen=table&game=last-card&state=question&pause=pressed",
		check: async () => {
			const delay = await read(() => {
				const timeout = window.setTimeout;
				let wakeDelay;
				window.setTimeout = (callback, timeoutDelay, ...args) => {
					wakeDelay = timeoutDelay;
					return timeout(callback, timeoutDelay, ...args);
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
			await liveBindings.page.js(
				"new Promise(resolve=>setTimeout(resolve,3000))",
			);
			assert.equal(
				await read(() =>
					document.querySelector(".pause-art").hasAttribute("data-owl-mood"),
				),
				false,
			);
		},
	});
};

export const registerNamesPodiumAndOwlCases = ({
	registerCase,
	read,
	whitespacePattern: caseWhitespacePattern,
	deadYakShaveNullPattern: caseDeadYakShaveNullPattern,
	table,
	windowPaintSample,
	windowPaintTime: caseWindowPaintTime,
	liveBindings,
}) => {
	registerPlayerNameCases({
		registerCase,
		read,
		liveBindings,
		caseWhitespacePattern,
		caseDeadYakShaveNullPattern,
	});
	registerPodiumPlateAndCloudCases({ registerCase, liveBindings, read, table });
	registerWindowStackAndFocusCases({
		registerCase,
		liveBindings,
		read,
		windowPaintSample,
		caseWindowPaintTime,
		table,
	});
	registerPauseControlsAndOwlCases({ registerCase, read, liveBindings });
};
