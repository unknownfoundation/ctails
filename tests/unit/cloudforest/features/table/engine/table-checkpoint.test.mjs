// The three resting tables keep the shared checkpoint and the fields of their own game.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculateTextOrder } from "../../../../../../scripts/shared/repository/calculate-text-order.mjs";
import { game } from "../../../../../fixtures/cloudforest/sheet-table.mjs";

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
			["pending", "followCard", "followSuit", "direction", "playedSeats"],
		],
		["ladder", "ladder", ["rungs"]],
		["collect", "collect", ["aims"]],
	])
		it(`${id} stores exactly its shared and game fields`, () => {
			const { table } = game({ id, seats: 3, length: 5 });
			assert.deepEqual(
				Object.keys(table).sort(calculateTextOrder),
				[...common, key, ...(id === "ladder" ? ["height"] : [])].sort(
					calculateTextOrder,
				),
			);
			assert.deepEqual(
				Object.keys(table[key]).sort(calculateTextOrder),
				fields.toSorted(calculateTextOrder),
			);
			assert.deepEqual(
				Object.keys(table.zones).sort(calculateTextOrder),
				["deck", "pile", ...table.seats.map((s) => `hand:${s.id}`)].sort(
					calculateTextOrder,
				),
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
