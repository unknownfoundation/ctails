import assert from "node:assert/strict";
import {
	NARROW_PHONE_VIEWPORT,
	HEADING,
	CORNER_INSET,
	DESKTOP_VIEWPORT,
	FOUR_SEATS,
	CEREMONY_DURATION,
	TABLE_VIEWPORTS,
	LADDER_HEIGHTS,
	LADDER_DEFAULT_HEIGHT,
	LADDER_HAND,
	THIS_CARD_MOVES_YOU_PATTERN,
	RUNG_PATTERN,
	SETTINGS_KEY,
	LADDER_REFILL_DEALS,
	DREW_CARD_FIND_PLAY_PATTERN,
	REACH_TOP_WIN_PATTERN,
	EACH_SEAT_STARTS_BASE_PATTERN,
	CHOOSE_RUNGS_PATTERN,
	RIGHT_MOVES_YOU_UP_PATTERN,
	EMPTY_HAND_DRAW_CARD_PATTERN,
	NUMBER_CARD_MOVES_YOU_PATTERN,
	STILL_MOVES_YOU_RUNG_PATTERN,
	COURT_CARD_MOVES_YOU_PATTERN,
	ACE_MOVES_YOU_RUNGS_PATTERN,
} from "./forest-case-values.mjs";
import {
	startPublicGame,
	readSaved,
	savedTableStorage,
	TABLE,
	PLAY_ON,
	GAME_KEY,
	restore,
} from "./forest-checkpoint-actions.mjs";
import {
	shown,
	QUESTION,
	move,
	exists,
	pressed,
	nextHandOrDeck,
} from "./forest-page-observations.mjs";

const registerKeepPlayingEndGameRestoresCases = ({
	testAtViews,
	page,
	inFirstScreen,
	test,
	assertFocus,
}) => {
	registerCatalogueAboutDeckRemainReadableCases({
		testAtViews,
		page,
		inFirstScreen,
		test,
	});

	test("Keep playing after End game restores the question to the saved table", async () => {
		await page.open();
		await startPublicGame({ page, game: "ladder", seats: FOUR_SEATS });
		await page.press(".hand button[data-move]", shown, QUESTION);
		const held = await readSaved(page);
		await page.press("#over", () => document.querySelector("#leave").open);
		assert.ok(
			await page.read(() =>
				document.activeElement.matches("#leave [data-go=resume]"),
			),
		);
		await page.press(
			"#leave [data-go=resume]",
			() =>
				!document.querySelector("#table").dataset.cover &&
				document.querySelector("#question-window").open,
		);
		const restored = await readSaved(page);
		assert.equal(restored.question.id, held.question.id);
		assert.deepEqual(restored.covers, []);
	});

	test("Flash Next gives focus to the first live slot", async () => {
		await page.open("?screen=table&game=flash&state=right&seats=1");
		const card = ".flash-board button";
		await page.press(move("next"), exists, card);
		await assertFocus(page, card);
	});

	const playableHand =
		"#table .seat[aria-current=true] .pick:has([data-playable])";
	return { playableHand };
};

const checkTestAtViews3 = ({ testAtViews, page, playableHand }) => {
	testAtViews({
		name: "show Ladder’s setup and clamped miss at both widths",
		views: TABLE_VIEWPORTS,
		run: async ({ width }) => {
			await page.open("?screen=setup&step=game&game=ladder&seats=4");
			await page.active("#set input[name=length]:checked");
			const setup = await page.read(() => ({
				heights: [...document.querySelectorAll("#set input[name=length]")].map(
					(input) => Number(input.value),
				),
				selected: Number(
					document.querySelector("#set input[name=length]:checked").value,
				),
				captions: document.querySelector("#set input[name=captions][value=on]")
					.checked,
				ready: !document.querySelector("#start").disabled,
			}));
			assert.deepEqual(
				setup,
				{
					heights: LADDER_HEIGHTS,
					selected: LADDER_DEFAULT_HEIGHT,
					captions: true,
					ready: true,
				},
				String(width),
			);
			await page.open("?screen=table&game=ladder&state=your-turn");
			const opening = await page.read(() => ({
				rungs: [
					...document.querySelectorAll(".seat:not([hidden]) progress"),
				].map((bar) => bar.value),
				hands: [...document.querySelectorAll(".seat .hand")].map(
					(hand) => hand.children.length,
				),
				medals: document.querySelectorAll(".rung-bar .place-mark").length,
				board: document.querySelector(".card-figure").textContent,
			}));
			assert.deepEqual(
				opening,
				{
					rungs: [0, 0, 0, 0],
					hands: Array(FOUR_SEATS).fill(LADDER_HAND),
					medals: 0,
					board: "",
				},
				String(width),
			);
			await page.focus(playableHand);
			assert.match(
				(await page.active(".owl-prompt")).text,
				THIS_CARD_MOVES_YOU_PATTERN,
			);
			await page.open("?screen=table&game=ladder&state=rung-down&seats=4");
			await page.active("#question-window .verdict-wrong");
			const affected = await page.read(
				() => document.querySelector(".seat.is-turn").dataset.seat,
			);
			assert.match(
				await page.read(
					(seat) =>
						document.querySelector(`.seat[data-seat="${seat}"] .score`)
							.textContent,
					affected,
				),
				RUNG_PATTERN,
			);
			await page.press(
				move("next"),
				() => !document.querySelector("#question-window").open,
			);
			const rung = await page.read(
				(id) =>
					document.querySelector(`.seat[data-seat="${id}"] progress`).value,
				affected,
			);
			assert.equal(rung, 0);

			await page.open();
			const solo = await startPublicGame({
				page,
				game: "ladder",
				seats: 1,
				options: {
					hideCaptions: true,
				},
			});
			assert.equal(solo.height, LADDER_DEFAULT_HEIGHT);
			assert.equal(
				await page.read(
					() =>
						document.querySelectorAll(".seat[aria-current=true] .hand .caption")
							.length,
				),
				0,
			);
			const settings = await page.read(
				(key) => JSON.parse(localStorage.getItem(key)),
				SETTINGS_KEY,
			);
			assert.equal(settings.tableId, solo.tableId);
			assert.equal(settings.table.captionShown, false);
			await page.open("", {
				storage: { ...savedTableStorage(solo), [SETTINGS_KEY]: settings },
			});
			assert.equal((await page.active(TABLE)).dataset.cover, "paused");
			await page.press(PLAY_ON, exists, playableHand);
			assert.equal(
				await page.read(
					() =>
						document.querySelectorAll(".seat[aria-current=true] .hand .caption")
							.length,
				),
				0,
			);
			await page.press(playableHand, shown, QUESTION);
			assert.equal((await readSaved(page)).question.seats[0], solo.starter);
		},
	});
};

const registerCatalogueAboutDeckRemainReadableCases = ({
	testAtViews,
	page,
	inFirstScreen,
	test,
}) => {
	testAtViews({
		name: "End game holds the question under its confirmation at 320",
		views: [NARROW_PHONE_VIEWPORT],
		run: async () => {
			await page.open("?screen=table&game=last-card&state=question");
			await page.press("#over", () => document.querySelector("#leave").open);
			assert.deepEqual(
				await page.read(() => [
					document.activeElement.matches("#leave [data-go=resume]"),
					Boolean(document.querySelector("dialog:modal")),
					document.querySelector("#question-window").hidden,
				]),
				[true, true, true],
			);
			await page.press(
				"#leave [data-go=resume]",
				() =>
					!document.querySelector("#table").dataset.cover &&
					document.querySelector("#question-window").open,
			);
			assert.ok(await page.read(inFirstScreen, HEADING, CORNER_INSET));
		},
	});

	testAtViews({
		name: "the four ending fireflies rise at distinct times inside the ceremony",
		views: [DESKTOP_VIEWPORT],
		run: async () => {
			await page.open("?screen=end&game=last-card&awards=given");
			await page.until(
				() =>
					document
						.querySelector(".end-animated .podium-firefly")
						?.getAnimations().length,
				"The firefly ceremony did not start",
			);
			const result = await page.read(() => {
				const ending = document.querySelector(".end-animated");
				const flies = [
					...ending
						.querySelector(".end-figure .podium-fireflies")
						.querySelectorAll(".podium-firefly"),
				];
				const flights = flies.map((fly) => fly.getAnimations()[0].effect);
				return {
					delays: flights.map((flight) => flight.getTiming().delay),
					rising: flights.every(
						(flight) =>
							flight.getKeyframes()[0].transform.includes("translateY(") &&
							!flight.getKeyframes()[0].transform.includes("translateY(-"),
					),
					finishes: Math.max(
						...ending
							.getAnimations({ subtree: true })
							.map((animation) => animation.effect.getComputedTiming().endTime),
					),
				};
			});
			assert.equal(new Set(result.delays).size, FOUR_SEATS);
			assert.ok(result.rising);
			assert.equal(
				Math.round(result.finishes),
				CEREMONY_DURATION,
				JSON.stringify(result),
			);
		},
	});

	test("the catalogue, About and deck remain readable with scripts disabled", async () => {
		await page.setScripts(false);
		try {
			await page.open("", { storage: null });
			assert.ok(
				await page.read(() =>
					["main .setup", "noscript", "#about"].every((selector) =>
						document
							.querySelector(selector)
							?.checkVisibility({ visibilityProperty: true }),
					),
				),
			);
			assert.equal(
				await page.read(() =>
					document.querySelector("#about [data-do=close]").checkVisibility(),
				),
				false,
			);
			for (const file of ["rules-last-card.html", "rules-flash.html"]) {
				await page.open("", { file, storage: null });
				assert.ok(
					await page.read(() =>
						document
							.querySelector("main h1")
							?.checkVisibility({ visibilityProperty: true }),
					),
					file,
				);
			}
		} finally {
			await page.setScripts(true);
		}
	});
};

const checkTestAtViews = ({ testAtViews, page, playableHand }) => {
	testAtViews({
		name: "keeps the refill receipt when the new Ladder hand receives focus",
		views: TABLE_VIEWPORTS,
		run: async ({ mobile }) => {
			for (const [seats, seed] of LADDER_REFILL_DEALS) {
				await page.open();
				await page.read((gameSeed) => {
					crypto.getRandomValues = (values) => values.fill(gameSeed);
				}, seed);
				await page.click(".game-open[data-game=ladder]");
				await page.click(`#set input[name=seats][value="${seats}"]`);
				await page.click('#set[data-page="1"] .set-next');
				await page.click("#set input[name=answers][value=aloud]");
				await page.click(
					`#set input[name=length][value="${LADDER_HEIGHTS.at(-1)}"]`,
				);
				if (await page.read(pressed, "#set .chip[data-area=all]"))
					await page.click("#set .chip[data-area=all]");
				if (!(await page.read(pressed, "#set .chip[data-area=cost]")))
					await page.click("#set .chip[data-area=cost]");
				await page.press("#start", exists, playableHand);
				assert.deepEqual(
					await page.read(() =>
						[...document.querySelectorAll(".seat:not([hidden]) progress")].map(
							(bar) => ({
								rung: bar.value,
								target: bar.max,
							}),
						),
					),
					Array(seats).fill({ rung: 0, target: LADDER_HEIGHTS.at(-1) }),
				);
				for (let turn = 0; turn < seats * LADDER_HAND; turn++) {
					await page.press(playableHand, shown, QUESTION);
					await page.press(
						move("show"),
						exists,
						`${QUESTION} [data-verdict-pick=wrong]`,
					);
					await page.press(
						`${QUESTION} [data-verdict-pick=wrong]`,
						exists,
						move("next"),
					);
					await page.press(
						move("next"),
						nextHandOrDeck,
						playableHand,
						GAME_KEY,
					);
				}
				await page.press("#draw-card", exists, playableHand);
				const refilled = await readSaved(page);
				assert.equal(refilled.takenThisTurn, 1);
				const card = await page.until(
					(selector) =>
						document.activeElement === document.querySelector(selector),
					"Continue did not focus the only drawn card",
					playableHand,
				);
				assert.equal(card, true);
				const expectsReceipt = new RegExp(DREW_CARD_FIND_PLAY_PATTERN);
				const expectsStakes = new RegExp(THIS_CARD_MOVES_YOU_PATTERN);
				const owl = async () => (await page.active(".owl-prompt")).text;
				assert.match(await owl(), expectsReceipt);
				assert.match(await owl(), expectsStakes);
				await page.key("Tab");
				assert.match(await owl(), expectsReceipt);
				await restore(page, refilled);
				await page.focus(playableHand);
				assert.match(await owl(), expectsReceipt);
				assert.match(await owl(), expectsStakes);
				await page.pointer(playableHand, { touch: mobile });
				if (mobile) {
					await page.until(
						exists,
						"The drawn card did not lift on the first tap",
						".hand li.picked",
					);
					assert.match(await owl(), expectsReceipt);
					await page.pointer(playableHand, { touch: mobile });
				}
				await page.until(
					shown,
					"The drawn card did not open its question",
					QUESTION,
				);
				assert.match(
					await page.read(
						() => document.querySelector(".owl-prompt").textContent,
					),
					expectsStakes,
				);
			}
		},
	});
};

const checkTestAtViews2 = ({ testAtViews, page }) => {
	testAtViews({
		name: "presents the complete Ladder turn on its rules page, reached from the catalogue and the live table",
		views: TABLE_VIEWPORTS,
		run: async ({ width }) => {
			await page.open();
			assert.equal(
				await page.read(() =>
					document
						.querySelector(".game[data-game=ladder] .game-rules")
						.getAttribute("href"),
				),
				"rules-ladder.html",
			);
			await page.open("?screen=table&game=ladder&state=your-turn");
			assert.equal(
				await page.read(() =>
					document.querySelector("#rules-open").getAttribute("href"),
				),
				"rules-ladder.html",
			);
			await page.open("", { file: "rules-ladder.html" });
			const rules = await page.words("main");
			for (const line of [
				new RegExp(REACH_TOP_WIN_PATTERN),
				new RegExp(EACH_SEAT_STARTS_BASE_PATTERN),
				new RegExp(CHOOSE_RUNGS_PATTERN),
				new RegExp(RIGHT_MOVES_YOU_UP_PATTERN),
				new RegExp(EMPTY_HAND_DRAW_CARD_PATTERN),
				new RegExp(NUMBER_CARD_MOVES_YOU_PATTERN),
				new RegExp(STILL_MOVES_YOU_RUNG_PATTERN),
				new RegExp(COURT_CARD_MOVES_YOU_PATTERN),
				new RegExp(ACE_MOVES_YOU_RUNGS_PATTERN),
			])
				assert.match(rules, line, `at ${width}`);
		},
	});
};

export const registerEndingAndLadderCases = ({
	testAtViews,
	page,
	inFirstScreen,
	test,
	assertFocus,
}) => {
	const { playableHand } = registerKeepPlayingEndGameRestoresCases({
		testAtViews,
		page,
		inFirstScreen,
		test,
		assertFocus,
	});
	checkTestAtViews3({ testAtViews, page, playableHand });

	checkTestAtViews({ testAtViews, page, playableHand });

	checkTestAtViews2({ testAtViews, page });
};
