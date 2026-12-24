import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";
import {
	ACTION_NEXT,
	GAME,
} from "../../../../../../src/cloudforest/consts/game-vocabulary.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-transition-receipts.mjs";

// The probe runs the module in its own realm; comparing plain data keeps the prototypes out of the comparison.
const plain = (value) => JSON.parse(JSON.stringify(value));

describe("buildTransitionReceipts", () => {
	const build = (sandbox = {}) =>
		runForestModules({
			paths: ["features/table/managers/table-transition-receipts.mjs"],
			source: "buildTransitionReceipts",
			sandbox,
		});

	it("a start deals the cards of its deal moves and hands no seat a draw", () => {
		const deal = { kind: "deal", card: "first" };
		const boardDeal = { kind: "board-deal", card: "second" };
		const receipts = build()({
			events: [{ type: "started" }],
			moves: [deal, { kind: "take", card: "drawn" }, boardDeal],
			draws: [],
			previousView: null,
		});
		assert.deepEqual(plain(receipts), {
			started: true,
			handover: false,
			receivingSeat: null,
			deal: [deal, boardDeal],
			receipts: ["first", "second"],
		});
	});

	it("a turn that opens with a draw hands it to the seat that held the turn before", () => {
		const receipts = build()({
			events: [{ type: "turnOpened" }],
			moves: [],
			draws: ["drawn"],
			previousView: { turnSeat: 2 },
		});
		assert.equal(receipts.handover, true);
		assert.equal(receipts.receivingSeat, 2);
	});

	it("a turn that opens without a draw has no receiving seat", () => {
		const receipts = build()({
			events: [{ type: "turnOpened" }],
			moves: [],
			draws: [],
			previousView: { turnSeat: 2 },
		});
		assert.equal(receipts.handover, true);
		assert.equal(receipts.receivingSeat, null);
	});

	it("an opening that starts the game is not a handover even when a turn opens with it", () => {
		const receipts = build()({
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
	const start = (
		scene,
		{ rebuilt = [], covered = false, handSize = 5 } = {},
	) => {
		const measured = [];
		const apply = runForestModules({
			paths: ["features/table/managers/table-transition-receipts.mjs"],
			source: "applyTransitionMotionStart",
			sandbox: {
				GAME,
				ACTION_NEXT,
				table: { id: "table" },
				questionWindow: { id: "window" },
				isQuestionHidden: () => covered,
				paintTableRebuild: (table) => rebuilt.push(table),
				measureHandsBeforeDraw: () => {
					measured.push("measured");
					return "heights";
				},
			},
		});
		const position = {
			game: GAME.lastCard,
			question: null,
			rules: { game: { handSize } },
		};
		return { result: apply(position, ACTION_NEXT, scene), measured };
	};

	it("collects the moves, the cues and the cards drawn, measuring the hands before a draw", () => {
		const scene = {
			moves: [
				{ kind: "take", card: "a" },
				{ kind: "deal", card: "b" },
				{ kind: "take", card: "c" },
			],
			cues: ["cue"],
		};
		const { result, measured } = start(scene);
		assert.deepEqual(plain(result.moves), scene.moves);
		assert.deepEqual(plain(result.cues), ["cue"]);
		assert.deepEqual(plain(result.draws), ["a", "c"]);
		assert.equal(result.beforeDraw, "heights");
		assert.equal(measured.length, 1);
	});

	it("does not measure the hands of a game that deals none", () => {
		const { result, measured } = start(
			{ moves: [{ kind: "take", card: "a" }], cues: [] },
			{ handSize: 0 },
		);
		assert.equal(result.beforeDraw, null);
		assert.deepEqual(measured, []);
	});

	it("rebuilds the table when a move gathers the cards", () => {
		const rebuilt = [];
		start({ moves: [{ kind: "gather", card: "a" }], cues: [] }, { rebuilt });
		assert.deepEqual(rebuilt, [{ id: "table" }]);
	});

	it("plays the Last Card effect on the next step when no question stands or hides the window", () => {
		const scene = { moves: [], cues: [] };
		const open = start(scene).result;
		assert.equal(open.lastCardStep, ACTION_NEXT);
		assert.equal(open.playsEffect, true);
		assert.equal(start(scene, { covered: true }).result.playsEffect, false);
	});
});

describe("applyQuestionReceipt", () => {
	const settle = ({
		covers = [],
		covered = false,
		questionMotion = true,
	} = {}) => {
		const calls = [];
		const apply = runForestModules({
			paths: ["features/table/managers/table-transition-receipts.mjs"],
			source: "applyQuestionReceipt",
			sandbox: {
				questionWindow: { id: "window" },
				isQuestionHidden: () => covered,
				playing: {
					table: { covers },
					applyQuestionShown: (position) => calls.push(["shown", position.id]),
				},
				clearTablePauseFocus: () => calls.push("pause focus cleared"),
				focusStoredQuestionTarget: (phase, focus) =>
					calls.push(["focus", phase, focus]),
			},
		});
		apply(
			{ id: "position" },
			{
				question: { phase: "asked" },
				questionMotion,
				priorQuestionFocus: "answer",
			},
		);
		return calls;
	};

	it("shows the question and puts the focus back where it was while the question moves", () => {
		assert.deepEqual(settle(), [
			["shown", "position"],
			"pause focus cleared",
			["focus", "asked", "answer"],
		]);
	});

	it("only shows a question that does not move", () => {
		assert.deepEqual(settle({ questionMotion: false }), [
			["shown", "position"],
		]);
	});

	it("leaves a question alone while a cover stands or its window is hidden", () => {
		assert.deepEqual(settle({ covers: ["paused"] }), []);
		assert.deepEqual(settle({ covered: true }), []);
	});

	it("leaves the table alone when no question stands", () => {
		const calls = [];
		const apply = runForestModules({
			paths: ["features/table/managers/table-transition-receipts.mjs"],
			source: "applyQuestionReceipt",
			sandbox: {
				questionWindow: {},
				isQuestionHidden: () => false,
				playing: {
					table: { covers: [] },
					applyQuestionShown: () => calls.push("shown"),
				},
				clearTablePauseFocus: () => calls.push("cleared"),
				focusStoredQuestionTarget: () => calls.push("focused"),
			},
		});
		apply(
			{},
			{ question: null, questionMotion: true, priorQuestionFocus: null },
		);
		assert.deepEqual(calls, []);
	});
});
