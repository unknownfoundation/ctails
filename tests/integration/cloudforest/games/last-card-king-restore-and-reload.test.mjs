// Last card rules driven through accepted actions. (part 2)
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { requireAdmissibleQuestions } from "../../../../src/cloudforest/features/table/engine/questions/question-ledger.mjs";
import {
	hand,
	lastCardQuestions,
	lastCardTable as fixture,
} from "../../../fixtures/cloudforest/sheet-table.mjs";
import {
	act,
	ANSWER_MS,
	handOf,
	makeQuestions,
	startTable,
} from "../../../fixtures/cloudforest/last-card-table-fixture.mjs";

import {
	suits,
	cone,
	leaf,
	joker,
	restoreLastCard,
	finishRoundWithMisses,
	keeperFor,
} from "../../../fixtures/cloudforest/game-last-card-fixture.mjs";
import { registerMissedAnswerOrderCase } from "./register-missed-answer-order-case.mjs";
import { checkIdEngineListLegalActionsTableFilter } from "./suit-restore-check.mjs";

const lastKingSetup = () => {
	const game = fixture({ seats: 3 });
	const [seat, next, third] = game.arrange({
		hands: [[["king", "cone"]], [cone], [cone]],
		stock: [leaf],
	});
	game.table.starter = seat;
	const [top] = game.table.zones.deck;
	return { game, seat, next, third, top };
};

const judgeRight = (engine, opened) => {
	const shown = act({ engine, table: opened, type: "show" }).table;
	return act({
		engine,
		table: shown,
		type: "mark",
		fields: { outcome: "right" },
	}).table;
};

it("a king played last gives the next seat two cards before placing everyone", () => {
	const { game, seat, next, top } = lastKingSetup();
	game.press("play");
	game.judge("right");
	game.press("next");
	assert.deepEqual(game.table.finishingRound.reached, [seat]);
	game.press("draw");
	game.press("draw");
	assert.equal(hand(game.table, next)[1], top);
	assert.equal(hand(game.table, next).length, 3);
	finishRoundWithMisses(game);
	assert.equal(game.table.report.places[0].seat, seat);
	assert.equal(game.table.endReason, "empty-hand");
});

it("a restored last king refills and gives both draws once before final places", () => {
	const { game, seat, next, third, top } = lastKingSetup();
	const before = [...hand(game.table, next)];
	game.press("play");
	game.judge("right");
	restoreLastCard(game);
	assert.deepEqual(game.table.zones.deck, [top]);
	assert.deepEqual(hand(game.table, next), before);
	const resumed = game.table;
	const [action] = game.actions("next");
	game.press("next");
	const draws = [];
	for (const count of [2, 1]) {
		assert.deepEqual(game.table.owed[next], [{ reason: "king", count }]);
		game.press("draw");
		draws.push(...game.events.filter((e) => e.type === "drew"));
	}
	assert.equal(draws[0].id, top);
	assert.deepEqual(hand(game.table, next), [
		...before,
		...draws.map((e) => e.id),
	]);
	finishRoundWithMisses(game);
	assert.equal(game.table.endReason, "empty-hand");
	assert.deepEqual(
		game.table.report.places.map((row) => [row.seat, row.place]),
		[
			[seat, 1],
			[next, 2],
			[third, 2],
		],
	);
	const repeated = game.engine.applyTableAction(game.table, {
		...action,
		tableId: resumed.tableId,
		revision: resumed.revision,
		now: 0,
	});
	assert.equal(repeated.table, game.table);
	assert.deepEqual(repeated.events, []);
});

it("the drawn card binds the least-used question across areas after the last fresh play", () => {
	const areas = ["one", "two"];
	const cards = areas.flatMap((area) =>
		lastCardQuestions.map((q) => ({
			...q,
			id: `${area}-${q.id}`,
			area,
			rests_on: [`${area}/${q.id}`],
		})),
	);
	const game = fixture({ cards, areas });
	const [seat, next] = game.arrange({
		hands: [[cone, leaf], [leaf]],
		stock: [cone],
	});
	const [drawn] = game.table.zones.deck;
	const [old, missed, fresh] = cards.filter(
		(q) => q.area === "one" && q.band === "middle",
	);
	const other = cards.find((q) => q.area === "two" && q.band === "middle");
	const prior = [other, old, missed, other, missed];
	game.table.ledger = requireAdmissibleQuestions(
		[old, missed, fresh, other],
		prior.map((q) => ({
			questionId: q.id,
			outcome: q === old ? "right" : "wrong",
		})),
	);
	const [played, held] = hand(game.table, seat);
	game.table.cardQuestions = {
		[played]: fresh.id,
		[held]: fresh.id,
		[hand(game.table, next)[0]]: other.id,
	};
	game.press("play", { id: played });
	assert.equal(game.table.question.id, fresh.id);
	game.judge("right");
	game.press("next");
	game.press("draw");
	assert.equal(game.table.cardQuestions[drawn], old.id);
	game.press("play", { id: drawn });
	assert.equal(game.table.question.id, old.id);
	assert.deepEqual(
		game.table.ledger.attempts
			.filter((a) => a.questionId === old.id)
			.map((a) => a.outcome),
		["right", null],
	);
});

it("a saved right joker restores with its actor, suit choices and revision", () => {
	const game = fixture();
	game.arrange({ hands: [[joker, cone], [cone]] });
	game.press("play");
	assert.ok(game.engine.isCheckpointValid(structuredClone(game.table)));
	game.judge("right");
	assert.ok(game.engine.isCheckpointValid(structuredClone(game.table)));
	game.press("next");
	assert.equal(game.table.phase, "suit");
	assert.ok(
		game.engine.isCheckpointValid(JSON.parse(JSON.stringify(game.table))),
	);
	const corrupted = structuredClone(game.table);
	corrupted.lastCard.followSuit = "unknown";
	assert.equal(game.engine.isCheckpointValid(corrupted), false);
});

for (const [verdict, answer] of [
	[
		"wrong",
		(engine, table) =>
			act({
				engine,
				table: act({ engine, table, type: "show" }).table,
				type: "mark",
				fields: {
					outcome: "wrong",
				},
			}),
	],
	[
		"late",
		(engine, table) =>
			act({ engine, table, type: "clock", fields: {}, now: ANSWER_MS }),
	],
]) {
	it(`a ${verdict} play leaves its card on the pile until the penalty is taken`, () => {
		const { engine, table } = startTable();
		const { seat, id } = engine
			.listLegalActions(table)
			.find((action) => action.type === "play");
		const opened = act({ engine, table, type: "play", fields: { id } }).table;
		const judged = answer(engine, opened);
		assert.equal(judged.table.results.at(-1).outcome, verdict);
		assert.ok(!judged.events.some((e) => e.type === "drew"));
		const continued = act({ engine, table: judged.table, type: "next" }).table;
		const drawn = act({ engine, table: continued, type: "draw" }).table;
		assert.deepEqual(handOf(drawn, seat), [
			...handOf(table, seat).filter((card) => card !== id),
			continued.zones.deck[0],
		]);
		assert.equal(drawn.zones.pile.at(-1), id);
	});
}

it("a thirteen-card hand takes both cards after missing a king", () => {
	const game = fixture();
	const held = Array.from({ length: 12 }, (_, i) =>
		i % 2 ? leaf : ["number", "acorn"],
	);
	const [seat] = game.arrange({
		hands: [[["king", "cone"], ...held], [cone]],
		stock: [cone, leaf],
	});
	const before = [...hand(game.table, seat)],
		deck = [...game.table.zones.deck];
	game.press("play");
	game.judge("wrong");
	game.press("next");
	assert.deepEqual(game.table.owed[seat], [{ reason: "king", count: 2 }]);
	game.press("draw");
	game.press("draw");
	assert.deepEqual(hand(game.table, seat), [...before.slice(1), ...deck]);
	assert.ok(game.table.zones.pile.includes(before[0]));
});

registerMissedAnswerOrderCase();

it("reload rejects a pick-mode question shown before any verdict", async () => {
	const { engine, table } = startTable({ way: "pick" });
	const opened = act({ engine, table, type: "play" }).table;
	const impossible = {
		...opened,
		phase: "shown",
		answerLeftMs: null,
		question: { ...opened.question, revealed: true },
	};
	const restored = await keeperFor(impossible, engine).loadPlayCheckpoint();
	assert.equal(restored.table?.phase ?? null, null);
});

it("reload rejects a right verdict whose confirmed choice was wrong", async () => {
	const { engine, table } = startTable({ way: "pick" });
	const opened = act({ engine, table, type: "play" }).table;
	const picked = act({
		engine,
		table: opened,
		type: "pick",
		fields: { choice: "answer" },
	}).table;
	const judged = act({ engine, table: picked, type: "confirm" }).table;
	const picks = ["first-distractor"];
	const impossible = {
		...judged,
		question: { ...judged.question, picks },
		results: [{ ...judged.results[0], picks }],
	};
	const restored = await keeperFor(impossible, engine).loadPlayCheckpoint();
	assert.equal(restored.table?.results[0]?.outcome ?? null, null);
});

it("reload rejects an unfinished table with a nonacting seat already out of cards", async () => {
	const { engine, table } = startTable({ seatCount: 4 });
	const other = table.seats.find(({ id }) => id !== table.turnSeat).id;
	const seatHand = `hand:${other}`;
	const impossible = {
		...table,
		zones: {
			...table.zones,
			[seatHand]: [],
			deck: [...table.zones.deck, ...table.zones[seatHand]],
		},
	};
	const restored = await keeperFor(impossible, engine).loadPlayCheckpoint();
	assert.equal(restored.table?.phase ?? null, null);
});

it("reload rejects a queen choice assigned to a different seat from the player who answered", async () => {
	let engine, table, queen;
	const createReloadRejectsQueenChoiceAssignedDifferentCase = () => (a) =>
		a.type === "play" && table.cardPlaces[a.id].kind === "queen";
	for (let seed = 0; seed < 64 && !queen; seed++) {
		({ engine, table } = startTable({ seed, seatCount: 4 }));
		queen = engine
			.listLegalActions(table)
			.find(createReloadRejectsQueenChoiceAssignedDifferentCase());
	}
	const opened = act({
		engine,
		table,
		type: "play",
		fields: { id: queen.id },
	}).table;
	const judged = judgeRight(engine, opened);
	const remove = act({ engine, table: judged, type: "next" }).table;
	assert.equal(remove.phase, "remove");
	assert.equal(remove.turnSeat, table.turnSeat);
	const other = table.seats.find((s) => s.id !== table.turnSeat).id;
	const restored = await keeperFor(
		{ ...remove, turnSeat: other },
		engine,
	).loadPlayCheckpoint();
	assert.equal(restored.table?.turnSeat ?? null, null);
});

it("reload preserves a valid table after a new clock origin and fractional ticks", async () => {
	const cards = makeQuestions({ bands: ["low"], perBand: 1 });
	const { engine, table: opening } = startTable({ cards });
	const firstSeatTime = 300_000;
	const ordinary = engine
		.listLegalActions(opening)
		.find(
			(a) => a.type === "play" && opening.cardPlaces[a.id].kind === "number",
		);
	const nextSeat = opening.seats.find((s) => s.id !== opening.turnSeat).id;
	const opened = act({
		engine,
		table: opening,
		type: "play",
		fields: { id: ordinary.id },
		now: firstSeatTime,
	}).table;
	const judged = judgeRight(engine, opened);
	const changeover = act({ engine, table: judged, type: "next" }).table;
	const keeper = keeperFor(changeover, engine);
	let { table } = await keeper.loadPlayCheckpoint();
	assert.equal(table?.turnSeat, nextSeat);
	const resume = await keeper.saveCheckpointTransition(table, () =>
		act({ engine, table, type: "resume", fields: {}, now: 0 }),
	);
	table = resume.table;
	const createReloadPreservesValidTableNewClockCase =
		({ second }) =>
		() =>
			act({ engine, table, type: "clock", fields: {}, now: second * 1000.1 });
	for (let second = 1; second <= 7; second++) {
		const tick = await keeper.saveCheckpointTransition(
			table,
			createReloadPreservesValidTableNewClockCase({ second }),
		);
		table = tick.table;
	}
	const paused = await keeper.saveCheckpointTransition(table, () =>
		act({ engine, table, type: "pause" }),
	);
	assert.equal(keeper.readCurrentCheckpoint().revision, paused.table.revision);
	const restored = await keeper.loadPlayCheckpoint();
	assert.equal(restored.table?.turnSeat, nextSeat);
});

it("reload holds a legitimately revealed spoken question behind pause", async () => {
	const { engine, table } = startTable({ way: "aloud" });
	const opened = act({ engine, table, type: "play" }).table;
	const shown = act({ engine, table: opened, type: "show" }).table;
	const restored = await keeperFor(shown, engine).loadPlayCheckpoint();
	assert.equal(restored.table?.phase, "shown");
	assert.deepEqual(restored.table.covers, ["pause"]);
	const resumed = act({ engine, table: restored.table, type: "resume" }).table;
	assert.deepEqual(
		engine
			.listLegalActions(resumed)
			.filter(({ type }) => type === "mark")
			.map(({ outcome }) => outcome),
		["right", "wrong"],
	);
});

describe("Restoring the suit to follow", () => {
	it("an empty v17 pile restores only with no suit to follow", async () => {
		const { engine, table } = startTable({ seed: 17 });
		for (const suit of [...suits, "obsolete", null]) {
			const old = {
				...table,
				lastCard: { ...table.lastCard, followSuit: suit },
			};
			const restored = await keeperFor(old, engine).loadPlayCheckpoint();
			if (suit === null)
				assert.equal(restored.table?.lastCard.followSuit, null);
			else assert.equal(restored.table, null);
		}
	});
	for (const phase of ["shown", "judged"]) {
		const title =
			phase === "shown" ? "shown opening questions" : "judged opening jokers";
		it(`restores ${title} before a suit has been decided`, async () => {
			let restoredCount = 0,
				expectedJokerSaves = 0;
			for (let seed = 0; seed < 20; seed++) {
				const { engine, table } = startTable({ seed });
				expectedJokerSaves +=
					2 *
					handOf(table).filter((id) => table.cardPlaces[id].kind === "joker")
						.length;
				await checkIdEngineListLegalActionsTableFilter({
					engine,
					table,
					phase,
					stepState: {
						get seed() {
							return seed;
						},
						get restoredCount() {
							return restoredCount;
						},
						set restoredCount(value) {
							restoredCount = value;
						},
					},
				});
			}
			assert.equal(restoredCount, phase === "shown" ? 120 : expectedJokerSaves);
		});
	}
	it("a settled suited play requires a suit to follow", async () => {
		for (const seed of [17, 8]) {
			const { engine, table } = startTable({ seed, seatCount: 4 });
			const { id } = engine
				.listLegalActions(table)
				.find(
					(a) => a.type === "play" && table.cardPlaces[a.id].kind === "number",
				);
			const opened = act({ engine, table, type: "play", fields: { id } }).table;
			const judged = judgeRight(engine, opened);
			for (const settled of [
				judged,
				act({ engine, table: judged, type: "next" }).table,
			]) {
				const broken = {
					...settled,
					lastCard: { ...settled.lastCard, followSuit: null },
				};
				assert.equal(
					(await keeperFor(broken, engine).loadPlayCheckpoint()).table,
					null,
				);
				assert.equal(engine.isCheckpointValid(settled), true);
			}
		}
	});
});
