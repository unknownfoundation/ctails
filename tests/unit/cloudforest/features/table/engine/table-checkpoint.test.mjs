// keeps the previous Collect rule fingerprint with its own immutable rule values.

import assert from "node:assert/strict";
import { it, describe } from "node:test";
import { resolveCheckpointRules } from "../../../../../../src/cloudforest/features/table/engine/table-checkpoint.mjs";
import { game } from "../../../../../support/cloudforest/sheet-table.mjs";

it("keeps the previous Collect rule fingerprint with its own immutable rule values", () => {
	const game = { id: "collect" },
		rule = { ways: ["pick"] };
	const playRules = {
		game: { restrictOpeningHand: true, id: "collect" },
		shared: {},
	};
	const result = resolveCheckpointRules(
		game,
		rule,
		playRules.game,
		playRules,
		false,
	);
	assert.deepEqual(result.legacyCollectRules, {
		game: { id: "collect" },
		shared: {},
	});
	assert.notEqual(result.ruleFingerprint, result.legacyCollectFingerprint);
	assert.equal(result.legacyFlashRules, null);
	assert.equal(playRules.game.restrictOpeningHand, true);
});

// The three resting tables keep the shared checkpoint and the fields of their own game.

const common = [
	"v",
	"fingerprint",
	"ruleFingerprint",
	"game",
	"tableId",
	"revision",
	"seed",
	"draws",
	"rules",
	"way",
	"areas",
	"seats",
	"starter",
	"turnSeat",
	"playerNames",
	"visible",
	"covers",
	"phase",
	"endReason",
	"report",
	"activeMs",
	"runningSince",
	"checkpointMs",
	"seatTimes",
	"answerMs",
	"answerLeftMs",
	"signalsSent",
	"signalSeconds",
	"question",
	"answerCounts",
	"previouslyAnswered",
	"completedTurns",
	"results",
	"earlierAnswers",
	"earlierMisses",
	"ledger",
	"cardPlaces",
	"zones",
	"cardQuestions",
	"takenThisTurn",
	"askedThisTurn",
	"owed",
	"rebuilds",
	"finishingRound",
];
describe("Fields of a dealt table", () => {
	for (const [id, key, fields] of [
		[
			"last-card",
			"lastCard",
			["pending", "followCard", "followSuit", "direction"],
		],
		["ladder", "ladder", ["rungs", "rungsBeforeRetained"]],
		["collect", "collect", ["aims"]],
	])
		it(id + " stores exactly its shared and game fields", () => {
			const { table } = game(id, 3, 5);
			assert.deepEqual(
				Object.keys(table).sort(),
				[...common, key, ...(id === "ladder" ? ["height"] : [])].sort(),
			);
			assert.deepEqual(Object.keys(table[key]).sort(), fields.toSorted());
			assert.deepEqual(
				Object.keys(table.zones).sort(),
				["deck", "pile", ...table.seats.map((s) => "hand:" + s.id)].sort(),
			);
			assert.deepEqual(
				table.owed,
				Object.fromEntries(table.seats.map((s) => [s.id, []])),
			);
			assert.deepEqual(
				[
					table.askedThisTurn,
					table.takenThisTurn,
					table.rebuilds,
					table.finishingRound,
				],
				[false, 0, 0, null],
			);
			for (const field of [
				"handLimit",
				"handLimitMultiplier",
				"acePlacesPerArea",
				"refillDrawCount",
			])
				assert.ok(!Object.hasOwn(table.rules.game, field));
			assert.ok(!Object.hasOwn(table.rules.shared, "stock"));
		});
});
