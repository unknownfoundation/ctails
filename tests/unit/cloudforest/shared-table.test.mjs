// Cloud Forest cases for clocks, prompts, saves and profiles.
import { initializePageInputs } from "../../../src/cloudforest/pages/page-inputs.mjs";
import { tableSceneFor } from "./scene-fixture.mjs";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { tableClock } from "../../../src/cloudforest/pages/figures.mjs";
import {
	chooseOwlPrompt as constellateOwl,
	findOwlPromptKey as tableOwlKey,
} from "../../../src/cloudforest/features/table/managers/owl.mjs";
import { savedGame } from "../../../src/cloudforest/adapters/checkpoint-store.mjs";
import { CURRENT_GAME_KEY } from "../../../src/cloudforest/adapters/checkpoint-keys.mjs";
import { readForest } from "../../../src/cloudforest/pages/content.mjs";
import { flashGame as flash } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import { collectGame as collect } from "../../../src/cloudforest/engine/games/game-collect.mjs";
import { ladderGame as ladder } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import { makeDeck, startBoardGame } from "./board-game-position.mjs";
import { storeFixture } from "./fixtures.mjs";
import {
	cards as collectCards,
	lastCardCards,
	game as startSheetGame,
} from "./sheet-table.mjs";

initializePageInputs();

const read = (table) =>
	table.seats.map(({ id }) => [id, table.answerCounts?.[id]]);
const start = (game = flash) =>
	startBoardGame(game, {
		count: game === flash ? 20 : game === collect ? 10 : 5,
		seats: 2,
		cards: game === collect ? collectCards : makeDeck(160),
	});
const clockAction = (engine, table, type, now, fields = {}) =>
	engine.step(table, {
		type,
		now,
		tableId: table.tableId,
		revision: table.revision,
		...fields,
	}).table;
const visit = (raw, validate) =>
	savedGame({ store: raw, exclusive: (operation) => operation(), validate });

describe("Shared live table", () => {
	it("F06 gives an unopened Flash board its own owl message", () => {
		const actions = [{ type: "choose", id: "first", seat: "seat-0" }];
		assert.equal(
			tableOwlKey({ game: "flash", question: null }, actions),
			"flashChoose",
		);
		assert.equal(
			tableOwlKey({ game: "ladder", question: null }, actions),
			"choose",
		);
	});
	it("F06 distinguishes the available source, remove and continue actions", () => {
		for (const [game, move, message] of [
			["collect", "play", "source"],
			["last-card", "remove", "remove"],
			["last-card", "shed", "remove"],
			["last-card", "nameSuit", "suit"],
			["ladder", "draw", "draw"],
			["ladder", "next", "continue"],
		])
			assert.equal(
				tableOwlKey({ game, question: null }, [{ type: move }]),
				message,
			);
	});
	it("F06 names a Flash question, a revealed answer and each accepted verdict", () => {
		const question = { mode: "aloud", revealed: false, judged: false };
		assert.equal(
			tableOwlKey({ game: "flash", question }, []),
			"question.aloud",
		);
		assert.equal(
			tableOwlKey(
				{ game: "flash", question: { ...question, revealed: true } },
				[],
			),
			"shown",
		);
		for (const [outcome, message] of [
			["right", "right"],
			["wrong", "wrong"],
			["late", "late"],
			["missed", "wrong"],
		]) {
			assert.equal(
				tableOwlKey(
					{
						game: "flash",
						question: { ...question, revealed: true, judged: true },
						results: [{ outcome }],
					},
					[],
				),
				"verdict." + message,
			);
		}
	});
	it("F06 repeats the only owl line and avoids the last line when two are available", () => {
		const key = "flashChoose";
		const previous = { key: "shown", last: { [key]: 0 } };
		const entry = { key, fields: { seat: "seat-0" }, random: () => 0 };
		assert.equal(
			constellateOwl(previous, { ...entry, variants: { [key]: ["Only line"] } })
				.index,
			0,
		);
		assert.equal(
			constellateOwl(previous, {
				...entry,
				variants: { [key]: ["First line", "Second line"] },
			}).index,
			1,
		);
	});
	it("1.11 both clocks hold during a cover and active elapsed time leaves actions alone", () => {
		const position = start();
		position.act("choose");
		const { engine, table } = position;
		const prior = engine.legalActions(table);
		const active = clockAction(
			engine,
			table,
			"clock",
			table.runningSince + 1200,
		);
		assert.equal(active.activeMs, table.activeMs + 1200);
		assert.deepEqual(engine.legalActions(active), prior);
		const covered = clockAction(engine, active, "pause", active.runningSince);
		const resumed = clockAction(engine, covered, "resume", 8000000);
		assert.deepEqual(resumed.seatTimes, covered.seatTimes);
		assert.equal(
			Object.values(resumed.seatTimes).reduce((sum, time) => sum + time, 0),
			resumed.activeMs,
		);
		assert.equal(resumed.answerLeftMs, active.answerLeftMs);
		assert.deepEqual(engine.legalActions(resumed), prior);
	});
	it("1.12 renders the minute-to-hour boundary and accumulates separate turns", () => {
		assert.deepEqual([3599000, 3600000, 3661000].map(tableClock), [
			"59:59",
			"1:00:00",
			"1:01:01",
		]);
		const position = start();
		for (let turn = 0; turn < 3; turn++) {
			position.answer();
			position.act("next", {}, 1500);
		}
		const { table } = position;
		assert.ok(Object.values(table.seatTimes).every((time) => time > 0));
		assert.equal(
			Object.values(table.seatTimes).reduce((sum, time) => sum + time, 0),
			table.activeMs,
		);
	});
	it("1.13 a prompt persists within a phase and rotates on return to that phase", () => {
		const variants = {
			"question.say": [
				"{name}, say it.",
				"{name}, out loud.",
				"{name}, say your answer.",
			],
		};
		const first = constellateOwl(null, {
			key: "question.say",
			fields: { name: "Ada" },
			variants,
			random: () => 0,
		});
		const repeated = constellateOwl(first, {
			key: "question.say",
			fields: { name: "Ada" },
			variants,
			random: () => 0,
		});
		const returned = constellateOwl(
			{ ...first, key: "cover.pause" },
			{
				key: "question.say",
				fields: { name: "Ada" },
				variants,
				random: () => 0,
			},
		);
		assert.equal(repeated, first);
		assert.notEqual(returned.index, first.index);
		assert.match(
			variants[returned.key][returned.index].replace(
				"{name}",
				returned.fields.name,
			),
			/Ada.*(loud|say)/,
		);
	});
	it("1.14 Start and restore reject a repeated occupied portrait", () => {
		const position = start();
		const { table, engine } = position;
		const seats = structuredClone(table.seats);
		seats[1].animals = [...seats[0].animals];
		const request = {
			game: table.game,
			seats,
			areas: table.areas,
			way: table.way,
			length: table.length,
			answerSeconds: table.answerMs / 1000,
		};
		assert.equal(
			engine.start(request, { seed: 8, tableId: "duplicate", now: 0 }).table,
			null,
		);
		assert.equal(engine.validate({ ...table, seats }), false);
	});
	it("1.15 suggestions stay within the configured count, word and character limits", () => {
		const { names, nameLimit } = readForest();
		assert.equal(nameLimit, 14);
		assert.ok(names.length >= 20 && names.length <= 30);
		assert.equal(new Set(names).size, names.length);
		for (const name of names) {
			assert.ok(
				name.trim() === name &&
					[...name].length <= nameLimit &&
					name.split(/\s+/).length <= 2,
				name,
			);
		}
	});
	it("1.17 and 7.07 restores the covered question and continues at the same active time", () => {
		const position = start();
		position.act("choose");
		const { table, engine } = position;
		const covered = clockAction(
			engine,
			table,
			"pause",
			table.runningSince + 900,
		);
		const raw = storeFixture(),
			keeper = visit(raw, engine.validate);
		keeper.commit(null, { table: covered, events: [] });
		const restored = keeper.restore().table;
		const resumed = clockAction(engine, restored, "resume", 5000000);
		const direct = clockAction(
			engine,
			table,
			"clock",
			table.runningSince + 900,
		);
		for (const key of [
			"question",
			"answerCounts",
			"seatTimes",
			"activeMs",
			"answerLeftMs",
			"draws",
		]) {
			assert.deepEqual(resumed[key], direct[key], key);
		}
		assert.ok(tableSceneFor(restored).owlCover.key);
		assert.deepEqual(tableSceneFor(resumed).owl, tableSceneFor(direct).owl);
		assert.deepEqual(engine.legalActions(resumed), engine.legalActions(direct));
		const shown = clockAction(engine, resumed, "show", 5000020, {
			seat: table.turnSeat,
			id: table.question.id,
		});
		const directShown = clockAction(
			engine,
			direct,
			"show",
			direct.runningSince + 20,
			{ seat: table.turnSeat, id: table.question.id },
		);
		assert.deepEqual(shown.question, directShown.question);
		assert.deepEqual(shown.seatTimes, directShown.seatTimes);
	});
	it("1.18 a pointer failure leaves the old snapshot durable and stale revision cannot replace it", () => {
		const raw = storeFixture(),
			first = visit(raw, () => true);
		const { table } = start(ladder);
		const original = { ...table, game: "last-card" };
		first.commit(null, { table: original, events: [] });
		const write = raw.setItem.bind(raw);
		let pointerWrites = 0;
		raw.setItem = (key, value) => {
			if (key === CURRENT_GAME_KEY) {
				pointerWrites++;
				throw Error("interrupted pointer write");
			}
			write(key, value);
		};
		first.commit(original, {
			table: { ...table, game: "ladder", tableId: "other" },
			events: [],
		});
		assert.equal(pointerWrites, 1);
		const reopened = visit(raw, () => true);
		assert.equal(reopened.restore().table.tableId, original.tableId);
		const newer = { ...original, revision: original.revision + 1 };
		reopened.commit(original, { table: newer, events: [] });
		const stale = visit(raw, () => true).commit(original, {
			table: { ...newer, seed: 99 },
			events: [],
		});
		assert.equal(stale.events[0].type, "newerTableFound");
		assert.deepEqual(stale.table.covers, ["pause"]);
		const otherGame = { ...newer, game: "ladder" };
		const wrongGame = visit(raw, () => true).commit(otherGame, {
			table: { ...otherGame, revision: otherGame.revision + 1 },
			events: [],
		});
		assert.equal(wrongGame.events[0]?.type, "newerTableFound");
		assert.equal(reopened.restore().table.seed, original.seed);
	});
	it("1.19 each game records verdicts by answering seat before Continue and refuses false counts", () => {
		const last = startSheetGame(
			"last-card",
			2,
			6,
			lastCardCards.map((row) => ({ ...row, rank: "J" })),
		);
		for (const position of [
			{
				engine: last.engine,
				get table() {
					return last.table;
				},
				play: () => last.playCard(),
				answer: () => last.answer("right"),
				next: () => last.choose("next"),
			},
			...[ladder, collect, flash].map((game) => {
				const position = start(game);
				return {
					engine: position.engine,
					get table() {
						return position.table;
					},
					play: () => position.act(game === flash ? "choose" : "play"),
					answer: () => {
						position.act("show");
						position.act("mark", { outcome: "right" });
					},
					next: () => position.act("next"),
				};
			}),
		]) {
			position.play();
			const seat = position.table.question.seats[0];
			position.answer();
			const { table, engine } = position;
			assert.deepEqual(
				read(table),
				table.seats.map(({ id }) => [
					id,
					{ rightAnswers: Number(id === seat), missedAnswers: 0 },
				]),
				table.game,
			);
			const falseCount = structuredClone(table);
			falseCount.answerCounts[seat].rightAnswers++;
			assert.equal(engine.validate(falseCount), false, table.game);
			assert.equal(
				clockAction(engine, table, "mark", table.runningSince, {
					id: table.question.id,
					seat,
					outcome: "right",
				}),
				table,
			);
		}
	});
	it("1.20 owl variants use their own stream and describe the same legal action", () => {
		const { table, engine } = start();
		const rearranged = structuredClone(table);
		for (let i = 0; i < 5; i++) tableSceneFor(rearranged);
		const play = engine
			.legalActions(table)
			.find((action) => action.type === "choose");
		const advance = (t) =>
			engine.step(t, {
				...play,
				revision: t.revision,
				tableId: t.tableId,
				now: t.runningSince,
			}).table;
		const first = advance(table),
			second = advance(rearranged);
		assert.deepEqual(first.question, second.question);
		assert.equal(first.draws, second.draws);
		assert.deepEqual(tableSceneFor(first).owl, tableSceneFor(second).owl);
	});
});
