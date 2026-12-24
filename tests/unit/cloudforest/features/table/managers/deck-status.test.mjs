// Read the same physical deck count through the projection and clock that paint the table.
import { startPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";
// The VM probes exercise these modules with browser doubles.
import "../../../../../../src/cloudforest/features/table/managers/deck-status.mjs";
import "../../../../../../src/cloudforest/features/table/views/deck-status.mjs";
import { startBoardGame } from "../../../../../fixtures/cloudforest/board-game-position.mjs";
import { flashGame as flash } from "../../../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { game as startGame } from "../../../../../fixtures/cloudforest/sheet-table.mjs";
import { tableSceneFor } from "../../../../../fixtures/cloudforest/scene-fixture.mjs";
import { buildReviewTable as frozenTable } from "../../../../../../src/cloudforest/build/review-states/table-reviews.mjs";

startPageInputs();

function deckReading() {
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
	const sandbox = {
		gameData: { shared: { timer: { signals: [], lastTicks: [] } } },
		table: {},
		DECKS_LEFT: ".title .decks-left",
		DECK_STACK: ".deck",
		findElement: (selector) => parts[selector],
		MILLISECONDS_PER_SECOND: 1000,
		CLOCK_MINUTE: 60,
		formatWord: (key, values, wordCount) =>
			key +
			":" +
			(values?.count ?? "") +
			(values?.total ? `/${values.total}` : "") +
			":" +
			(wordCount ?? ""),
	};
	const paint = runForestModules({
		paths: [
			"features/table/managers/deck-status.mjs",
			"features/table/views/deck-status.mjs",
		],
		source: "\npaintDecks",
		sandbox,
	});
	return {
		paint: (table) => {
			sandbox.tableScene = tableSceneFor(table);
			paint(table);
		},
		holder,
		count,
		words,
		badge,
		deck,
	};
}

for (const id of ["last-card", "ladder"]) {
	it(`${id} shows the physical card count and marks the last deck`, () => {
		const { paint, holder, count, words, badge, deck } = deckReading();
		const { table } = startGame({ id, seats: 2, length: 5 });
		const total = table.rules.game.deckRebuildLimit;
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
		() => {
			const { paint, holder, badge, deck } = deckReading();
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

it("Collect shows its physical count and Flash omits deck counts", () => {
	const { paint, holder, badge } = deckReading();
	paint(startGame({ id: "collect", seats: 2 }).table);
	assert.equal(holder.hidden, false);
	assert.equal(badge.hidden, false);
	paint(startBoardGame(flash, { seats: 1 }).table);
	assert.equal(holder.hidden, true);
	assert.equal(badge.hidden, true);
});
