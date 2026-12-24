import { startPageInputs } from "../../../../../../../src/cloudforest/build/page-inputs.mjs";
import { requireDeckSupply } from "../../../../../../../src/cloudforest/features/table/engine/deck/card-deck.mjs";
import { applyQuestionBinding } from "../../../../../../../src/cloudforest/features/table/engine/questions/question-ledger.mjs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildSeededRandom } from "../../../../../../../src/shared/adapters/build-seeded-random.mjs";
import { ladderGame as ladder } from "../../../../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { buildGameRuleSource as gameRuleSource } from "../../../../../../../src/cloudforest/features/rules/engine/rule-fields.mjs";
import { gameCards } from "../../../../../../support/cloudforest/build-markup.mjs";
import { card } from "../../../../../../support/cloudforest/fixtures.mjs";
import {
	defaultLengthOf,
	makeDeck,
	offerFor,
	startBoardGame,
} from "../../../../../../support/cloudforest/board-game-position.mjs";

startPageInputs();

const HEIGHTS = [5, 10, 15];
const OPENING_HAND_SIZE = 6;
const ANSWER_TIME = 120_000;
const BASE = 0;

const SEAT = "seat-0";
const MIXED_HAND_SEED = 45;
const TOP = 5;
const WEIGHTS = { number: 1, jack: 2, queen: 2, king: 2, ace: 3 };
const start = (options) =>
	startBoardGame(ladder, {
		count: 10,
		seats: 1,
		random: () => () => 0.999,
		...options,
	});
const mixed = (options) =>
	start({ seed: MIXED_HAND_SEED, random: buildSeededRandom, ...options });
const hand = (table, seat = table.turnSeat) => table.zones["hand:" + seat];

function choice(position, kind) {
	return position
		.actions("play")
		.find(({ id }) => position.table.cardPlaces?.[id]?.kind === kind)?.id;
}

function play(position, kind, verdict = "right", next = true) {
	if (!choice(position, kind)) {
		const table = position.table,
			held = hand(table);
		const slot = table.zones.deck.findIndex(
			(id) => table.cardPlaces[id].kind === kind,
		);
		assert.ok(slot >= 0 && held.length, "scripted hand can receive a " + kind);
		const [replacement] = table.zones.deck.splice(slot, 1, held[0]);
		delete table.cardQuestions[held[0]];
		held[0] = replacement;
		applyQuestionBinding(table, replacement, () => 0);
	}
	const id = choice(position, kind);
	assert.ok(id, "expected a ready " + kind);
	if (verdict === "late") {
		position.act("play", { id });
		position.act("clock", {}, ANSWER_TIME);
	} else position.answer(verdict, { id });
	if (next) position.act("next");
}

function action(position, table, type) {
	const move = position.engine
		.listLegalActions(table)
		.find((event) => event.type === type);
	assert.ok(move, "expected " + type);
	return position.engine.applyTableAction(table, {
		...move,
		tableId: table.tableId,
		revision: table.revision,
		now: table.runningSince ?? 0,
	});
}

describe("Ladder", () => {
	for (const seats of [1, 2, 3, 4]) {
		it(
			"3.01 offers five, ten and fifteen rungs for " + seats + " seats",
			() => {
				const offer = offerFor(ladder, makeDeck(80), seats);
				assert.deepEqual(offer.counts, HEIGHTS);
				assert.equal(defaultLengthOf("ladder", offer)?.unit, "rungs");
			},
		);
	}

	it("3.02 opens all four seats at the base and deals in seeded clockwise order", () => {
		const { table, events } = start({ seats: 4 });
		assert.deepEqual(table.ladder.rungs, {
			"seat-0": BASE,
			"seat-1": BASE,
			"seat-2": BASE,
			"seat-3": BASE,
		});
		assert.equal(table.starter, "seat-3");
		const receipts = events.filter((event) => event.type === "cardDealt");
		assert.equal(receipts.length, 4 * OPENING_HAND_SIZE);
		assert.deepEqual(
			receipts.slice(0, 4).map((event) => event.seat),
			["seat-3", "seat-0", "seat-1", "seat-2"],
		);
	});

	for (const order of [
		["seat-1", "seat-0"],
		["seat-2", "seat-0", "seat-1"],
		["seat-3", "seat-0", "seat-1", "seat-2"],
	]) {
		it(
			"LR-01 passes clockwise for " +
				order.length +
				" seats regardless of starter advance",
			() => {
				const position = start({
					seats: order.length,
					sharedChanges: { starterAdvance: 2 },
				});
				const actors = [];
				const valid = [];
				for (const _seat of order) {
					actors.push(position.table.turnSeat);
					position.answer("wrong");
					valid.push(position.engine.isCheckpointValid(position.table));
					position.act("next");
				}
				assert.deepEqual(actors, order);
				assert.deepEqual(
					valid,
					order.map(() => true),
				);
				assert.equal(position.table.turnSeat, order[0]);
			},
		);
	}

	it("offers End game in every pause, whatever made the game stop", () => {
		const position = start({ seed: 36102, random: buildSeededRandom });
		for (const covers of [
			["pause"],
			["away"],
			["sleep"],
			["pause", "away"],
			["pause", "sleep"],
		]) {
			const table = {
				...structuredClone(position.table),
				covers,
				runningSince: null,
				visible: !covers.includes("away"),
			};
			assert.ok(
				position.engine
					.listLegalActions(table)
					.some(({ type }) => type === "abandon"),
				covers.join("+"),
			);
		}
	});

	for (const [field, change, valid] of [
		[
			"nonnegative draw counter",
			(t) => {
				t.takenThisTurn++;
			},
			true,
		],
		[
			"negative draw counter",
			(t) => {
				t.takenThisTurn = -1;
			},
			false,
		],
		["deck order", (t) => t.zones.deck.reverse(), true],
		[
			"retired reserve",
			(t) => {
				t.zones.reserve = [];
			},
			false,
		],
		["hand order", (t) => hand(t).reverse(), true],
		[
			"opening hand without its binding",
			(t) => {
				t.zones.deck.push(hand(t).pop());
			},
			false,
		],
	]) {
		it(
			"LR-02 restores by invariants alone after a change to " + field,
			async () => {
				const position = start({ seed: 36102, random: buildSeededRandom });
				assert.deepEqual((await position.loadPlayCheckpoint()).table?.covers, [
					"pause",
				]);
				const changed = structuredClone(position.table);
				change(changed);
				const restored = await position.loadPlayCheckpoint(changed);
				assert.equal(Boolean(restored.table), valid);
				if (valid) {
					assert.deepEqual(restored.table.zones, changed.zones);
					assert.equal(restored.table.takenThisTurn, changed.takenThisTurn);
				}
				assert.deepEqual(restored.events, []);
			},
		);
	}

	it("LR-02 restores the ordered hand and next draw after a refill", async () => {
		const position = mixed();
		for (let played = 0; played < OPENING_HAND_SIZE; played++) {
			position.answer("wrong");
			position.act("next");
		}
		// A missing fit requires a deck press.
		position.act("draw");
		const restored = await position.loadPlayCheckpoint();
		assert.deepEqual(restored.events, []);
		assert.equal(restored.table.takenThisTurn, 1);
		const resumed = action(position, restored.table, "resume").table;
		const direct = position.actions("play")[0];
		const continued = action(position, resumed, "play").table;
		assert.equal(continued.question.placeId, direct.id);
		const damaged = structuredClone(position.table);
		damaged.takenThisTurn = -1;
		const rejected = await position.loadPlayCheckpoint(damaged);
		assert.equal(rejected.table?.tableId ?? null, null);
		assert.deepEqual(rejected.events, []);
	});

	it("FN.16 the final report lists Ladder misses in play order", () => {
		const position = start({ count: TOP, seats: 2 });
		const first = position.table.turnSeat;
		position.answer("wrong");
		position.act("next");
		const second = position.table.turnSeat;
		position.answer("wrong");
		position.act("next");
		while (!position.table.report) {
			position.answer();
			if (!position.table.report) position.act("next");
		}

		assert.deepEqual(
			position.table.report.misses.map(({ seat }) => seat),
			[first, second],
		);
	});

	it("3.03 each height gives the same six-card opening hands for the same seed", () => {
		const tables = HEIGHTS.map((count) => start({ count, seats: 4 }).table);
		for (const table of tables)
			assert.equal(hand(table).length, OPENING_HAND_SIZE);
		assert.deepEqual(
			tables.map((table) => table.zones),
			HEIGHTS.map(() => tables[0].zones),
		);
	});

	for (const [kind, value] of Object.entries(WEIGHTS)) {
		const caseId =
			kind === "number" ? "3.04" : kind === "ace" ? "3.06" : "3.05";
		it(caseId + " a right " + kind + " moves up " + value, () => {
			const position = mixed();
			play(position, kind, "right", false);
			assert.equal(position.table.ladder.rungs[SEAT], value);
			assert.deepEqual(position.table.answerCounts[SEAT], {
				rightAnswers: 1,
				missedAnswers: 0,
			});
		});
		it("3.07 a missed " + kind + " moves down " + value, () => {
			const position = mixed();
			play(position, "ace");
			play(position, kind, "wrong", false);
			assert.equal(position.table.ladder.rungs[SEAT], 3 - value);
			assert.equal(position.table.results.at(-1).delta, -value);
		});
	}

	for (const outcome of ["wrong", "late"]) {
		it("3.08 a " + outcome + " ace stops at the base", () => {
			const position = start();
			play(position, "number");
			play(position, "ace", outcome, false);
			assert.equal(position.table.ladder.rungs[SEAT], BASE);
			assert.equal(position.table.results.at(-1).outcome, outcome);
			assert.deepEqual(position.table.answerCounts[SEAT], {
				rightAnswers: 1,
				missedAnswers: 1,
			});
		});
	}

	for (const [caseId, prior, weight] of [
		["3.09", "jack", 2],
		["3.10", "ace", 3],
	]) {
		it(
			caseId +
				" an ace from rung " +
				weight +
				" reaches the top and wins on Continue",
			() => {
				const position = mixed({ count: TOP });
				play(position, prior);
				play(position, "ace", "right", false);
				assert.equal(position.table.ladder.rungs[SEAT], TOP);
				assert.equal(position.table.results.at(-1).delta, TOP - weight);
				assert.equal(position.table.phase, "judged");
				position.act("next");
				assert.equal(position.table.report?.reason, "top");
				assert.equal(position.table.report.places[0].place, 1);
				assert.deepEqual(position.engine.listLegalActions(position.table), []);
			},
		);
	}

	it("3.11 a surplus of hard questions gives aces, no joker or court action", () => {
		const position = start();
		const physical = Object.values(position.table.cardPlaces ?? {});
		assert.ok(physical.filter(({ kind }) => kind === "ace").length > 1);
		assert.equal(
			physical.some(({ kind }) => kind === "joker"),
			false,
		);
	});

	for (const kind of ["jack", "queen", "king", "ace"]) {
		it("3.11 a right " + kind + " gives Ladder no special action", () => {
			const position = mixed();
			play(position, kind, "right", false);
			assert.deepEqual(
				position.actions("next").map(({ type }) => type),
				["next"],
			);
			position.act("next");
			assert.deepEqual(
				position.events.map(({ type }) => type),
				["turnOpened"],
			);
		});
	}

	for (const outcome of ["right", "wrong", "late"]) {
		it("3.12 a " + outcome + " verdict spends the last card in hand", () => {
			const position = start();
			for (let played = 1; played < OPENING_HAND_SIZE; played++) {
				position.answer("wrong");
				position.act("next");
			}
			assert.equal(hand(position.table).length, 1);
			const id = hand(position.table)[0];
			if (outcome === "late") {
				position.act("play", { id });
				position.act("clock", {}, ANSWER_TIME);
			} else position.answer(outcome, { id });
			assert.deepEqual(hand(position.table), []);
			assert.equal(position.table.zones.pile.at(-1), id);
			assert.equal(position.table.zones.pile.length, OPENING_HAND_SIZE);
		});
	}

	it("3.13 OX.18 an empty hand takes the top card on a deck press", () => {
		const position = start();
		for (let played = 1; played < OPENING_HAND_SIZE; played++) {
			position.answer("wrong");
			position.act("next");
		}
		position.answer("wrong");
		const top = position.table.zones.deck[0];
		position.act("next");
		assert.deepEqual(position.actions("draw"), [{ type: "draw", seat: SEAT }]);
		assert.deepEqual(hand(position.table), []);
		position.act("draw");
		assert.deepEqual(hand(position.table), [top]);
		assert.deepEqual(
			position.actions("play").map(({ id }) => id),
			[top],
		);
		assert.equal(position.table.takenThisTurn, 1);
		assert.deepEqual(
			position.events
				.filter((event) => event.type === "drew")
				.map((event) => event.id),
			[top],
		);
	});

	it("LR-03 OX.18 a deck press refills one card even when the last fresh question was right", () => {
		const position = mixed({
			count: 15,
			cards: makeDeck(6),
			ruleChanges: { numberWeight: 1, courtWeight: 1, aceWeight: 1 },
		});
		for (let played = 0; played < 6; played++) {
			position.answer(played === 5 ? "right" : "wrong");
			position.act("next");
		}
		position.act("draw");
		const draws = position.events
			.filter(({ type }) => type === "drew")
			.map(({ id }) => id);
		assert.equal(draws.length, 1);
		assert.deepEqual(hand(position.table), draws);
		assert.equal(position.table.takenThisTurn, 1);
		assert.equal(position.engine.isCheckpointValid(position.table), true);
	});

	it("3.14 equal rungs are placed by right answers, and seats equal on both share a place", () => {
		const { table } = start({ seats: 3 });
		const [a, b, c] = table.seats.map((row) => row.id);
		table.answerCounts[a].rightAnswers = 1;
		table.answerCounts[b].rightAnswers = 1;
		assert.deepEqual(ladder.rank(table), [
			{ place: 1, seats: [a, b], points: 0 },
			{ place: 3, seats: [c], points: 0 },
		]);
	});

	it("3.15 a solo seat keeps the next turn without replacing a card it can still play from its hand", () => {
		const position = start();
		const opening = hand(position.table);
		assert.equal(opening.length, OPENING_HAND_SIZE);
		assert.deepEqual(
			position.events.filter(({ type }) => type === "drew"),
			[],
		);
		const kept = opening.slice(1);
		position.answer("wrong");
		position.act("next");
		assert.equal(position.table.turnSeat, SEAT);
		assert.deepEqual(hand(position.table), kept);
		assert.equal(position.table.takenThisTurn, 0);
	});

	it("3.16 keeping or hiding captions preserves the deal, choices, verdict and following turn", () => {
		const enabled = start({ captionShown: true });
		const hidden = start({ captionShown: false });
		for (const position of [enabled, hidden]) {
			play(position, "ace");
			play(position, "number", "wrong");
		}
		assert.deepEqual(hidden.table, enabled.table);
		assert.deepEqual(hidden.events, enabled.events);
		assert.deepEqual(hidden.actions("play"), enabled.actions("play"));
	});

	it("3.17 the settled miss records the actual step and resulting rung for the owl", () => {
		const position = start();
		play(position, "number");
		play(position, "ace", "wrong", false);
		assert.equal(position.table.results.at(-1).delta, -1);
		assert.equal(position.table.ladder.rungs[SEAT], BASE);
		assert.equal(position.table.results.at(-1).kind, "ace");
	});

	it("RM.01 / 3.18 a drawn card plays in the same turn and restores with its question", async () => {
		const position = start({ cards: makeDeck(6) });
		for (let i = 0; i < OPENING_HAND_SIZE; i++) {
			position.answer("wrong");
			position.act("next");
		}
		const before = position.table,
			top = before.zones.deck[0];
		position.act("draw");
		assert.equal(position.table.turnSeat, before.turnSeat);
		assert.equal(position.table.completedTurns, before.completedTurns);
		assert.deepEqual(hand(position.table), [top]);
		assert.deepEqual(
			position.actions("play").map((a) => a.id),
			[top],
		);
		const { table } = await position.loadPlayCheckpoint();
		assert.deepEqual(table?.cardQuestions, position.table.cardQuestions);
		position.act("play", { id: top });
		assert.equal(position.table.question.id, table.cardQuestions[top]);
	});

	it("RM.01 every completed turn has a settled verdict, including turns opened by a draw", () => {
		const position = start({ cards: makeDeck(12), seats: 2 });
		let turns = 0,
			draws = 0;
		while (!position.table.endReason) {
			if (position.actions("draw").length) {
				const before = position.table.completedTurns;
				position.act("draw");
				assert.equal(position.table.completedTurns, before);
				draws++;
			} else {
				position.answer("wrong");
				position.act("next");
				turns++;
			}
		}
		assert.ok(draws > 0);
		assert.equal(position.table.report.completedTurns, turns);
		assert.equal(
			position.table.report.places.reduce(
				(sum, row) => sum + row.missedAnswers,
				0,
			),
			turns,
		);
	});

	it("RM.05 a rebuild count survives reload and a fresh table starts with the full deck allowance", async () => {
		const position = mixed({ seats: 2, ruleChanges: { deckRebuildLimit: 2 } });
		while (!position.table.rebuilds) {
			if (position.actions("draw").length) position.act("draw");
			else {
				position.answer("wrong");
				position.act("next");
			}
		}
		assert.equal((await position.loadPlayCheckpoint()).table?.rebuilds, 1);
		const fresh = mixed({ seats: 2, ruleChanges: { deckRebuildLimit: 2 } });
		assert.equal(fresh.table.rebuilds, 0);
		assert.equal(fresh.table.deckNote, undefined);
	});

	it("3.18 a solo seat draws after using every held card and never ends by supply", () => {
		const position = start({ cards: makeDeck(6) });
		for (let turn = 0; turn < 7; turn++) {
			// The game waits for a deck press when there is no play.
			while (position.actions("draw").length) position.act("draw");
			position.answer("wrong");
			position.act("next");
		}
		assert.equal(position.table.endReason, null);
		while (position.actions("draw").length) position.act("draw");
		assert.ok(position.actions("play").length);
		assert.equal(position.table.completedTurns, 7);
	});

	it("3.19 a suited ace binds a lower question when the selected areas have no ace question", () => {
		const cards = makeDeck(32)
			.filter((c) => c.band !== "ace")
			.map((c, i) => ({ ...c, area: i % 2 ? "two" : "one" }));
		const areas = ["one", "two"];
		const position = start({ cards, areas });
		assert.deepEqual(offerFor(ladder, cards, 1, areas).reasons, []);
		play(position, "ace", "right", false);
		assert.equal(
			position.table.cardPlaces[position.table.question.placeId].kind,
			"ace",
		);
		assert.notEqual(
			position.table.ledger.questions[position.table.question.id].band,
			"ace",
		);
		assert.ok(
			areas.includes(
				position.table.ledger.questions[position.table.question.id].area,
			),
		);
	});

	it("LR-10b keeps all four suited aces with independent questions when two areas share evidence", () => {
		const cards = [
			card("a-low", { area: "one", band: "low", rests_on: ["contested"] }),
			card("a-middle", { area: "one", band: "middle" }),
			card("a-hard-1", { area: "one", band: "ace" }),
			card("a-hard-2", { area: "one", band: "ace" }),
			card("a-hard-3", { area: "one", band: "ace" }),
			card("b-low", { area: "two", band: "low" }),
			card("b-hard-1", { area: "two", band: "ace", rests_on: ["contested"] }),
			card("b-hard-2", { area: "two", band: "ace" }),
		];
		const position = start({
			cards,
			areas: ["one", "two"],
			random: () => () => 0,
		});
		assert.ok(position.table);
		assert.equal(
			["a-low", "b-hard-1"].filter((id) =>
				Object.hasOwn(position.table.ledger.questions, id),
			).length,
			1,
		);
		const aces = Object.values(position.table.cardPlaces).filter(
			(place) => place.kind === "ace",
		);
		assert.equal(new Set(aces.map((card) => card.suit)).size, 4);
		assert.equal(position.engine.isCheckpointValid(position.table), true);
	});

	it("LR-10b starts a two-area opening when local hard questions share evidence", () => {
		const cards = [
			...makeDeck(8).filter((record) => record.band !== "ace"),
			card("a-hard-1", { area: "one", band: "ace", rests_on: ["contested"] }),
			card("a-hard-2", { area: "one", band: "ace" }),
			card("b-hard-1", { area: "two", band: "ace", rests_on: ["contested"] }),
			card("b-hard-2", { area: "two", band: "ace" }),
		];
		const position = start({ cards, areas: ["one", "two"] });
		assert.ok(position.table);
		const selected = Object.values(position.table.ledger.questions).flatMap(
			(question) => question.rests_on,
		);
		assert.equal(
			selected.filter((pointer) => pointer === "contested").length,
			1,
		);
		assert.ok(position.actions("play").length);
	});

	it("D.A1 a new Ladder setup defaults to the middle height", () => {
		const offer = offerFor(ladder, makeDeck(80), 1);
		assert.deepEqual(defaultLengthOf("ladder", offer), {
			unit: "rungs",
			value: 10,
		});
	});

	it("B.01 the same Ladder engine admits physical places and maps a selected place to a bound question", () => {
		const position = start();
		const id = choice(position, "number");
		assert.ok(id);
		position.act("play", { id });
		assert.equal(position.table.question.placeId, id);
		assert.notEqual(position.table.question.id, id);
		assert.equal(position.table.ledger.attempts.at(-1).seat, SEAT);
	});

	it("Ladder-R1 restoring a judged ace preserves its move and rejects a changed rung", async () => {
		const position = mixed({ count: TOP });
		play(position, "jack");
		play(position, "ace", "right", false);
		const { table: paused } = await position.loadPlayCheckpoint();
		assert.deepEqual(paused?.covers, ["pause"]);
		assert.equal(paused.ladder.rungs[SEAT], TOP);
		const changed = structuredClone(position.table);
		changed.ladder.rungs[SEAT]--;
		assert.equal((await position.loadPlayCheckpoint(changed)).table, null);
		const resumed = action(position, paused, "resume").table;
		const { table } = action(position, resumed, "next");
		assert.equal(table.report.completedTurns, 2);
		assert.equal(table.report.places[0].rightAnswers, 2);
	});

	it("Ladder-R3 a rebuild gathers the played cards even before the first question pass ends", () => {
		const position = start({ cards: makeDeck(60) });
		const t = position.table;
		const played = hand(t).splice(0);
		t.zones.pile.push(...played);
		for (const id of played) delete t.cardQuestions[id];
		const other = t.zones.deck.splice(0);
		t.zones.pile.push(...other);
		const gathered = [...t.zones.pile];
		requireDeckSupply(t, ladder, { random: () => 0, applyEvent() {} });
		assert.deepEqual(t.zones.deck.toSorted(), gathered.toSorted());
		assert.deepEqual(t.zones.pile, []);
		assert.equal(t.rebuilds, 1);
		assert.deepEqual(t.ledger.attempts, []);
	});

	it("Ladder-R3 a new physical card reuses a question after its pass and restores", async () => {
		const position = start({ cards: makeDeck(6) });
		for (let played = 0; played < OPENING_HAND_SIZE; played++) {
			position.answer("wrong");
			position.act("next");
		}
		// A missing fit requires a deck press.
		while (position.actions("draw").length) position.act("draw");
		const ids = position.table.ledger.attempts.map(
			({ questionId }) => questionId,
		);
		const firstReturn = position.actions("play")[0].id;
		assert.ok(
			!position.table.results.some((row) => row.placeId === firstReturn),
		);
		position.answer("right");
		assert.ok(ids.includes(position.table.question.id));
		const restored = await position.loadPlayCheckpoint();
		assert.deepEqual(restored.events, []);
		assert.equal(restored.table.question.placeId, firstReturn);
		assert.deepEqual(restored.table.covers, ["pause"]);
	});

	for (const [name, damage] of [
		[
			"an obsolete version",
			(table) => {
				table.v = 9;
			},
		],
		[
			"a different deck",
			(table) => {
				table.fingerprint = "different deck";
			},
		],
		[
			"a different game",
			(table) => {
				table.game = "flash";
			},
		],
		[
			"an empty table ID",
			(table) => {
				table.tableId = "";
			},
		],
		[
			"a non-string table ID",
			(table) => {
				table.tableId = 10;
			},
		],
		[
			"a terminal reason",
			(table) => {
				table.endReason = "top";
			},
		],
		[
			"an invalid visibility flag",
			(table) => {
				table.visible = null;
			},
		],
		[
			"a fractional revision",
			(table) => {
				table.revision = 1.5;
			},
		],
		[
			"a negative seed",
			(table) => {
				table.seed = -1;
			},
		],
		[
			"a seed outside the draw stream",
			(table) => {
				table.seed = 2 ** 32;
			},
		],
		[
			"an unknown phase",
			(table) => {
				table.phase = "waiting";
			},
		],
		[
			"an absent seat list",
			(table) => {
				table.seats = null;
			},
		],
		[
			"a repeated seat ID",
			(table) => {
				table.seats[1].id = table.seats[0].id;
			},
		],
		[
			"a shared seat slot",
			(table) => {
				table.seats[1].slots = table.seats[0].slots;
			},
		],
		[
			"a shared portrait",
			(table) => {
				table.seats[1].animals = table.seats[0].animals;
			},
		],
		[
			"an empty seat slot list",
			(table) => {
				table.seats[0].slots = [];
			},
		],
		[
			"an unoccupied acting seat",
			(table) => {
				table.turnSeat = "seat-other";
			},
		],
		[
			"an unknown cover",
			(table) => {
				table.covers = ["unknown"];
			},
		],
		[
			"a repeated cover",
			(table) => {
				table.covers = ["pause", "pause"];
			},
		],
		[
			"an unordered stock value",
			(table) => {
				table.zones.deck = {};
			},
		],
		[
			"an area outside the deck",
			(table) => {
				table.areas = ["elsewhere"];
			},
		],
		[
			"a repeated area",
			(table) => {
				table.areas = ["one", "one"];
			},
		],
		[
			"a name on an unoccupied seat",
			(table) => {
				table.playerNames = { "seat-other": "Willow" };
			},
		],
		[
			"a negative turn time",
			(table) => {
				table.seatTimes[SEAT] = -1;
			},
		],
		[
			"a checkpoint ahead of the game clock",
			(table) => {
				table.checkpointMs = 1;
			},
		],
		[
			"a negative running time",
			(table) => {
				table.activeMs = -1;
			},
		],
		[
			"an answer timer outside the offered choices",
			(table) => {
				table.answerMs = 180_001;
			},
		],
		[
			"a live timer in choose",
			(table) => {
				table.answerLeftMs = 1;
			},
		],
		[
			"a timer threshold outside the rules",
			(table) => {
				table.signalsSent = [123];
			},
		],
		[
			"a changed rule inside the saved table",
			(table) => {
				table.rules.game.aceWeight++;
			},
		],
	]) {
		it("LR-10e refuses a current position with " + name, () => {
			const position = mixed({ seats: 2 });
			assert.equal(position.engine.isCheckpointValid(position.table), true);
			const changed = structuredClone(position.table);
			damage(changed);
			let accepted;
			assert.doesNotThrow(() => {
				accepted = position.engine.isCheckpointValid(changed);
			});
			assert.equal(accepted, false);
		});
	}

	for (const phase of ["choose", "question", "shown", "judged"]) {
		it(
			"LR-10a accepts a live " +
				phase +
				" checkpoint and refuses a place in the wrong zone",
			async () => {
				const position = mixed({ way: "aloud" });
				if (phase !== "choose") position.act("play");
				if (phase === "shown" || phase === "judged") position.act("show");
				if (phase === "judged") position.act("mark", { outcome: "right" });
				assert.equal(position.table.phase, phase);
				const valid = await position.loadPlayCheckpoint();
				assert.equal(valid.table?.phase, phase);
				const damaged = structuredClone(position.table);
				if (phase === "choose") damaged.zones.pile.push(hand(damaged).pop());
				else {
					const owner = damaged.question.owner;
					damaged.zones[owner].pop();
					damaged.zones.deck.push(damaged.question.placeId);
					damaged.question.owner = "deck";
				}
				assert.equal(position.engine.isCheckpointValid(damaged), false);
			},
		);
	}

	it("LR-10e a Choose question cannot restore in the Say-only shown phase", () => {
		const position = mixed({ way: "pick" });
		position.act("play");
		assert.equal(position.engine.isCheckpointValid(position.table), true);
		const shown = structuredClone(position.table);
		shown.phase = "shown";
		shown.question.revealed = true;
		shown.answerLeftMs = null;
		assert.equal(position.engine.isCheckpointValid(shown), false);
	});

	it("LR-10e a judged Choose checkpoint keeps the picks from its accepted verdict", () => {
		const position = mixed({ way: "pick" });
		position.answer("right");
		assert.equal(position.engine.isCheckpointValid(position.table), true);
		const changed = structuredClone(position.table);
		changed.question.picks = [
			changed.question.choices.find((id) => id !== "answer"),
		];
		assert.equal(position.engine.isCheckpointValid(changed), false);
	});

	it("LR-10e rejects a pending play borrowed from the draw pile", () => {
		const position = mixed({ way: "aloud" });
		position.act("play");
		const changed = structuredClone(position.table);
		const oldId = changed.question.placeId;
		const type = changed.cardPlaces[oldId].type;
		const slot = changed.zones.deck.findIndex(
			(id) => changed.cardPlaces[id].type === type,
		);
		assert.ok(slot >= 0);
		const otherId = changed.zones.deck[slot];
		changed.zones.deck[slot] = oldId;
		changed.zones.active = [otherId];
		changed.question.placeId = otherId;
		changed.ledger.attempts[0].placeId = otherId;
		let accepted;
		assert.doesNotThrow(() => {
			accepted = position.engine.isCheckpointValid(changed);
		});
		assert.equal(accepted, false);
	});

	it("LR-10e a right choice checkpoint cannot keep a different submitted answer", () => {
		const position = mixed({ way: "pick" });
		position.answer("right");
		const changed = structuredClone(position.table);
		const wrong = changed.question.choices.find((id) => id !== "answer");
		changed.question.picks = changed.results[0].picks = [wrong];
		assert.equal(position.engine.isCheckpointValid(changed), false);
	});

	it("LR-10e an unsubmitted choice survives restore before its verdict", async () => {
		const position = mixed({ way: "pick" });
		position.act("play");
		position.act("pick", { choice: "answer" });
		const restored = await position.loadPlayCheckpoint();
		assert.deepEqual(restored.table?.covers, ["pause"]);
		assert.deepEqual(restored.table.question.picks, ["answer"]);
		assert.deepEqual(restored.table.results, []);
	});

	it("LR-02 reconstructs admission when a previously answered candidate lost an evidence conflict", async () => {
		const cards = [
			...makeDeck(8),
			card("seen", { band: "low", rests_on: ["contested"] }),
			card("unseen", { band: "low", rests_on: ["contested"] }),
		];
		const position = start({
			cards,
			histories: { one: ["seen"] },
			random: () => () => 0,
		});
		assert.equal(Object.hasOwn(position.table.ledger.questions, "seen"), false);
		assert.equal(
			Object.hasOwn(position.table.ledger.questions, "unseen"),
			true,
		);
		assert.equal(
			(await position.loadPlayCheckpoint()).table?.tableId,
			position.table.tableId,
		);
		assert.equal(
			position.engine.isCheckpointValid({
				...position.table,
				previouslyAnswered: [],
			}),
			true,
		);
		assert.equal(
			position.engine.isCheckpointValid({
				...position.table,
				previouslyAnswered: ["foreign"],
			}),
			false,
		);
	});

	for (const outcome of ["right", "wrong", "late"]) {
		it(
			"LR-10e restores a Choose " +
				outcome +
				" verdict with its original selection",
			async () => {
				const position = mixed({ way: "pick" });
				if (outcome === "late") {
					position.act("play");
					position.act("clock", {}, ANSWER_TIME);
				} else position.answer(outcome);
				const result = await position.loadPlayCheckpoint();
				assert.equal(result.table?.results[0].outcome, outcome);
				assert.deepEqual(
					result.table.question.picks,
					position.table.question.picks,
				);
			},
		);
	}

	for (const [field, damage] of [
		[
			"height",
			(table) => {
				table.height = 9;
			},
		],
		[
			"numeric rule fingerprint",
			(table) => {
				table.ruleFingerprint = 1;
			},
		],
		[
			"draw count",
			(table) => {
				table.takenThisTurn = -1;
			},
		],
		[
			"acting seat",
			(table) => {
				table.turnSeat = table.seats.find(
					(seat) => seat.id !== table.turnSeat,
				).id;
			},
		],
		[
			"ownership",
			(table) => {
				table.zones.extra = [];
			},
		],
		[
			"spent order",
			(table) => {
				table.zones.pile.reverse();
			},
		],
		[
			"movement",
			(table) => {
				table.results[0].delta++;
			},
		],
	]) {
		it(
			"Ladder-R4 restore refuses a damaged " + field + " in a judged position",
			() => {
				const position = start({ seats: 2 });
				position.answer();
				position.act("next");
				position.answer("wrong");
				const good = position.table;
				const changed = structuredClone(good);
				damage(changed);
				assert.ok(position.engine.isCheckpointValid(good));
				assert.equal(position.engine.isCheckpointValid(changed), false);
			},
		);
	}

	it("Ladder-R2 a rule sheet derives its weight from the current rule field", () => {
		assert.deepEqual(gameRuleSource("ladder", "aceWeight"), {
			setting: "cloudforest/config#games.ladder.aceWeight",
		});
		assert.match(
			gameCards("ladder"),
			/An ace moves you 3 rungs and asks a hard question/,
		);
	});
});
