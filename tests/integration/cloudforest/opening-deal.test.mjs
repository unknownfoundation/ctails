// Each game supplies its opening flight with the places that were actually dealt.
import { startPageInputs } from "../../../src/cloudforest/build/page-inputs.mjs";
import { runForestModules } from "../../support/cloudforest/module-probe.mjs";
// The VM probes exercise these modules with browser doubles.
import "../../../src/cloudforest/adapters/script-words.mjs";
import "../../../src/cloudforest/features/table/managers/table-motion.mjs";
import "../../../src/cloudforest/features/table/managers/table-leaving.mjs";
import "../../../src/cloudforest/features/table/managers/table-opening.mjs";
import "../../../src/cloudforest/features/table/managers/table-painting.mjs";
import "../../../src/cloudforest/features/table/managers/table-session-actions.mjs";
import { tableSceneFor } from "../../fixtures/cloudforest/scene-fixture.mjs";

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { flashGame as flash } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { ladderGame as ladder } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { collectGame as collect } from "../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { lastCardGame } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { buildReviewPosition as reviewPosition } from "../../../src/cloudforest/build/review-states/review-position.mjs";
import {
	forest,
	ruleBook,
} from "../../../src/cloudforest/build/content/page-data.mjs";
import { buildSeededRandom } from "../../../src/shared/adapters/build-seeded-random.mjs";
import {
	renderScriptWords as scriptWords,
	selectTableWords as tableWords,
} from "../../../src/cloudforest/build/templates/render-script-words.mjs";
import { buildTableEngine as tableEngine } from "../../../src/cloudforest/features/table/engine/table.mjs";
import { compareAsText } from "../../support/compare-as-text.mjs";

startPageInputs();

const OPENING_SEED = 17;
const GAME = { flash: "flash", ladder: "ladder", collect: "collect" };
const GAME_LAST_CARD = "last-card";
const areas = forest.parts.map((part) => part.id);

describe("The opening deal", () => {
	for (const game of [lastCardGame, ladder, collect, flash]) {
		it(`${game.id} sends all opening places to the flight once`, () => {
			const rule = ruleBook.games[game.id],
				shared = ruleBook.shared;
			const engine = tableEngine({
				game,
				rule,
				cards: forest.cards,
				shared,
				seeded: buildSeededRandom,
				areaOrder: areas,
				fingerprint: forest.fingerprint,
			});
			const seats = [
				{ id: "1", slots: [0], animals: ["fox"] },
				{ id: "3", slots: [1], animals: ["owl"] },
			];
			const { table, events } = engine.start(
				{
					game: game.id,
					seats,
					areas,
					way: rule.ways[0],
					height: rule.heights?.[0],
					answerSeconds: shared.timer.chosen,
				},
				{ seed: OPENING_SEED, tableId: "opening", now: 0 },
			);
			assert.ok(table, game.id);
			const laid = tableSceneFor(table, [], events).moves.map(
				(move) => move.card,
			);
			const expected =
				game === flash
					? table.zones.laid
					: seats.flatMap(({ id }) => table.zones[`hand:${id}`]);
			assert.ok(expected.length > 0);
			assert.deepEqual(
				[...laid].sort(compareAsText),
				[...expected].sort(compareAsText),
			);
			assert.equal(new Set(laid).size, expected.length);
		});
	}

	for (const game of [lastCardGame, ladder, collect, flash]) {
		it(`${game.id} announces right, wrong, missed aloud and late verdicts`, () => {
			const markup = scriptWords();
			const templates = {
				...JSON.parse(
					markup.slice(
						markup.indexOf(">") + 1,
						markup.lastIndexOf("</script>"),
					),
				),
				...tableWords(),
			};
			const spoken = { textContent: "" };
			const listener = {
				addEventListener: () => undefined,
				getElementById: () => ({ textContent: JSON.stringify(templates) }),
			};
			const notify = runForestModules({
				paths: [
					"adapters/script-words.mjs",
					"features/table/managers/table-opening.mjs",
					"features/table/managers/table-session-actions.mjs",
					"features/table/managers/table-painting.mjs",
					"features/table/managers/table-leaving.mjs",
				],
				source: "\nsay=spoken; onTableEvent",
				sandbox: {
					GAME,
					GAME_LAST_CARD,
					lastCardGame,
					collect,
					pageDocument: listener,
					window: listener,
					stackedArrangement: listener,
					STATE_WRONG: "wrong",
					ANSWERS_ALOUD: "aloud",
					spoken,
					DATA_LABEL: "[data-label]",
					selectElements: () => [],
				},
			});
			const verdicts = {
				pick: {
					right: "Right",
					wrong: "Wrong",
					late: "Time is up: no answer",
				},
				aloud: {
					right: "Right",
					wrong: "Missed",
					late: "Time is up: no answer",
				},
			};
			for (const mode of ruleBook.games[game.id].ways) {
				for (const [outcome, expected] of Object.entries(verdicts[mode])) {
					const position = reviewPosition(
						game,
						new URLSearchParams({ seats: "2", answers: mode }),
						{ seed: OPENING_SEED },
					);
					if (game === flash) position.move("choose");
					else {
						if (!position.actions("play").length) position.move("draw");
						position.move("play");
					}
					const event = position
						.answer(outcome)
						.find((verdictEvent) => verdictEvent.type === "verdict");
					assert.deepEqual(
						event.seatOutcomes.map((row) => row.outcome),
						[outcome],
					);
					notify(event, position.table);
					assert.equal(spoken.textContent, expected);
				}
			}
		});
	}

	it("a started event alone does not sound a deal without a flight", () => {
		const cues = [];
		const noop = () => undefined;
		const listener = { addEventListener: noop };
		const notify = runForestModules({
			paths: [
				"features/table/managers/table-opening.mjs",
				"features/table/managers/table-session-actions.mjs",
				"features/table/managers/table-painting.mjs",
				"features/table/managers/table-leaving.mjs",
			],
			source: "\nonTableEvent",
			sandbox: {
				GAME,
				GAME_LAST_CARD,
				lastCardGame,
				collect,
				pageDocument: listener,
				window: listener,
				stackedArrangement: listener,
				SOUND_KNOCK: "knock",
				soundOn: true,
				play: (cue) => cues.push(cue),
			},
		});
		notify(
			{ type: "started" },
			{ game: "ladder", rules: { game: { handSize: 0 } } },
		);
		assert.deepEqual(cues, []);
	});
});
