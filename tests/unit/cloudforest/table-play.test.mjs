// Drive every game through legal actions and through the saved-game reader at every live position.
import { initializePageInputs } from "../../../src/cloudforest/pages/page-inputs.mjs";
import { createTableEngine as tableEngine } from "../../../src/cloudforest/engine/table.mjs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildSeededRandom } from "../../../src/shared/adapters/build-seeded-random.mjs";
import { savedGame } from "../../../src/cloudforest/adapters/checkpoint-store.mjs";
import { flashGame as flash } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import { collectGame as collect } from "../../../src/cloudforest/engine/games/game-collect.mjs";
import { ladderGame as ladder } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import { lastCardGame } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import {
	card,
	makeSeats,
	pickSeededAction,
	storeFixture,
	storedSnapshot,
} from "./fixtures.mjs";
import { makeDeck, startBoardGame } from "./board-game-position.mjs";

import { buildEffectiveRules as effectiveRules } from "../../../src/cloudforest/pages/rules.mjs";
import RULES from "../../../data/cloudforest/rules/book.json" with {
	type: "json",
};

initializePageInputs();

const { games, shared } = effectiveRules(RULES);
const SEEDS = [17, 42, 93];
const LAST_CARD_SEEDS = [14, 21, 42];
const BOUND = 1000;
const RANKS = [
	["2", "low", "number"],
	["7", "middle", "number"],
	["Q", "court", "court"],
	["A", "ace", "ace"],
];
const cards = Array.from({ length: 128 }, (_, i) => {
	const [rank, band, height] = RANKS[i % RANKS.length];
	const rests_on = ["line-" + i];
	if (i % 4 === 0) rests_on.push("shared-" + (i % 3));
	return card("card-" + i, {
		rank,
		band,
		height,
		rests_on,
		service: "service-" + (i % 3),
		kind: ["what", "how", "when"][i % 3],
	});
});

describe("Table action boundaries", () => {
	function flashPosition({
		right = ["answer"],
		way = "pick",
		game = flash,
	} = {}) {
		const deck = makeDeck(20).map((record) => ({
			...record,
			right,
			choiceVersion: 2,
		}));
		return startBoardGame(game, {
			way,
			cards: deck,
			ruleChanges: { ways: ["pick", "aloud"] },
			random: () => () => 0,
		});
	}

	it("offers pick and confirm at the required count and toggles a selected option in a pair", () => {
		const pair = flashPosition({ right: ["answer", "another"] });
		pair.act("choose");
		const question = pair.table.question.id;
		assert.equal(pair.actions("confirm").length, 0);
		assert.ok(pair.actions("pick").length > 2);
		assert.ok(pair.actions("pick").every((action) => action.seat === "seat-0"));
		pair.act("pick", { choice: "answer" });
		assert.deepEqual(pair.events, [
			{ type: "picksChanged", id: question, picks: ["answer"] },
		]);
		assert.equal(pair.actions("confirm").length, 0);
		assert.ok(pair.actions("pick").length > 2);
		pair.act("pick", { choice: "another" });
		assert.deepEqual(
			pair.actions("pick").map((action) => action.choice),
			pair.table.question.choices.filter((choice) =>
				["answer", "another"].includes(choice),
			),
		);
		assert.deepEqual(pair.actions("confirm"), [
			{ type: "confirm", id: question, seat: "seat-0" },
		]);
		pair.act("pick", { choice: "answer" });
		assert.deepEqual(pair.events, [
			{ type: "picksChanged", id: question, picks: ["another"] },
		]);
		assert.equal(pair.actions("confirm").length, 0);

		const single = flashPosition();
		single.act("choose");
		single.act("pick", { choice: "answer" });
		single.act("pick", { choice: "wrong:0" });
		assert.deepEqual(single.table.question.picks, ["wrong:0"]);
		assert.equal(single.actions("confirm").length, 1);
	});

	it("limits spoken questions to Show and Mark and refuses actions after abandonment", () => {
		const position = flashPosition({ way: "aloud" });
		position.act("choose");
		assert.equal(position.actions("pick").length, 0);
		assert.equal(position.actions("show").length, 1);
		position.act("show");
		assert.deepEqual(
			position.actions("mark").map(({ outcome }) => outcome),
			["right", "wrong"],
		);
		position.act("pause");
		position.act("abandon");
		assert.deepEqual(position.events, [{ type: "abandoned" }]);
		assert.deepEqual(position.engine.legalActions(position.table), []);
		assert.doesNotThrow(() =>
			assert.deepEqual(position.engine.legalActions(null), []),
		);
	});

	it("rejects independent identity, revision, time and seat failures before touching the position", () => {
		const position = flashPosition();
		position.act("choose", {}, 100);
		const previous = position.table;
		const pick = {
			type: "pick",
			choice: "answer",
			id: previous.question.id,
			seat: "seat-0",
			tableId: previous.tableId,
			revision: previous.revision,
			now: 100,
		};
		const unchanged = structuredClone(previous);
		for (const [field, value] of Object.entries({
			tableId: "another",
			revision: previous.revision - 1,
			now: NaN,
			seat: "seat-1",
		})) {
			assert.doesNotThrow(
				() =>
					assert.deepEqual(
						position.engine.step(previous, { ...pick, [field]: value }),
						{ table: previous, events: [] },
					),
				field,
			);
		}
		assert.doesNotThrow(() =>
			assert.deepEqual(position.engine.step(previous, { ...pick, now: 99 }), {
				table: previous,
				events: [],
			}),
		);
		const { table } = position.engine.step(previous, pick);
		assert.deepEqual(table.question.picks, ["answer"]);
		assert.equal(table.revision, previous.revision + 1);
		assert.deepEqual(previous, unchanged);
	});

	it("judges late at the deadline once, discards the draft and re-arms the next warning", () => {
		const position = flashPosition({ right: ["answer", "another"] });
		position.act("choose");
		position.act("pick", { choice: "answer" });
		position.act("clock", {}, 90000);
		assert.ok(
			position.events.some(
				(event) => event.type === "signal" && event.seconds === 30,
			),
		);
		assert.equal(position.table.question.judged, false);
		position.act("clock", {}, 29999);
		assert.equal(position.table.answerLeftMs, 1);
		const revision = position.table.revision;
		position.act("pick", { choice: "another" }, 1);
		assert.equal(position.table.revision, revision + 1);
		assert.deepEqual(
			position.table.results.map((row) => [row.outcome, row.picks]),
			[["late", []]],
		);
		assert.deepEqual(position.table.question.picks, []);
		assert.equal(
			position.events.some((event) => event.type === "picksChanged"),
			false,
		);
		position.act("next");
		assert.equal(position.table.completedTurns, 1);
		position.act("choose");
		assert.deepEqual(position.table.signalsSent, []);
		position.act("clock", {}, 90000);
		assert.ok(
			position.events.some(
				(event) => event.type === "signal" && event.seconds === 30,
			),
		);
	});

	it("checkpoints after each five seconds and records an intervening warning immediately", () => {
		const position = flashPosition();
		const revision = position.table.revision;
		assert.doesNotThrow(() => position.act("clock", {}, 4999));
		assert.equal(position.table.revision, revision);
		position.act("clock", {}, 1);
		assert.equal(position.table.revision, revision + 1);
		assert.equal(position.table.checkpointMs, 5000);
		position.act("clock", {}, 4999);
		assert.equal(position.table.revision, revision + 1);
		position.act("clock", {}, 1);
		assert.equal(position.table.revision, revision + 2);

		position.act("choose");
		position.act("clock", {}, 89999);
		const beforeSignal = position.table.revision;
		position.act("clock", {}, 1);
		assert.equal(position.table.revision, beforeSignal + 1);
		assert.deepEqual(position.events, [{ type: "signal", seconds: 30 }]);
		position.act("clock", {}, 29999);
		const beforeExpiry = position.table.revision;
		position.act("clock", {}, 1);
		assert.equal(position.table.revision, beforeExpiry + 1);
		assert.equal(position.table.results.at(-1).outcome, "late");
	});

	for (const [label, moves, allowed] of [
		["live", [], false],
		["paused", ["pause"], true],
		["away", ["hide"], true],
		["asleep", ["sleep"], true],
		["paused and away", ["pause", "hide"], true],
		["paused and asleep", ["pause", "sleep"], true],
	])
		it(
			"offers End game in every pause and never in live play, from " + label,
			() => {
				const position = flashPosition();
				for (const type of moves) position.act(type);
				const previous = position.table;
				const action = {
					type: "abandon",
					tableId: previous.tableId,
					revision: previous.revision,
					now: 0,
				};
				assert.deepEqual(
					position.actions("abandon"),
					allowed ? [{ type: "abandon" }] : [],
				);
				if (!allowed) {
					assert.deepEqual(position.engine.step(previous, action), {
						table: previous,
						events: [],
					});
					return;
				}
				assert.deepEqual(
					position.engine.step(previous, {
						...action,
						revision: action.revision - 1,
					}),
					{ table: previous, events: [] },
				);
				const { table, events } = position.engine.step(previous, action);
				assert.deepEqual(events, [{ type: "abandoned" }]);
				assert.equal(table.report, null);
				assert.equal(table.revision, previous.revision + 1);
				assert.deepEqual(position.engine.legalActions(table), []);
				assert.deepEqual(
					position.engine.step(table, { ...action, revision: table.revision }),
					{ table, events: [] },
				);
			},
		);

	for (const [elapsed, remaining] of [
		[119_999, 1],
		[120_000, 0],
	]) {
		it(
			"settles the held question before ending, with " + remaining + " ms left",
			() => {
				const position = flashPosition();
				position.act("choose");
				position.act("pick", { choice: "answer" });
				position.act("pause", {}, elapsed);
				assert.equal(position.table.answerLeftMs, remaining || null);
				assert.deepEqual(
					position.table.results.map(({ outcome }) => outcome),
					remaining ? [] : ["late"],
				);
				assert.deepEqual(
					position.table.question.picks,
					remaining ? ["answer"] : [],
				);
				position.act("abandon", {}, 40_000);
				assert.deepEqual(position.events, [{ type: "abandoned" }]);
				assert.equal(position.table.activeMs, elapsed);
			},
		);
	}

	it("refuses retired actions and legacy checkpoints at the engine boundary", () => {
		const position = flashPosition();
		for (const [covers, action] of [
			[[], { type: "leave" }],
			[["leave"], { type: "close-leave" }],
			[["leave"], { type: "abandon", destination: "choose" }],
			[["pause"], { type: "abandon", destination: "replay" }],
		]) {
			const previous = {
				...position.table,
				covers,
				runningSince: covers.length ? null : 0,
			};
			const move = {
				...action,
				tableId: previous.tableId,
				revision: previous.revision,
				now: 0,
			};
			assert.deepEqual(position.engine.step(previous, move), {
				table: previous,
				events: [],
			});
		}
		position.act("pause");
		assert.equal(position.engine.validate(position.table), true);
		assert.equal(
			position.engine.validate({ ...position.table, covers: ["leave"] }),
			false,
		);
	});

	it("admits an open from its game only with a valid owner, slot, mode and assigned seats", () => {
		const seat = "seat-0",
			slot = "flash-0-0";
		let pending;
		const game = {
			...flash,
			legalActions: () => [{ type: "choose", id: slot, seat }],
			step: (table, _, play) => pending(table, play),
		};
		const position = flashPosition({ way: "aloud", game });
		const previous = position.table;
		const request = {
			type: "choose",
			seat,
			id: slot,
			tableId: previous.tableId,
			revision: previous.revision,
			now: 0,
		};
		const open = (play, fields = {}) =>
			play.open(fields.id ?? slot, fields.seats ?? [seat], {
				zone: "laid",
				questionId: "03",
				...fields.options,
			});
		for (const fields of [
			{ seats: [] },
			{ seats: [seat, seat] },
			{ seats: ["not-seated"] },
			{ options: { mode: "unknown" } },
		]) {
			pending = (_, play) => open(play, fields);
			assert.throws(
				() => position.engine.step(previous, request),
				/Invalid question mode or seats/,
			);
		}
		for (const [description, adjust, fields] of [
			["place not in its zone", () => {}, { id: "unlaid" }],
			[
				"already bound slot",
				(table) => {
					table.flash.slots[slot] = "03";
				},
				{},
			],
			[
				"another open question",
				(table) => {
					table.question = { id: "01" };
				},
				{},
			],
		]) {
			pending = (table, play) => {
				adjust(table);
				open(play, fields);
			};
			assert.throws(
				() => position.engine.step(previous, request),
				/Cannot open/,
				description,
			);
		}
		pending = (_, play) => open(play);
		assert.equal(
			position.engine.step(previous, request).table.question.id,
			"03",
		);
	});

	it("plays a Last card place with one compatible question and records that exact attempt", () => {
		const { engine, table } = opening(lastCardGame, 14);
		const play = engine
			.legalActions(table)
			.find((action) => action.type === "play");
		assert.ok(play);
		const source = table.ledger.questions[table.cardQuestions[play.id]];
		assert.ok(source);
		assert.doesNotThrow(() => {
			const opened = engine.step(table, {
				...play,
				tableId: table.tableId,
				revision: table.revision,
				now: 0,
			}).table;
			assert.equal(opened.question.id, source.id);
			assert.equal(opened.question.placeId, play.id);
			assert.ok(opened.question.choices.includes("answer"));
			assert.equal(opened.question.choices.length, 3);
			assert.deepEqual(opened.ledger.attempts, [
				{
					questionId: source.id,
					placeId: play.id,
					seat: play.seat,
					choices: opened.question.choices,
					outcome: null,
				},
			]);
		});
	});

	it("counts a missed Last card turn once when the last owed card is taken", () => {
		const position = startBoardGame(lastCardGame, { cards, way: "aloud" });
		position.act("play");
		position.act("show");
		position.act("mark", { outcome: "wrong" });
		assert.equal(position.table.completedTurns, 0);
		position.act("next");
		while (position.table.askedThisTurn && position.actions("draw").length) {
			assert.equal(position.table.completedTurns, 0);
			position.act("draw");
		}
		assert.equal(position.table.completedTurns, 1);
	});

	it("advances only a candidate table owned by its engine", () => {
		const { engine } = flashPosition({ way: "aloud" });
		const draft = { game: "flash", seats, way: "aloud", answerSeconds: 120 };
		const inputs = { seed: 7, tableId: "candidate", now: 0 };
		const candidate = engine.startCandidate(draft, inputs).table;
		const other = engine.start(draft, inputs).table;
		const action = {
			...engine.legalActions(candidate).find((move) => move.type === "choose"),
			tableId: "candidate",
			revision: 0,
			now: 0,
		};
		assert.throws(
			() => engine.advanceCandidate(other, action),
			/must own its table/,
		);
		assert.doesNotThrow(() =>
			assert.equal(
				engine.advanceCandidate(candidate, action).table.revision,
				1,
			),
		);
	});

	it("restores a played Ladder position and a non-Ladder position through their own checkpoint rules", () => {
		const climbing = opening(ladder, 42);
		const choose = climbing.engine
			.legalActions(climbing.table)
			.find((action) => action.type === "play");
		const { table } = climbing.engine.step(climbing.table, {
			...choose,
			tableId: climbing.table.tableId,
			revision: 0,
			now: 0,
		});
		assert.doesNotThrow(() =>
			assert.equal(climbing.engine.validate(table), true),
		);
		const openingFlash = flashPosition({ way: "aloud" });
		assert.equal(openingFlash.engine.validate(openingFlash.table), true);
	});
});
const seats = makeSeats(2);

function opening(game, seed) {
	const rule = games[game.id];
	const questions =
		game === collect
			? cards.map((card, index) => ({
					...card,
					service: "service-" + (index % 5),
				}))
			: cards;
	const engine = tableEngine({
		game,
		rule,
		shared,
		cards: questions,
		areaOrder: ["one"],
		seeded: buildSeededRandom,
		fingerprint: "made",
	});
	const draft = {
		game: game.id,
		seats,
		height: rule.heights?.[0],
		...(game === collect && { services: 3 }),
		way: rule.ways[seed % rule.ways.length],
		answerSeconds: shared.timer.chosen,
	};
	const inputs = { seed, tableId: game.id + "-" + seed, now: 0 };
	const { table } = engine.start(draft, inputs);
	assert.ok(table, "opening " + inputs.tableId);
	return { engine, table };
}

function checkpoint(engine, table) {
	const store = storeFixture();
	const saved = savedGame({
		store,
		validate: engine.validate,
		exclusive: (read) => read(),
	});
	saved.commit(null, { table, events: [] });
	return { snapshot: storedSnapshot(store), saved };
}

function verifyCheckpoint(engine, table) {
	const { snapshot, saved } = checkpoint(engine, table);
	const label = table.tableId + " revision " + table.revision;
	assert.equal(engine.validate(snapshot), true, label);
	const restored = saved.restore().table;
	assert.ok(restored, label);
	const resumed = engine.step(restored, {
		type: "resume",
		tableId: table.tableId,
		revision: restored.revision,
		now: table.runningSince,
	});
	assert.notEqual(resumed.table, restored, label);
	assert.deepEqual(
		engine.legalActions(resumed.table),
		engine.legalActions(table),
		label,
	);
}

describe("Playing and restoring a table", () => {
	for (const game of [lastCardGame, ladder, collect, flash])
		for (const seed of game === lastCardGame ? LAST_CARD_SEEDS : SEEDS) {
			it(
				"N079 " +
					game.id +
					" preserves legal moves through restore and emits one terminal event, seed " +
					seed,
				(t) => {
					const start = opening(game, seed);
					const { engine } = start;
					const random = buildSeededRandom(seed);
					let table = start.table;
					let moves = 0;
					while (!table.endReason && moves < BOUND) {
						verifyCheckpoint(engine, table);
						const available = engine.legalActions(table);
						let action = pickSeededAction(available, table, random);
						if (game === lastCardGame) {
							const priorities = [
								"queen",
								"number",
								"ace",
								"jack",
								"joker",
								"king",
							];
							const hand = table.zones["hand:" + table.turnSeat];
							const fitting = available
								.filter((action) => action.type === "play")
								.toSorted(
									(first, second) =>
										priorities.indexOf(table.cardPlaces[first.id].kind) -
										priorities.indexOf(table.cardPlaces[second.id].kind),
								);
							const right = cards.find(
								(card) => card.id === table.question?.id,
							)?.right;
							action =
								fitting[0] ??
								available.find(
									(move) =>
										move.type === "nameSuit" &&
										hand.some((id) => table.cardPlaces[id].suit === move.suit),
								) ??
								available.find(
									(move) =>
										["nameSuit", "remove", "next", "show"].includes(
											move.type,
										) ||
										move.type === "confirm" ||
										(move.type === "mark" && move.outcome === "right") ||
										(move.type === "pick" &&
											right?.includes(move.choice) &&
											!table.question.picks.includes(move.choice)),
								) ??
								action;
						}
						if (game === collect) {
							const target = table.collect.aims[table.turnSeat][0];
							const useful = (id) =>
								table.cardPlaces[id].service === target ||
								table.cardPlaces[id].kind === "joker";
							action =
								available.find(
									(move) =>
										move.type === "take" &&
										useful(move.id ?? table.zones.deck[0]),
								) ??
								available.find(
									(move) => move.type === "take" && move.source === "deck",
								) ??
								available.find(
									(move) => move.type === "pay" && !useful(move.id),
								) ??
								available.find((move) => move.type === "pay") ??
								available.find(
									(move) =>
										move.type === "next" ||
										(move.type === "mark" && move.outcome === "right"),
								) ??
								action;
						}
						assert.ok(action, table.phase);
						const elapsed = action.type === "clock" ? table.answerLeftMs : 1000;
						const next = engine.step(table, {
							...action,
							tableId: table.tableId,
							revision: table.revision,
							now: table.runningSince + elapsed,
						});
						assert.notEqual(next.table, table, JSON.stringify(action));
						const ending = next.table.endReason;
						const terminalEvents = next.events.filter(
							(event) => event.type === "ended",
						);
						const label = table.tableId + " revision " + next.table.revision;
						assert.deepEqual(
							terminalEvents,
							ending
								? [{ type: "ended", reason: ending, report: next.table.report }]
								: [],
							label +
								(ending
									? " must emit its terminal event"
									: " must still be live"),
						);
						if (ending)
							assert.equal(next.table.revision, table.revision + 1, label);
						table = next.table;
						moves++;
					}
					assert.ok(
						moves > 0 && table.endReason,
						game.id + " exceeded " + BOUND + " moves",
					);
					t.diagnostic(moves + " checkpoints, ending " + table.endReason);
				},
			);
		}
	it("rejects a saved position with two owners for one card", () => {
		const { engine, table } = opening(ladder, SEEDS[0]);
		table.zones.extra = [table.zones.deck[0]];
		const { snapshot, saved } = checkpoint(engine, table);
		assert.equal(engine.validate(snapshot), false);
		assert.deepEqual(saved.restore(), { table: null, events: [] });
	});
});
