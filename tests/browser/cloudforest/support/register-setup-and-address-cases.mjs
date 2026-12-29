import assert from "node:assert/strict";
import { forestControl } from "../../shared/support/addresses/measure-forest-control.mjs";
import {
	TABLE_VIEWPORTS,
	COLLECT_OPENING_HAND,
	COLLECT_HAND,
	COLLECT_PHONE_CARD,
	PHONE_HAND_STEP,
	COLLECT_PHONE_LANE,
	DESKTOP_VIEWPORT,
	PHONE_VIEWPORT,
	GAME_STEP,
	TABLE_STEP,
	CORNER_INSET,
	SUITS,
	CONE_LEAF_ACORN_MUSHROOM_EXPRESSION,
	WHAT_HOW_WORKS_WHEN_PATTERN,
	HEADING,
	REMAINING,
	REMOVED_INSTRUCTIONS,
	SAY_YOUR_ANSWER_ALOUD_PATTERN,
	CORRECT_ANSWER_PATTERN,
	CHANGE_UNTIL_YOU_CONFIRM_PATTERN,
	YOUR_ANSWER_EXPRESSION,
} from "./forest-case-values.mjs";
import {
	exists,
	QUESTION,
	enabled,
	move,
} from "./forest-page-observations.mjs";
import {
	readSaved,
	startPublicGame,
	TABLE,
	PLAY_ON,
	GAME_KEY,
} from "./forest-checkpoint-actions.mjs";

const checkTestAtViews = ({ testAtViews, page }) => {
	testAtViews({
		name: "Collect keeps the lower-left service icon whole in a seven-card hand",
		views: TABLE_VIEWPORTS,
		run: async ({ mobile }) => {
			await page.open("?screen=table&game=collect&state=your-turn");
			const opening = await page.read(() => {
				const hand = document.querySelector(".seat.is-turn .hand");
				const second = document.querySelector(
					".seat:not(.is-turn) .hand li[data-card]",
				);
				const extra = second.cloneNode(true);
				extra.style.setProperty("--index", hand.children.length);
				const old = hand.children.length;
				hand.append(extra);
				window.dispatchEvent(new Event("resize"));
				return old;
			});
			assert.equal(
				opening,
				COLLECT_OPENING_HAND,
				"the game opens with six cards before the rail is stressed",
			);
			await page.read(() =>
				Promise.all(
					document
						.getAnimations()
						.filter((animation) => animation.effect?.target?.closest?.(".hand"))
						.map((animation) => animation.finished.catch(() => undefined)),
				),
			);
			const result = await page.read(() => {
				const hand = document.querySelector(".seat.is-turn .hand");
				const faces = [...hand.querySelectorAll(".collect-face")];
				const cards = faces.map((face) => face.getBoundingClientRect());
				const frames = faces.map((face) =>
					face.querySelector(".caption .icon-backing").getBoundingClientRect(),
				);
				const boxes = frames.every((icon, index) => {
					const card = cards[index];
					return (
						icon.left > card.left &&
						icon.right < card.left + card.width / 2 &&
						icon.top > card.top + card.height / 2 &&
						icon.bottom < card.bottom &&
						(!cards[index + 1] || icon.right <= cards[index + 1].left)
					);
				});
				return {
					count: cards.length,
					card: cards[0]?.width,
					step: cards[1]?.left - cards[0]?.left,
					boxes,
					oneRow: cards.every((card) => Math.abs(card.top - cards[0].top) <= 1),
					rails: hand.clientWidth,
					icons: faces.map(
						(face) => face.querySelectorAll(".icon-backing").length,
					),
				};
			});
			assert.equal(result.count, COLLECT_HAND);
			assert.deepEqual(result.icons, Array(COLLECT_HAND).fill(1));
			assert.ok(
				result.boxes,
				"every icon sits inside the lower-left corner, clear of the next card",
			);
			if (mobile)
				assert.deepEqual(
					[result.card, result.step, result.rails, result.oneRow],
					[COLLECT_PHONE_CARD, PHONE_HAND_STEP, COLLECT_PHONE_LANE, true],
				);
		},
	});
};

const checkViewportDesktopViewportPhoneViewport = ({
	testAtViews,
	page,
	inFirstScreen,
}) => {
	for (const viewport of [DESKTOP_VIEWPORT, PHONE_VIEWPORT])
		testAtViews({
			name:
				"setup keeps Start pinned and puts the first area row with its heading at " +
				viewport.width,
			views: [viewport],
			run: async () => {
				const heights = [];
				for (const step of viewport.mobile
					? [GAME_STEP]
					: [TABLE_STEP, GAME_STEP]) {
					await page.open(
						`?screen=setup&step=${step === 2 || step === "2" ? "players" : "game"}&game=collect&seats=4`,
					);
					if (step === GAME_STEP)
						await page.until(
							() =>
								document
									.querySelector("#start")
									.getAttribute("aria-disabled") !== "true",
							"The length offer did not settle",
						);
					const layout = await page.read((currentStep) => {
						const region = document.querySelector(".set-pages");
						const heading = region.querySelector(
							`[data-page-of="${currentStep - 1}"] h3`,
						);
						const foot = document
							.querySelector(".set-foot")
							.getBoundingClientRect();
						const chips = [
							...region.querySelectorAll(".area-chips .chip"),
						].filter((visibleChip) => visibleChip.checkVisibility());
						const areas = region.querySelector("#areas-head");
						const limit = region.getBoundingClientRect().bottom;
						const first = chips[0]?.getBoundingClientRect();
						const firstRowWhole =
							!first ||
							(areas.getBoundingClientRect().top >=
								region.getBoundingClientRect().top &&
								first.bottom <= limit);
						const after = heading.nextElementSibling;
						region.scrollTop = region.scrollHeight;
						// the window pads by the family inset and parts its footer by a gap and a rule, which the page's room gives up
						const probe = document.createElement("span");
						probe.style.cssText =
							"padding:var(--window-row-gap) var(--panel-padding);border-top:var(--line) solid";
						document.body.append(probe);
						const style = getComputedStyle(probe);
						const footerRoom =
							2 * parseFloat(style.paddingTop) +
							2 * parseFloat(style.paddingLeft) +
							parseFloat(style.borderTopWidth);
						probe.remove();
						return {
							gap:
								after.getBoundingClientRect().top -
								heading.getBoundingClientRect().bottom,
							footerRoom,
							firstRowWhole,
							lastArea:
								!chips.length ||
								chips.at(-1).getBoundingClientRect().bottom <= limit,
							foot: foot.top,
							footAfter: document
								.querySelector(".set-foot")
								.getBoundingClientRect().top,
						};
					}, step);
					heights.push(layout.gap);
					assert.ok(
						layout.firstRowWhole && layout.lastArea,
						JSON.stringify(layout),
					);
					assert.equal(layout.footAfter, layout.foot);
				}
				if (!viewport.mobile) assert.equal(heights[0], heights[1]);
				assert.ok(await page.read(inFirstScreen, "#start", CORNER_INSET));
				const chip = "#set .chip[data-area=storage]";
				const picked = await page.read(
					(selector) =>
						document.querySelector(selector).getAttribute("aria-pressed"),
					chip,
				);
				await page.click(chip);
				assert.notEqual(
					await page.read(
						(selector) =>
							document.querySelector(selector).getAttribute("aria-pressed"),
						chip,
					),
					picked,
				);
			},
		});
};

const registerSuitPickerNamesSuitShapesCases = ({
	test,
	page,
	assertFocus,
}) => {
	test("the suit picker names its suit shapes accessibly", async () => {
		await page.open("?screen=table&game=last-card&state=suit-choice");
		const shapes = await page.read(() =>
			[...document.querySelectorAll(".suits button")].map((element) => {
				const suit = element.querySelector("svg[role=img]");
				return {
					name:
						suit?.getAttribute("aria-label") ||
						suit?.querySelector("title")?.textContent.trim(),
					text: element.innerText,
				};
			}),
		);
		assert.equal(shapes.length, SUITS);
		assert.ok(
			shapes.every((shape) =>
				CONE_LEAF_ACORN_MUSHROOM_EXPRESSION.test(shape.name),
			),
		);
		for (const { text } of shapes)
			assert.doesNotMatch(text, WHAT_HOW_WORKS_WHEN_PATTERN);
	});

	test("the actual ask is the focused question heading", async () => {
		await page.open("?screen=table&game=last-card&state=question");
		assert.equal((await page.active(HEADING)).text, "Name the service.");
		await assertFocus(page, HEADING);
	});

	test("the answer retains its explanation and source without the repeated quote", async () => {
		await page.open(
			"?screen=table&game=last-card&state=wrong&example=long-explanation",
		);
		assert.ok((await page.active(".why .from")).text.trim());
		await page.active(".why .source-links a");
		assert.equal(
			await page.read(exists, ".question-content blockquote"),
			false,
		);
	});

	for (const [query, selector] of [
		[
			"?screen=table&game=last-card&state=your-turn",
			".seat.is-turn .hand .caption",
		],
		[
			"?screen=table&game=last-card&state=time-up",
			'[data-label="verdict.noAnswer"]',
		],
	])
		test(`displays the word at ${query} ${selector}`, async () => {
			await page.open(query);
			assert.ok((await page.active(selector)).text.trim());
		});

	test("starts and restores a live table and keeps the sound in its address", async () => {
		const query = "?sound=off";
		await page.open(query);
		assert.equal(await page.read(() => location.search), "?sound=off");
		assert.equal(
			await readSaved(page),
			null,
			"The visit starts without a table",
		);
		const table = await startPublicGame({ page, game: "ladder", seats: 2 });
		await page.until(
			() => document.querySelector("main").dataset.screen === "play",
			"Ladder did not start",
		);
		await page.active("#pause");
		assert.equal(await page.read(() => location.search), "?sound=off");
		assert.equal(table.game, "ladder");
		await page.reload();
		assert.equal(
			(await readSaved(page))?.tableId,
			table.tableId,
			"The reload restores the same table",
		);
		await page.until(
			() =>
				document.querySelector("main").dataset.screen === "play" &&
				document.querySelector("#table")?.dataset.cover === "paused",
			"The restored table did not settle on its pause cover",
		);
		assert.equal((await page.active(TABLE)).dataset.cover, "paused");
		assert.equal((await readSaved(page))?.tableId, table.tableId);
		await page.press(
			PLAY_ON,
			() => !document.querySelector("#table").dataset.cover,
		);
		assert.equal(
			(await readSaved(page))?.tableId,
			table.tableId,
			"Resume keeps the restored table",
		);
	});
};

const registerTableStartsInMemoryBrowserCases = ({ test, page }) => {
	test("a table starts in memory when browser storage cannot keep it", async () => {
		await page.open();
		await page.read((key) => {
			const write = Storage.prototype.setItem;
			Storage.prototype.setItem = {
				setItem(name, value) {
					if (name === key)
						throw new DOMException(
							"The checkpoint was refused",
							"QuotaExceededError",
						);
					return write.call(this, name, value);
				},
			}.setItem;
		}, GAME_KEY);
		await page.click(".game-open[data-game=ladder]");
		await page.click("#set .set-next");
		await page.click("#start");
		await page.until(
			() =>
				document.querySelector("#set").hidden &&
				document.querySelector(".page-notice:popover-open"),
			"Start did not show the storage notice",
		);
		assert.equal(
			await page.read(() => document.querySelector("main").dataset.screen),
			"play",
		);
		assert.equal(await readSaved(page), null);
	});

	test("catalogue, setup and deck omit visible remaining counts", async () => {
		await page.open();
		assert.deepEqual(
			await page.read(() =>
				[...document.querySelectorAll(".games .game-open")].map(
					(button) => button.dataset.game,
				),
			),
			["last-card", "ladder", "collect", "flash"],
		);
		assert.doesNotMatch(await page.words("#setup"), REMAINING);
		await page.click(".game-open[data-game=ladder]");
		for (const step of ["1", "2"]) {
			await page.until(
				forestControl,
				`Ladder did not open setup page ${step}`,
				`#set[data-page="${step}"]`,
				"read",
			);
			assert.doesNotMatch(await page.words("#set", { step }), REMAINING);
			if (step !== "2") await page.click("#set .set-next");
		}
		await page.active("#start");
		for (const file of ["rules-last-card.html", "rules-flash.html"]) {
			await page.open("", { file });
			assert.doesNotMatch(await page.words("main"), REMAINING);
		}
	});

	test("the remaining instructions still lead to choices, the spoken ask and Next", async () => {
		for (const [query, control] of [
			["?screen=table&game=last-card&state=question", ".confirm"],
			["?screen=table&game=ladder&state=question", ".confirm"],
			["?screen=table&game=collect&state=question", ".confirm"],
			[
				"?screen=table&game=last-card&state=question&answers=aloud",
				".show-ans",
			],
			["?screen=table&game=collect&state=right", "[data-game-go=next]"],
		]) {
			await page.open(query);
			await page.active(`${QUESTION} ${control}`);
			const { gameState: phase } = (await page.active(TABLE)).dataset;
			const words = await page.words(QUESTION, { phase });
			assert.ok(words.trim(), query);
			assert.doesNotMatch(words, REMOVED_INSTRUCTIONS, query);
			const params = new URLSearchParams(query);
			if (params.get("answers") === "aloud")
				assert.match(words, SAY_YOUR_ANSWER_ALOUD_PATTERN);
			if (params.get("state") === "right")
				assert.match(words, CORRECT_ANSWER_PATTERN);
		}
	});
};

const registerPickedSpokenAnswersKeepLabelsCases = ({ test, page }) => {
	test("picked and spoken answers keep the labels in the question window", async () => {
		await page.open("?screen=table&game=last-card&state=question&seats=2");
		assert.equal((await page.active(TABLE)).dataset.seats, "2");
		await page.read(() => {
			window.questionBeforeConfirm = document.querySelector("#question-window");
		});
		await page.press(
			`${QUESTION} .choices button`,
			enabled,
			`${QUESTION} .confirm`,
		);
		assert.doesNotMatch(
			await page.words(QUESTION),
			CHANGE_UNTIL_YOU_CONFIRM_PATTERN,
		);
		const answer = () =>
			document.querySelector("#table").dataset.questionFace === "answer";
		await page.press(`${QUESTION} .confirm`, answer);
		assert.ok(
			await page.read(
				() =>
					window.questionBeforeConfirm ===
					document.querySelector("#question-window"),
			),
		);
		await page.until(
			(selector) => document.activeElement === document.querySelector(selector),
			"The picked verdict did not return focus to the ask",
			HEADING,
		);
		const words = await page.words(QUESTION);
		assert.match(words, YOUR_ANSWER_EXPRESSION);
		assert.match(words, CORRECT_ANSWER_PATTERN);
		await page.active(move("next"));

		await page.open(
			"?screen=table&game=last-card&state=question&answers=aloud",
		);
		await page.press(`${QUESTION} .show-ans`, answer);
		assert.match(await page.words(QUESTION), CORRECT_ANSWER_PATTERN);
		await page.active(`${QUESTION} [data-verdict-pick=right]`);
	});
};

export const registerSetupAndAddressCases = ({
	testAtViews,
	page,
	inFirstScreen,
	test,
	assertFocus,
}) => {
	checkTestAtViews({ testAtViews, page });

	checkViewportDesktopViewportPhoneViewport({
		testAtViews,
		page,
		inFirstScreen,
	});

	registerSuitPickerNamesSuitShapesCases({ test, page, assertFocus });

	registerTableStartsInMemoryBrowserCases({ test, page });

	registerPickedSpokenAnswersKeepLabelsCases({ test, page });
};
