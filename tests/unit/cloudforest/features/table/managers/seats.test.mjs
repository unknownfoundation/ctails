import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { startBoardPage } from "../../../../../../src/cloudforest/adapters/board-page.mjs";
import {
	bindTableSeats,
	startGameTables,
} from "../../../../../../src/cloudforest/adapters/game-tables.mjs";
import { tableLayoutSettings } from "../../../../../../src/cloudforest/build/content/page-settings.mjs";
import { readPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import { buildLadderBoardPresentation as renderLadderBoard } from "../../../../../../src/cloudforest/features/table/managers/game-board-presentation.mjs";
import {
	applyHandPositions,
	applyWaitingHandToggle,
	bindSeats,
} from "../../../../../../src/cloudforest/features/table/managers/seats.mjs";
import { measureStackedHand } from "../../../../../../src/cloudforest/features/table/managers/table-scenery.mjs";
import { tableSceneFor } from "../../../../../fixtures/cloudforest/scene-fixture.mjs";
import { game } from "../../../../../fixtures/cloudforest/sheet-table.mjs";

describe("The playing table at the page boundary", () => {
	it("seats every Last card player at the playable bottom slot on their phone turn", (test) => {
		readPageInputs();
		const ring = ["bottom", "left", "top", "right"];
		const els = ring.map((at, i) => ({ dataset: { seat: String(i + 1), at } }));
		test.after(() => Reflect.deleteProperty(globalThis, "document"));
		globalThis.document = {
			documentElement: {},
			getElementById: (id) =>
				id === "game-data"
					? { textContent: JSON.stringify({ layout: tableLayoutSettings }) }
					: {},
		};
		startBoardPage({ params: {} });
		startGameTables(() => "phone");
		bindTableSeats(els);
		const position = applyHandPositions;

		for (const ids of [
			["1", "3"],
			["1", "2", "3"],
			["1", "2", "3", "4"],
		]) {
			for (const turnSeat of ids) {
				const table = {
					game: "last-card",
					rules: { game: { handSize: 2 } },
					turnSeat,
					seats: ids.map((id) => ({ id })),
				};
				position(table, true);
				assert.equal(
					els.find((el) => el.dataset.seat === turnSeat).dataset.at,
					"bottom",
				);
				assert.equal(new Set(els.map((el) => el.dataset.at)).size, 4);
				position(table, false);
				assert.deepEqual(
					els.map((el) => el.dataset.at),
					ring,
				);
			}
		}
	});
});

readPageInputs();

describe("The slots on the playing table", () => {
	it("a right answer advances only the acting plate on a four-seat, fifteen-rung Ladder", () => {
		const ladder = game({ id: "ladder", seats: 4, length: 15 });
		const acting = ladder.table.turnSeat;
		const before = tableSceneFor(ladder.table);
		assert.deepEqual(
			Object.values(before.plates).map((plate) => plate.rung),
			[0, 0, 0, 0],
		);
		ladder.playCard();
		ladder.answer("right");
		const scene = tableSceneFor(ladder.table);
		for (const { id } of ladder.table.seats) {
			if (id === acting) assert.ok(scene.plates[id].rung > 0);
			else assert.equal(scene.plates[id].rung, 0);
		}
		assert.equal(ladder.table.height, 15);
		assert.equal(renderLadderBoard({ tablePosition: ladder.table }).html, "");
	});

	it("opens and closes a waiting hand through its plate button", (test) => {
		const hand = {
			clientWidth: 320,
			scrollWidth: 520,
			toggleAttribute(key, value) {
				this[key] = value;
			},
		};
		test.after(() => Reflect.deleteProperty(globalThis, "document"));
		globalThis.document = { documentElement: {}, getElementById: () => ({}) };
		startBoardPage({ params: {} });
		bindSeats({ measureStackedHand });
		const toggle = applyWaitingHandToggle;

		const attributes = new Set();
		const seat = {
			querySelector: () => hand,
			hasAttribute(key) {
				return attributes.has(key);
			},
			toggleAttribute(key, open) {
				if (open) attributes.add(key);
				else attributes.delete(key);
				return open;
			},
		};
		const button = {
			closest: (selector) => (selector === ".seat" ? seat : null),
			setAttribute(key, value) {
				this[key] = value;
			},
		};
		for (const open of [true, false]) {
			toggle(button);
			assert.equal(attributes.has("data-hand-open"), open);
			assert.equal(button["aria-expanded"], String(open));
			assert.equal(hand["data-hand-scroll"], true);
			assert.equal(hand.tabIndex, 0);
		}
	});
});
