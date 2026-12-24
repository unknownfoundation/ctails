// Ladder rules driven through accepted actions. (part 2)
import { startPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { it } from "node:test";
import assert from "node:assert/strict";
import { buildGameRuleSource as gameRuleSource } from "../../../../src/cloudforest/features/rules/engine/rule-fields.mjs";
import { gameCards } from "../../../support/cloudforest/build-markup.mjs";
import { card } from "../../../fixtures/cloudforest/table-fixtures.mjs";
import { makeDeck } from "../../../fixtures/cloudforest/board-game-position.mjs";

import {
	ANSWER_TIME,
	start,
	mixed,
} from "../../../fixtures/cloudforest/game-ladder-fixture.mjs";

const ACE_MOVES_YOU_RUNGS_PATTERN =
	/An ace moves you 3 rungs and asks a hard question/;

startPageInputs();

it("a Choose question cannot restore in the Say-only shown phase", () => {
	const position = mixed({ way: "pick" });
	position.act("play");
	assert.equal(position.engine.isCheckpointValid(position.table), true);
	const shown = structuredClone(position.table);
	shown.phase = "shown";
	shown.question.revealed = true;
	shown.answerLeftMs = null;
	assert.equal(position.engine.isCheckpointValid(shown), false);
});

it("a judged Choose checkpoint keeps the picks from its accepted verdict", () => {
	const position = mixed({ way: "pick" });
	position.answer("right");
	assert.equal(position.engine.isCheckpointValid(position.table), true);
	const changed = structuredClone(position.table);
	changed.question.picks = [
		changed.question.choices.find((id) => id !== "answer"),
	];
	assert.equal(position.engine.isCheckpointValid(changed), false);
});

it("rejects a pending play borrowed from the draw pile", () => {
	const position = mixed({ way: "aloud" });
	position.act("play");
	const changed = structuredClone(position.table);
	const oldId = changed.question.placeId;
	const type = changed.cardPlaces[oldId].type;
	const slot = changed.zones.deck.findIndex(
		(id) => changed.cardPlaces[id].type === type,
	);
	assert.ok(slot >= 0);
	const otherId = changed.zones.deck[slot];
	changed.zones.deck[slot] = oldId;
	changed.zones.active = [otherId];
	changed.question.placeId = otherId;
	changed.ledger.attempts[0].placeId = otherId;
	let accepted;
	assert.doesNotThrow(() => {
		accepted = position.engine.isCheckpointValid(changed);
	});
	assert.equal(accepted, false);
});

it("a right choice checkpoint cannot keep a different submitted answer", () => {
	const position = mixed({ way: "pick" });
	position.answer("right");
	const changed = structuredClone(position.table);
	const wrong = changed.question.choices.find((id) => id !== "answer");
	changed.question.picks = changed.results[0].picks = [wrong];
	assert.equal(position.engine.isCheckpointValid(changed), false);
});

it("an unsubmitted choice survives restore before its verdict", async () => {
	const position = mixed({ way: "pick" });
	position.act("play");
	position.act("pick", { choice: "answer" });
	const restored = await position.loadPlayCheckpoint();
	assert.deepEqual(restored.table?.covers, ["pause"]);
	assert.deepEqual(restored.table.question.picks, ["answer"]);
	assert.deepEqual(restored.table.results, []);
});

it("reconstructs admission when a previously answered candidate lost an evidence conflict", async () => {
	const cards = [
		...makeDeck(8),
		card("seen", { band: "low", rests_on: ["contested"] }),
		card("unseen", { band: "low", rests_on: ["contested"] }),
	];
	const position = start({
		cards,
		histories: { one: ["seen"] },
		random: () => () => 0,
	});
	assert.equal(Object.hasOwn(position.table.ledger.questions, "seen"), false);
	assert.equal(Object.hasOwn(position.table.ledger.questions, "unseen"), true);
	assert.equal(
		(await position.loadPlayCheckpoint()).table?.tableId,
		position.table.tableId,
	);
	assert.equal(
		position.engine.isCheckpointValid({
			...position.table,
			previouslyAnswered: [],
		}),
		true,
	);
	assert.equal(
		position.engine.isCheckpointValid({
			...position.table,
			previouslyAnswered: ["foreign"],
		}),
		false,
	);
});

for (const outcome of ["right", "wrong", "late"]) {
	it(`restores a Choose ${outcome} verdict with its original selection`, async () => {
		const position = mixed({ way: "pick" });
		if (outcome === "late") {
			position.act("play");
			position.act("clock", {}, ANSWER_TIME);
		} else position.answer(outcome);
		const result = await position.loadPlayCheckpoint();
		assert.equal(result.table?.results[0].outcome, outcome);
		assert.deepEqual(
			result.table.question.picks,
			position.table.question.picks,
		);
	});
}

for (const [field, damage] of [
	[
		"height",
		(table) => {
			table.height = 9;
		},
	],
	[
		"numeric rule fingerprint",
		(table) => {
			table.ruleFingerprint = 1;
		},
	],
	[
		"draw count",
		(table) => {
			table.takenThisTurn = -1;
		},
	],
	[
		"acting seat",
		(table) => {
			table.turnSeat = table.seats.find(
				(seat) => seat.id !== table.turnSeat,
			).id;
		},
	],
	[
		"ownership",
		(table) => {
			table.zones.extra = [];
		},
	],
	[
		"spent order",
		(table) => {
			table.zones.pile.reverse();
		},
	],
	[
		"movement",
		(table) => {
			table.results[0].delta++;
		},
	],
]) {
	it(`Ladder-R4 restore refuses a damaged ${field} in a judged position`, () => {
		const position = start({ seats: 2 });
		position.answer();
		position.act("next");
		position.answer("wrong");
		const good = position.table;
		const changed = structuredClone(good);
		damage(changed);
		assert.ok(position.engine.isCheckpointValid(good));
		assert.equal(position.engine.isCheckpointValid(changed), false);
	});
}

it("a rule sheet derives its weight from the current rule field", () => {
	assert.deepEqual(gameRuleSource("ladder", "aceWeight"), {
		setting: "cloudforest/config#games.ladder.aceWeight",
	});
	assert.match(gameCards("ladder"), ACE_MOVES_YOU_RUNGS_PATTERN);
});
