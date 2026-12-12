// Measure the quiz's visible controls and drive its actions in the browser.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync, inflateSync } from "node:zlib";
import { makeReportRun } from "../../scripts/test/report-run.mjs";
import { ROOT } from "../lib/roots.mjs";
import {
	balloonReviewCases,
	reachConfirmWithNotice,
} from "./balloon-review.mjs";
import {
	expectedSourceTargets,
	readSourceTargets,
	SOURCE_EDGE_SAMPLE,
} from "./source-targets.mjs";

// the phone view's width, where the scene and the page take their narrow forms
const PHONE_VIEW_WIDTH = 360;
const MIN_SELECTION_DRAG_PX = 10;
const UNKNOWN_ANSWER_FORMAT = 7;
const TIMER_WARNING_SECONDS = Object.freeze([60, 30, 10]);
const BAR_SAMPLE_SHARES = [0, 0.5, 1];
// the card's own ground lies this many pixels outside a row's edge, in its padding
const EDGE_PROBE = 4;
// a channel's difference, of 255 levels, from the card's ground under which a pixel is the ground's own rim
const VISIBLE_DIFFERENCE = 16;
// a PNG's signature, a chunk's length and type, a chunk's check, the header's colour type and its RGBA value
const SIGNATURE_BYTES = 8,
	CHUNK_HEAD_BYTES = 8,
	CHUNK_TAIL_BYTES = 4,
	COLOUR_TYPE_AT = 9,
	RGBA = 6;
const CHUNK_TYPE_OFFSET = 4;
const [RGB_CHANNELS, RGBA_CHANNELS] = [3, 4];
// the filters of a scanline that add the pixel to the left (sub, paeth with nothing above) or half of it (average)
const [FILTER_SUB, FILTER_AVERAGE, FILTER_PAETH] = [1, 3, 4];
const BYTE = 256;

const BALLOON_ACTIONS = Object.freeze([
	...balloonReviewCases,
	[
		"F6 D16 the evidence verdict gives Search the web and both source chips 44 px targets",
		async ({ open, page }) => {
			await open("?state=evidence");
			const verdict =
				".is-current [data-explanation] .source-links:has(> [data-web-search]) > .source-link";
			assert.deepEqual(
				await page.read(readSourceTargets, verdict, SOURCE_EDGE_SAMPLE),
				expectedSourceTargets(["Cloud Soup", "AWS page", "Search the web"]),
			);
		},
	],
	[
		"RR.03 Start new keeps the quiz settings and main menu topics open setup",
		async ({ open, press, page, url }) => {
			const previous = [
				"amazon-s3-access-point-policy",
				"amazon-s3-automatic-storage-tier",
				"amazon-s3-bucket-event-destination",
				"amazon-s3-bucket-policy-scope",
				"amazon-s3-distant-upload",
				"amazon-s3-general-purpose-bucket-names",
				"amazon-s3-glacier-flexible-restore",
				"amazon-s3-lifecycle-actions",
			];
			const partScript = readFileSync(new URL("parts/storage.js", url), "utf8");
			const part = JSON.parse(
				gunzipSync(Buffer.from(partScript.match(/,"([^"]+)"/)[1], "base64")),
			);
			const earlier = part.questions
				.map((question) => question.id)
				.filter((id) => !previous.includes(id));
			await open("?state=end&area=storage&time=120", {
				"cloudballoon.answered.storage": {
					v: 2,
					fingerprint: "previous",
					ids: earlier,
				},
			});
			assert.deepEqual(
				await page.read(() =>
					[...document.querySelectorAll(".missed [data-question]")].map(
						(row) => row.dataset.question,
					),
				),
				[
					"amazon-s3-automatic-storage-tier",
					"amazon-s3-distant-upload",
					"amazon-s3-glacier-flexible-restore",
				],
			);
			assert.equal(
				await page.read(() =>
					document.querySelector(".end-ordinary .again").textContent.trim(),
				),
				"Start new",
			);
			await press(".end-ordinary .again", { scroll: true });
			await page.until(
				() =>
					document
						.querySelector(".question.is-current .counter")
						?.textContent.includes("Question 1 of 8") &&
					/^(?:1:59|2:00)$/.test(
						document.querySelector(".question.is-current .timer-fig")
							?.textContent ?? "",
					) &&
					!document.querySelector("#d-set").open,
				"Start new did not begin the same length and time at question one",
			);
			const restart = await page.read(() => ({
				title: document.title,
				question: document.querySelector(".question.is-current").dataset
					.question,
			}));
			assert.match(restart.title, /Storage/);
			assert.ok(
				earlier.includes(restart.question),
				"Start new drew a question from Storage outside the previous sitting",
			);
			await open("?state=home");
			await press('.qz[data-area="storage"]', { scroll: true });
			await page.until(
				() => document.querySelector("#d-set").open,
				"A topic did not open setup",
			);
		},
	],
	[
		"R003 missed answers open independently by pointer and keyboard and keep open when a source is used",
		async ({ open, page }) => {
			await open("?state=end");
			const first = ".missed > li:nth-child(1) summary";
			const second = ".missed > li:nth-child(2) summary";
			const source = ".missed > li:nth-child(1) details .source-link";
			const folds = () =>
				page.read(() =>
					[...document.querySelectorAll(".missed details")]
						.slice(0, 2)
						.map((row) => row.open),
				);
			const pointer = async (selector) => {
				await page.read(
					(selector) =>
						document
							.querySelector(selector)
							.scrollIntoView({ block: "center", behavior: "instant" }),
					selector,
				);
				await page.pointer(selector);
			};
			assert.deepEqual(await folds(), [false, false]);
			await pointer(first);
			assert.deepEqual(await folds(), [true, false]);
			await page.read(
				(selector) => document.querySelector(selector).focus(),
				second,
			);
			await page.key("Enter");
			assert.deepEqual(await folds(), [true, true]);
			await page.read(
				(selector) =>
					document.querySelector(selector).addEventListener(
						"click",
						(event) => {
							event.preventDefault();
							document.documentElement.dataset.sourceActivated = String(
								event.isTrusted,
							);
						},
						{ once: true },
					),
				source,
			);
			await pointer(source);
			assert.equal(
				await page.read(() => document.documentElement.dataset.sourceActivated),
				"true",
			);
			assert.deepEqual(await folds(), [true, true]);
		},
	],
	[
		"RR.06 R055 verdicts keep judgment marks and explain each choice",
		async ({ open, page }) => {
			await open("?state=wrong140");
			assert.deepEqual(
				await page
					.read(() => ({
						extra: document.querySelectorAll(
							".question.is-current .verdict-explanation:not([hidden])",
						).length,
						marks: [
							...document.querySelectorAll(
								".question.is-current .choice .choice-sign use",
							),
						]
							.filter(
								(sign) =>
									getComputedStyle(sign).display !== "none" &&
									getComputedStyle(sign.closest("svg")).display !== "none",
							)
							.map((sign) => [
								sign.closest(".choice").dataset.state,
								sign.getAttribute("href"),
							]),
						names: [
							...document.querySelectorAll(
								'.question.is-current .choice .vh[data-label^="verdict."]',
							),
						].map((mark) => mark.textContent),
						icons: document.querySelectorAll(
							".question.is-current .choice .svc-icon",
						).length,
						explanations: document.querySelectorAll(
							".question.is-current [data-explanation]",
						).length,
					}))
					.then(({ explanations, ...rest }) => {
						assert.ok(explanations > 0);
						return rest;
					}),
				{
					extra: 0,
					marks: [
						["answer", "#choice-right"],
						["wrong", "#choice-wrong"],
					],
					names: ["Right", "Wrong"],
					icons: 0,
				},
			);
		},
	],
	...[
		["R088 pressing the sun opens its rays alone", ".sun", "rays-turn"],
		[
			"R089 pressing the masthead lifts its own aerostat alone",
			".mh-large .mh-logo",
			"mh-again",
		],
		[
			"R090 pressing the score aerostat lights its burner alone",
			".flyer .aero",
			"flame",
		],
	].map(([name, target, expected]) => [
		name,
		async ({ open, page, tab }) => {
			await open("?state=home");
			await page.until(
				() =>
					!document
						.querySelector(".masthead-aerostat")
						.getAnimations()
						.some((animation) => animation.playState === "running"),
				"The masthead entrance did not end",
			);
			const point = await page.read((selector) => {
				const { left, top, width, height } = document
					.querySelector(selector)
					.getBoundingClientRect();
				const x = left + width / 2,
					y = top + height / 2;
				const hit = document.elementFromPoint(x, y);
				return hit && !hit.closest("button, a, input, label") ? { x, y } : null;
			}, target);
			assert.ok(point, target + " has a pointer target clear of the controls");
			for (const type of ["mousePressed", "mouseReleased"]) {
				const reply = await tab.send("Input.dispatchMouseEvent", {
					type,
					...point,
					button: "left",
					clickCount: 1,
				});
				assert.equal(reply.message, undefined);
			}
			const replays = await page.read(() =>
				document
					.getAnimations()
					.map((animation) => animation.animationName)
					.filter((name) => ["rays-turn", "mh-again", "flame"].includes(name)),
			);
			assert.deepEqual(replays, [expected]);
		},
	]),
	[
		"RR.06 R084 a result link follows the browser’s activation without a timer",
		async ({ open, page }) => {
			await open("?state=summit");
			const prevented = await page.read(() => {
				let prevented;
				window.addEventListener(
					"click",
					(event) => {
						prevented = event.defaultPrevented;
						event.preventDefault();
					},
					{ once: true },
				);
				const link = document.createElement("a");
				link.className = "btn";
				link.href = "#home";
				document.querySelector("main").append(link);
				link.click();
				link.remove();
				return prevented;
			});
			assert.equal(
				prevented,
				false,
				"the sound must leave the link’s native navigation in place",
			);
		},
	],
	[
		"Stay preserves the question",
		async ({ open, press, page }) => {
			await open("?state=question&dialog=leave");
			await press("#d-leave [data-do=stay]");
			await page.until(
				() =>
					!document.querySelector("#d-leave").open &&
					document.activeElement.matches(".mh-small a") &&
					document.querySelector(".world").dataset.state === "question",
				"Stay must keep the question and restore focus",
			);
		},
	],
	[
		"Start opens the selected length",
		async ({ open, press, page }) => {
			await open("?state=setup&area=compute&length=60");
			await press("#d-set [data-do=start]");
			await page.until(
				() =>
					document
						.querySelector(".question.is-current .counter")
						?.textContent.includes("Question 1 of 60"),
				"Start must open the selected quiz length",
			);
		},
	],
	...[
		"?state=longest-pair",
		"?state=longstem&area=analytics&notice=1",
		"?state=longest-single",
		"?state=longest-single-stem",
	].map((address) => {
		const reselect = address === "?state=longest-pair";
		const drag = address === "?state=longest-single";
		const title = reselect
			? "N100 reselection puts the removed pick second before the longest-pair submission"
			: drag
				? "R10 dragging choice text leaves it unanswered until a click"
				: "Submit " + address;
		return [
			title,
			async ({ open, press, page, tab }) => {
				if (reselect) await reselectPick({ open, press, page });
				await open(address);
				if (address.includes("notice=1")) await reachConfirmWithNotice(page);
				const pair = !address.includes("single");
				if (drag) await dragChoiceThenClick({ page, tab });
				else
					await press(
						pair
							? ".question.is-current .confirm-two"
							: ".question.is-current .choice",
						{ scroll: !pair },
					);
				await page.until(
					() =>
						document
							.querySelector(".question.is-current")
							?.classList.contains("has-verdict"),
					"the reachable answer action must show a verdict",
				);
			},
		];
	}),
	[
		"Warnings retain the timer layout",
		async ({ open, page }) => {
			const clockLayout = () =>
				page.read(() => ({
					digits: document.querySelector(".timer-fig").getBoundingClientRect()
						.right,
					stem: document.querySelector(".stem").getBoundingClientRect().top,
				}));
			await open("?state=question&time=120");
			const ordinary = await clockLayout();
			for (const signal of TIMER_WARNING_SECONDS) {
				await open("?state=question&time=120&signal=" + signal);
				const warning = await clockLayout();
				if (
					Math.abs(ordinary.digits - warning.digits) > 1 ||
					Math.abs(ordinary.stem - warning.stem) > 1
				) {
					throw new Error(
						signal + " seconds changed the digit or stem position",
					);
				}
			}
		},
	],
	[
		"FM3.03 The bar runs down through its transition",
		async ({ open, page }) => {
			await open("?state=question&time=120&signal=60");
			const samples = await page.read((shares) => {
				const fill = document.querySelector(".timer .bar-fill");
				const progress = fill
					.getAnimations()
					.find((animation) => animation instanceof CSSTransition);
				if (!progress)
					throw new Error("the running clock has no bar transition");
				const duration = progress.effect.getComputedTiming().duration;
				progress.pause();
				return shares.map((share) => {
					progress.currentTime = share * duration;
					return fill.getBoundingClientRect().width;
				});
			}, BAR_SAMPLE_SHARES);
			const [start, middle, end] = samples;
			if (
				!(
					start > middle &&
					middle > end &&
					end <= 1 &&
					Math.abs(middle - start / 2) <= 1
				)
			) {
				throw new Error(
					"the bar did not run down evenly to zero: " + samples.join(", "),
				);
			}
		},
	],
	[
		"The same score climbs less in a longer quiz",
		async ({ open, page }) => {
			const position = () =>
				page.read(() => {
					const { h, steps } = document.querySelector(".world").dataset;
					return {
						h,
						steps,
						top: document.querySelector(".flyer").getBoundingClientRect().top,
					};
				});
			await open("?state=question&clean");
			const short = await position();
			await open("?state=question&steps=12&clean");
			const long = await position();
			if (
				Number(short.h) <= 0 ||
				short.h !== long.h ||
				Number(short.steps) >= Number(long.steps) ||
				short.top >= long.top
			) {
				throw new Error("the longer quiz must climb less for the same score");
			}
		},
	],
	[
		"Every row of a choice paints from the same left edge to the same right edge in every state",
		async ({ open, page, tab }) => {
			const { width, height } = await page.read(() => ({
				width: window.innerWidth,
				height: window.innerHeight,
			}));
			const frameOf = (tall) =>
				tab.send("Emulation.setDeviceMetricsOverride", {
					width,
					height: tall,
					deviceScaleFactor: 1,
					mobile: width <= PHONE_VIEW_WIDTH,
				});
			const settle = () =>
				page.read(
					() =>
						new Promise((resolve) =>
							requestAnimationFrame(() => requestAnimationFrame(resolve)),
						),
				);
			try {
				// untouched, picked and capped, right with the others locked, wrong with the right answer shown
				for (const state of [
					"?state=question",
					"?state=picktwo",
					"?state=right",
					"?state=wrong",
				]) {
					await open(state);
					// the whole page in view, so every row stands on one frame
					await frameOf(
						await page.read(() => document.scrollingElement.scrollHeight),
					);
					await settle();
					const list = await page.read(() => {
						const { left, right } = document
							.querySelector(".question.is-current .choices")
							.getBoundingClientRect();
						return {
							left,
							right,
							rows: [
								...document.querySelectorAll(".question.is-current .choice"),
							].map((choice) => {
								const face = choice
									.querySelector(".choice-face")
									.getBoundingClientRect();
								return {
									state: choice.dataset.state,
									middle: Math.floor((face.top + face.bottom) / 2),
								};
							}),
						};
					});
					for (const [
						index,
						{ state: rowState, middle },
					] of list.rows.entries()) {
						// the line across the middle of the row, where a rounded corner's rim cannot stand for its edge
						const shot = await tab.send("Page.captureScreenshot", {
							format: "png",
							clip: { x: 0, y: middle, width, height: 1, scale: 1 },
						});
						const pixels = readPixelsOfFirstRow(
							Buffer.from(shot.data, "base64"),
						);
						const card = pixels[Math.round(list.left) - EDGE_PROBE];
						const painted = pixels.map(
							(pixel, at) =>
								at >= list.left - EDGE_PROBE &&
								at < list.right + EDGE_PROBE &&
								pixel.some(
									(channel, which) =>
										Math.abs(channel - card[which]) > VISIBLE_DIFFERENCE,
								),
						);
						const [first, last] = [
							painted.indexOf(true),
							painted.lastIndexOf(true),
						];
						if (
							first < 0 ||
							Math.abs(first - list.left) > 1 ||
							Math.abs(last + 1 - list.right) > 1
						) {
							throw new Error(
								state +
									" row " +
									(index + 1) +
									" (" +
									rowState +
									") paints from " +
									first +
									" to " +
									(last + 1) +
									" where the choices stand from " +
									list.left +
									" to " +
									list.right,
							);
						}
					}
				}
			} finally {
				await frameOf(height);
			}
		},
	],
	[
		"Next advances a timeout",
		async ({ open, press, page }) => {
			await open("?state=late");
			await press(".question.is-current .next", { scroll: true });
			await page.until(
				() =>
					document
						.querySelector(".question.is-current .counter")
						?.textContent.includes("Question 4"),
				"Next must open the question after a timeout",
			);
		},
	],
	[
		"N104 the list reopens and drawn or answered reviews keep the live history",
		async ({ open, press, page, url }) => {
			await open("?state=summit");
			await press(".end-summit .other-quizzes", { scroll: true });
			await page.until(
				() => document.querySelector(".world").dataset.state === "home",
				"Other quizzes must return to the quiz list",
			);
			await checkReviewHistory({ open, press, page, url });
		},
	],
	[
		"N2 and N5 saved answers migrate across builds and unusable records show one loss dialog",
		checkRedeployedAnswers,
	],
	[
		"N5 a refused store shows one quiet line while the quiz stays reachable",
		async ({ open, press, page }) => {
			await open("?state=home");
			await page.read(() => {
				const read = Storage.prototype.getItem;
				Storage.prototype.getItem = function (key) {
					if (key.startsWith("cloudballoon.answered."))
						throw new DOMException("Refused", "SecurityError");
					return read.call(this, key);
				};
				window.dispatchEvent(new StorageEvent("storage"));
			});
			const status = await page.read(() => {
				const plate = document.querySelector(".page-notice:popover-open");
				return {
					shown: plate.checkVisibility(),
					height: plate.getBoundingClientRect().height,
					words: plate.querySelector(".notice-words").textContent,
					modal: Boolean(document.querySelector("dialog:modal")),
				};
			});
			assert.equal(status.shown, true);
			assert.ok(status.height > 0);
			assert.equal(
				status.words,
				"This browser won’t keep the questions you answered right, so each visit starts over.",
			);
			assert.equal(status.modal, false);
			await press(".qz[data-area=storage]", { scroll: true });
			await page.until(
				() => document.querySelector("#d-set").open,
				"Storage setup opens while saving is unavailable",
			);
		},
	],
	[
		"Got it returns focus to the quiz row that had it",
		async ({ open, press, page }) => {
			await open("?state=home");
			await page.read(() => {
				document.querySelector(".qz").focus();
				const read = Storage.prototype.getItem;
				Storage.prototype.getItem = function (key) {
					if (key.startsWith("cloudballoon.answered."))
						throw new DOMException("Refused", "SecurityError");
					return read.call(this, key);
				};
				window.dispatchEvent(new StorageEvent("storage"));
			});
			await press("[data-notice-acknowledge]");
			await page.until(
				() =>
					!document.querySelector(".page-notice:popover-open") &&
					document.activeElement.matches(".qz"),
				"the notice action must dismiss the notice and return focus",
			);
		},
	],
	[
		"Capture verdict and review source regions",
		async ({ open, page, tab, width }) => {
			const folder = makeReportRun(ROOT, "frames", {
				label: "cloudballoon-source-" + width,
				startedAt: new Date(),
				pid: process.pid,
			});
			for (const [state, selector] of [
				["evidence", ".is-current [data-explanation]"],
				["paired-evidence", ".is-current [data-explanation]"],
				["paired-services", ".is-current [data-explanation]"],
				["sources", ".is-current [data-explanation]"],
				["end", ".missed [data-explanation]"],
			]) {
				await open("?state=" + state);
				if (state === "end")
					await page.read(() => {
						for (const row of document.querySelectorAll(".missed details"))
							row.open = true;
					});
				const count = await page.read(
					(target) => document.querySelectorAll(target).length,
					selector,
				);
				if (!count) throw new Error(state + " has no source regions");
				for (let index = 0; index < count; index++) {
					const visible = await page.read(
						async (target, index, measure) => {
							const row = document.querySelectorAll(target)[index];
							row.scrollIntoView({ block: "center" });
							await new Promise((resolve) => requestAnimationFrame(resolve));
							const chips = [...row.querySelectorAll(".source-link")];
							const sources = chips.filter(
								(chip) => !chip.hasAttribute("data-web-search"),
							);
							return sources.length <= 2 && chips.every(measure);
						},
						selector,
						index,
						wholeBalloonControl,
					);
					if (!visible)
						throw new Error(
							state + " source region " + (index + 1) + " is cut",
						);
					writeFileSync(
						join(folder, state + "-" + (index + 1) + ".png"),
						await tab.frame(),
					);
				}
			}
			console.log("Balloon source frames: " + folder);
		},
	],
]);

export const balloonActionCount = BALLOON_ACTIONS.length;

// The pixels, as [red, green, blue] lists, of a PNG one row high that the browser writes (8-bit RGB or RGBA). With no
// row above, a filter reduces to adding the pixel on the left, or half of it.
function readPixelsOfFirstRow(png) {
	let at = SIGNATURE_BYTES,
		channels = 0;
	const data = [];
	while (at < png.length) {
		const length = png.readUInt32BE(at),
			type = png.toString(
				"latin1",
				at + CHUNK_TYPE_OFFSET,
				at + CHUNK_HEAD_BYTES,
			);
		const body = png.subarray(
			at + CHUNK_HEAD_BYTES,
			at + CHUNK_HEAD_BYTES + length,
		);
		if (type === "IHDR")
			channels = body[COLOUR_TYPE_AT] === RGBA ? RGBA_CHANNELS : RGB_CHANNELS;
		else if (type === "IDAT") data.push(body);
		at += CHUNK_HEAD_BYTES + length + CHUNK_TAIL_BYTES;
	}
	const raw = inflateSync(Buffer.concat(data));
	const [filter, line] = [raw[0], Buffer.from(raw.subarray(1))];
	for (let index = channels; index < line.length; index++) {
		const left = line[index - channels];
		if (filter === FILTER_SUB || filter === FILTER_PAETH)
			line[index] = (line[index] + left) % BYTE;
		else if (filter === FILTER_AVERAGE)
			line[index] = (line[index] + (left >> 1)) % BYTE;
	}
	return Array.from({ length: line.length / channels }, (_, pixel) => [
		...line.subarray(pixel * channels, pixel * channels + RGB_CHANNELS),
	]);
}

export function wholeBalloonControl(element) {
	if (
		!element?.checkVisibility({ visibilityProperty: true }) ||
		element.closest("[hidden]")
	)
		return false;
	const { left, top, right, bottom, width, height } =
		element.getBoundingClientRect();
	const viewport = window.visualViewport;
	return (
		left >= 0 &&
		top >= 0 &&
		right <= viewport.width &&
		bottom <= viewport.height &&
		width > 0 &&
		height > 0
	);
}

export function balloonAddressFindings(address, whole) {
	// The browser runs this function from its source, so its green detection thresholds travel with it.
	const GREEN_CHANNEL_LEAD = 20;
	const GREEN_CHANNEL_FLOOR = 60;
	const PHONE_WIDTH = 360;
	const VERDICT_LINK_COUNT = 3;
	const findings = [];
	const params = new URL(address).searchParams;
	const state = params.get("state") ?? "home";
	const visible = (element) =>
		element?.checkVisibility({ visibilityProperty: true }) &&
		!element.closest("[hidden]");
	const find = (selector) => document.querySelector(selector);
	const all = (selector) => [...document.querySelectorAll(selector)];
	const text = (element) => element?.textContent.trim();
	const close = (first, second) => Math.abs(first - second) <= 1;
	const width = window.visualViewport.width;
	function require(condition, message) {
		if (!condition) findings.push(message);
	}
	function pressable(element) {
		if (!whole(element)) return false;
		const { left, top, width, height } = element.getBoundingClientRect();
		return element.contains(
			document.elementFromPoint(left + width / 2, top + height / 2),
		);
	}
	function above(first, second) {
		return (
			first.getBoundingClientRect().bottom <=
			second.getBoundingClientRect().top + 1
		);
	}
	const expectedModal = state === "setup" ? "set" : params.get("dialog");
	const modal = find("dialog:modal");
	if (expectedModal)
		require(modal?.id ===
			"d-" + expectedModal, "the requested native window is open");
	if (modal) {
		const heading = document.getElementById(
			modal.getAttribute("aria-labelledby"),
		);
		require(whole(heading), "the native window has its whole heading in sight");
		const actions = [
			...modal.querySelectorAll(".dialog-sheet-actions button, header button"),
		].filter((button) => !button.hidden);
		const order = {
			"d-set": ["back", "start"],
			"d-clear": ["keep", "clear"],
			"d-leave": ["stay", "leave"],
			"d-away": ["resume"],
			"d-about": ["close"],
		};
		const inOrder =
			order[modal.id]?.join("/") ===
			actions.map((action) => action.dataset.do).join("/");
		require(inOrder, "window actions follow the family order");
		for (const action of actions) {
			require(pressable(action), action.dataset.do +
				" is whole and uncovered in its window");
		}
		if (modal.id === "d-leave") {
			require(document.activeElement ===
				actions[0], "the confirmation gives initial focus to the safe action");
		}
		if (inOrder && actions.length === 2) {
			const [first, second] = actions.map((action) =>
				action.querySelector(":scope > span").getBoundingClientRect(),
			);
			const sameRow =
				close(first.top, second.top) &&
				close(first.bottom, second.bottom) &&
				second.left >= first.right;
			const stacked =
				second.top >= first.bottom && close(first.left, second.left);
			require(close(first.height, second.height) &&
				(sameRow ||
					(modal.id !== "d-set" &&
						width <= PHONE_WIDTH &&
						stacked)), "the painted window faces share height and follow the action row or stack");
			if (sameRow || modal.id === "d-leave") {
				const lineTop = (action) => {
					const words = document.createTreeWalker(action, NodeFilter.SHOW_TEXT);
					for (let node = words.nextNode(); node; node = words.nextNode()) {
						if (!node.textContent.trim() || node.parentElement.closest("svg"))
							continue;
						const range = document.createRange();
						range.selectNodeContents(node);
						return range.getBoundingClientRect().top;
					}
					return NaN;
				};
				const baseline = "the window action labels share a baseline";
				require(close(lineTop(actions[0]), lineTop(actions[1])), modal.id ===
					"d-leave"
					? "LM.01 " + baseline
					: baseline);
			}
		}
		if (modal.id === "d-set" && inOrder) {
			require(!visible(
				find("#home .mh-large"),
			), "setup covers the background masthead");
			const form = find(".set-fields");
			require(above(
				form,
				actions[0],
			), "setup fields scroll independently of Back and Start");
			const radios = all(".len-choice").filter(visible);
			require(radios.length > 0 &&
				new Set(radios.map((radio) => radio.offsetHeight)).size ===
					1, "the setup choices have the same height");
			if (params.get("load") === "failed") {
				const retry = find(".page-notice:popover-open [data-notice-retry]");
				require(pressable(retry) &&
					actions[1].disabled &&
					whole(actions[1]), "Retry is reachable while Start waits");
			}
		}
	}
	const notice = find(".page-notice:popover-open");
	if (params.get("notice") === "1")
		require(visible(notice), "the requested notice is visible");
	if (visible(notice)) {
		const dismiss = notice.querySelector(".notice-action:not([hidden])");
		require(pressable(dismiss) &&
			!notice.contains(
				document.activeElement,
			), "the notice offers an uncovered action without taking focus");
		if (modal) {
			const aboveNotice =
				width <= PHONE_WIDTH
					? modal.querySelector(".dialog-sheet-actions")
					: modal;
			require(above(
				aboveNotice,
				notice,
			), "the native window actions stay above the notice");
		}
	}
	const sky = find(".sky");
	require(Boolean(sky), "the page has its sky");
	if (sky && width <= PHONE_WIDTH) {
		require(getComputedStyle(sky).boxShadow ===
			"none", "the phone sky does not cast a strip below its band");
	}
	for (const meter of all(".question.is-current .bar, #end .tally").filter(
		visible,
	)) {
		const radius = Number.parseFloat(
			getComputedStyle(meter).borderTopLeftRadius,
		);
		require(radius <
			meter.getBoundingClientRect().height /
				2, "the meter has visible straight sides at its ends");
	}
	if (state === "summit") {
		const card = find(".end-card");
		const footer = find(".ft");
		const scene = find(".ft-scene");
		require(card &&
			footer &&
			scene, "the summit report has its footer and scene");
		if (card && footer && scene) {
			const mainPadding = Number.parseFloat(
				getComputedStyle(find("main")).paddingBottom,
			);
			const footerGap =
				footer.getBoundingClientRect().top -
				card.getBoundingClientRect().bottom;
			const plateGround = getComputedStyle(footer).backgroundColor;
			require(close(
				footerGap,
				mainPadding,
			), "the summit footer follows the report at the section gap");
			require(plateGround === "rgb(255, 255, 255)" &&
				getComputedStyle(scene).backgroundColor !==
					plateGround, "the summit footer scene is the sky band, not the plate's white, so the white cloud shows on it");
			require(getComputedStyle(card.querySelector(".mh-logo"))
				.backgroundColor !==
				"rgba(0, 0, 0, 0)", "the summit logo has a distinct backing");
		}
	}
	const card = find(".question.is-current[data-question]");
	if (!["home", "setup", "end", "summit", "noscript"].includes(state)) {
		require(Boolean(
			card?.querySelector(".stem")?.textContent.trim(),
		), "the requested quiz card and stem are present");
		const expected = JSON.parse(find("#catalogue")?.textContent ?? "{}")
			.reviewCases?.[state];
		if (expected)
			require(card?.dataset.question ===
				expected.id, "the card is the registered question");
	}
	if (card) {
		const balloon = find(".flyer .aero");
		if (width <= PHONE_WIDTH && sky && balloon) {
			const band = sky.getBoundingClientRect();
			const box = balloon.getBoundingClientRect();
			require(box.width > 0 &&
				box.height > 0 &&
				box.left >= band.left &&
				box.right <= band.right &&
				box.top >= band.top &&
				box.bottom <=
					band.bottom, "the entire balloon fits inside the phone sky");
		}
		const confirm = card.querySelector(".confirm-two");
		const choices = [...card.querySelectorAll(".choice")];
		const answered = card.classList.contains("has-verdict");
		const isPair = choices.some(
			(choice) => choice.getAttribute("role") === "checkbox",
		);
		const action = card.querySelector(".question-actions > .btn:not([hidden])");
		const row = card.querySelector(".question-actions");
		const reading = card.querySelector(".question-reading");
		// the scale's own lengths, read where the page reads them
		const lengthOf = (value) => {
			const probe = document.createElement("i");
			probe.style.paddingTop = value;
			document.body.append(probe);
			const length = Number.parseFloat(getComputedStyle(probe).paddingTop);
			probe.remove();
			return length;
		};
		const colourOf = (value) => {
			const probe = document.createElement("i");
			probe.style.color = value;
			document.body.append(probe);
			const colour = getComputedStyle(probe).color;
			probe.remove();
			return colour;
		};
		if (answered) {
			require(!visible(
				card.querySelector(".timer"),
			), "an answered question has no visible clock");
			if (state === "late") {
				require(all(".verdict-late, .signal-log > span").filter(
					(element) => visible(element) && /Time is up/.test(text(element)),
				).length === 1, "the timeout is said once");
			}
		}
		if (!modal) {
			require(choices.length > 0, "the question has answer choices");
			require(answered
				? action?.classList.contains("next")
				: isPair
					? action === confirm
					: !action, "the action row offers Next question after an answer, Confirm for two answers and nothing for one");
			const clippers = new Set();
			for (const choice of choices) {
				for (
					let box = choice.parentElement;
					box && box !== document.documentElement;
					box = box.parentElement
				) {
					const { overflowX, overflowY } = getComputedStyle(box);
					if (overflowX !== "visible" || overflowY !== "visible")
						clippers.add(box.localName + "." + box.className);
				}
			}
			require(clippers.size ===
				0, "nothing of the card scrolls or clips by itself: " +
				[...clippers].join(", "));
			const { paddingBlockStart, paddingBlockEnd } = getComputedStyle(
				card.firstElementChild,
			);
			require(paddingBlockStart ===
				paddingBlockEnd, "OW.05 the question card has equal top and bottom padding");
			const offCentre = choices.flatMap((choice) => {
				const mark = choice
					.querySelector(".choice-mark")
					.getBoundingClientRect();
				const face = choice
					.querySelector(".choice-face")
					.getBoundingClientRect();
				const lines = Math.round(
					choice.querySelector(".choice-text").getBoundingClientRect().height /
						Number.parseFloat(
							getComputedStyle(choice.querySelector(".choice-text")).lineHeight,
						),
				);
				return close((mark.top + mark.bottom) / 2, (face.top + face.bottom) / 2)
					? []
					: [choice.dataset.state + " of " + lines + " lines"];
			});
			require(offCentre.length ===
				0, "the mark of a choice is centred on its row, whatever its lines: " +
				offCentre.join(", "));
			const isAvailable =
				action &&
				action.getAttribute("aria-disabled") !== "true" &&
				!action.disabled;
			const mainFace = colourOf("var(--main-face)");
			const wearers = all("main *").flatMap((element) =>
				visible(element)
					? ["", "::before", "::after"].filter(
							(pseudo) =>
								getComputedStyle(element, pseudo).backgroundColor === mainFace,
						)
					: [],
			);
			require(wearers.length ===
				(isAvailable
					? 1
					: 0), "exactly one thing on the question's screen wears the main action's ground, and only an available one: " +
				wearers.length);
			if (action) {
				const originalScroll = window.scrollY;
				const cardBody = card.firstElementChild;
				action.scrollIntoView({ block: "center" });
				require(pressable(
					action,
				), "the question action can be brought into view and pressed");
				if (answered) {
					// G9 keeps the verdict's sources clear of an inner clipping box, so the page scrolls the answer past its action row.
					require(getComputedStyle(reading).overflowY ===
						"visible", "the verdict scrolls with the page");
					require(getComputedStyle(row).position ===
						"sticky", "OW.06 the action row stays at the foot of the screen while the answer scrolls");
				}
				cardBody.scrollIntoView({ block: "end" });
				const rowBox = row.getBoundingClientRect();
				const lastBlock = [...cardBody.children]
					.filter(
						(block) =>
							block !== row && block.getBoundingClientRect().height > 0,
					)
					.at(-1);
				require(lastBlock.getBoundingClientRect().bottom <=
					rowBox.top +
						1, "the last line clears the action row at the end of the scroll");
				require(Number.parseFloat(getComputedStyle(row).borderTopWidth) >=
					1, "a rule divides the action row from the content");
				require(close(
					action.getBoundingClientRect().right,
					rowBox.right,
				), "the action stands at the end of its row");
				for (const choice of choices) {
					choice.scrollIntoView({ block: "center" });
					const box = choice.getBoundingClientRect();
					require(pressable(choice) &&
						box.bottom <=
							row.getBoundingClientRect().top +
								1, "every choice can be reached clear of the action row");
				}
				window.scrollTo(0, originalScroll);
				if (isAvailable) {
					require(getComputedStyle(action.firstElementChild).backgroundColor ===
						mainFace &&
						getComputedStyle(action.firstElementChild).color ===
							colourOf(
								"var(--main-ink)",
							), "the action wears the main action's face and ink, as the setup's Start does");
				}
			}
			if (isPair && !answered) {
				const picks = choices.filter(
					(choice) => choice.getAttribute("aria-checked") === "true",
				).length;
				require(picks === 2
					? text(confirm) === "Confirm"
					: new RegExp("pick " + (2 - picks) + " more", "i").test(
							text(confirm),
						), "Confirm says in its name how many picks are still to make");
				const capped = choices.filter((choice) =>
					choice.classList.contains("is-capped"),
				);
				require(capped.length ===
					(picks === 2
						? choices.length - 2
						: 0), "only with both picks made is every other choice capped");
				const pick = card.querySelector(".pick-count");
				const stem = card.querySelector(".stem");
				require(close(
					pick.getBoundingClientRect().top -
						stem.getBoundingClientRect().bottom,
					lengthOf("var(--heading-gap)"),
				) &&
					close(
						choices[0].getBoundingClientRect().top -
							pick.getBoundingClientRect().bottom,
						lengthOf("var(--heading-gap)"),
					), '"Pick 2" stands under the stem, and above the choices, at the scale\'s heading gap');
			}
			if (
				card.querySelector(".timer") &&
				visible(card.querySelector(".timer"))
			) {
				require(!card.querySelector(".pips, .timer-say") &&
					/^Time left\s+\d+:\d\d$/.test(
						card.querySelector(".timer-top").innerText.trim(),
					), "the clock shows its label and one reading of the time, with no sentence and no dots");
			}
			if (answered) {
				require(!find(
					".question-result svg, .flyer .choice-sign, .vmark, .scene-mark",
				), "the verdict heading and scene carry no verdict glyph");
				require(all(".question.is-current .verdict-say").filter(visible)
					.length === 1, "the verdict is said once in words");
				const rightGround = colourOf("var(--verdict-right)"),
					wrongGround = colourOf("var(--verdict-wrong)");
				const groundOf = (choice) =>
					getComputedStyle(choice.querySelector(".choice-face"), "::after")
						.backgroundColor;
				for (const choice of choices) {
					const ground = {
						right: rightGround,
						answer: rightGround,
						wrong: wrongGround,
					}[choice.dataset.state];
					if (ground) {
						require(groundOf(choice) === ground, "a " +
							choice.dataset.state +
							" row is the colour of its verdict");
						require(visible(
							choice.querySelector(".choice-sign"),
						), "a judged choice carries its verdict glyph");
					}
				}
				const isGreen = (value) => {
					const [red, green, blue] = value
						.match(/\d+(?:\.\d+)?/g)
						?.map(Number) ?? [0, 0, 0];
					return (
						green > red + GREEN_CHANNEL_LEAD &&
						green > blue + GREEN_CHANNEL_LEAD &&
						green > GREEN_CHANNEL_FLOOR
					);
				};
				const greens = new Set(
					all("main *")
						.filter(visible)
						.flatMap((element) =>
							["", "::before", "::after"].flatMap((pseudo) => {
								const style = getComputedStyle(element, pseudo);
								return [
									style.backgroundColor,
									style.color,
									style.borderTopColor,
									style.fill,
									style.stroke,
								];
							}),
						)
						.filter(isGreen),
				);
				require(greens.size <= 1 &&
					[...greens].every(
						(green) => green === rightGround,
					), "right is one green on the screen: " + [...greens].join(" "));
				const groups = [...card.querySelectorAll(".choices > li")];
				const blocksOf = (group) =>
					[
						group.querySelector(".choice"),
						...(group.querySelector(".choice-explanation")?.children ?? []),
					].filter((block) => block.getBoundingClientRect().height > 0);
				const inside = groups.flatMap((group) =>
					blocksOf(group)
						.slice(1)
						.map(
							(block, at) =>
								block.getBoundingClientRect().top -
								blocksOf(group)[at].getBoundingClientRect().bottom,
						),
				);
				const between = groups
					.slice(1)
					.map(
						(group, at) =>
							group.querySelector(".choice").getBoundingClientRect().top -
							blocksOf(groups[at]).at(-1).getBoundingClientRect().bottom,
					);
				const GROUP_GAP_RATIO = 2;
				require(inside.length === 0 ||
					(between.length > 0 &&
						Math.min(...between) >=
							GROUP_GAP_RATIO *
								Math.max(
									...inside,
								)), "the gap between two groups is clearly larger than any gap inside one: " +
					Math.min(...between) +
					" against " +
					Math.max(...inside));
			}
			window.scrollTo(0, 0);
		}
	}
	const sourceRegions = all(
		".question.is-current [data-explanation], .missed [data-explanation]",
	);
	if (card?.classList.contains("has-verdict")) {
		const choices = card.querySelectorAll(".choice-explanation").length;
		const rows = sourceRegions.filter((region) => card.contains(region));
		require(choices > 0 &&
			rows.length >=
				choices, "the verdict keeps a distinct region for each choice’s facts or sources");
	}
	for (const region of sourceRegions.filter(visible)) {
		const links = [
			...region.querySelectorAll(".source-link:not([data-web-search])"),
		];
		// under a right answer both chips stand; under another choice only those that differ from the right answer's
		const choice = region
			.closest("li")
			?.querySelector(
				':scope > .choice[data-state="right"], :scope > .choice[data-state="answer"]',
			);
		const answerSources = [
			...(card?.querySelectorAll(
				'li:has(> .choice:is([data-state="right"], [data-state="answer"])) .source-link[data-field-aria]',
			) ?? []),
		].filter((link) => !link.getAttribute("href").startsWith("https:"));
		const paired =
			choice && new Set(answerSources.map((link) => link.href)).size > 1;
		const cardName = paired
			? text(links[0]?.querySelector("[data-field]"))
			: "Cloud Soup";
		require([cardName + "/AWS page", cardName, "AWS page", ""].includes(
			links.map(text).join("/"),
		), "each explanation names only family sources, in their order");
		require(links.every(
			(link) =>
				link.target === "_blank" &&
				link.relList.contains("noopener") &&
				link.hasAttribute("data-stands-on") &&
				link.hasAttribute("data-field-aria"),
		), "each chip carries its own source marks and opens safely");
		if (!modal)
			for (const link of links) {
				link.scrollIntoView({ block: "center" });
				require(pressable(
					link,
				), "a named source chip can be brought into view and pressed");
			}
	}
	const webSearchLinks = all("a[data-web-search]");
	const hasVerdict = card?.classList.contains("has-verdict");
	require(webSearchLinks.length ===
		Number(
			Boolean(hasVerdict),
		), "Search the web appears once after the quiz verdict");
	if (hasVerdict && webSearchLinks.length === 1) {
		const [webSearch] = webSearchLinks;
		const answers = [
			...card.querySelectorAll(
				'.choice:is([data-state="right"], [data-state="answer"])',
			),
		];
		const row = webSearch.parentElement;
		require(webSearch === row.lastElementChild &&
			answers
				.at(-1)
				?.parentElement.contains(
					row,
				), "Search the web is last in the last right answer’s source row");
		require(webSearch.target === "_blank" &&
			webSearch.relList.contains("noopener") &&
			webSearch.hasAttribute(
				"aria-label",
			), "Search the web is a named link to a new tab");
		if (width === PHONE_WIDTH && answers.length === 1) {
			const links = [...row.querySelectorAll("a")];
			const boxes = links.map((link) => link.getBoundingClientRect());
			// OX.02 centres each label with its outward mark.
			require(links.length === VERDICT_LINK_COUNT &&
				boxes.every((box) => close(box.top, boxes[0].top) && box.width > 0) &&
				links.every(
					(link) => link.querySelector("svg").getBoundingClientRect().width > 0,
				), "Cloud Soup, AWS page and Search the web stand on one line with their outward marks at 360px");
		}
		if (!modal) {
			webSearch.scrollIntoView({ block: "center" });
			require(pressable(
				webSearch,
			), "Search the web can be brought into view and pressed");
		}
	}
	window.scrollTo(0, 0);
	return findings;
}

export function balloonStaticReading() {
	const STATIC_SAMPLE_COUNT = 8;
	const visible = (element) =>
		element?.checkVisibility({ visibilityProperty: true }) &&
		!element.closest("[hidden]");
	const sections = ["#home", ".questions", "#end", "#d-about"].map((selector) =>
		document.querySelector(selector),
	);
	const samples = [...document.querySelectorAll(".question")];
	return (
		sections.every(
			(section, index) =>
				visible(section) &&
				(!index ||
					sections[index - 1].compareDocumentPosition(section) &
						Node.DOCUMENT_POSITION_FOLLOWING),
		) &&
		samples.length === STATIC_SAMPLE_COUNT &&
		samples.every((question) => {
			const evidence = [...question.querySelectorAll("[data-explanation]")];
			return (
				visible(question) &&
				visible(question.querySelector(".stem")) &&
				visible(question.querySelector(".answer[open] .static-answer")) &&
				evidence.length > 0 &&
				evidence.some(
					(region) => region.querySelectorAll(".source-link").length === 2,
				) &&
				evidence.every((region) => {
					const links = [...region.querySelectorAll(".source-link")];
					return (
						visible(region) &&
						links.length <= 2 &&
						links.every(
							(link) =>
								visible(link) &&
								link.hasAttribute("data-stands-on") &&
								link.hasAttribute("data-field-aria"),
						)
					);
				})
			);
		}) &&
		!visible(document.querySelector("#d-about header button")) &&
		!visible(document.querySelector(".fam-sound"))
	);
}

// A link of the reading, brought to the middle of the view, takes a press at the centre of each line it fills.
export function coveredReadingLinks(sectionSelector) {
	return [...document.querySelectorAll(sectionSelector + " a")]
		.filter((link) => {
			link.scrollIntoView({ block: "center" });
			return [...link.getClientRects()].some(
				({ left, top, right, bottom }) =>
					!link.contains(
						document.elementFromPoint((left + right) / 2, (top + bottom) / 2),
					),
			);
		})
		.map((link) => link.href);
}

// Script execution is disabled before navigation so the first render is the reading order.
export async function checkBalloonReading(tab, page, url) {
	const disable = async (value) => {
		const result = await tab.send("Emulation.setScriptExecutionDisabled", {
			value,
		});
		if (result.message) throw new Error(result.message);
	};
	const wordmarks = () =>
		[...document.querySelectorAll(".fam-item")].map((item) => ({
			width: item.getBoundingClientRect().width,
			size: getComputedStyle(item.querySelector(".fam-name")).fontSize,
		}));
	await page.open(url);
	await page.until(
		() => document.documentElement.classList.contains("controls-ready"),
		"the interactive bar did not start",
	);
	const interactiveBar = await page.read(wordmarks);
	await disable(true);
	try {
		await tab.send("Page.navigate", { url: "about:blank" });
		await page.until(
			() => location.href === "about:blank",
			"the tab did not leave the scripted document",
		);
		const target = await tab.send("Page.navigate", { url });
		if (!target.loaderId || target.errorText)
			throw new Error(target.errorText ?? "The static reading did not load");
		await page.until(
			() =>
				document.readyState === "complete" &&
				document.documentElement.classList.contains("no-js"),
			"the quiz did not open with scripts off",
		);
		if (!(await page.read(balloonStaticReading)))
			throw new Error(
				"the eight static questions and marked sources must read in order",
			);
		const covered = await page.read(coveredReadingLinks, "#d-about");
		if (covered.length)
			throw new Error(
				"the drawing covers links of About: " + covered.join(" "),
			);
		const staticBar = await page.read(wordmarks);
		if (JSON.stringify(interactiveBar) !== JSON.stringify(staticBar)) {
			throw new Error(
				"disabling scripts changed the sibling wordmarks or their cell widths",
			);
		}
	} finally {
		await disable(false);
	}
}

async function reselectPick({ open, press, page }) {
	await open("?state=picktwo");
	const selected = () =>
		page.read(() =>
			[
				...document.querySelectorAll(
					".question.is-current .choice[aria-checked=true]",
				),
			].map((button) => button.dataset.choice),
		);
	const [first, second] = await selected();
	assert.ok(first && second, "N100 two choices start selected");
	const firstChoice =
		".question.is-current .choice[data-choice=" + JSON.stringify(first) + "]";
	await press(firstChoice, { scroll: true });
	assert.deepEqual(await selected(), [second]);
	await press(firstChoice, { scroll: true });
	assert.deepEqual(await selected(), [first, second]);
	assert.equal(
		await page.read(
			() =>
				document.querySelectorAll(".question.is-current.has-verdict").length,
		),
		0,
	);
}

async function checkRedeployedAnswers({ open, press, page }) {
	const key = "cloudballoon.answered.storage",
		id = "amazon-s3-bucket-policy-scope";
	const next = "amazon-s3-distant-upload";
	const modal = () =>
		page.read(() =>
			Boolean(document.querySelector(".page-notice:popover-open")),
		);
	const written = () =>
		page.read((key) => JSON.parse(localStorage.getItem(key)), key);
	for (const old of [{ v: 2, fingerprint: "previous" }, { v: 1 }]) {
		await open("?state=home", {
			[key]: { ...old, ids: ["removed-first", id, "removed-last"] },
		});
		const fingerprint = await page.read(
			() =>
				JSON.parse(document.querySelector("#catalogue").textContent)
					.fingerprint,
		);
		assert.deepEqual(await written(), { v: 2, fingerprint, ids: [id] });
		assert.equal(await modal(), false);
	}
	// Another document of this origin owns its own Storage object. Its v1 write fires a native storage event.
	await page.read(
		(key, id) => {
			const frame = document.createElement("iframe");
			frame.hidden = true;
			document.body.append(frame);
			frame.contentWindow.localStorage.setItem(
				key,
				JSON.stringify({ v: 1, ids: [id, "retired"] }),
			);
		},
		key,
		next,
	);
	await page.until(
		(key) => JSON.parse(localStorage.getItem(key))?.v === 2,
		"The previous-build write was migrated",
		key,
	);
	assert.deepEqual((await written()).ids, [id, next]);
	assert.equal(await modal(), false);
	const retired = "cloudballoon.answered.retired";
	await page.read(
		(retired, id) => {
			document
				.querySelector("iframe[hidden]")
				.contentWindow.localStorage.setItem(
					retired,
					JSON.stringify({ v: 1, ids: [id] }),
				);
		},
		retired,
		"amazon-s3-bucket-event-destination",
	);
	await page.until(
		(retired) => localStorage.getItem(retired) === null,
		"The previous-build area was retired",
		retired,
	);
	assert.deepEqual((await written()).ids, [
		id,
		next,
		"amazon-s3-bucket-event-destination",
	]);
	assert.equal(await modal(), false);
	for (const raw of ["{", { v: UNKNOWN_ANSWER_FORMAT, ids: [id] }]) {
		await open("?state=home", { [key]: raw });
		await page.until(
			() => Boolean(document.querySelector(".page-notice:popover-open")),
			"Lost progress dialog",
		);
		assert.equal(
			await page.read(
				() =>
					document.querySelector(".page-notice:popover-open .notice-words")
						.textContent,
			),
			"Your saved right answers couldn’t be restored, so questions you answered may come up again.",
		);
		assert.equal(
			await page.read(
				() =>
					document.querySelectorAll(
						".page-notice:popover-open button:not([hidden])",
					).length,
			),
			1,
		);
		await press("[data-notice-acknowledge]");
		await page.until(
			() => !document.querySelector(".page-notice:popover-open"),
			"Got it dismisses the notice",
		);
		assert.equal(await written(), null);
	}
}

async function checkReviewHistory({ open, press, page, url }) {
	const area = "compute";
	const review = "?state=right&area=" + area + "&q=1";
	await open(review);
	const questionId = () =>
		page.read(
			() => document.querySelector(".question.is-current")?.dataset.question,
		);
	const id = await questionId();
	const right = await page.read(
		() =>
			document.querySelector(".question.is-current .choice[data-state=right]")
				?.dataset.choice,
	);
	assert.ok(right, "N104 the drawn review verdict shows the correct choice");
	await open("?state=right&area=" + area + "&q=2");
	const other = await questionId();
	assert.ok(
		id && other && id !== other,
		"N104 the same area has two distinct review questions",
	);
	const key = "cloudballoon.answered." + area;
	const fingerprint = await page.read(
		() =>
			JSON.parse(document.querySelector("#catalogue").textContent).fingerprint,
	);
	const record = JSON.stringify({ v: 2, fingerprint, ids: [id, other] });
	const assertHistory = async (action) =>
		assert.equal(
			await page.read((key) => localStorage.getItem(key), key),
			record,
			action,
		);
	await open(review, { [key]: record });
	assert.equal(
		await page.read(
			() =>
				document.querySelector(".question.is-current.is-right")?.dataset
					.question,
		),
		id,
	);
	await assertHistory("N104 drawn verdict keeps the saved history");

	const unanswered = "?state=question&area=" + area + "&q=1";
	const choice =
		".question.is-current .choice[data-choice=" + JSON.stringify(right) + "]";
	for (const input of ["click", "Enter"]) {
		await open(unanswered, { [key]: record });
		assert.equal(await questionId(), id);
		if (input === "click") await press(choice, { scroll: true });
		else {
			assert.ok(
				await page.read((selector) => {
					const button = document.querySelector(selector);
					button?.focus();
					return button && document.activeElement === button;
				}, choice),
				"N104 keyboard focus reaches the correct choice",
			);
			await page.key("Enter");
		}
		await page.until(
			() =>
				document
					.querySelector(".question.is-current")
					?.classList.contains("is-right"),
			"N104 the correct choice gives a right verdict by " + input,
		);
		await assertHistory("N104 " + input + " keeps the saved history");
	}

	await open(url, null);
	assert.equal(
		await page.read(() => document.querySelector(".world").dataset.state),
		"home",
	);
	await assertHistory("N104 the plain visit keeps the saved history");
}

async function dragChoiceThenClick({ page, tab }) {
	await tab.js("document.fonts.ready.then(() => true)");
	await tab.settle();
	const touch = await page.read(() => navigator.maxTouchPoints > 0);
	const enableTouch = async (enabled) => {
		const reply = await tab.send("Emulation.setTouchEmulationEnabled", {
			enabled,
		});
		assert.equal(reply.message, undefined);
	};
	const mouse = async (type, point, options) => {
		const reply = await tab.send("Input.dispatchMouseEvent", {
			type,
			...point,
			...options,
		});
		assert.equal(reply.message, undefined);
	};
	if (touch) await enableTouch(false);
	try {
		const gesture = await page.read((minimum) => {
			const card = document.querySelector(".question.is-current");
			const choice = card.querySelector(".choice[role=radio]");
			choice.scrollIntoView({ block: "center", behavior: "instant" });
			const text = choice.querySelector(".choice-text > span").firstChild;
			const range = document.createRange();
			range.selectNodeContents(text);
			const [line] = range.getClientRects();
			if (!line) return null;
			const start = {
				x: Math.ceil(line.left) + 1,
				y: (line.top + line.bottom) / 2,
			};
			const end = { x: Math.floor(line.right) - 1, y: start.y };
			if (
				end.x - start.x < minimum ||
				![start, end].every(({ x, y }) =>
					choice.contains(document.elementFromPoint(x, y)),
				)
			)
				return null;
			window.selectionVerdicts = 0;
			new MutationObserver((records) => {
				const classValues = [
					...records.map((record) => record.oldValue),
					card.className,
				];
				for (let index = 1; index < classValues.length; index++) {
					if (
						!classValues[index - 1].split(/\s+/).includes("has-verdict") &&
						classValues[index].split(/\s+/).includes("has-verdict")
					)
						window.selectionVerdicts++;
				}
			}).observe(card, { attributeFilter: ["class"], attributeOldValue: true });
			return { start, end };
		}, MIN_SELECTION_DRAG_PX);
		assert.ok(gesture, "R10 the single-choice text has a reachable drag range");
		const down = { button: "left", buttons: 1, clickCount: 1 };
		const up = { button: "left", buttons: 0, clickCount: 1 };
		await mouse("mouseMoved", gesture.start);
		await mouse("mousePressed", gesture.start, down);
		await mouse("mouseMoved", gesture.end, { button: "left", buttons: 1 });
		await mouse("mouseReleased", gesture.end, up);
		const afterDrag = await page.read(() => ({
			selection: String(getSelection()),
			verdicts: window.selectionVerdicts,
		}));
		assert.ok(
			afterDrag.selection.trim(),
			"R10 the pointer selected choice text",
		);
		assert.equal(
			afterDrag.verdicts,
			0,
			"R10 the drag must leave the question unanswered",
		);

		await page.read(() => getSelection().removeAllRanges());
		await mouse("mousePressed", gesture.start, down);
		await mouse("mouseReleased", gesture.start, up);
		await page.until(
			() => Boolean(document.querySelector(".question.is-current.has-verdict")),
			"R10 the plain click did not show a verdict",
		);
		assert.equal(await page.read(() => window.selectionVerdicts), 1);
	} finally {
		if (touch) await enableTouch(true);
	}
}

export function balloonActionCases({ tab, page, url, reachedState, width }) {
	async function open(state, storage) {
		const address = new URL(state, url).href;
		await page.open(address, storage);
		await page.until(
			reachedState,
			"the action case did not reach its state",
			"cloudballoon",
			address,
		);
	}
	async function press(selector, { scroll = false } = {}) {
		const point = await page.read(
			(target, measure, bringIntoView) => {
				const element = document.querySelector(target);
				// At the viewport edge fractional scroll rounding can cut a control by part of a pixel.
				if (bringIntoView)
					element?.scrollIntoView({ block: "center", behavior: "instant" });
				if (!measure(element)) return null;
				const { left, top, width, height } = element.getBoundingClientRect();
				const x = left + width / 2,
					y = top + height / 2;
				return element.contains(document.elementFromPoint(x, y))
					? { x, y }
					: null;
			},
			selector,
			wholeBalloonControl,
			scroll,
		);
		if (!point)
			throw new Error(selector + " does not have an uncovered hit target");
		for (const type of ["mousePressed", "mouseReleased"]) {
			await tab.send("Input.dispatchMouseEvent", {
				type,
				...point,
				button: "left",
				clickCount: 1,
			});
		}
	}
	async function rowHasColour({ y, left, right, colour }) {
		const x = Math.ceil(left);
		const shot = await tab.send("Page.captureScreenshot", {
			format: "png",
			clip: { x, y, width: Math.floor(right) - x, height: 1, scale: 1 },
			captureBeyondViewport: true,
		});
		if (!shot.data)
			throw new Error("Could not capture selection paint: " + shot.message);
		return readPixelsOfFirstRow(Buffer.from(shot.data, "base64")).some(
			(pixel) => pixel.every((channel, index) => channel === colour[index]),
		);
	}
	const context = { tab, page, open, press, width, url, rowHasColour };
	return BALLOON_ACTIONS.map(([name, run]) => [name, () => run(context)]);
}
