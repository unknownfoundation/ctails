// The table interprets only the viewport class handed to it by Layout.
import assert from "node:assert/strict";
import { it } from "node:test";
import { startBoardPage } from "../../../../../src/cloudforest/adapters/board-page.mjs";
import { startGameTables } from "../../../../../src/cloudforest/adapters/game-tables.mjs";
import { startBoardViews } from "../../../../../src/cloudforest/deferred-table.mjs";
import { resolveTableArrangement } from "../../../../../src/cloudforest/features/layout/layout.mjs";

it("reads a changed viewport class without reloading table data", (test) => {
	let className = "phone";
	test.after(() => Reflect.deleteProperty(globalThis, "document"));
	test.after(() => Reflect.deleteProperty(globalThis, "window"));
	globalThis.window = { CTales: {} };
	startBoardViews();
	globalThis.document = {
		documentElement: {},
		getElementById: () => ({
			textContent:
				'{"layout":{"arrangement":"placed","seats":{"seatPlaces":{"forSeats2":["foot","top"]}},"screenClasses":{"phone":{"arrangement":"stacked"},"small":{"arrangement":"placed"}}}}',
		}),
	};
	startBoardPage({ params: {} });
	startGameTables(() => className);
	const table = { game: "collect", seats: [{}, {}] };
	const read = () => resolveTableArrangement(table).isStacked;
	assert.equal(read(), true);
	className = "small";
	assert.equal(read(), false);
});
