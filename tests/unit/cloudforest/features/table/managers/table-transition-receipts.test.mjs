import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { startBoardPage } from "../../../../../../src/cloudforest/adapters/board-page.mjs";
import {
	ACTION_NEXT,
	GAME,
} from "../../../../../../src/cloudforest/consts/game-vocabulary.mjs";
import {
	applyStoredQuestionFocus,
	bindQuestionWindow,
	bindQuestionWindowElements,
	clearQuestionPhase,
} from "../../../../../../src/cloudforest/features/table/managers/question-window.mjs";
import {
	applyStoredEndingFocus,
	tablePauseFocus,
} from "../../../../../../src/cloudforest/features/table/managers/table-focus.mjs";
import {
	applyQuestionReceipt,
	applyTransitionMotionStart,
	buildTransitionReceipts,
} from "../../../../../../src/cloudforest/features/table/managers/table-transition-receipts.mjs";
import { builtDocument } from "../../../../../fixtures/shared/built-document.mjs";

describe("buildTransitionReceipts", () => {
	it("a start deals the cards of its deal moves and hands no seat a draw", () => {
		const deal = { kind: "deal", card: "first" };
		const boardDeal = { kind: "board-deal", card: "second" };
		const receipts = buildTransitionReceipts({
			events: [{ type: "started" }],
			moves: [deal, { kind: "take", card: "drawn" }, boardDeal],
			draws: [],
			previousView: null,
		});
		assert.deepEqual(receipts, {
			started: true,
			handover: false,
			receivingSeat: null,
			deal: [deal, boardDeal],
			receipts: ["first", "second"],
		});
	});

	it("a turn that opens with a draw hands it to the seat that held the turn before", () => {
		const receipts = buildTransitionReceipts({
			events: [{ type: "turnOpened" }],
			moves: [],
			draws: ["drawn"],
			previousView: { turnSeat: 2 },
		});
		assert.equal(receipts.handover, true);
		assert.equal(receipts.receivingSeat, 2);
	});

	it("a turn that opens without a draw has no receiving seat", () => {
		const receipts = buildTransitionReceipts({
			events: [{ type: "turnOpened" }],
			moves: [],
			draws: [],
			previousView: { turnSeat: 2 },
		});
		assert.equal(receipts.handover, true);
		assert.equal(receipts.receivingSeat, null);
	});

	it("an opening that starts the game is not a handover even when a turn opens with it", () => {
		const receipts = buildTransitionReceipts({
			events: [{ type: "started" }, { type: "turnOpened" }],
			moves: [],
			draws: ["drawn"],
			previousView: { turnSeat: 2 },
		});
		assert.equal(receipts.started, true);
		assert.equal(receipts.handover, false);
		assert.equal(receipts.receivingSeat, null);
	});
});

describe("applyTransitionMotionStart", () => {
	const start = (test, scene, { covered = false, handSize = 5 } = {}) => {
		const page = builtDocument(
			'<html><body><main id="main"><div id="table"><div class="seat"><ol class="hand"><li data-card="old"><div class="card"></div></li></ol><button class="hand-toggle"></button></div></div><dialog id="question-window"></dialog></main></body></html>',
		);
		const surface = page.getElementById("table"),
			question = page.getElementById("question-window");
		question.hidden = covered;
		const measured = [];
		const bounds = { left: 0, top: 0, width: 20, height: 30 };
		page.querySelector(".card").getBoundingClientRect = () => {
			measured.push("measured");
			return bounds;
		};
		test.after(() => Reflect.deleteProperty(globalThis, "document"));
		globalThis.document = page;
		startBoardPage({ params: {} });
		bindQuestionWindowElements(question, {});
		const position = {
			game: GAME.lastCard,
			question: null,
			rules: { game: { handSize } },
		};
		return {
			result: applyTransitionMotionStart(position, ACTION_NEXT, scene),
			measured,
			surface,
			bounds,
		};
	};

	it("collects the moves, the cues and the cards drawn, measuring the hands before a draw", (test) => {
		const scene = {
			moves: [
				{ kind: "take", card: "a" },
				{ kind: "deal", card: "b" },
				{ kind: "take", card: "c" },
			],
			cues: ["cue"],
		};
		const { result, measured, bounds } = start(test, scene);
		assert.deepEqual(result.moves, scene.moves);
		assert.deepEqual(result.cues, ["cue"]);
		assert.deepEqual(result.draws, ["a", "c"]);
		assert.deepEqual(result.beforeDraw, new Map([["old", bounds]]));
		assert.equal(measured.length, 1);
	});

	it("does not measure the hands of a game that deals none", (test) => {
		const { result, measured } = start(
			test,
			{ moves: [{ kind: "take", card: "a" }], cues: [] },
			{ handSize: 0 },
		);
		assert.equal(result.beforeDraw, null);
		assert.deepEqual(measured, []);
	});

	it("rebuilds the table when a move gathers the cards", (test) => {
		const { surface } = start(test, {
			moves: [{ kind: "gather", card: "a" }],
			cues: [],
		});
		assert.equal(surface.hasAttribute("data-rebuilding"), true);
	});

	it("plays the Last Card effect on the next step when no question stands or hides the window", (test) => {
		const scene = { moves: [], cues: [] };
		const open = start(test, scene).result;
		assert.equal(open.lastCardStep, ACTION_NEXT);
		assert.equal(open.playsEffect, true);
		assert.equal(
			start(test, scene, { covered: true }).result.playsEffect,
			false,
		);
	});
});

describe("applyQuestionReceipt", () => {
	const settle = (
		test,
		{
			covers = [],
			covered = false,
			questionMotion = true,
			question = { phase: "asked" },
		} = {},
	) => {
		const calls = [];
		const page = builtDocument(
			'<html><body><main id="main"><div id="table"></div><dialog id="question-window"><div class="question-body"><button aria-label="answer">Answer</button></div><h2 id="question-heading">Question</h2></dialog></main></body></html>',
		);
		const dialog = page.getElementById("question-window");
		dialog.hidden = covered;
		test.after(() => Reflect.deleteProperty(globalThis, "document"));
		globalThis.document = page;
		startBoardPage({ params: {} });
		bindQuestionWindowElements(dialog, {});
		bindQuestionWindow({
			applyPlayFocus: (element) => {
				assert.equal(tablePauseFocus, null);
				calls.push(["focus", "asked", element.getAttribute("aria-label")]);
			},
			applyQuietFocus: () => undefined,
		});
		clearQuestionPhase();
		applyStoredQuestionFocus("asked");
		applyStoredEndingFocus({ id: "pause" });
		const session = {
			table: { covers },
			applyQuestionShown: (position) => calls.push(["shown", position.id]),
		};
		applyQuestionReceipt(
			{ id: "position" },
			{
				question,
				questionMotion,
				priorQuestionFocus: JSON.stringify([null, "answer"]),
			},
			session,
		);
		if (tablePauseFocus === null) calls.splice(1, 0, "pause focus cleared");
		return calls;
	};

	it("shows the question and puts the focus back where it was while the question moves", (test) => {
		assert.deepEqual(settle(test), [
			["shown", "position"],
			"pause focus cleared",
			["focus", "asked", "answer"],
		]);
	});
	it("only shows a question that does not move", (test) => {
		assert.deepEqual(settle(test, { questionMotion: false }), [
			["shown", "position"],
		]);
	});
	it("leaves a question alone while a cover stands or its window is hidden", (test) => {
		assert.deepEqual(settle(test, { covers: ["paused"] }), []);
		assert.deepEqual(settle(test, { covered: true }), []);
	});
	it("leaves the table alone when no question stands", (test) => {
		assert.deepEqual(settle(test, { question: null }), []);
	});
});
