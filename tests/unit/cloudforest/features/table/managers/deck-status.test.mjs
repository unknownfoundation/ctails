// Read the same physical deck count through the projection and clock that paint the table.

import assert from "node:assert/strict";
import { it } from "node:test";
import { startBoardPage } from "../../../../../../src/cloudforest/adapters/board-page.mjs";
import { readPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import { flashGame as flash } from "../../../../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { applyDecks } from "../../../../../../src/cloudforest/features/table/managers/deck-status.mjs";
import { applyStoredTableScene } from "../../../../../../src/cloudforest/features/table/managers/table-painting.mjs";
import { applyScriptWords } from "../../../../../../src/cloudforest/shared/script-word-book.mjs";
import { startBoardGame } from "../../../../../fixtures/cloudforest/board-game-position.mjs";
import { buildReviewTable as frozenTable } from "../../../../../fixtures/cloudforest/review-table-fixture.mjs";
import { tableSceneFor } from "../../../../../fixtures/cloudforest/scene-fixture.mjs";
import { game as startGame } from "../../../../../fixtures/cloudforest/sheet-table.mjs";

readPageInputs();

const deckReading = (test) => {
	const element = () => ({
		hidden: true,
		textContent: "",
		attributes: new Set(),
		toggleAttribute(name, on) {
			if (on) this.attributes.add(name);
			else this.attributes.delete(name);
		},
		setAttribute(name, value) {
			this[name] = value;
		},
		removeAttribute(name) {
			delete this[name];
		},
		closest() {
			return deck;
		},
	});
	const holder = element(),
		count = element(),
		words = element(),
		badge = element(),
		deck = element();
	const parts = {
		".title .decks-left": holder,
		".decks-count": count,
		".decks-words": words,
		".deck .deck-left": badge,
	};
	const table = { querySelector: (selector) => parts[selector] };
	holder.querySelector = (selector) => parts[selector];
	test.after(() => Reflect.deleteProperty(globalThis, "document"));
	globalThis.document = {
		documentElement: {},
		getElementById: () => table,
	};
	startBoardPage({ params: {} });
	applyScriptWords({
		"clock.decksOf": { one: "clock.decksOf:{count}/{total}:" },
		"clock.decksLeft": { one: "clock.decksLeft:{count}:{count}" },
		"clock.lastDeck": { one: "clock.lastDeck::" },
		"heap.cardsLeft": { one: "heap.cardsLeft:{count}:{count}" },
	});
	return {
		paint: (position) => {
			applyStoredTableScene(tableSceneFor(position));
			applyDecks(position);
		},
		holder,
		count,
		words,
		badge,
		deck,
	};
};

for (const id of ["last-card", "ladder"]) {
	it(`${id} shows the physical card count and marks the last deck`, (test) => {
		const { paint, holder, count, words, badge, deck } = deckReading(test);
		const { table } = startGame({ id, seats: 2, length: 5 });
		const total = table.rules.game.deckCount;
		const faces = Object.keys(table.cardPlaces);
		for (const { id: seat } of table.seats) table.zones[`hand:${seat}`] = [];
		table.cardQuestions = {};
		for (const length of new Set([faces.length, 52, 1])) {
			table.zones.pile = faces.slice(length);
			table.zones.deck = faces.slice(0, length);
			paint(table);
			assert.equal(holder.hidden, false);
			assert.equal(badge.hidden, false);
			assert.equal(count.textContent, `clock.decksOf:${total}/${total}:`);
			assert.equal(badge.textContent, String(length));
			assert.equal(
				deck["aria-description"],
				`heap.cardsLeft:${length}:${length}`,
			);
			assert.equal(words.textContent, `clock.decksLeft:${total}:${total}`);
			assert.equal(badge.attributes.has("data-last-deck"), false);
		}
		table.rebuilds = total - 1;
		paint(table);
		assert.equal(count.textContent, `clock.decksOf:1/${total}:`);
		assert.equal(words.textContent, "clock.lastDeck::");
		assert.equal(holder.attributes.has("data-last-deck"), true);
		assert.equal(badge.attributes.has("data-last-deck"), true);
	});

	it(
		id +
			" hides both counts and clears the previous deck description at no-deck",
		(test) => {
			const { paint, holder, badge, deck } = deckReading(test);
			paint(startGame({ id, seats: 2, length: 5 }).table);
			assert.equal(badge.hidden, false);
			assert.ok(deck["aria-description"]);

			const empty = frozenTable(
				id,
				new URLSearchParams({ game: id, state: "no-deck" }),
			);
			assert.equal(empty.zones.deck.length, 0);
			paint(empty);
			assert.equal(holder.hidden, true);
			assert.equal(badge.hidden, true);
			assert.equal(deck["aria-description"], undefined);
		},
	);
}

it("Collect shows its physical count and Flash omits deck counts", (test) => {
	const { paint, holder, badge } = deckReading(test);
	paint(startGame({ id: "collect", seats: 2 }).table);
	assert.equal(holder.hidden, false);
	assert.equal(badge.hidden, false);
	paint(startBoardGame(flash, { seats: 1 }).table);
	assert.equal(holder.hidden, true);
	assert.equal(badge.hidden, true);
});
