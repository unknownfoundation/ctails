// The shipped factory must resolve all the names used during a real turn.
import { findScriptAddress } from "../../../scripts/shared/delivery/script-addresses.mjs";
import { REPOSITORY_LAYOUT } from "../../../scripts/shared/config/repository-layout.mjs";
import { readSiteBuild } from "../../../src/shared/build/places.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, it } from "node:test";
import { prepareRankedGame } from "../../../src/cloudforest/engine/questions/ranked-supply.mjs";
import {
	handZone,
	clockwiseSeat,
} from "../../../src/cloudforest/engine/hands.mjs";
import { GAME } from "../../../src/cloudforest/engine/offer.mjs";
import { startBoardGame, makeDeck } from "./board-game-position.mjs";
import { fileURLToPath } from "node:url";
import { listBrowserModulePaths } from "../../../scripts/shared/browser-bundles/list-browser-modules.mjs";

it("the deferred board has its own acyclic module entry and public script address", () => {
	const root = fileURLToPath(new URL("../../../", import.meta.url));
	const { scripts } = readSiteBuild(
		"cloudforest",
		undefined,
		REPOSITORY_LAYOUT.distributionFolder,
	);
	assert.equal(scripts.deferred?.out, "cloudforest/board-views.js");
	const views = listBrowserModulePaths(root, scripts.deferred.entry);
	assert.ok(views.includes("src/cloudforest/engine/games/game-last-card.mjs"));
	assert.ok(
		views.includes("src/cloudforest/features/table/managers/table-layout.mjs"),
	);
	assert.ok(!views.includes("src/cloudforest/app.mjs"));
});

it("the opening board imports its actual modules but leaves scheduled rules and layout deferred", () => {
	const root = fileURLToPath(new URL("../../../", import.meta.url));
	const { scripts } = readSiteBuild(
		"cloudforest",
		undefined,
		REPOSITORY_LAYOUT.distributionFolder,
	);
	assert.equal(scripts.entry, "src/cloudforest/app.mjs");
	const opening = listBrowserModulePaths(root, scripts.entry);
	assert.ok(
		opening.includes(
			"src/cloudforest/features/table/managers/table-opening.mjs",
		),
	);
	assert.ok(!opening.includes(scripts.deferred.entry));
	for (const name of ["last-card", "ladder", "flash"])
		assert.ok(
			!opening.includes("src/cloudforest/engine/games/game-" + name + ".mjs"),
		);
	assert.ok(
		!opening.includes(
			"src/cloudforest/features/table/managers/table-layout.mjs",
		),
	);
});

it("the Forest module boundaries expose the full names of their owned browser bindings", async () => {
	const core = await import("../../../src/cloudforest/board-page.mjs");
	const hooks = await import(
		"../../../src/cloudforest/consts/table-markup.mjs"
	);
	const tokens = await import(
		"../../../src/cloudforest/features/table/managers/token-reads.mjs"
	);
	assert.ok(
		"pageDocument" in core &&
			"tablePauseButton" in core &&
			"SEATS_PARAMETER" in core,
	);
	assert.ok(
		"HAND_CARD_ITEM" in hooks &&
			"NAME_INPUT" in hooks &&
			"DRAW_ANIMAL_IMAGE" in hooks,
	);
	assert.ok(
		"readToken" in tokens &&
			"readMilliseconds" in tokens &&
			"MILLISECONDS_PER_SECOND" in tokens,
	);
});

describe("Deferred table rules", () => {
	for (const id of ["last-card", "ladder"])
		it(id + " opens, answers and ranks through the page factory", () => {
			const app = new URL("../../../src/cloudforest/", import.meta.url);
			const window = {};
			runInNewContext(
				readFileSync(
					findScriptAddress(
						new URL("../../dist/cloudforest/board-views.js", app),
					),
					"utf8",
				),
				{ window, URL },
			);
			const rules = window.CTales.forestBoards.scheduled({
				GAME,
				clockwiseSeat,
				handZone,
				prepareRankedGame,
			});
			const rule = rules[id];
			assert.equal(rule?.id, id);
			const match = startBoardGame(rule, {
				seats: 2,
				count: 5,
				cards: makeDeck(12),
				areas: ["one"],
			});
			const action = match.actions("play")[0];
			match.act(action.type, { id: action.id });
			assert.equal(match.table.zones.pile.at(-1), action.id);
			match.act("show");
			match.act("mark", { outcome: "right" });
			match.act("next");
			assert.equal(match.table.results.at(-1).outcome, "right");
			assert.equal(
				rule.rank(match.table).flatMap((row) => row.seats).length,
				2,
			);
		});
});
