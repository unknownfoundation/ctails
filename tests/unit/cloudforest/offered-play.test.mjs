// Start the configured games on both local areas and their union.
import { initializePageInputs } from "../../../src/cloudforest/pages/page-inputs.mjs";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { collectGame as collect } from "../../../src/cloudforest/engine/games/game-collect.mjs";
import { flashGame as flash } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import { ladderGame as ladder } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import { lastCardGame } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import { ruleBook } from "../../../src/cloudforest/pages/page-data.mjs";
import { card } from "./fixtures.mjs";
import { offerFor, startBoardGame } from "./board-game-position.mjs";

initializePageInputs();

const AREAS = ["one", "two"];
const questionsWithServices = (services) =>
	AREAS.flatMap((area) =>
		["low", "middle", "court", "ace"].flatMap((band) =>
			Array.from({ length: services }, (_, index) =>
				card(area + "-" + band + "-" + index, {
					area,
					band,
					service: "service-" + index,
				}),
			),
		),
	);
const OPEN_ACTION = {
	"last-card": "play",
	ladder: "play",
	collect: "play",
	flash: "choose",
};

describe("Playing the offered setups", () => {
	for (const game of [lastCardGame, ladder, collect, flash]) {
		const rule = ruleBook.games[game.id];
		const questions = questionsWithServices(game === collect ? 5 : 3);
		for (const areas of [["one"], ["two"], AREAS])
			for (const seats of rule.seats) {
				const heights = rule.heights ?? [undefined];
				const offer = offerFor(game, questions, seats, areas);
				for (const height of heights) {
					it(
						[game.id, areas.join("+"), seats, height]
							.filter(Boolean)
							.join(" / ") + " starts and has a playable turn",
						() => {
							assert.deepEqual(offer.reasons, []);
							if (height !== undefined)
								assert.ok(offer.counts.includes(height));
							const position = startBoardGame(game, {
								cards: questions,
								areas,
								seats,
								count: height,
								seed: 42,
							});
							assert.ok(position.table);
							assert.equal(position.table.endReason, null);
							position.act(OPEN_ACTION[game.id]);
							assert.ok(
								areas.includes(
									questions.find(
										(card) => card.id === position.table.question.id,
									).area,
								),
							);
							position.act("show");
							position.act("mark", { outcome: "wrong" });
							position.act("next");
							while (position.table.phase === "owing") position.act("draw");
							assert.equal(position.table.completedTurns, 1);
						},
					);
				}
			}
	}
});
