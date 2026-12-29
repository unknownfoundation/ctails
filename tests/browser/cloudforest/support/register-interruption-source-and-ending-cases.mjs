import assert from "node:assert/strict";
import {
	expectedSourceTargets,
	readSourceTargets,
	SOURCE_EDGE_SAMPLE,
} from "../../shared/support/addresses/source-targets.mjs";
import {
	TABLE_VIEWPORTS,
	FLIGHT_CLOCK_TOLERANCE_MS,
	VERDICT_SOURCE_TARGET,
	PHONE_VIEWPORT,
	DESKTOP_VIEWPORT,
	FOUR_SEATS,
	CORNER_INSET,
	WHOLE_PIXEL,
	HEADING,
	TABLE_STATE_ADDRESSES,
} from "./forest-case-values.mjs";
import {
	GAME_KEY,
	startPublicGame,
	readSaved,
	PLAY_ON,
} from "./forest-checkpoint-actions.mjs";
import { PAUSED_END } from "./forest-page-actions.mjs";
import { shown, QUESTION } from "./forest-page-observations.mjs";

const checkTestAtViews = ({ testAtViews, page }) => {
	testAtViews({
		name: "End game stays disabled until both interruptions clear",
		views: TABLE_VIEWPORTS,
		run: async () => {
			const setVisibility = (isHidden) =>
				page.read((hide) => {
					if (hide)
						Object.defineProperty(document, "hidden", {
							value: true,
							configurable: true,
						});
					else Reflect.deleteProperty(document, "hidden");
					document.dispatchEvent(new Event("visibilitychange"));
				}, isHidden);
			const setSleep = (asleep) =>
				page.read(
					(value) =>
						document.dispatchEvent(new Event(value ? "freeze" : "resume")),
					asleep,
				);
			const waitForCovers = (covers) =>
				page.until(
					(pointer, reasons) => {
						const saved = JSON.parse(
							localStorage.getItem(localStorage.getItem(pointer)),
						);
						return (
							reasons.length === saved?.covers.length &&
							reasons.every((reason) => saved.covers.includes(reason))
						);
					},
					"The table did not publish its cover reasons",
					GAME_KEY,
					covers,
				);
			for (const [first, second] of [
				[setVisibility, setSleep],
				[setSleep, setVisibility],
			]) {
				await page.open();
				const saved = await startPublicGame({ page, game: "flash", seats: 2 });
				await page.press(
					"#pause",
					() => document.querySelector("#table").dataset.cover === "paused",
				);
				await setVisibility(true);
				await waitForCovers(["pause", "away"]);
				await setSleep(true);
				await waitForCovers(["pause", "away", "sleep"]);
				const canEnd = () =>
					page.read(
						(selector) => !document.querySelector(selector).disabled,
						PAUSED_END,
					);
				assert.equal(await canEnd(), false);
				await first(false);
				await waitForCovers([
					"pause",
					first === setVisibility ? "sleep" : "away",
				]);
				assert.equal(await canEnd(), false);
				await second(false);
				await waitForCovers(["pause"]);
				assert.equal(await canEnd(), true);
				assert.equal((await readSaved(page)).tableId, saved.tableId);
				await page.press(
					PLAY_ON,
					() => document.querySelector("#table").dataset.cover === "",
				);
			}
		},
	});
};

const prepareTestAtViews = ({ testAtViews, page }) => {
	testAtViews({
		name: "a mouse plays at once and touch lifts before the answer clock starts",
		views: TABLE_VIEWPORTS,
		run: async () => {
			const pick = "#table .seat.is-turn .hand button[data-move]";
			const activate = async (pointerType) => {
				await page.read(
					(type) =>
						document
							.querySelector("#table .seat.is-turn .hand button[data-move]")
							.dispatchEvent(
								new PointerEvent("click", {
									bubbles: true,
									pointerType: type,
									detail: 1,
								}),
							),
					pointerType,
				);
			};
			await page.open("?screen=table&game=last-card&state=your-turn");
			await activate("mouse");
			await page.until(shown, "A mouse click did not play", QUESTION);
			await page.open("?screen=table&game=last-card&state=your-turn");
			await activate("touch");
			assert.ok(
				await page.read(() => document.querySelector("#table .hand .picked")),
			);
			assert.equal(await page.read(shown, QUESTION), false);
			await activate("touch");
			await page.until(shown, "A second touch did not play", QUESTION);

			await page.open();
			await startPublicGame({ page, game: "last-card", seats: 2 });
			await page.press(pick, shown, QUESTION);
			const saved = await readSaved(page);
			assert.ok(
				saved.answerLeftMs >= saved.answerMs - FLIGHT_CLOCK_TOLERANCE_MS,
				"The flight consumed answer time",
			);
		},
	});

	const inFirstScreen = (selector, inset, rounding = 0) => {
		const element = document.querySelector(selector);
		if (!element?.checkVisibility()) return false;
		const { left, top, right, bottom, width, height } =
			element.getBoundingClientRect();
		const x = [left + inset, left + width / 2, right - inset],
			y = [top + inset, top + height / 2, bottom - inset];
		return (
			width > 0 &&
			height > 0 &&
			top >= 0 &&
			bottom <= innerHeight + rounding &&
			left >= 0 &&
			right <= innerWidth &&
			[
				[x[1], y[1]],
				[x[0], y[0]],
				[x[2], y[0]],
				[x[0], y[2]],
				[x[2], y[2]],
			].every(([px, py]) => element.contains(document.elementFromPoint(px, py)))
		);
	};
	return { inFirstScreen };
};

const checkTestAtViews2 = ({ testAtViews, page }) => {
	testAtViews({
		name: "Forest About gives each AWS reference the family inline link",
		views: TABLE_VIEWPORTS,
		run: async () => {
			await page.open("?screen=home&dialog=about");
			const links = await page.read(() =>
				[
					...document.querySelectorAll(
						'#about :is([data-notice="icons"],[data-part="facts"]) .source-link',
					),
				].map((link) => ({
					name: link.textContent.trim(),
					tab: link.target,
					face: getComputedStyle(link).backgroundColor,
					underlined: getComputedStyle(link).textDecorationLine === "underline",
					inline: getComputedStyle(link).display === "inline",
				})),
			);
			assert.deepEqual(
				links,
				[
					"AWS’s documentation",
					"AWS glossary",
					"AWS lifecycle list",
					"AWS Architecture Icons",
					"AWS site terms",
				].map((name) => ({
					name,
					tab: "_blank",
					face: "rgba(0, 0, 0, 0)",
					underlined: true,
					inline: true,
				})),
			);
		},
	});

	testAtViews({
		name: "Forest’s verdict keeps all three source targets clear",
		views: TABLE_VIEWPORTS,
		run: async () => {
			await page.open("?screen=table&game=last-card&state=right");
			await page.active(".why .source-links a");
			assert.deepEqual(
				await page.read(
					readSourceTargets,
					".why .source-links .source-link",
					SOURCE_EDGE_SAMPLE,
				),
				expectedSourceTargets(
					["Cloud Soup", "AWS page", "Search the web"],
					VERDICT_SOURCE_TARGET,
				),
			);
		},
	});
};

const checkTestAtViews3 = ({ testAtViews, viewport, page, inFirstScreen }) => {
	testAtViews({
		name: `setup, About and play each fit one window at ${viewport.width}`,
		views: [viewport],
		run: async () => {
			for (const [address, selectors] of [
				[
					"?screen=setup&step=game&game=last-card&seats=4",
					["#set-heading", "#start", "#set .set-back"],
				],
				[
					"?screen=home&dialog=about",
					["#about-heading", "#about [data-do=close]"],
				],
				[
					"?screen=table&game=last-card&state=question",
					[HEADING, `${QUESTION} .question-actions button`],
				],
				[
					"?screen=table&game=last-card&state=question&pause=pressed",
					["#cover-heading", PLAY_ON],
				],
			]) {
				await page.open(address);
				if (TABLE_STATE_ADDRESSES.includes(address)) {
					assert.equal(
						await page.read(
							() => document.querySelectorAll("dialog:modal").length,
						),
						0,
						`${address} lies on the table, not over it`,
					);
					for (const selector of selectors)
						assert.ok(
							await page.read(inFirstScreen, selector, CORNER_INSET),
							selector,
						);
					continue;
				}
				assert.equal(
					await page.read(
						() => document.querySelectorAll("dialog:modal").length,
					),
					1,
				);
				assert.ok(
					await page.read(() => {
						const sheet = document.querySelector("dialog:modal");
						const swatch = document.createElement("span");
						swatch.style.backgroundColor = "var(--sheet-veil)";
						sheet.append(swatch);
						const shared = getComputedStyle(swatch).backgroundColor;
						swatch.remove();
						return (
							getComputedStyle(sheet, "::backdrop").backgroundColor ===
								shared && shared !== "rgba(0, 0, 0, 0)"
						);
					}),
					`${address} family veil`,
				);
				for (const selector of selectors)
					assert.ok(
						await page.read(inFirstScreen, selector, CORNER_INSET),
						selector,
					);
			}
		},
	});
};

export const registerInterruptionSourceAndEndingCases = ({
	testAtViews,
	page,
}) => {
	checkTestAtViews({ testAtViews, page });

	const { inFirstScreen } = prepareTestAtViews({ testAtViews, page });

	checkTestAtViews2({ testAtViews, page });

	for (const viewport of [PHONE_VIEWPORT, DESKTOP_VIEWPORT]) {
		testAtViews({
			name: `both ending actions stay reachable with four seats at ${viewport.width}`,
			views: [viewport],
			run: async () => {
				await page.open("?screen=end&game=last-card&awards=given");
				await page.read(async () => {
					const animations = document
						.querySelector("#end")
						.getAnimations({ subtree: true })
						.filter((animation) =>
							Number.isFinite(animation.effect.getComputedTiming().endTime),
						);
					await Promise.all(
						animations.map((animation) =>
							animation.finished.catch((error) => {
								if (error.name !== "AbortError") throw error;
							}),
						),
					);
				});
				await page.until(
					() =>
						!document.querySelector("#end").classList.contains("end-animated"),
					"the ceremony finishes",
				);
				assert.equal(
					await page.read(
						() => document.querySelectorAll("#end .end-seat").length,
					),
					FOUR_SEATS,
				);
				for (const selector of ["#end-again", "#end-other"]) {
					await page.read(
						(target) =>
							document
								.querySelector(target)
								.scrollIntoView({ block: "center", behavior: "instant" }),
						selector,
					);
					assert.ok(
						await page.read(inFirstScreen, selector, CORNER_INSET),
						selector,
					);
				}
				assert.ok(
					await page.read(
						() => document.documentElement.scrollWidth <= innerWidth,
					),
				);
				if (viewport.mobile) {
					assert.ok(
						await page.read(() =>
							[...document.querySelectorAll(".end-seat")].every((seat) => {
								const outline = seat.getBoundingClientRect();
								const [portrait, details] = [
									".podium-animal",
									".end-seat-details",
								].map((selector) =>
									seat.querySelector(selector).getBoundingClientRect(),
								);
								const fits = (box) =>
									box.width > 0 &&
									box.height > 0 &&
									box.left >= 0 &&
									box.right <= innerWidth &&
									box.left >= outline.left &&
									box.right <= outline.right &&
									box.top >= outline.top &&
									box.bottom <= outline.bottom;
								const winner = seat.querySelector(".end-figure");
								const figure = winner.getBoundingClientRect();
								const stump = winner
									.querySelector(".podium-stump")
									.getBoundingClientRect();
								const portraitFits =
									seat.dataset.place === "1"
										? fits(stump) && figure.bottom <= details.top
										: fits(portrait) && portrait.right <= details.left;
								return (
									portraitFits &&
									fits(details) &&
									[
										...seat.querySelectorAll(
											".end-seat-details > :not(.visually-hidden,.end-tied-badge)",
										),
									].every((label) => fits(label.getBoundingClientRect()))
								);
							}),
						),
						"every portrait and label fits its seat row",
					);
					const footer = ".foot [data-opens=about]";
					await page.read(
						(selector) =>
							document.querySelector(selector).scrollIntoView({ block: "end" }),
						footer,
					);
					assert.ok(
						await page.read(inFirstScreen, footer, CORNER_INSET, WHOLE_PIXEL),
						footer,
					);
				}
				assert.deepEqual(
					await page.read(() =>
						[...document.querySelectorAll("#end-again,#end-other")].map(
							(action) => {
								action.focus();
								return getComputedStyle(action).textDecorationLine;
							},
						),
					),
					["none", "none"],
				);
			},
		});

		checkTestAtViews3({ testAtViews, viewport, page, inFirstScreen });
	}
	return { inFirstScreen };
};
