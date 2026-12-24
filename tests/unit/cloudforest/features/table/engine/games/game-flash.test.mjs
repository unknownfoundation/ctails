// Fixed-board play uses the normal engine, offer and saved-game entry points.
import { startPageInputs } from "../../../../../../../src/cloudforest/build/page-inputs.mjs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { flashGame as flash } from "../../../../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { shortSheet } from "../../../../../../support/cloudforest/build-markup.mjs";
import {
	makeDeck,
	offerFor,
	startBoardGame,
} from "../../../../../../support/cloudforest/board-game-position.mjs";
import {
	BOARD_SIZE,
	FOUR_SEATS,
	START_MS,
	makeCards,
	playTurn,
	startTable,
	step,
	makeKeeper,
	makeTable,
} from "../../../../../../support/cloudforest/flash-table-fixture.mjs";

startPageInputs();

const BOARD_COUNTS = [
	[1, 20],
	[2, 20],
	[3, 30],
	[4, 20],
];
const LOW = "00";
const MIDDLE = "01";
const COURT = "02";
const ACE = "03";
const SECOND_LOW = "04";
const LOW_POINTS = 100;
const MIDDLE_POINTS = 200;
const HIGH_POINTS = 300;
const ALL_AREAS = "one";
const FIRST_DRAW = () => () => 0;
const ANSWER_MS = 120000;

function start(options = {}) {
	const play = startBoardGame(flash, {
		cards: makeDeck(options.seats === 3 ? 30 : 20),
		random: FIRST_DRAW,
		...options,
	});
	const { act, answer } = play;
	const slotFor = (id) =>
		play
			.actions("choose")
			.find(
				(action) =>
					play.table.flash.questions[
						play.table.zones.laid.indexOf(action.id)
					] === id,
			)?.id ?? id;
	play.act = (type, fields = {}, elapsed) =>
		act(
			type,
			type === "choose" && fields.id
				? { ...fields, id: slotFor(fields.id) }
				: fields,
			elapsed,
		);
	play.answer = (outcome, fields = {}) =>
		answer(outcome, fields.id ? { ...fields, id: slotFor(fields.id) } : fields);
	return play;
}

function next(position, outcome, id) {
	position.answer(outcome, id ? { id } : {});
	position.act("next");
}

function actionFor(position, type, fields = {}) {
	const { table } = position;
	return {
		...position
			.actions(type)
			.find((action) =>
				Object.entries(fields).every(([key, value]) => action[key] === value),
			),
		tableId: table.tableId,
		revision: table.revision,
		now: table.runningSince ?? 0,
	};
}

function rejected(position, action) {
	const before = structuredClone(position.table);
	assert.deepEqual(position.engine.applyTableAction(position.table, action), {
		table: before,
		events: [],
	});
	assert.deepEqual(position.table, before);
}

function finish(position) {
	const places = position.table.zones.laid.length * position.table.flash.total;
	for (let turn = 0; turn < places && position.actions("choose").length; turn++)
		next(position, "wrong");
	assert.equal(
		position.actions("choose").length,
		0,
		"the announced boards must exhaust their choices",
	);
	return position.table;
}

describe("Flash cards", () => {
	it("F2 Choose scores right, wrong and late answers and restores each question and verdict", async () => {
		const position = start({ seats: 1, way: "pick" });
		assert.ok(position.table, "Flash is offered with Choose");
		for (const [id, outcome, delta] of [
			[ACE, "right", 300],
			[LOW, "wrong", 0],
			[MIDDLE, "late", 0],
		]) {
			position.act("choose", { id });
			assert.equal(position.table.question.mode, "pick");
			assert.ok(position.table.question.choices.includes("answer"));
			assert.equal(position.actions("show").length, 0);
			position.act("pick", {
				choice:
					outcome === "right"
						? "answer"
						: position.table.question.choices.find(
								(choice) => choice !== "answer",
							),
			});
			const open = position.table;
			assert.equal(
				(await position.loadPlayCheckpoint()).table?.question.id,
				open.question.id,
			);
			assert.deepEqual(
				(await position.loadPlayCheckpoint()).table?.question.picks,
				open.question.picks,
			);
			const forged = structuredClone(open);
			forged.question.choices.reverse();
			assert.equal(position.engine.isCheckpointValid(forged), false);
			if (outcome === "late") position.act("clock", {}, ANSWER_MS);
			else position.act("confirm");
			assert.equal(position.table.results.at(-1).outcome, outcome);
			assert.equal(position.table.results.at(-1).delta, delta);
			assert.equal(position.engine.isCheckpointValid(position.table), true);
			assert.equal(
				(await position.loadPlayCheckpoint()).table?.results.at(-1).delta,
				delta,
			);
			const damaged = structuredClone(position.table);
			damaged.results.at(-1).picks = ["not-offered"];
			assert.equal(position.engine.isCheckpointValid(damaged), false);
			position.act("next");
			assert.equal(position.engine.isCheckpointValid(position.table), true);
		}
		assert.deepEqual(flash.standings(position.table), [
			{ seat: "seat-0", keys: [300, 1] },
		]);
	});

	it("F4 restores an old aloud checkpoint and keeps playing aloud", async () => {
		const old = start({ seats: 1, ruleChanges: { ways: ["aloud"] } });
		next(old, "right", ACE);
		old.act("choose", { id: LOW });
		const current = start({ seats: 1 });
		const restored = await current.loadPlayCheckpoint(old.table);
		assert.equal(restored.table?.way, "aloud");
		assert.deepEqual(restored.table?.question, old.table.question);
		const damaged = structuredClone(old.table);
		damaged.way = "pick";
		assert.equal(current.engine.isCheckpointValid(damaged), false);
		let table = restored.table;
		for (const [type, fields] of [
			["resume", {}],
			["show", {}],
			["mark", { outcome: "wrong" }],
			["next", {}],
			["choose", {}],
		]) {
			table = step(current.engine, table, type, { fields }).table;
			assert.equal(current.engine.isCheckpointValid(table), true);
		}
		assert.equal(table.question.mode, "aloud");
		assert.equal(table.results.at(-1).delta, 0);
	});

	it("F027 asks the printed kind and preserves the binding and points through a checkpoint", async () => {
		const cards = makeDeck(20);
		cards[8].kind = "when";
		cards[12].kind = "when";
		const position = start({ cards });
		const slot = "flash-0-11";
		position.act("choose", { id: slot });
		assert.equal(position.table.question.id, "08");
		assert.equal(position.table.flash.questions[11], "12");
		const open = await position.loadPlayCheckpoint();
		assert.equal(open.table?.question.id, "08");
		assert.deepEqual(open.table?.flash.slots, { [slot]: "08" });
		position.act("show");
		position.act("mark", { outcome: "right" });
		assert.equal(position.table.results[0].delta, LOW_POINTS);
		assert.equal(
			(await position.loadPlayCheckpoint()).table?.results[0].delta,
			LOW_POINTS,
		);
		position.act("next");
		position.act("choose", { id: "flash-0-7" });
		assert.equal(position.table.question.id, "12");
	});

	it("F027 withholds a slot when its kind has no unused question in the active pass", () => {
		const cards = makeDeck(20);
		cards[8].kind = "when";
		const position = start({ cards });
		const table = {
			...position.table,
			results: [{ id: "08" }],
			asked: ["flash-0-3"],
		};
		const byId = new Map(cards.map((card) => [card.id, card]));
		const choices = flash.listLegalActions(table, {
			card: (id) => byId.get(id),
		});
		assert.equal(
			choices.some((action) => action.id === "flash-0-7"),
			false,
		);
		assert.equal(
			choices.some((action) => action.id === "flash-0-11"),
			true,
		);
	});

	for (const [seats, size] of BOARD_COUNTS) {
		const caseId = "5.0" + seats;
		it(
			caseId +
				" lays the configured opening board and no hands for " +
				seats +
				" seats",
			() => {
				const { table } = start({ seats });
				assert.equal(table.zones.laid.length, size);
				assert.deepEqual(table.stock, []);
				assert.ok(
					table.seats.every(
						(seat) => !Object.hasOwn(table.zones, "hand:" + seat.id),
					),
				);
				assert.equal(Object.hasOwn(table, "length"), false);
			},
		);
	}

	it("FR.11 F027 binds a matching, unused question only when a Flash place is picked", () => {
		const position = start();
		const opening = position.table;
		assert.deepEqual(opening.flash.slots, {});
		const picked = position.actions("choose")[1];
		const reserved = makeDeck(20).find(
			(card) =>
				card.id ===
				opening.flash.questions[opening.zones.laid.indexOf(picked.id)],
		);
		position.act("choose", { id: picked.id });
		const question = makeDeck(20).find(
			(card) => card.id === position.table.question.id,
		);
		assert.deepEqual(
			[question.area, question.band],
			[reserved.area, reserved.band],
		);
		assert.deepEqual(position.table.flash.slots, { [picked.id]: question.id });
		assert.equal(position.engine.isCheckpointValid(position.table), true);
		position.act("show");
		position.act("mark", { outcome: "wrong" });
		position.act("next");
		position.act("choose");
		assert.notEqual(position.table.question.id, question.id);
		assert.equal(position.engine.isCheckpointValid(position.table), true);
	});

	it("5.07 rejects another seat’s pick and preserves the current seat’s revision", () => {
		const position = start();
		const choice = actionFor(position, "choose");
		rejected(position, { ...choice, seat: "seat-1" });
		assert.ok(
			position.actions("choose").every((action) => action.seat === "seat-0"),
		);
		assert.equal(position.table.length, undefined);
	});

	it("5.08 only the picker may reveal and mark the answer", () => {
		const position = start();
		position.act("choose");
		assert.deepEqual(position.table.question.seats, ["seat-0"]);
		rejected(position, { ...actionFor(position, "show"), seat: "seat-1" });
		position.act("show");
		assert.deepEqual(
			position.actions("mark").map(({ seat, outcome }) => [seat, outcome]),
			[
				["seat-0", "right"],
				["seat-0", "wrong"],
			],
		);
		assert.equal(position.table.answerLeftMs, null);
		assert.ok(position.table.question.slotId);
		assert.equal(position.table.length, undefined);
	});

	for (const [id, points] of [
		[LOW, LOW_POINTS],
		[MIDDLE, MIDDLE_POINTS],
		[COURT, HIGH_POINTS],
		[ACE, HIGH_POINTS],
	]) {
		it("5.09 awards the printed points to the answering seat for " + id, () => {
			const position = start();
			position.answer("right", { id });
			assert.equal(position.table.results.at(-1).delta, points);
			assert.deepEqual(flash.standings(position.table), [
				{ seat: "seat-0", keys: [points, 1] },
				{ seat: "seat-1", keys: [0, 0] },
			]);
		});
	}

	it("5.10 points only go up: a miss costs nothing, whatever the seat holds", () => {
		const position = start({ seats: 1 });
		next(position, "wrong", MIDDLE);
		assert.equal(position.table.results.at(-1).delta, 0);
		next(position, "right", ACE);
		position.answer("wrong", { id: COURT });
		assert.equal(position.table.results.at(-1).delta, 0);
		assert.equal(flash.standings(position.table)[0].keys[0], HIGH_POINTS);
	});

	it("5.12 expiry costs nothing, as a wrong mark costs nothing", () => {
		const late = start({ seats: 1 });
		const wrong = start({ seats: 1 });
		for (const position of [late, wrong]) next(position, "right", ACE);
		wrong.answer("wrong", { id: MIDDLE });
		late.act("choose", { id: MIDDLE });
		late.act("clock", {}, ANSWER_MS);
		const expiryRevision = late.table.revision;
		late.act("clock", {}, ANSWER_MS);
		assert.ok(late.table.revision >= expiryRevision);
		assert.equal(late.table.results.length, 2);
		assert.equal(late.table.results.at(-1).outcome, "late");
		assert.equal(late.table.results.at(-1).delta, 0);
		assert.deepEqual(flash.standings(late.table), flash.standings(wrong.table));
	});

	it("5.13 a spent place keeps its position and cannot be picked again", () => {
		const position = start();
		const slots = position.table.zones.laid;
		next(position, "wrong", LOW);
		assert.deepEqual(position.table.zones.laid, slots);
		assert.ok(!position.actions("choose").some(({ id }) => id === LOW));
		rejected(position, { ...actionFor(position, "choose"), id: LOW });
		assert.equal(position.table.length, undefined);
	});

	it("5.14 finishes the largest board after the last verdict with scores and right-answer counts", async () => {
		const position = start({ seats: 3 });
		next(position, "right", ACE);
		for (let turn = 1; turn < 29; turn++) next(position, "wrong");
		position.answer("wrong");
		assert.equal(position.table.endReason, null);
		const restore = await position.loadPlayCheckpoint();
		assert.deepEqual(restore.table?.covers, ["pause"]);
		const following = actionFor(position, "next");
		position.act("next");
		const { table } = position;
		rejected(position, following);
		assert.equal(table.endReason, "board-empty");
		assert.equal(table.report.completedTurns, 30);
		assert.deepEqual(
			table.report.places.map(
				({ keys, rightAnswers, missedAnswers, place }) => [
					keys,
					rightAnswers,
					missedAnswers,
					place,
				],
			),
			[
				[[300, 1], 1, 9, 1],
				[[0, 0], 0, 10, 2],
				[[0, 0], 0, 10, 2],
			],
		);
	});

	it("5.15 the higher score ranks first, and equal scores rank by right answers", () => {
		const ranked = start({ seats: 3 });
		next(ranked, "right", LOW);
		next(ranked, "right", MIDDLE);
		next(ranked, "right", COURT);
		next(ranked, "right", SECOND_LOW);
		assert.deepEqual(
			finish(ranked).report.places.map(({ seat, place, keys }) => [
				seat,
				place,
				keys,
			]),
			[
				["seat-2", 1, [300, 1]],
				["seat-0", 2, [200, 2]],
				["seat-1", 3, [200, 1]],
			],
		);
	});

	it("5.19 a miss keeps the score, and a later right answer adds to it", () => {
		const position = start({ seats: 1 });
		next(position, "right", LOW);
		next(position, "wrong", COURT);
		assert.equal(flash.standings(position.table)[0].keys[0], LOW_POINTS);
		next(position, "right", MIDDLE);
		assert.equal(
			flash.standings(position.table)[0].keys[0],
			LOW_POINTS + MIDDLE_POINTS,
		);
	});

	it("5.20 spends a missed place once and finishes with the original board size", () => {
		const position = start({ seats: 2, cards: makeDeck(40) });
		const laid = position.table.zones.laid;
		next(position, "wrong", laid[0]);
		const table = finish(position);
		assert.equal(table.endReason, "board-empty");
		assert.deepEqual(table.zones.laid, laid);
		assert.equal(table.results.length, 20);
		assert.equal(new Set(table.results.map(({ id }) => id)).size, 20);
		assert.ok(table.results.every(({ slotId }) => laid.includes(slotId)));
	});

	it("F.A1 caption visibility preserves the seed, choices and verdicts", () => {
		const withCaptions = start({ captionShown: true });
		const pointsOnly = start({ captionShown: false });
		for (const position of [withCaptions, pointsOnly]) {
			next(position, "wrong", COURT);
			next(position, "right", MIDDLE);
		}
		assert.deepEqual(withCaptions.table, pointsOnly.table);
		assert.equal(withCaptions.table.length, undefined);
	});

	it("F.A3 offers and explains thirty places and rejects a retired rule fingerprint", async () => {
		const position = start({ seats: 3 });
		assert.equal(position.table.zones.laid.length, 30);
		const offer = offerFor(flash, makeDeck(60), 3);
		assert.deepEqual(offer.reasons, []);
		assert.deepEqual(offer.counts, []);
		const rules = shortSheet("flash");
		assert.match(rules, /30/);
		assert.match(rules, /right answers/i);
		assert.equal(position.table.v, 18);
		const restore = await position.loadPlayCheckpoint({
			...position.table,
			ruleFingerprint: Number.parseInt(position.table.ruleFingerprint, 16),
		});
		assert.deepEqual(restore, { table: null, events: [] });
	});

	it("F.X2 the starter and every subsequent turn advance clockwise without a round boundary", () => {
		const position = start({ seats: 3, random: () => () => 0.999 });
		assert.deepEqual(
			position.events.filter((event) => event.type === "turnOpened"),
			[{ type: "turnOpened", seat: "seat-2" }],
		);
		const seats = [];
		const nextSeats = [];
		for (let turn = 0; turn < 6; turn++) {
			seats.push(position.table.turnSeat);
			next(position, "wrong");
			nextSeats.push(
				...position.events
					.filter((event) => event.type === "turnOpened")
					.map((event) => event.seat),
			);
		}
		assert.deepEqual(nextSeats, [
			"seat-0",
			"seat-1",
			"seat-2",
			"seat-0",
			"seat-1",
			"seat-2",
		]);
		assert.deepEqual(seats, [
			"seat-2",
			"seat-0",
			"seat-1",
			"seat-2",
			"seat-0",
			"seat-1",
		]);
	});

	it("F.X3 restores an unanswered question and keeps its answer clock paused", async () => {
		const position = start({ seats: 1 });
		position.act("choose", { id: ACE });
		const saved = position.table;
		assert.equal(saved.question.revealed, false);
		assert.equal(saved.question.judged, false);
		assert.equal(saved.answerLeftMs, ANSWER_MS);
		assert.deepEqual((await position.loadPlayCheckpoint()).table, {
			...saved,
			covers: ["pause"],
			runningSince: null,
		});
	});

	it("F06 rejects a checkpoint with a forged score", async () => {
		const position = start({ seats: 1 });
		position.answer("right", { id: ACE });
		const saved = position.table;
		assert.equal(saved.length, undefined);
		assert.deepEqual((await position.loadPlayCheckpoint()).table, {
			...saved,
			covers: ["pause"],
			runningSince: null,
		});
		const corrupt = structuredClone(saved);
		corrupt.results[0].delta = 0;
		assert.deepEqual((await position.loadPlayCheckpoint(corrupt)).events, []);
	});

	const malformedBoards = {
		"a report on a live board": (table) => {
			table.report = { reason: "board-empty" };
		},
		"a live card in stock": (table) => {
			table.stock.push(table.zones.laid[0]);
		},
		"too few places": (table) => {
			table.zones.laid.pop();
		},
		"an extra zone": (table) => {
			table.zones.unused = [];
		},
		"a duplicated place": (table) => {
			table.zones.laid[0] = table.zones.laid[1];
		},
		"a recorded question before its turn": (table) => {
			table.asked.push(table.zones.laid[0]);
		},
		"an extra result": (table) => {
			table.results.push({
				id: table.zones.laid[0],
				seat: table.turnSeat,
				outcome: "wrong",
				delta: 0,
			});
		},
		"a question in the choose phase": (table) => {
			table.phase = "question";
		},
		"the wrong clockwise seat": (table) => {
			table.turnSeat = table.seats[1].id;
		},
		"a question linked to a different slot": (table) => {
			table.flash.slots[table.zones.laid[0]] =
				table.flash.slots[table.zones.laid[1]];
		},
		"a forged board count": (table) => {
			table.flash.total = 2;
		},
	};
	for (const [description, damage] of Object.entries(malformedBoards)) {
		it("F06 rejects " + description, () => {
			const cards = makeDeck(20);
			const { table, engine } = start({ cards });
			assert.equal(engine.isCheckpointValid(table), true);
			const broken = structuredClone(table);
			damage(broken);
			assert.equal(engine.isCheckpointValid(broken), false);
		});
	}

	it("announces both complete boards in order and opens the next pass only after the first is spent", () => {
		const position = start({ cards: makeDeck(23), seats: 4 });
		const boardIds = (index) =>
			Array.from({ length: 20 }, (_, slot) => "flash-" + index + "-" + slot);
		assert.deepEqual(
			position.events.filter((event) => event.type === "boardLaid"),
			[{ type: "boardLaid", ids: boardIds(0) }],
		);
		for (let turn = 0; turn < 20; turn++) next(position, "right");
		assert.deepEqual(
			position.events.filter((event) => event.type === "boardLaid"),
			[{ type: "boardLaid", ids: boardIds(1) }],
		);
		assert.equal(position.table.flash.index, 1);
		assert.deepEqual(
			position.actions("choose").map((action) => action.id),
			boardIds(1).slice(0, 3),
		);
		for (let turn = 0; turn < 3; turn++) next(position, "right");
		assert.deepEqual(
			position.table.results.slice(-3).map((row) => row.id),
			["19", "22", "00"],
		);
		assert.deepEqual(
			position.actions("choose").map((action) => action.id),
			boardIds(1).slice(3),
		);
		position.answer("right");
		assert.equal(position.table.results.at(-1).id, "03");
		assert.equal(position.engine.isCheckpointValid(position.table), true);
	});

	it("refuses each invalid Flash board layout and verifies the opening used for restoration", () => {
		const cards = makeDeck(20);
		const { table } = start({ cards });
		const context = {
			card: (id) => cards.find((card) => card.id === id),
			opening: () => table,
		};
		const swap = (list) => [list[1], list[0], ...list.slice(2)];
		assert.equal(flash.isGamePositionValid(table, context), true);
		for (const [name, change] of [
			["missing board", (t) => Object.assign(t, { flash: null })],
			["wrong board index", (t) => Object.assign(t.flash, { index: 1 })],
			["wrong board total", (t) => Object.assign(t.flash, { total: 2 })],
			["live report", (t) => Object.assign(t, { report: {} })],
			["unexpected stock", (t) => t.stock.push("foreign")],
			["unexpected zone", (t) => Object.assign(t.zones, { extra: [] })],
			[
				"laid places as a string",
				(t) => Object.assign(t.zones, { laid: "flash-0-0" }),
			],
			[
				"bindings as an array",
				(t) => {
					t.flash.slots = [];
				},
			],
			[
				"bindings missing",
				(t) => {
					t.flash.slots = null;
				},
			],
			[
				"laid length",
				(t) => {
					t.zones.laid.pop();
				},
			],
			[
				"absent question list",
				(t) => {
					t.flash.questions = null;
				},
			],
			[
				"short question list",
				(t) => {
					t.flash.questions.pop();
				},
			],
			[
				"foreign question",
				(t) => {
					t.flash.questions[2] = "elsewhere";
				},
			],
			[
				"different reservation order",
				(t) => {
					t.flash.questions = swap(t.flash.questions);
				},
			],
			[
				"absent draw order",
				(t) => {
					t.flash.ordered = null;
				},
			],
			[
				"short draw order",
				(t) => {
					t.flash.ordered.pop();
				},
			],
			[
				"duplicate in draw order",
				(t) => {
					t.flash.ordered[2] = t.flash.ordered[1];
				},
			],
			[
				"foreign record in draw order",
				(t) => {
					t.flash.ordered[2] = "elsewhere";
				},
			],
			[
				"different draw order",
				(t) => {
					t.flash.ordered = swap(t.flash.ordered);
				},
			],
			[
				"active seat",
				(t) => {
					t.turnSeat = "seat-1";
				},
			],
			[
				"early verdict",
				(t) => {
					t.results.push({ id: "03" });
				},
			],
		]) {
			const broken = structuredClone(table);
			change(broken);
			assert.doesNotThrow(
				() =>
					assert.equal(flash.isGamePositionValid(broken, context), false, name),
				name,
			);
		}
		for (const [name, opened] of [
			["missing opening", null],
			["different starter", { ...table, starter: "seat-1" }],
			["different draw count", { ...table, draws: table.draws + 1 }],
			["different pool order", { ...table, pool: swap(table.pool) }],
		])
			assert.doesNotThrow(
				() =>
					assert.equal(
						flash.isGamePositionValid(table, {
							...context,
							opening: () => opened,
						}),
						false,
						name,
					),
				name,
			);
	});

	it("refuses a single disagreement in the open Flash question and its binding", () => {
		const cards = makeDeck(20);
		const position = start({ cards });
		const opening = position.table;
		const context = {
			card: (id) => cards.find((card) => card.id === id),
			opening: () => opening,
		};
		position.act("choose");
		const open = position.table;
		const slot = "flash-0-0";
		assert.equal(flash.isGamePositionValid(open, context), true);
		for (const [name, change] of [
			[
				"missing asked slot",
				(t) => {
					t.asked = [];
					t.flash.slots = {};
				},
			],
			[
				"unknown asked slot",
				(t) => {
					t.asked[0] = "outside";
				},
			],
			[
				"different active slot",
				(t) => {
					t.question.slotId = "flash-0-1";
				},
			],
			[
				"wrong owner",
				(t) => {
					t.question.owner = "stock";
				},
			],
			[
				"different reserved question",
				(t) => {
					t.flash.slots[slot] = "01";
				},
			],
			[
				"extra answer seat",
				(t) => {
					t.question.seats.push("seat-1");
				},
			],
			[
				"wrong answer seat",
				(t) => {
					t.question.seats[0] = "seat-1";
				},
			],
		]) {
			const broken = structuredClone(open);
			change(broken);
			assert.equal(flash.isGamePositionValid(broken, context), false, name);
		}

		position.act("show");
		position.act("mark", { outcome: "right" });
		const noVerdict = { ...position.table, results: [] };
		assert.equal(
			flash.isGamePositionValid(noVerdict, context),
			false,
			"a judged question needs its verdict",
		);
		position.act("next");
		position.answer("right");
		const wrongQuestion = structuredClone(position.table);
		wrongQuestion.question.slotId = slot;
		wrongQuestion.question.id = "03";
		assert.equal(
			flash.isGamePositionValid(wrongQuestion, context),
			false,
			"a verdict must keep the latest slot open",
		);
	});

	it("replays earlier Flash verdicts, their slots and scoring across a board and a pass", () => {
		const cards = makeDeck(23);
		const position = start({ cards, seats: 4 });
		const opening = position.table;
		const context = {
			card: (id) => cards.find((card) => card.id === id),
			opening: () => opening,
		};
		for (let turn = 0; turn < 24; turn++) next(position, "right");
		const played = position.table;
		assert.doesNotThrow(() =>
			assert.equal(flash.isGamePositionValid(played, context), true),
		);
		for (const [name, alter] of [
			[
				"different draw order",
				(t) => {
					[t.flash.ordered[0], t.flash.ordered[1]] = [
						t.flash.ordered[1],
						t.flash.ordered[0],
					];
				},
			],
			[
				"wrong board prefix",
				(t) => {
					t.results[0].slotId = "flash-8-0";
				},
			],
			[
				"invalid slot index",
				(t) => {
					t.results[0].slotId = "flash-0-20";
				},
			],
			[
				"malformed slot index",
				(t) => {
					t.results[0].slotId = "flash-0-NaN";
				},
			],
			[
				"fractional slot index",
				(t) => {
					t.results[0].slotId = "flash-0-0.5";
				},
			],
			[
				"old slot repeated",
				(t) => {
					t.results[6].slotId = "flash-0-0";
				},
			],
			[
				"wrong pass",
				(t) => {
					const [late, early] = [t.results[23], t.results[20]];
					[early.slotId, late.slotId] = [late.slotId, early.slotId];
					[early.id, late.id] = [late.id, early.id];
					[t.asked[0], t.asked[3]] = [t.asked[3], t.asked[0]];
				},
			],
			[
				"other available question",
				(t) => {
					t.results[3].id = "08";
				},
			],
			[
				"different current binding",
				(t) => {
					t.flash.slots["flash-1-0"] = "21";
				},
			],
			[
				"different current slot order",
				(t) => {
					[t.asked[0], t.asked[1]] = [t.asked[1], t.asked[0]];
				},
			],
			[
				"wrong previous seat",
				(t) => {
					t.results[0].seat = "seat-1";
				},
			],
			[
				"wrong previous points",
				(t) => {
					t.results[0].delta = 100;
				},
			],
		]) {
			const changed = structuredClone(played);
			alter(changed);
			assert.doesNotThrow(
				() =>
					assert.equal(
						flash.isGamePositionValid(changed, context),
						false,
						name,
					),
				name,
			);
		}
	});

	it("F06 rejects a question whose ID is outside the board", () => {
		const cards = makeDeck(20);
		const position = start({ cards });
		position.act("choose");
		const table = structuredClone(position.table);
		table.question.id = table.asked[0] = "unlaid";
		assert.equal(
			flash.isGamePositionValid(table, {
				card: (id) => cards.find((card) => card.id === id),
			}),
			false,
		);
	});

	it("F06 rejects a live position after the last Continue", () => {
		const cards = makeDeck(20);
		const ended = finish(start({ cards, seats: 1 }));
		const live = { ...ended, report: null, endReason: null, phase: "choose" };
		assert.equal(
			flash.isGamePositionValid(live, {
				card: (id) => cards.find((card) => card.id === id),
			}),
			false,
		);
	});

	it("keeps unanswered questions ahead of questions already answered in the browser", () => {
		const cards = makeDeck(25);
		const answered = cards.slice(16).map(({ id }) => id);
		const { table } = start({ cards, histories: { [ALL_AREAS]: answered } });
		assert.deepEqual(
			table.flash.questions.map((id) => answered.includes(id)),
			[...Array(16).fill(false), ...Array(4).fill(true)],
		);
	});

	it("each board gets an ace when the independent stock has one for each", () => {
		const aceBands = ["ace", "ace"];
		const cards = makeCards([
			...Array(2 * BOARD_SIZE - aceBands.length).fill("low"),
			...aceBands,
		]);
		const aceIds = new Set(
			cards.filter((card) => card.band === "ace").map((card) => card.id),
		);
		const { engine, table: opening } = startTable({
			cards,
			seatCount: FOUR_SEATS,
			seed: 0,
		});
		assert.equal(opening.pool.filter((id) => aceIds.has(id)).length, 2);

		let table = opening;
		for (let turn = 0; turn < BOARD_SIZE; turn++) {
			table = step(engine, playTurn(engine, table), "next").table;
		}

		assert.equal(table.flash.index, 1);
		assert.ok(
			table.flash.questions.some((id) => aceIds.has(id)),
			"Board two must reserve an ace",
		);
	});

	it("the opening deal uses an ace when it can keep a full independent board", () => {
		const cards = makeCards([...Array(BOARD_SIZE).fill("low"), "ace"]);
		const [alternate] = cards;
		const ace = cards.at(-1);
		ace.rests_on = [...alternate.rests_on];

		const { table } = startTable({ cards, seed: 0 });
		assert.equal(table.pool.length, BOARD_SIZE);
		assert.equal(
			table.flash.questions[0],
			ace.id,
			"The ace can take its low-band alternate’s place",
		);
	});

	it("FN.14 a conflict and resume preserve the time left on the answer", async () => {
		const { engine, draft, inputs } = makeTable({
			cards: makeCards(Array(BOARD_SIZE).fill("low")),
		});
		const entries = new Map();
		const { keeper: firstTab } = makeKeeper(entries);
		const { keeper: secondTab } = makeKeeper(entries);
		const { table: initial } = await firstTab.start(engine, draft, inputs);
		const { table: open } = await firstTab.saveCheckpointTransition(
			initial,
			() => step(engine, initial, "choose"),
		);
		const { table: ticking } = await firstTab.saveCheckpointTransition(
			open,
			() => step(engine, open, "clock", { now: 110_000 }),
		);
		await secondTab.saveCheckpointTransition(ticking, () =>
			step(engine, ticking, "pause", { now: 110_000 }),
		);
		const { table: conflict, events } = await firstTab.saveCheckpointTransition(
			ticking,
			() => step(engine, ticking, "pause"),
		);
		const { table: resumed } = step(engine, conflict, "resume", {
			now: 210_000,
		});
		const { table: continued, events: clockEvents } = step(
			engine,
			resumed,
			"clock",
			{ now: 211_000 },
		);

		assert.equal(continued.answerLeftMs, 49_000);
		assert.deepEqual(
			events.map(({ type }) => type),
			["newerTableFound"],
		);
		assert.equal(continued.phase, "question");
		assert.deepEqual(clockEvents, []);
	});

	it("one Play on returns to the same board after reopening", async () => {
		const cards = makeCards(Array(BOARD_SIZE).fill("low"));
		const { engine, draft, inputs } = makeTable({ cards, seed: 0 });
		const entries = new Map();
		const { keeper } = makeKeeper(entries);
		const { table } = await keeper.start(engine, draft, inputs);
		entries.set(
			"cloudforest.table-checkpoint.flash",
			JSON.stringify({
				...table,
				savedAt: 0,
				covers: ["leave"],
				runningSince: null,
			}),
		);

		const { table: restored } = await makeKeeper(
			entries,
		).keeper.loadPlayCheckpoint(engine.isCheckpointValid);
		assert.deepEqual(restored.zones.laid, table.zones.laid);
		assert.ok(
			engine
				.listLegalActions(restored)
				.some((action) => action.type === "resume"),
			"Play on is unavailable directly after reopening from a legacy checkpoint",
		);
		const { table: resumed } = step(engine, restored, "resume", {
			now: START_MS + 2_000,
		});
		assert.deepEqual(resumed.covers, []);
		assert.equal(resumed.phase, "choose");
	});
});
