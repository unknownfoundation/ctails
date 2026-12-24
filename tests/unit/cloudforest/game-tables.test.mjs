// The table interprets only the viewport class handed to it by Layout.
import assert from "node:assert/strict";
import { it } from "node:test";
import "../../../src/cloudforest/game-tables.mjs";
import { runForestModules } from "../../support/cloudforest/module-probe.mjs";

it("reads a changed viewport class without reloading table data", () => {
	let className = "phone";
	const read = runForestModules({
		paths: ["game-tables.mjs"],
		source: "startGameTables(readClass); () => stackedArrangement.matches",
		sandbox: {
			pageDocument: {
				getElementById: () => ({
					textContent:
						'{"layout":{"screenClasses":{"phone":{"arrangement":"stacked"}}}}',
				}),
			},
			readClass: () => className,
		},
		options: { skipInitializers: ["game-tables.mjs"] },
	});
	assert.equal(read(), true);
	className = "small";
	assert.equal(read(), false);
});
