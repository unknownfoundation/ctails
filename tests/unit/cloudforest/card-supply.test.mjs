// Exercise Forest supply in all four engines with a deliberately short deck.
import assert from "node:assert/strict";
import { bindQuestion } from "../../../src/cloudforest/engine/questions/question-ledger.mjs";
import { makeQuestions } from "./last-card-table-fixture.mjs";
import { describe, it } from "node:test";
import { lastCardGame } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import { ladderGame as ladder } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import { collectGame as collect } from "../../../src/cloudforest/engine/games/game-collect.mjs";
import { flashGame as flash } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import {
	admitQuestions,
	findQuestionCandidates as questionCandidates,
} from "../../../src/cloudforest/engine/questions/question-ledger.mjs";
import { card } from "./fixtures.mjs";
import { offerFor, startBoardGame } from "./board-game-position.mjs";

const bands = { simple: ["low", "middle"], middle: ["court"], hard: ["ace"] };
const fiveQuestions = ["low", "middle", "court", "low", "middle"].map(
	(band, index) =>
		card(String(index), {
			band,
			service: "service-" + index,
			hasServiceIcon: true,
		}),
);

// OX.18 checking supply through long play includes the explicit deck move.
// These runs prove that the supply never runs dry over many passes; the deck limit, which ends a game on purpose,
// is lifted so it does not end them first.
const UNBOUNDED_DECKS = {
	deckRebuildLimit: 1_000_000,
	deckChoices: [1_000_000],
};

function drawUntilPlayable(position) {
	let refilled = false;
	while (position.actions("draw").length) {
		position.act("draw");
		refilled ||= position.events.some((event) => event.type === "rebuilt");
	}
	return refilled;
}

describe("Forest card supply", () => {
	it("CS.01 Collect starts with a four-entry list for each seat and offers the mover only the cards of its own hand", () => {
		const play = startBoardGame(collect, {
			seats: 4,
			cards: fiveQuestions,
			areas: ["one"],
			count: 10,
		});
		assert.ok(play.table);
		assert.deepEqual(
			Object.values(play.table.collect.aims).map((list) => list.length),
			[4, 4, 4, 4],
		);
		assert.deepEqual(
			play
				.actions("play")
				.map(({ id }) => id)
				.sort(),
			[...play.table.zones["hand:" + play.table.turnSeat]].sort(),
		);
		assert.deepEqual(play.actions("take"), []);
	});

	it("CS.02 and CS.06 five questions with no ace can start every supported seat count", () => {
		for (const [game, firstSeat] of [
			[lastCardGame, 2],
			[ladder, 1],
			[collect, 2],
			[flash, 1],
		]) {
			for (let seats = firstSeat; seats <= 4; seats++) {
				const count = game === ladder ? 10 : undefined;
				const offer = offerFor(game, fiveQuestions, seats, ["one"]);
				assert.deepEqual(offer.reasons, [], game.id + " " + seats + " seats");
				const play = startBoardGame(game, {
					seats,
					count,
					cards: fiveQuestions,
					areas: ["one"],
				});
				assert.ok(play.table, game.id + " " + seats + " seats");
				assert.ok(play.actions(game === flash ? "choose" : "play").length);
			}
		}
	});

	it("CS.03 an ace place steps down to court, middle, then low as free questions run out", () => {
		const questions = ["court", "middle", "low"].map((band) =>
			card(band, { band }),
		);
		const ledger = admitQuestions(questions);
		const place = {
			id: "ace",
			caption: "one",
			type: "hard",
			printedBand: "ace",
		};
		for (const questionId of ["court", "middle", "low"]) {
			assert.deepEqual(
				questionCandidates(ledger, place, { bands }).map(
					(question) => question.id,
				),
				[questionId],
			);
			ledger.attempts.push({
				questionId,
				placeId: "ace",
				seat: "seat-0",
				outcome: "right",
			});
		}
	});

	it("CS.03 a joker with no ace binds the next free court question", () => {
		const ledger = admitQuestions([
			card("middle", { band: "middle" }),
			card("court", { band: "court" }),
		]);
		const joker = { id: "joker", caption: "one", type: "hard" };
		assert.deepEqual(
			questionCandidates(ledger, joker, { bands }).map(
				(question) => question.id,
			),
			["court"],
		);
	});

	for (const [game, action, settings] of [
		[lastCardGame, "play", {}],
		[ladder, "play", { count: 10 }],
	]) {
		it(game.id + " can answer a held low card with a middle question", () => {
			const position = startBoardGame(game, {
				...settings,
				cards: [
					card("middle", { band: "middle" }),
					card("ace", { band: "ace" }),
				],
				areas: ["one"],
				seed: 17,
			});
			const id = position.actions(action)[0].id;
			position.table.cardPlaces[id] = {
				...position.table.cardPlaces[id],
				type: "simple",
				printedBand: "low",
			};
			const table = position.table;
			table.ledger = admitQuestions([
				card("middle", { band: "middle" }),
				card("ace", { band: "ace" }),
			]);
			table.cardQuestions = {};
			bindQuestion(table, id, () => 0);
			position.act(action, { id });
			assert.equal(position.table.question.id, "middle");
		});
	}

	it("CS.04 played questions return only after all unplayed questions, irrespective of verdict", () => {
		const questions = ["low-1", "low-2", "low-3"].map((id) => card(id));
		const ledger = admitQuestions(questions, [
			{
				questionId: "low-1",
				placeId: "used",
				seat: "seat-0",
				outcome: "right",
			},
			{
				questionId: "low-2",
				placeId: "used",
				seat: "seat-1",
				outcome: "wrong",
			},
		]);
		const place = {
			id: "next",
			caption: "one",
			type: "simple",
			printedBand: "low",
		};
		const candidates = () =>
			questionCandidates(ledger, place, { bands }).map(
				(question) => question.id,
			);
		assert.deepEqual(candidates(), ["low-3"]);
		ledger.attempts.push({
			questionId: "low-3",
			placeId: "used",
			seat: "seat-2",
			outcome: "right",
		});
		assert.deepEqual(candidates(), ["low-1", "low-2", "low-3"]);
	});

	for (const [game, action, settings] of [
		[lastCardGame, "play", { seats: 4, ruleChanges: UNBOUNDED_DECKS }],
		[ladder, "play", { seats: 4, count: 15, ruleChanges: UNBOUNDED_DECKS }],
		[collect, "play", { seats: 4 }],
	]) {
		it(
			"CS.04 " +
				game.id +
				" keeps playing through four full passes and restores a live question",
			async () => {
				const play = startBoardGame(game, {
					...settings,
					cards: fiveQuestions,
					areas: ["one"],
					seed: 17,
				});
				const ids = [];
				const owners = () => Object.values(play.table.zones).flat();

				for (let turn = 0; turn < 20; turn++) {
					assert.equal(play.table.endReason, null);
					drawUntilPlayable(play);
					const selected = play.actions(action)[0];
					if (game !== collect)
						assert.ok(play.table.cardQuestions[selected.id]);
					play.act(action);
					ids.push(play.table.question.id);
					if (turn === 7) {
						const { table, events } = await play.restore();
						assert.deepEqual(events, []);
						assert.deepEqual(table?.covers, ["pause"]);
						assert.deepEqual(table?.question, play.table.question);
						assert.deepEqual(table?.zones.deck, play.table.zones.deck);
						assert.deepEqual(table?.zones, play.table.zones);
					}
					play.act("show");
					play.act("mark", { outcome: "wrong" });
					play.act("next");
					while (play.table.phase === "owing" && play.table.askedThisTurn)
						play.act("draw");
					assert.equal(
						new Set(owners()).size,
						Object.keys(play.table.cardPlaces).length,
					);
				}
				if (game === collect)
					for (let pass = 0; pass < 4; pass++) {
						assert.deepEqual(
							ids.slice(pass * 5, pass * 5 + 5).toSorted(),
							fiveQuestions.map((record) => record.id),
						);
					}
				else
					assert.ok(
						ids.every((id) => fiveQuestions.some((card) => card.id === id)),
					);

				assert.equal(play.table.completedTurns, 20);
				if (game === lastCardGame) {
					while (!play.table.rebuilds && !play.table.endReason) {
						drawUntilPlayable(play);
						if (play.table.endReason) break;
						play.act(action);
						play.act("show");
						play.act("mark", { outcome: "wrong" });
						play.act("next");
					}
					assert.ok(play.table.rebuilds > 0, "a due draw gathers the pile");
				}
			},
		);
	}

	for (const [game, action, settings] of [
		[ladder, "play", { count: 10, ruleChanges: UNBOUNDED_DECKS }],
		[collect, "play", { ruleChanges: UNBOUNDED_DECKS }],
	]) {
		it(
			"keeps a bounded " + game.id + " save after 1,000 misses with seed 17",
			async (t) => {
				const cards = Array.from({ length: 29 }, (_, index) =>
					card("cost-" + index, {
						band: ["low", "middle", "court", "ace"][index % 4],
						service: "billing-" + (index % 4),
						hasServiceIcon: true,
					}),
				);
				const position = startBoardGame(game, {
					...settings,
					seats: 4,
					cards,
					areas: ["one"],
					seed: 17,
				});
				for (let turn = 0; turn < 1000; turn++) {
					drawUntilPlayable(position);
					assert.ok(
						!position.table.endReason,
						"single save ended at turn " +
							position.table.completedTurns +
							" with " +
							position.table.endReason,
					);
					position.act(action);
					position.act("show");
					position.act("mark", { outcome: "wrong" });
					position.act("next");
				}
				const { table } = position;
				assert.equal(table.endReason, null);
				assert.equal(table.completedTurns, 1000);
				assert.deepEqual(
					Object.values(table.answerCounts).map((row) => row.missedAnswers),
					[250, 250, 250, 250],
				);
				assert.ok(
					table.ledger.attempts.length <= 58,
					"retained attempts: " + table.ledger.attempts.length,
				);
				assert.ok(
					table.results.length <= 58,
					"retained results: " + table.results.length,
				);
				const bytes = Buffer.byteLength(JSON.stringify(table));
				assert.ok(bytes < 65536, "checkpoint exceeds 64 KiB");
				t.diagnostic(
					bytes +
						" bytes, " +
						table.ledger.attempts.length +
						" attempts, " +
						table.results.length +
						" results, " +
						Object.keys(table.cardPlaces).length +
						" physical cards",
				);
				drawUntilPlayable(position);
				position.act(action);
				const { table: restored } = await position.restore();
				assert.deepEqual(restored?.covers, ["pause"]);
				assert.deepEqual(restored.question, position.table.question);
				assert.deepEqual(restored.answerCounts, table.answerCounts);
				const invalid = structuredClone(position.table);
				invalid.earlierAnswers[invalid.turnSeat].missedAnswers++;
				assert.equal((await position.restore(invalid)).table, null);
				const resumed = position.engine.step(restored, {
					type: "resume",
					tableId: restored.tableId,
					revision: restored.revision,
					now: 1,
				}).table;
				assert.deepEqual(
					position.engine.legalActions(resumed),
					position.engine.legalActions(position.table),
				);
			},
		);
	}

	it("a Ladder game saved right after a draw restores the same seat and its bound card", async () => {
		// One question a band leaves drawn cards with none to ask, so this deal's draw passes the turn.
		const position = startBoardGame(ladder, {
			seats: 2,
			count: 15,
			cards: makeQuestions({ areas: ["one", "two"], perBand: 1 }),
			areas: ["one", "two"],
			seed: 85,
		});
		for (let step = 0; step < 2000 && !position.table.endReason; step++) {
			if (position.actions("draw").length) {
				position.act("draw");
				if (position.actions("play").length) {
					const { table } = await position.restore();
					assert.ok(table, "the saved draw must restore");
					assert.deepEqual(table.cardQuestions, position.table.cardQuestions);
					assert.equal(table.turnSeat, position.table.turnSeat);
					return;
				}
				continue;
			}
			position.answer("wrong");
			position.act("next");
		}
		assert.fail("no draw produced a playable card");
	});

	it("the end report totals earlier and recent misses by their answering seats", () => {
		const position = startBoardGame(ladder, {
			seats: 2,
			count: 5,
			cards: [fiveQuestions[0]],
			areas: ["one"],
			seed: 17,
			ruleChanges: {
				numberWeight: 1,
				courtWeight: 1,
				aceWeight: 1,
				...UNBOUNDED_DECKS,
			},
		});
		const { starter } = position.table;
		for (let turn = 0; turn < 30; turn++) {
			drawUntilPlayable(position);
			position.answer("wrong");
			position.act("next");
		}
		for (let turn = 0; position.table.endReason === null && turn < 10; turn++) {
			drawUntilPlayable(position);
			position.answer(position.table.turnSeat === starter ? "right" : "wrong");
			position.act("next");
		}
		assert.equal(position.table.endReason, "top");
		assert.deepEqual(
			position.table.report.places.map(({ missedAnswers }) => missedAnswers),
			[15, 20],
		);
		const misses = position.table.report.misses;
		assert.equal(misses.length, 2);
		assert.equal(
			misses.reduce((total, miss) => total + miss.count, 0),
			35,
		);
	});

	for (const favourKings of [false, true]) {
		const policy = favourKings ? "right kings and other misses" : "only misses";
		it(
			"Last card keeps a bounded valid checkpoint through the decks’ end with " +
				policy,
			async (t) => {
				const cards = Array.from({ length: 29 }, (_, index) =>
					card("cost-" + index, {
						band: favourKings
							? "court"
							: ["low", "middle", "court", "ace"][index % 4],
						service: "billing-" + (index % 4),
						hasServiceIcon: true,
					}),
				);
				const play = startBoardGame(lastCardGame, {
					seats: 4,
					cards,
					areas: ["one"],
					seed: 17,
					...(favourKings && { random: () => () => 0.8 }),
					ruleChanges: UNBOUNDED_DECKS,
				});
				const packSize = 52 + play.table.rules.game.jokerCount;
				const counts = Object.fromEntries(
					play.table.seats.map(({ id }) => [
						id,
						{ rightAnswers: 0, missedAnswers: 0 },
					]),
				);
				let peakBytes = 0,
					steps = 0,
					checkpoint;
				while (!play.table.endReason && steps++ < 10000) {
					const { table } = play;
					checkpoint = table;
					assert.ok(
						play.engine.validate(table),
						policy + " revision " + table.revision,
					);
					const owned = Object.values(table.zones).flat();
					assert.equal(owned.length, packSize);
					assert.equal(new Set(owned).size, packSize);
					const bytes = Buffer.byteLength(JSON.stringify(table));
					peakBytes = Math.max(peakBytes, bytes);
					assert.ok(bytes < 65536, "checkpoint exceeds 64 KiB");
					assert.ok(table.ledger.attempts.length <= 2 * cards.length);
					assert.ok(table.results.length <= 2 * cards.length);
					if (play.actions("draw").length) play.act("draw");
					else if (table.phase === "choose") {
						const options = play.actions("play");
						const king = options.find(
							({ id }) => table.cardPlaces[id].kind === "king",
						);
						play.act("play", { id: ((favourKings && king) || options[0]).id });
					} else if (table.phase === "question") play.act("show");
					else if (table.phase === "shown") {
						const right =
							favourKings &&
							table.cardPlaces[table.question.placeId].kind === "king";
						counts[table.turnSeat][right ? "rightAnswers" : "missedAnswers"]++;
						play.act("mark", { outcome: right ? "right" : "wrong" });
					} else play.act("next");
				}
				assert.equal(play.table.endReason, "decks-spent");
				assert.ok(play.table.rebuilds > 0);
				assert.ok(
					play.table.ledger.discarded > 0,
					"the checkpoint spans multiple passes",
				);
				assert.deepEqual(play.table.answerCounts, counts);
				if (favourKings)
					assert.ok(Object.values(counts).some((row) => row.rightAnswers > 0));
				const { table: restored } = await play.restore(checkpoint);
				assert.deepEqual(restored?.covers, ["pause"]);
				assert.deepEqual(restored.zones, checkpoint.zones);
				assert.deepEqual(restored.question, checkpoint.question);
				assert.deepEqual(restored.answerCounts, checkpoint.answerCounts);
				const invalid = structuredClone(checkpoint);
				invalid.earlierAnswers[invalid.turnSeat].missedAnswers++;
				assert.equal((await play.restore(invalid)).table, null);
				const resumed = play.engine.step(restored, {
					type: "resume",
					tableId: restored.tableId,
					revision: restored.revision,
					now: 1,
				}).table;
				assert.deepEqual(
					play.engine.legalActions(resumed),
					play.engine.legalActions(checkpoint),
				);
				t.diagnostic(
					steps +
						" live checkpoints, " +
						play.table.completedTurns +
						" turns, peak " +
						peakBytes +
						" bytes",
				);
			},
		);
	}

	it("CS.05 board two enables all three fresh slots before any repeat", () => {
		const cards = Array.from({ length: 23 }, (_, index) =>
			card(String(index), { band: index === 0 ? "ace" : "low" }),
		);
		const position = startBoardGame(flash, { seats: 4, cards, areas: ["one"] });
		for (let turn = 0; turn < 20; turn++) {
			position.answer("wrong");
			position.act("next");
		}
		const fresh = ["flash-1-0", "flash-1-1", "flash-1-2"];
		const repeat = "flash-1-3";
		const available = () => position.actions("choose").map(({ id }) => id);
		assert.deepEqual(available(), fresh);
		const before = structuredClone(position.table);
		const rejected = position.engine.step(position.table, {
			type: "choose",
			id: repeat,
			seat: before.turnSeat,
			tableId: before.tableId,
			revision: before.revision,
			now: 1,
		});
		assert.deepEqual(rejected, { table: before, events: [] });
		assert.deepEqual(position.table, before);
		for (const index of [2, 0, 1]) {
			position.answer("wrong", { id: fresh[index] });
			position.act("next");
		}
		assert.deepEqual(
			available(),
			Array.from({ length: 17 }, (_, index) => "flash-1-" + (index + 3)),
		);
		position.act("choose", { id: repeat });
		assert.equal(position.table.question.slotId, repeat);
	});

	it("CS.05 four seats clear two boards of twenty, saving and restoring on the second", async () => {
		const cards = Array.from({ length: 23 }, (_, index) =>
			card(String(index), { band: index === 0 ? "ace" : "low" }),
		);
		const play = startBoardGame(flash, { seats: 4, cards, areas: ["one"] });
		const seen = new Set();
		for (let turn = 0; turn < 40; turn++) {
			assert.equal(play.table.endReason, null, "turn " + turn);
			assert.equal(play.table.zones.laid.length, 20);
			play.answer(turn % 2 ? "right" : "wrong");
			const id = play.table.question.id;
			if (turn < 23)
				assert.ok(
					!seen.has(id),
					"question returned before the fresh pool cleared",
				);
			seen.add(id);
			if (turn === 23) {
				const restored = await play.restore();
				assert.deepEqual(restored.table?.question, play.table.question);
				assert.deepEqual(restored.table?.zones, play.table.zones);
			}
			play.act("next");
		}
		assert.equal(seen.size, 23);
		assert.equal(play.table.endReason, "board-empty");
		assert.equal(play.table.completedTurns, 40);
	});
});

for (const rule of [lastCardGame, ladder]) {
	it(
		rule.id +
			" binds an ace to court, middle and low across areas as each band runs out",
		() => {
			const cards = ["court", "middle", "low"].map((band, i) =>
				card(band, { band, area: i ? "one" : "two" }),
			);
			const { table } = startBoardGame(rule, {
				areas: ["one", "two"],
				count: 5,
				cards,
			});
			table.ledger = admitQuestions(cards);
			table.cardQuestions = {};
			const aces = Object.values(table.cardPlaces).filter(
				(face) => face.kind === "ace",
			);
			for (const [index, question] of cards.entries()) {
				bindQuestion(table, aces[index].id, () => 0);
				assert.equal(table.cardQuestions[aces[index].id], question.id);
			}
		},
	);
}
