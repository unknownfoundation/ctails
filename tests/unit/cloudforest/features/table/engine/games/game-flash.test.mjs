// Fixed-board play uses the normal engine, offer and saved-game entry points.
import { startPageInputs } from "../../../../../../../src/cloudforest/build/page-inputs.mjs";
import { it } from "node:test";
import assert from "node:assert/strict";
import { flashGame as flash } from "../../../../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { shortSheet } from "../../../../../../support/cloudforest/build-markup.mjs";
import {
	makeDeck,
	offerFor,
} from "../../../../../../fixtures/cloudforest/board-game-position.mjs";
import { step } from "../../../../../../fixtures/cloudforest/flash-table-fixture.mjs";

import {
	BOARD_COUNTS,
	LOW,
	MIDDLE,
	COURT,
	ACE,
	SECOND_LOW,
	LOW_POINTS,
	MIDDLE_POINTS,
	HIGH_POINTS,
	ANSWER_MS,
	start,
	next,
	actionFor,
	rejected,
	finish,
	malformedBoards,
} from "../../../../../../fixtures/cloudforest/game-flash-fixture.mjs";

const RULES_PATTERN = /30/;
const RIGHT_ANSWERS_PATTERN = /right answers/i;

startPageInputs();

it("Choose scores right, wrong and late answers and restores each question and verdict", async () => {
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

it("restores an old aloud checkpoint and keeps playing aloud", async () => {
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
		table = step({
			engine: current.engine,
			table,
			type,
			options: { fields },
		}).table;
		assert.equal(current.engine.isCheckpointValid(table), true);
	}
	assert.equal(table.question.mode, "aloud");
	assert.equal(table.results.at(-1).delta, 0);
});

it("asks the printed kind and preserves the binding and points through a checkpoint", async () => {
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

it("withholds a slot when its kind has no unused question in the active pass", () => {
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
	it(`lays the configured opening board and no hands for ${seats} seats`, () => {
		const { table } = start({ seats });
		assert.equal(table.zones.laid.length, size);
		assert.deepEqual(table.stock, []);
		assert.ok(
			table.seats.every(
				(seat) => !Object.hasOwn(table.zones, `hand:${seat.id}`),
			),
		);
		assert.equal(Object.hasOwn(table, "length"), false);
	});
}

it("binds a matching, unused question only when a Flash place is picked", () => {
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

it("rejects another seat’s pick and preserves the current seat’s revision", () => {
	const position = start();
	const choice = actionFor(position, "choose");
	rejected(position, { ...choice, seat: "seat-1" });
	assert.ok(
		position.actions("choose").every((action) => action.seat === "seat-0"),
	);
	assert.equal(position.table.length, undefined);
});

it("only the picker may reveal and mark the answer", () => {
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
	it(`awards the printed points to the answering seat for ${id}`, () => {
		const position = start();
		position.answer("right", { id });
		assert.equal(position.table.results.at(-1).delta, points);
		assert.deepEqual(flash.standings(position.table), [
			{ seat: "seat-0", keys: [points, 1] },
			{ seat: "seat-1", keys: [0, 0] },
		]);
	});
}

it("points only go up: a miss costs nothing, whatever the seat holds", () => {
	const position = start({ seats: 1 });
	next(position, "wrong", MIDDLE);
	assert.equal(position.table.results.at(-1).delta, 0);
	next(position, "right", ACE);
	position.answer("wrong", { id: COURT });
	assert.equal(position.table.results.at(-1).delta, 0);
	assert.equal(flash.standings(position.table)[0].keys[0], HIGH_POINTS);
});

it("expiry costs nothing, as a wrong mark costs nothing", () => {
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

it("a spent place keeps its position and cannot be picked again", () => {
	const position = start();
	const slots = position.table.zones.laid;
	next(position, "wrong", LOW);
	assert.deepEqual(position.table.zones.laid, slots);
	assert.ok(!position.actions("choose").some(({ id }) => id === LOW));
	rejected(position, { ...actionFor(position, "choose"), id: LOW });
	assert.equal(position.table.length, undefined);
});

it("finishes the largest board after the last verdict with scores and right-answer counts", async () => {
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
		table.report.places.map(({ keys, rightAnswers, missedAnswers, place }) => [
			keys,
			rightAnswers,
			missedAnswers,
			place,
		]),
		[
			[[300, 1], 1, 9, 1],
			[[0, 0], 0, 10, 2],
			[[0, 0], 0, 10, 2],
		],
	);
});

it("the higher score ranks first, and equal scores rank by right answers", () => {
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

it("a miss keeps the score, and a later right answer adds to it", () => {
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

it("spends a missed place once and finishes with the original board size", () => {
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

it("caption visibility preserves the seed, choices and verdicts", () => {
	const withCaptions = start({ captionShown: true });
	const pointsOnly = start({ captionShown: false });
	for (const position of [withCaptions, pointsOnly]) {
		next(position, "wrong", COURT);
		next(position, "right", MIDDLE);
	}
	assert.deepEqual(withCaptions.table, pointsOnly.table);
	assert.equal(withCaptions.table.length, undefined);
});

it("offers and explains thirty places and rejects a retired rule fingerprint", async () => {
	const position = start({ seats: 3 });
	assert.equal(position.table.zones.laid.length, 30);
	const offer = offerFor({ game: flash, cards: makeDeck(60), seats: 3 });
	assert.deepEqual(offer.reasons, []);
	assert.deepEqual(offer.counts, []);
	const rules = shortSheet("flash");
	assert.match(rules, RULES_PATTERN);
	assert.match(rules, RIGHT_ANSWERS_PATTERN);
	assert.equal(position.table.v, 18);
	const restore = await position.loadPlayCheckpoint({
		...position.table,
		ruleFingerprint: Number.parseInt(position.table.ruleFingerprint, 16),
	});
	assert.deepEqual(restore, { table: null, events: [] });
});

it("the starter and every subsequent turn advance clockwise without a round boundary", () => {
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

it("restores an unanswered question and keeps its answer clock paused", async () => {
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

it("rejects a checkpoint with a forged score", async () => {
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

for (const [description, damage] of Object.entries(malformedBoards)) {
	it(`rejects ${description}`, () => {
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
		Array.from({ length: 20 }, (_, slot) => `flash-${index}-${slot}`);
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
