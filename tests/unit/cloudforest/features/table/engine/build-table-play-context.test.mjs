import assert from "node:assert/strict";
import { it } from "node:test";
import { game } from "../../../../../fixtures/cloudforest/sheet-table.mjs";

it("opening a spoken question carries the played place and answering seat in its receipt", () => {
	const session = game({ id: "ladder", seats: 1, length: 5 });
	const before = session.table;
	const play = session.actions("play")[0];
	session.press(play);
	const opened = session.events.find(
		(event) => event.type === "questionOpened",
	);
	assert.equal(before.question, null);
	assert.equal(opened.placeId, play.id);
	assert.deepEqual(opened.seats, [play.seat]);
	assert.equal(opened.id, session.table.question.id);
	assert.deepEqual(session.table.question.choices, []);
	assert.equal(session.table.question.revealed, false);
});
