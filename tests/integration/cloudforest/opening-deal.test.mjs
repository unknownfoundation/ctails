// Each game supplies its opening flight with the places that were actually dealt.
import { CHECKPOINT_INTERVAL_MS } from "../../../src/cloudforest/config/checkpoint.mjs";
import { setup } from "../../fixtures/cloudforest/compose-pages-fixture.mjs";

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculateTextOrder } from "../../../scripts/shared/repository/calculate-text-order.mjs";
import { startBoardPage } from "../../../src/cloudforest/adapters/board-page.mjs";
import {
	bindSpokenWordField,
	writeScriptWordsFromPage,
} from "../../../src/cloudforest/adapters/script-words.mjs";
import { bindSoundCues } from "../../../src/cloudforest/adapters/sound-cues.mjs";
import {
	forest,
	ruleBook,
} from "../../../src/cloudforest/build/content/page-data.mjs";
import { readPageInputs } from "../../../src/cloudforest/build/page-inputs.mjs";
import {
	flashGame as flash,
	ladderGame as ladder,
	lastCardGame,
} from "../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { buildReviewPosition as reviewPosition } from "../../../src/cloudforest/build/review-states/review-position.mjs";
import {
	renderScriptWords as scriptWords,
	selectTableWords as tableWords,
} from "../../../src/cloudforest/build/templates/render-script-words.mjs";
import { collectGame as collect } from "../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { buildTableEngine as tableEngine } from "../../../src/cloudforest/features/table/engine/table.mjs";
import { onTableEvent } from "../../../src/cloudforest/features/table/managers/table-event-words.mjs";
import { buildSeatsForTable } from "../../../src/cloudforest/engine/table-seats.mjs";
import { buildSeededRandom } from "../../../src/shared/adapters/build-seeded-random.mjs";
import { tableSceneFor } from "../../fixtures/cloudforest/scene-fixture.mjs";

readPageInputs();

const OPENING_SEED = 17;

const areas = forest.parts.map((part) => part.id);

describe("The opening deal", () => {
	for (const game of [lastCardGame, ladder, collect, flash]) {
		it(`${game.id} sends all opening places to the flight once`, () => {
			const rule = ruleBook.games[game.id],
				shared = ruleBook.shared;
			const engine = tableEngine({
				checkpointIntervalMs: CHECKPOINT_INTERVAL_MS,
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
				[...laid].sort(calculateTextOrder),
				[...expected].sort(calculateTextOrder),
			);
			assert.equal(new Set(laid).size, expected.length);
		});
	}

	for (const game of [lastCardGame, ladder, collect, flash]) {
		it(`${game.id} announces right, wrong, missed aloud and late verdicts`, (test) => {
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
			test.after(() => Reflect.deleteProperty(globalThis, "document"));
			globalThis.document = {
				...listener,
				documentElement: {},
				querySelectorAll: () => [],
			};
			startBoardPage({ params: {} });
			writeScriptWordsFromPage();
			bindSpokenWordField(spoken);
			const notify = onTableEvent;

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

	it("a started event alone does not sound a deal without a flight", (test) => {
		const cues = [];
		setup("", test);
		globalThis.window.CTales.forestSound = {
			isOn: () => true,
			play: (cue) => cues.push(cue),
		};
		bindSoundCues();
		onTableEvent(
			{ type: "started" },
			{ game: "ladder", rules: { game: { handSize: 0 } } },
		);
		assert.deepEqual(cues, []);
	});
});

it("seed 42 preserves the English opening deal", () => {
	const game = lastCardGame;
	const rule = ruleBook.games[game.id];
	const shared = ruleBook.shared;
	const engine = tableEngine({
		checkpointIntervalMs: 1000,
		game,
		rule,
		shared,
		cards: forest.cards,
		seeded: buildSeededRandom,
		areaOrder: areas,
		fingerprint: forest.fingerprint,
	});
	const seats = buildSeatsForTable(2, ["fox", "owl"]);
	const { table } = engine.start(
		{
			game: game.id,
			seats,
			areas,
			way: rule.ways[0],
			height: rule.heights?.[0],
			answerSeconds: shared.timer.chosen,
		},
		{ seed: 42, tableId: "probe", now: 0 },
	);
	const byId = new Map(forest.cards.map((card) => [card.id, card]));
	const hands = seats.map(({ id }) =>
		table.zones[`hand:${id}`].map((placeId) => {
			const place = table.cardPlaces[placeId];
			const question = table.cardQuestions[placeId];
			return [
				placeId,
				place.rank,
				place.suit ?? place.artId,
				question,
				byId.get(question)?.area,
			];
		}),
	);
	assert.equal(table.starter, "3");
	assert.equal(table.draws, 162);
	assert.equal(table.zones.deck.length, 44);
	assert.equal(Object.keys(table.ledger.questions).length, 1156);
	// The same seed fixes the question and area as well as each card's rank and suit.
	assert.deepEqual(hands, [
		[
			[
				"place-26",
				"2",
				"acorn",
				"amazon-rds/constraint-7#component-to-job",
				"databases",
			],
			[
				"place-55",
				"joker",
				"crow",
				"amazon-sns/grows-when-1#cost",
				"application-integration",
			],
			[
				"place-49",
				"Q",
				"mushroom",
				"amazon-workspaces-applications/purpose-10#name-to-job",
				"business-applications",
			],
			[
				"place-2",
				"4",
				"cone",
				"amazon-rds/constraint-6#component-to-job",
				"databases",
			],
			[
				"place-44",
				"7",
				"mushroom",
				"amazon-polly/grows-when-1#cost",
				"machine-learning",
			],
			[
				"place-23",
				"Q",
				"leaf",
				"amazon-ec2-auto-scaling/definition-11#setting",
				"compute",
			],
		],
		[
			[
				"place-19",
				"8",
				"leaf",
				"aws-step-functions/constraint-2#component-to-job",
				"application-integration",
			],
			[
				"place-9",
				"J",
				"cone",
				"amazon-route-53/limit-1#component-to-job",
				"networking",
			],
			[
				"place-39",
				"2",
				"mushroom",
				"aws-control-tower/definition-3#job-to-name",
				"management",
			],
			[
				"place-36",
				"Q",
				"acorn",
				"amazon-ecs/definition-2#job-to-name",
				"containers",
			],
			[
				"place-16",
				"5",
				"leaf",
				"amazon-nova/definition-3#job-to-name",
				"generative-ai",
			],
			[
				"place-21",
				"10",
				"leaf",
				"aws-codepipeline/definition-9#job-to-name",
				"developer-tools",
			],
		],
	]);
});
