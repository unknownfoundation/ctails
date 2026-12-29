import assert from "node:assert/strict";
import {
	forest,
	ruleBook,
} from "../../../../src/cloudforest/build/content/page-data.mjs";
import { forestControl } from "../../shared/support/addresses/measure-forest-control.mjs";
import {
	SHORTEST_LADDER_HEIGHT,
	FLASH_SEAT_COUNTS,
	BOARD_CASE_SEATS,
	TABLE_VIEWPORTS,
	PHONE_VIEWPORT,
	FLASH_RELOAD_SEED,
	FLASH_BOARD_BY_SEATS,
	LADDER_TURN_ALLOWANCE,
	FLASH_GAME_KEY,
	HEADING,
	RANK_PATTERN,
	CONE_LEAF_ACORN_MUSHROOM_PATTERN,
} from "./forest-case-values.mjs";
import {
	readSaved,
	GAME_KEY,
	waitForRestoredQuestion,
	TABLE,
	PLAY_ON,
} from "./forest-checkpoint-actions.mjs";
import { readNames, forestEngine } from "./forest-ending-proof.mjs";
import {
	shown,
	enabled,
	move,
	exists,
	QUESTION,
	hidden,
} from "./forest-page-observations.mjs";

const checkEqual2 = async ({ page, boardSize, boards }) => {
	assert.equal((await readSaved(page)).zones.laid.length, boardSize);
	const marker = await page.read(
		() => document.querySelector(".card-figure").textContent,
	);
	// the figure counts the boards left, as the deck games count their decks
	assert.equal(marker, boards === 2 ? "Board 2 of 2" : "");
};

const checkSeatPrepareFlashShownDrawIsFlashPageCard = async ({
	isFlash,
	page,
	card,
	boards,
	boardSize,
	game,
	starter,
	turn,
}) => {
	const { seat } = await prepareIsFlashPageReadShownDraw({
		isFlash,
		page,
		card,
		boards,
		boardSize,
		game,
		stepState: { turn },
	});
	await page.press(move("show"), exists, move("mark"));
	await page.press(
		QUESTION +
			" [data-verdict-pick=" +
			(seat === starter ? "right" : "wrong") +
			"]",
		exists,
		move("next"),
	);
	return await readSaved(page);
};

const prepareIsFlashTurnBoardsBoardSizeAssert = async ({
	isFlash,
	boards,
	boardSize,
	page,
	turns,
	game,
	turn,
	last,
}) => {
	if (isFlash && turn === (boards - 1) * boardSize) {
		assert.equal(last?.phase, "judged");
		await page.reload();
		await waitForRestoredQuestion(page, last);
		assert.deepEqual((await readSaved(page)).question, last.question);
		await page.press(PLAY_ON, exists, move("next"));
	}
	const lastAction = JSON.parse((await page.active(move("next"))).dataset.move);
	const terminal = isFlash
		? turn === turns - 1
		: Boolean(
				forestEngine(game).applyTableAction(last, {
					...lastAction,
					tableId: last.tableId,
					revision: last.revision,
					now: last.runningSince ?? 0,
				}).table.endReason,
			);
	return { terminal, lastAction };
};

const checkEqual = async ({ page }) => {
	assert.equal(
		await page.read(
			() =>
				document
					.querySelector("#set input[name=length]:checked")
					?.checkVisibility() ?? false,
		),
		false,
	);
};

const prepareIsFlashPageReadShownDraw = async ({
	isFlash,
	page,
	card,
	boards,
	boardSize,
	game,
	stepState,
}) => {
	if (!isFlash && (await page.read(shown, "#draw-card")))
		await page.press("#draw-card", enabled, card);
	const selected = await page.active(card);
	const { id, seat } = JSON.parse(selected.dataset.move);
	await page.press(card, forestControl, move("show"), "read");
	if (
		stepState.turn === 0 ||
		(isFlash && boards === 2 && stepState.turn === boardSize)
	) {
		const saved = await readSaved(page);
		assert.equal(saved.game, game);
		assert.equal(saved.question.placeId ?? saved.question.slotId, id);
		assert.ok(saved.revision > 0);
		if (isFlash && stepState.turn === boardSize) {
			assert.equal(
				await page.read(
					() => document.querySelector(".card-figure").textContent,
				),
				"Board 1 of 2",
			);
			assert.ok(
				await page.read(() =>
					document.querySelector(".card-figure").hasAttribute("data-last-deck"),
				),
			);
			assert.equal(saved.zones.laid.length, boardSize);
		}
		if (isFlash) {
			assert.equal(saved.seed, FLASH_RELOAD_SEED);
			assert.equal(
				await page.read((key) => localStorage.getItem(key), GAME_KEY),
				FLASH_GAME_KEY,
			);
		}
		await page.reload();
		await waitForRestoredQuestion(page, saved);
		assert.equal((await page.active(TABLE)).dataset.cover, "paused");
		const paused = await readSaved(page);
		assert.equal(paused.tableId, saved.tableId);
		assert.deepEqual(paused.question, saved.question);
		await page.press(PLAY_ON, exists, move("show"));
		assert.equal(
			(await page.active(".question-panel")).dataset.card,
			saved.question.id,
		);
	}
	return { seat };
};

const registerOrdinaryLastCardMissGivesCases = ({ test, page }) => {
	test("an ordinary Last card miss gives the explanation and owes one deck press after Continue", async () => {
		await page.open("?screen=table&game=last-card&state=wrong");
		assert.equal(
			await page.read(
				() => document.querySelectorAll(".question-content .effect").length,
			),
			0,
		);
		await page.active(".question-content .why .from");
		await page.active(".question-content .verdict-wrong");
		await page.press(move("next"), shown, "#draw-card");
		const before = await page.read(() =>
			Number(document.querySelector(".deck-left").textContent),
		);
		await page.press(
			"#draw-card",
			(target) =>
				!document.querySelector("#table[data-moving]") &&
				Number(document.querySelector(".deck-left").textContent) === target,
			before - 1,
		);
		assert.equal(await page.read(shown, "#draw-card"), false);
	});

	test("a spoken Last card judgement focuses the ask again", async () => {
		await page.open(
			"?screen=table&game=last-card&state=answer-shown&answers=aloud",
		);
		await page.press("[data-verdict-pick=right]", exists, move("next"));
		await page.until(
			(selector) => document.activeElement === document.querySelector(selector),
			"The verdict did not return focus to the ask",
			HEADING,
		);
	});

	for (const [game, query] of [
		[
			"last-card",
			"?screen=table&game=last-card&state=question&seconds-left=30",
		],
		["collect", "?screen=table&game=collect&state=question&seconds-left=30"],
		["ladder", "?screen=table&game=ladder&state=question&seconds-left=30"],
		["flash", "?screen=table&game=flash&state=question&seconds-left=30"],
	]) {
		test(
			"the first warning offers no control that changes the time, and Pause and Play on leave none, in " +
				game,
			async () => {
				await page.open(query);
				const timeControls = `${QUESTION} [data-extend], ${QUESTION} .timer-bar button`;
				assert.equal(await page.read(exists, timeControls), false);
				await page.pointer("#pause");
				await page.until(hidden, "Question did not pause", QUESTION);
				await page.pointer(PLAY_ON);
				await page.until(
					() => !document.querySelector("#question-window").hidden,
					"Question did not return",
					QUESTION,
				);
				assert.equal(await page.read(exists, timeControls), false);
			},
		);
	}
};

const registerFlashKeepsChosenAnswerTimeCases = ({
	test,
	page,
	caseShortestFlashAnswerSeconds,
	caseShortestFlashAnswerMs,
	assertFocus,
	testAtViews,
}) => {
	test("Flash keeps its chosen answer time through a reload and records active time and a verdict", async () => {
		await page.open();
		await page.click(".game-open[data-game=flash]");
		await page.click('#set[data-page="1"] .set-next');
		await page.click(
			`#set input[name=timer][value="${caseShortestFlashAnswerSeconds}"]`,
		);
		await page.press("#start", forestControl, ".flash-board button", "read");
		await page.press(".flash-board button", shown, QUESTION);
		const before = await readSaved(page);
		assert.equal(before.answerMs, caseShortestFlashAnswerMs);
		assert.ok(
			before.answerLeftMs > 0 &&
				before.answerLeftMs <= caseShortestFlashAnswerMs,
		);
		await page.reload();
		await waitForRestoredQuestion(page, before);
		await page.press(PLAY_ON, shown, QUESTION);
		const resumed = await readSaved(page);
		assert.equal(resumed.question.id, before.question.id);
		assert.ok(
			resumed.answerLeftMs > 0 && resumed.answerLeftMs <= before.answerLeftMs,
		);
		assert.equal(
			await page.read(exists, `${QUESTION} .question-timer .timer-figure`),
			true,
		);
		assert.equal(await page.read(exists, `${QUESTION} [data-extend]`), false);
		await page.until(
			(key) =>
				JSON.parse(localStorage.getItem(localStorage.getItem(key))).activeMs >
				0,
			"Active time did not advance",
			GAME_KEY,
		);
		const question = forest.cards.find(
			(card) => card.id === resumed.question.id,
		);
		for (const [index, choice] of resumed.question.choices.entries())
			if (question.right.includes(choice))
				await page.click(`[aria-labelledby="board-choice-${index}"]`);
		await page.press(move("confirm"), exists, move("next"));
		const judged = await readSaved(page);
		assert.equal(judged.results.at(-1).outcome, "right");
		assert.equal(judged.answerLeftMs, null);
		assert.ok(judged.activeMs > before.activeMs);
	});

	test("the Last card table shows the played rank, printed suit and no follow disc during the first question", async () => {
		await page.open("?screen=table&game=last-card&state=question");
		const visibleStates = await page.read(() => {
			const window = document.querySelector("#question-window");
			const face = document.querySelector("#table .pile .last-card-face");
			const marker = document.querySelector("#table .pile .sp-suit");
			return {
				rank: face?.querySelector(".rank").textContent,
				suit: face?.querySelector(".corner .sign").dataset.suit,
				followVisible: Boolean(
					marker?.checkVisibility({ visibilityProperty: true }),
				),
				deckMarker: Boolean(document.querySelector(".deck .sp-suit")),
				hasKind: Boolean(window.querySelector('[data-label^="kind."]')),
				repeatedFace: Boolean(window.querySelector(".card")),
			};
		});
		assert.match(visibleStates.rank, RANK_PATTERN);
		assert.match(visibleStates.suit, CONE_LEAF_ACORN_MUSHROOM_PATTERN);
		assert.equal(visibleStates.followVisible, false);
		assert.equal(visibleStates.deckMarker, false);
		assert.equal(visibleStates.hasKind, false);
		assert.equal(visibleStates.repeatedFace, false);
	});

	test("Ladder opens the chosen hand card through its delegated control", async () => {
		await page.open("?screen=table&game=ladder&state=your-turn");
		await page.press(
			".seat[aria-current=true] .hand button[data-move]",
			shown,
			QUESTION,
		);
		assert.ok((await page.active(HEADING)).text.trim());
		await page.active(`${QUESTION} .confirm`);
		await assertFocus(page, HEADING);
	});

	testAtViews({
		name: "shows Captions on cards in the other three game settings",
		views: TABLE_VIEWPORTS,
		run: async () => {
			for (const game of ["last-card", "collect", "ladder", "flash"]) {
				await page.open(`?screen=setup&step=game&game=${game}`);
				const caption = await page.read(() =>
					document.querySelector(".caption-setting").checkVisibility(),
				);
				assert.equal(caption, game !== "collect", game);
			}
		},
	});
};

const pressNextQuestion = async (page, terminal) => {
	await page.press(
		move("next"),
		terminal
			? () => document.querySelector("main").dataset.screen === "end"
			: hidden,
		QUESTION,
	);
};

const openSpokenGame = async ({ page, isFlash, game, seats, length, card }) => {
	await page.open();
	assert.equal(await readSaved(page), null);
	if (isFlash)
		await page.read((seed) => {
			crypto.getRandomValues = (values) => values.fill(seed);
		}, FLASH_RELOAD_SEED);
	await page.click(`.game-open[data-game=${game}]`);
	await page.click(`#set input[name=seats][value="${seats}"]`);
	await page.click('#set[data-page="1"] .set-next');
	await page.click("#set input[name=answers][value=aloud]");
	if (isFlash) {
		await checkEqual({ page });
	} else {
		await page.click(`#set input[name=length][value="${length}"]`);
	}
	await page.press("#start", forestControl, card, "read");
};

export const registerQuestionClockAndCaptionCases = ({
	testAtViews,
	page,
	assertEnding,
	test,
	shortestFlashAnswerSeconds: caseShortestFlashAnswerSeconds,
	shortestFlashAnswerMs: caseShortestFlashAnswerMs,
	assertFocus,
}) => {
	for (const [game, length, card] of [
		["ladder", SHORTEST_LADDER_HEIGHT, ".hand button[data-move]"],
		["flash", null, ".flash-board button"],
	]) {
		const isFlash = game === "flash";
		for (const seats of isFlash ? FLASH_SEAT_COUNTS : BOARD_CASE_SEATS) {
			const name = isFlash
				? `Flash plays and resumes a durable game for ${seats} seats`
				: game +
					" plays and resumes the shortest durable game for " +
					seats +
					" seats";
			testAtViews({
				name,
				views: isFlash ? TABLE_VIEWPORTS : [PHONE_VIEWPORT],
				run: async () => {
					await openSpokenGame({ page, isFlash, game, seats, length, card });
					const boardSize = FLASH_BOARD_BY_SEATS[seats - 1];
					const boards =
						ruleBook.games.flash.boardCountBySeats[`forSeats${seats}`];
					const turns = isFlash
						? boardSize * boards
						: length * seats * LADDER_TURN_ALLOWANCE;
					if (isFlash) {
						await checkEqual2({ page, boardSize, boards });
					}
					const starter = JSON.parse(
						(await page.active(card)).dataset.move,
					).seat;
					const names = await readNames(page, await readSaved(page));
					let last, lastAction;
					for (let turn = 0; turn < turns; turn++) {
						last = await checkSeatPrepareFlashShownDrawIsFlashPageCard({
							isFlash,
							page,
							card,
							boards,
							boardSize,
							game,
							starter,
							turn,
						});
						const state = await prepareIsFlashTurnBoardsBoardSizeAssert({
							isFlash,
							boards,
							boardSize,
							page,
							turns,
							game,
							turn,
							last,
						});
						lastAction = state.lastAction;
						const { terminal } = state;
						await pressNextQuestion(page, terminal);
						if (terminal) break;
					}
					await page.active("#end-again");
					await assertEnding({ page, before: last, action: lastAction, names });
					assert.equal(await readSaved(page), null);
				},
			});
		}
	}

	registerOrdinaryLastCardMissGivesCases({ test, page });

	registerFlashKeepsChosenAnswerTimeCases({
		test,
		page,
		caseShortestFlashAnswerSeconds,
		caseShortestFlashAnswerMs,
		assertFocus,
		testAtViews,
	});
};
