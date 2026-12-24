// Keep shared action, clock and checkpoint contracts on the live game engines.
import { lastCardGame } from "../../../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import assert from "node:assert/strict";
import {
	openSeededTable,
	seededCards,
} from "../../../../../support/cloudforest/seeded-table-opening.mjs";
import { describe, it } from "node:test";
import { flashGame as flash } from "../../../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { ladderGame as ladder } from "../../../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import {
	card,
	makeSeats,
} from "../../../../../support/cloudforest/fixtures.mjs";
import {
	makeDeck,
	startBoardGame,
} from "../../../../../support/cloudforest/board-game-position.mjs";

const ladderTable = (options) =>
	startBoardGame(ladder, { count: 10, cards: makeDeck(28), ...options });

describe("Shared table transitions", () => {
	it("a stale revision or wrong seat changes neither the table nor the clock", () => {
		const position = ladderTable();
		const table = position.table;
		const [choose] = position.actions("play");
		const action = {
			...choose,
			tableId: table.tableId,
			revision: table.revision,
			now: 5000,
		};
		for (const changed of [
			{ revision: table.revision + 1 },
			{ tableId: "another-table" },
			{ seat: "unknown" },
			{ id: "unknown" },
		]) {
			assert.deepEqual(
				position.engine.applyTableAction(table, { ...action, ...changed }),
				{
					table,
					events: [],
				},
			);
		}
		assert.equal(table.activeMs, 0);
		assert.deepEqual(table.ledger.attempts, []);
	});

	it("an invalid Start emits no opening receipts", () => {
		const position = ladderTable();
		const { table, engine } = position;
		const draft = {
			game: "ladder",
			seats: table.seats,
			areas: ["one"],
			height: 10,
			way: "aloud",
			answerSeconds: 120,
		};
		const opening = { tableId: "rejected", seed: 17, now: 0 };
		for (const changed of [
			{ height: 12 },
			{ game: "flash" },
			{ seats: undefined },
			{ seats: [null] },
			{ seats: [] },
			{ seats: [{ id: "", slots: [0], animals: ["one"] }] },
			{ seats: [{ id: "a", slots: [0, 0], animals: ["one"] }] },
			{ seats: [{ id: "a", slots: [0], animals: ["one", "two"] }] },
			{ seats: [{ id: "a", slots: [-1], animals: ["one"] }] },
			{ areas: [] },
			{ areas: ["unknown"] },
			{ areas: ["one", "one"] },
			{ answerSeconds: 60.5 },
			{ way: "none" },
		]) {
			assert.deepEqual(engine.start({ ...draft, ...changed }, opening), {
				table: null,
				events: [],
			});
		}
		for (const changed of [
			{ seed: -1 },
			{ seed: 4294967296 },
			{ seed: "17" },
			{ tableId: "" },
			{ now: NaN },
		])
			assert.deepEqual(engine.start(draft, { ...opening, ...changed }), {
				table: null,
				events: [],
			});
	});

	it("pausing an open answer settles time once and keeps the same question", async () => {
		const position = ladderTable();
		position.act("play", {}, 1000);
		const question = position.table.question;
		position.act("pause", {}, 1500);
		const time = position.table.answerLeftMs;
		assert.equal(time, 118500);
		assert.deepEqual(position.actions("show"), []);
		const restored = await position.loadPlayCheckpoint();
		assert.deepEqual(restored.table.question, question);
		assert.equal(restored.table.answerLeftMs, time);
		position.act("resume", {}, 50000);
		assert.equal(position.table.answerLeftMs, time);
		assert.equal(position.table.activeMs, 2500);
	});

	it("a revealed miss carries references from the question that was asked", () => {
		const cards = [card("single")];
		const position = startBoardGame(flash, { seats: 1, cards });
		while (!position.table.report) {
			position.answer("wrong");
			const verdict = position.events.find(({ type }) => type === "verdict");
			assert.deepEqual(verdict.deltas, [0]);
			position.act("next");
		}
		const { report } = position.table;
		assert.equal(position.table.endReason, "board-empty");
		assert.equal(position.table.runningSince, null);
		assert.ok(
			position.events.some(
				(event) => event.type === "ended" && event.report === report,
			),
		);
		assert.equal(report.reason, "board-empty");
		assert.equal(report.completedTurns, 20);
		assert.equal(report.misses.length, 20);
		for (const { id, reference } of report.misses) {
			assert.equal(id, cards[0].id);
			assert.deepEqual(reference, {
				area: "one",
				service: "svc",
				pointers: ["single/line"],
			});
		}
	});

	it("the same seed gives the same physical opening and next question in either input order", () => {
		const cards = makeDeck(28);
		const first = ladderTable({ seed: 17, cards, way: "pick" });
		const second = ladderTable({
			seed: 17,
			cards: cards.toReversed(),
			way: "pick",
		});
		assert.deepEqual(first.table, second.table);
		first.act("play");
		second.act("play");
		assert.deepEqual(first.table.question, second.table.question);
	});
});

describe("The table’s pick actions", () => {
	it("AF.01 a full pick-two question refuses a third choice without changing the table", () => {
		const cards = makeDeck(80).map((record) => ({
			...record,
			right: ["first", "second"],
			choiceVersion: 2,
		}));
		const position = startBoardGame(ladder, { cards, count: 5, way: "pick" });
		position.act("play");
		position.act("pick", { choice: "second" });
		position.act("pick", { choice: "first" });
		const full = position.table;
		const before = structuredClone(full);
		const extra = full.question.choices.find(
			(choice) => !full.question.picks.includes(choice),
		);
		const rejected = position.engine.applyTableAction(full, {
			type: "pick",
			choice: extra,
			id: full.question.id,
			seat: full.turnSeat,
			tableId: full.tableId,
			revision: full.revision,
			now: 0,
		});
		assert.deepEqual(rejected.events, []);
		assert.equal(rejected.table, full);
		assert.deepEqual(full, before);
		assert.deepEqual(
			position.actions("pick").map((action) => action.choice),
			full.question.choices.filter((choice) =>
				full.question.picks.includes(choice),
			),
		);
		position.act("pick", { choice: "second" });
		assert.deepEqual(position.table.question.picks, ["first"]);
		assert.equal(position.actions("confirm").length, 0);
		position.act("pick", { choice: "second" });
		const confirm = position.actions("confirm")[0];
		position.act("confirm");
		assert.equal(
			position.events.filter((event) => event.type === "verdict").length,
			1,
		);
		assert.deepEqual(
			position.engine.applyTableAction(position.table, {
				...confirm,
				tableId: full.tableId,
				revision: full.revision,
				now: 0,
			}).events,
			[],
		);
	});

	it("AF.01 a single answer can be replaced before confirming", () => {
		const position = startBoardGame(ladder, { count: 5, way: "pick" });
		position.act("play");
		const [first, second] = position.table.question.choices;
		position.act("pick", { choice: first });
		position.act("pick", { choice: second });
		assert.deepEqual(position.table.question.picks, [second]);
		assert.equal(position.actions("confirm").length, 1);
	});
});

// Drive transitions through the table's supported actions.

function flashPosition({
	right = ["answer"],
	way = "pick",
	game = flash,
	wrong,
} = {}) {
	const deck = makeDeck(20).map((record) => ({
		...record,
		right,
		...(wrong && { wrong }),
		choiceVersion: 2,
	}));
	return startBoardGame(game, {
		way,
		cards: deck,
		ruleChanges: { ways: ["pick", "aloud"] },
		random: () => () => 0,
	});
}

it("refuses a pick game whose source card cannot supply the configured wrong answers", () => {
	assert.throws(
		() => flashPosition({ wrong: ["only"] }),
		/has 1 wrong choices/,
	);
});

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
	position.act("show", {}, 100);
	assert.equal(position.table.phase, "shown");
	assert.equal(position.table.answerDeadline, undefined);
	assert.deepEqual(
		position.events.find(({ type }) => type === "answerShown")?.id,
		position.table.question.id,
	);
	assert.deepEqual(
		position.actions("mark").map(({ outcome }) => outcome),
		["right", "wrong"],
	);
	position.act("pause");
	position.act("abandon");
	assert.deepEqual(position.events, [{ type: "abandoned" }]);
	assert.deepEqual(position.engine.listLegalActions(position.table), []);
	assert.doesNotThrow(() =>
		assert.deepEqual(position.engine.listLegalActions(null), []),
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
					position.engine.applyTableAction(previous, {
						...pick,
						[field]: value,
					}),
					{ table: previous, events: [] },
				),
			field,
		);
	}
	assert.doesNotThrow(() =>
		assert.deepEqual(
			position.engine.applyTableAction(previous, { ...pick, now: 99 }),
			{
				table: previous,
				events: [],
			},
		),
	);
	const { table } = position.engine.applyTableAction(previous, pick);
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
				assert.deepEqual(position.engine.applyTableAction(previous, action), {
					table: previous,
					events: [],
				});
				return;
			}
			assert.deepEqual(
				position.engine.applyTableAction(previous, {
					...action,
					revision: action.revision - 1,
				}),
				{ table: previous, events: [] },
			);
			const { table, events } = position.engine.applyTableAction(
				previous,
				action,
			);
			assert.deepEqual(events, [{ type: "abandoned" }]);
			assert.equal(table.report, null);
			assert.equal(table.revision, previous.revision + 1);
			assert.deepEqual(position.engine.listLegalActions(table), []);
			assert.deepEqual(
				position.engine.applyTableAction(table, {
					...action,
					revision: table.revision,
				}),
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
		assert.deepEqual(position.engine.applyTableAction(previous, move), {
			table: previous,
			events: [],
		});
	}
	position.act("pause");
	assert.equal(position.engine.isCheckpointValid(position.table), true);
	assert.equal(
		position.engine.isCheckpointValid({ ...position.table, covers: ["leave"] }),
		false,
	);
});

it("admits an open from its game only with a valid owner, slot, mode and assigned seats", () => {
	const seat = "seat-0",
		slot = "flash-0-0";
	let pending;
	const game = {
		...flash,
		listLegalActions: () => [{ type: "choose", id: slot, seat }],
		applyTableAction: (table, _, play) => pending(table, play),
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
		play.applyQuestionOpening(fields.id ?? slot, fields.seats ?? [seat], {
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
			() => position.engine.applyTableAction(previous, request),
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
			() => position.engine.applyTableAction(previous, request),
			/Cannot open/,
			description,
		);
	}
	pending = (_, play) => open(play);
	assert.equal(
		position.engine.applyTableAction(previous, request).table.question.id,
		"03",
	);
});

it("plays a Last card place with one compatible question and records that exact attempt", () => {
	const { engine, table } = openSeededTable(lastCardGame, 14);
	const play = engine
		.listLegalActions(table)
		.find((action) => action.type === "play");
	assert.ok(play);
	const source = table.ledger.questions[table.cardQuestions[play.id]];
	assert.ok(source);
	assert.doesNotThrow(() => {
		const opened = engine.applyTableAction(table, {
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
	const position = startBoardGame(lastCardGame, {
		cards: seededCards,
		way: "aloud",
	});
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
	const draft = {
		game: "flash",
		seats: makeSeats(2),
		way: "aloud",
		answerSeconds: 120,
	};
	const inputs = { seed: 7, tableId: "candidate", now: 0 };
	const candidate = engine.startCandidate(draft, inputs).table;
	const other = engine.start(draft, inputs).table;
	const action = {
		...engine
			.listLegalActions(candidate)
			.find((move) => move.type === "choose"),
		tableId: "candidate",
		revision: 0,
		now: 0,
	};
	assert.throws(
		() => engine.advanceCandidate(other, action),
		/must own its table/,
	);
	assert.doesNotThrow(() =>
		assert.equal(engine.advanceCandidate(candidate, action).table.revision, 1),
	);
});

it("restores a played Ladder position and a non-Ladder position through their own checkpoint rules", () => {
	const climbing = openSeededTable(ladder, 42);
	const choose = climbing.engine
		.listLegalActions(climbing.table)
		.find((action) => action.type === "play");
	const { table } = climbing.engine.applyTableAction(climbing.table, {
		...choose,
		tableId: climbing.table.tableId,
		revision: 0,
		now: 0,
	});
	assert.doesNotThrow(() =>
		assert.equal(climbing.engine.isCheckpointValid(table), true),
	);
	const openingFlash = flashPosition({ way: "aloud" });
	assert.equal(openingFlash.engine.isCheckpointValid(openingFlash.table), true);
});
