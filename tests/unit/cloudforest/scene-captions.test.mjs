// Exercise the table as it is presented to a player.
import assert from "node:assert/strict";
import { it } from "node:test";
import { game } from "./sheet-table.mjs";
import { tableSceneFor } from "./scene-fixture.mjs";
for (const id of ["ladder", "last-card", "collect"])
	it(
		id +
			" reads the physical deck, plate and captions without changing the table",
		() => {
			const match = game(id, 2, 5);
			const t = match.table,
				before = structuredClone(t),
				scene = tableSceneFor(t);
			assert.deepEqual(t, before);
			assert.equal(scene.deck.count, t.zones.deck.length);
			for (const seat of t.seats) {
				const plate = scene.plates[seat.id];
				assert.equal(plate.rightAnswers, 0);
				if (t.collect)
					assert.deepEqual(plate.aimEntries, t.collect.aims[seat.id]);
				else
					for (const card of t.zones["hand:" + seat.id])
						assert.equal(
							scene.captions[card],
							t.ledger.questions[t.cardQuestions[card]].area,
						);
			}
			if (!t.collect) {
				match.playCard();
				const asked = match.table;
				assert.equal(
					tableSceneFor(asked).captions[asked.question.placeId],
					asked.ledger.questions[asked.question.id].area,
				);
			}
		},
	);
