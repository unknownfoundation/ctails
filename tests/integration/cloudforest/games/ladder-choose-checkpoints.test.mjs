// Ladder rules driven through accepted actions. (part 2)

import assert from "node:assert/strict";
import { it } from "node:test";
import { readPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { buildGameRuleSource as gameRuleSource } from "../../../../src/cloudforest/shared/rule-source.mjs";
import { makeDeck } from "../../../fixtures/cloudforest/board-game-position.mjs";
import {
	ANSWER_TIME,
	mixed,
	start,
} from "../../../fixtures/cloudforest/game-ladder-fixture.mjs";
import { card } from "../../../fixtures/cloudforest/table-fixtures.mjs";
import { gameCards } from "../../../support/cloudforest/build-markup.mjs";

const ACE_MOVES_YOU_RUNGS_PATTERN =
	/An ace moves you 3 rungs and asks a hard question/;

readPageInputs();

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
		"numeric rule fingerprint",
		(table) => {
			table.ruleFingerprint = 1;
		},
	],
]) {
	it(`Ladder restore refuses a damaged ${field} in a judged position`, () => {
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
