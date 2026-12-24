import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ruleBook } from "../../../../src/cloudforest/build/content/page-data.mjs";
import {
	flashGame as flash,
	ladderGame as ladder,
	lastCardGame,
} from "../../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { collectGame as collect } from "../../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import {
	offerFor,
	startBoardGame,
} from "../../../fixtures/cloudforest/board-game-position.mjs";
import { card } from "../../../fixtures/cloudforest/table-fixtures.mjs";

export const registerOfferedSetupCases = () => {
	const AREAS = ["one", "two"];
	const questionsWithServices = (services) =>
		AREAS.flatMap((area) =>
			["low", "middle", "court", "ace"].flatMap((band) =>
				Array.from({ length: services }, (_, index) =>
					card(`${area}-${band}-${index}`, {
						area,
						band,
						service: `service-${index}`,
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
					const selectedOffer = offerFor({
						game,
						cards: questions,
						seats,
						areas,
					});
					for (const height of heights) {
						it(`${[game.id, areas.join("+"), seats, height]
							.filter(Boolean)
							.join(" / ")} starts and has a playable turn`, () => {
							assert.deepEqual(selectedOffer.reasons, []);
							if (height !== undefined)
								assert.ok(selectedOffer.counts.includes(height));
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
										(targetCard) =>
											targetCard.id === position.table.question.id,
									).area,
								),
							);
							position.act("show");
							position.act("mark", { outcome: "wrong" });
							position.act("next");
							while (position.table.phase === "owing") position.act("draw");
							assert.equal(position.table.completedTurns, 1);
						});
					}
				}
		}
	});
};
