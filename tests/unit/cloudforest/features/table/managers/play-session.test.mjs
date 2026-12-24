// Play and reload a table through the page's session.
import { startPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import { buildTableEngine as tableEngine } from "../../../../../../src/cloudforest/features/table/engine/table.mjs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildPlaySession } from "../../../../../../src/cloudforest/features/table/managers/play-session.mjs";
import {
	forest,
	ruleBook,
} from "../../../../../../src/cloudforest/build/content/page-data.mjs";
import { buildAreaCardRecords } from "../../../../../../src/cloudforest/build/content/game-data.mjs";
import { buildAnswerHistory } from "../../../../../../src/cloudforest/adapters/answer-history.mjs";
import {
	buildCheckpointStore,
	makeSeats,
	storeFixture,
} from "../../../../../support/cloudforest/fixtures.mjs";
import { buildTableSettings } from "../../../../../../src/cloudforest/adapters/table-settings.mjs";
import { ladderGame as ladder } from "../../../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { flashGame as flash } from "../../../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { lastCardGame } from "../../../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { buildSeededRandom } from "../../../../../../src/shared/adapters/build-seeded-random.mjs";
import { makeDeck } from "../../../../../support/cloudforest/board-game-position.mjs";
import {
	ANSWER_MS as FLASH_ANSWER_MS,
	BOARD_SIZE,
	START_MS,
	availableAction,
	makeCards,
	makeKeeper,
	makeTable,
} from "../../../../../support/cloudforest/flash-table-fixture.mjs";
startPageInputs();
describe("Forest play session", () => {
	for (const [game, way] of [
		[lastCardGame, "pick"],
		[lastCardGame, "aloud"],
		[ladder, "aloud"],
	]) {
		it(
			game.id +
				" plays from Start to places in " +
				way +
				" mode, including a reload",
			async () => {
				const cards = forest.parts.flatMap((part) =>
					buildAreaCardRecords(part.cards),
				);
				const areaOrder = forest.parts.map((part) => part.id);
				const rule = ruleBook.games[game.id];
				const engine = tableEngine({
					game,
					rule,
					cards,
					shared: ruleBook.shared,
					areaOrder,
					seeded: buildSeededRandom,
					fingerprint: forest.fingerprint,
				});
				const store = storeFixture();
				const history = buildAnswerHistory({
					store,
					areas: Object.fromEntries(
						forest.parts.map((p) => [p.id, p.cards.map((c) => c.id)]),
					),
				});
				const keeper = buildCheckpointStore({
					store,
					exclusive: (f) => f(),
					isCheckpointValid: engine.isCheckpointValid,
				});
				let instant = 0;
				const events = [];
				const open = () =>
					buildPlaySession({
						engine,
						keeper,
						answerHistory: history,
						preferences: buildTableSettings({ store }),
						areaOf: (id) => cards.find((card) => card.id === id).area,
						now: () => instant,
						opening: () => ({ seed: 7, tableId: "table" }),
						paint: (t, batch) => {
							events.push(...batch);
							if (t) page.applyQuestionShown(t);
						},
					});
				let page = open();
				const seats = ["fox", "owl"].map((animal, i) => ({
					id: String(i + 1),
					slots: [i],
					animals: [animal],
				}));
				await page.start({
					game: game.id,
					way,
					seats,
					areas: game === lastCardGame ? ["storage"] : areaOrder,
					captionShown: rule.captionShown,
					height: rule.heights?.[0],
					answerSeconds: ruleBook.shared.timer.chosen,
				});
				let restored = false;
				for (let move = 0; move < 1000 && !page.table?.report; move++) {
					const { question, phase } = page.table;
					const actions = page.actions();
					const find = (type) => actions.find((action) => action.type === type);
					if (question && !restored) {
						if (find("pick")) await page.applyPlayAction(find("pick"));
						instant += 17000;
						await page.applyPlayAction({ type: "hide" });
						assert.deepEqual(page.table.covers, ["away"]);
						assert.equal(page.table.answerLeftMs, page.table.answerMs - 17000);
						instant += 3600000;
						await page.applyPlayAction({ type: "visible" });
						assert.deepEqual(page.table.covers, ["pause"]);
						const before = structuredClone(page.table);
						assert.equal(before.activeMs, 17000);
						page = open();
						await page.loadPlayCheckpoint();
						assert.deepEqual(page.table.question, before.question);
						assert.deepEqual(page.table.zones, before.zones);
						assert.equal(page.table.answerLeftMs, before.answerLeftMs);
						assert.equal(page.table.draws, before.draws);
						assert.deepEqual(page.table.covers, ["pause"]);
						await page.applyPlayAction({ type: "resume" });
						instant += page.table.answerLeftMs - 30000;
						await page.applyPlayAction({ type: "clock" });
						assert.equal(page.table.answerLeftMs, 30000);
						assert.deepEqual(page.table.signalsSent, [30]);
						assert.equal(
							page.actions().some((a) => a.type === "extend"),
							false,
						);
						restored = true;
						continue;
					}
					const record =
						question && cards.find((card) => card.id === question.id);
					const correct = actions.find(
						(action) =>
							action.type === "pick" &&
							record?.right.includes(action.choice) &&
							!question.picks.includes(action.choice),
					);
					const markedRight = actions.find(
						(action) => action.type === "mark" && action.outcome === "right",
					);
					const hand = page.table.zones["hand:" + page.table.turnSeat];
					const priorities = [
						"queen",
						"number",
						"ace",
						"jack",
						"joker",
						"king",
					];
					const preferred = actions
						.filter((action) => action.type === "play")
						.toSorted(
							(first, second) =>
								priorities.indexOf(page.table.cardPlaces[first.id].kind) -
								priorities.indexOf(page.table.cardPlaces[second.id].kind),
						)[0];
					const suit = actions.find(
						(action) =>
							action.type === "nameSuit" &&
							hand.some((id) => page.table.cardPlaces[id].suit === action.suit),
					);
					// A seat must press the deck to find a play.
					const action =
						find("draw") ??
						find("choose") ??
						suit ??
						find("nameSuit") ??
						preferred ??
						find("show") ??
						markedRight ??
						find("confirm") ??
						correct ??
						find("next") ??
						find("remove");
					assert.ok(action, phase);
					await page.applyPlayAction(action);
				}
				assert.equal(restored, true);
				assert.equal(events.filter((e) => e.type === "ended").length, 1);
				assert.equal(page.table.report.places.length, seats.length);
				const reveals = events.filter((e) => e.type === "answerShown");
				assert.ok(reveals.length);
				if (game !== lastCardGame)
					assert.equal(new Set(reveals.map((e) => e.id)).size, reveals.length);
				for (const { area, id } of reveals)
					assert.equal(
						history.buildAnsweredIds(area).includes(id),
						page.table.results.some(
							(row) => row.id === id && row.outcome === "right",
						),
					);
				assert.equal((await keeper.loadPlayCheckpoint()).table, null);
			},
		);
	}
	it("FR.11 F030 a flight counts towards table time and answer time starts when the question appears", async () => {
		const cards = forest.parts.flatMap((part) =>
			buildAreaCardRecords(part.cards),
		);
		const game = lastCardGame,
			rule = ruleBook.games[game.id],
			shared = ruleBook.shared;
		const engine = tableEngine({
			game,
			rule,
			cards,
			shared,
			areaOrder: forest.parts.map((part) => part.id),
			seeded: buildSeededRandom,
			fingerprint: forest.fingerprint,
		});
		const keeper = buildCheckpointStore({
			store: storeFixture(),
			exclusive: (operation) => operation(),
		});
		let now = 0;
		const page = buildPlaySession({
			engine,
			keeper,
			now: () => now,
			opening: () => ({ seed: 7, tableId: "table" }),
			paint: (t, events) => {
				if (events.some((event) => event.type === "played")) now += 900;
				page.applyQuestionShown(t);
			},
		});
		const seats = ["fox", "owl"].map((animal, index) => ({
			id: String(index + 1),
			slots: [index],
			animals: [animal],
		}));
		await page.start({
			game: game.id,
			way: "pick",
			seats,
			areas: ["storage"],
			answerSeconds: 120,
		});
		const play = page.actions().find((action) => action.type === "play");
		assert.ok(play);
		now = 1000;
		await page.applyPlayAction(play);
		now = 2400;
		await page.applyPlayAction({ type: "pause" });
		assert.equal(page.table.activeMs, 2400);
		assert.equal(page.table.answerLeftMs, 119500);
		now = 7200;
		await page.applyPlayAction({ type: "resume" });
		now = 7201;
		await page.applyPlayAction({ type: "clock" });
		assert.equal(page.table.answerLeftMs, 119499);
	});
	function flashSession({
		paint = () => {},
		history,
		preferences,
		game = flash,
	} = {}) {
		const cards = makeDeck(40).map((card, index) => ({
			...card,
			area: index < 20 ? "one" : "two",
		}));
		const engine = tableEngine({
			game,
			rule: ruleBook.games.flash,
			cards,
			shared: ruleBook.shared,
			areaOrder: ["one", "two"],
			seeded: buildSeededRandom,
			fingerprint: "flash-session",
		});
		const store = storeFixture();
		const keeper = buildCheckpointStore({
			store,
			exclusive: (operation) => operation(),
			isCheckpointValid: engine.isCheckpointValid,
		});
		const draft = {
			game: "flash",
			seats: makeSeats(2),
			way: "aloud",
			answerSeconds: 120,
		};
		let instant = 0;
		const page = buildPlaySession({
			engine,
			keeper,
			preferences,
			answerHistory: history,
			areaOf: (id) => cards.find((card) => card.id === id).area,
			now: () => instant,
			opening: () => ({ seed: 7, tableId: "flash-table" }),
			paint,
		});
		return {
			page,
			store,
			draft,
			setTime: (at) => {
				instant = at;
			},
		};
	}

	const chooseFlashCard = (page) =>
		page.applyPlayAction(
			page.actions().find((action) => action.type === "choose"),
		);

	it("holds every answer tick until the question landing receipt", async () => {
		const { page, draft, setTime } = flashSession();
		await page.start(draft);
		await chooseFlashCard(page);
		const revision = page.table.revision;
		setTime(900);
		await page.applyPlayAction({ type: "clock" });
		assert.equal(page.table.answerDeadline, undefined);
		assert.equal(page.table.answerLeftMs, 120000);
		assert.equal(page.table.revision, revision);
		setTime(1000);
		page.applyQuestionShown(page.table);
		setTime(1200);
		await page.applyPlayAction({ type: "clock" });
		assert.equal(page.table.answerLeftMs, 119800);
	});

	it("a landing behind Pause cannot start the resumed answer clock", async () => {
		const { page, draft, setTime } = flashSession();
		await page.start(draft);
		await chooseFlashCard(page);
		await page.applyPlayAction({ type: "pause" });
		setTime(1000);
		page.applyQuestionShown(page.table);
		setTime(5000);
		await page.applyPlayAction({ type: "resume" });
		setTime(5500);
		page.applyQuestionShown(page.table);
		setTime(5600);
		await page.applyPlayAction({ type: "clock" });
		assert.equal(page.table.answerLeftMs, 119900);
		assert.equal(page.table.answerDeadline, 125500);
	});
	it("starts a Flash answer clock when the question is shown", async () => {
		let slowPaint;
		const { page, draft, setTime } = flashSession({
			paint: (_, events) => {
				if (events.some((event) => event.type === "questionOpened"))
					slowPaint();
			},
		});
		slowPaint = () => {
			setTime(1900);
			page.applyQuestionShown(page.table);
		};
		await page.start(draft);
		setTime(1000);
		await chooseFlashCard(page);
		setTime(2400);
		await page.applyPlayAction({ type: "clock" });
		assert.equal(page.table.answerLeftMs, 119500);
	});

	it("does not charge a later answer to an unrelated flight while paint queues the pick", async () => {
		const gameWithFlight = {
			...flash,
			listLegalActions: (table, access) => [
				...flash.listLegalActions(table, access),
				{ type: "flight" },
			],
			applyTableAction: (table, action, play) =>
				action.type === "flight"
					? play.applyEvent("played")
					: flash.applyTableAction(table, action, play),
		};
		const painting = Promise.withResolvers();
		const landed = Promise.withResolvers();
		const { page, draft, setTime } = flashSession({
			game: gameWithFlight,
			paint: (_, events) => {
				if (events.some((event) => event.type === "questionOpened"))
					page.applyQuestionShown(page.table);
				if (!events.some((event) => event.type === "played")) return;
				painting.resolve();
				return landed.promise;
			},
		});
		await page.start(draft);
		const flight = page.applyPlayAction({ type: "flight" });
		await Promise.race([
			painting.promise,
			flight.then(() => assert.fail("The flight finished without paint")),
		]);
		setTime(1000);
		const pick = page.applyPlayAction(
			page.actions().find((action) => action.type === "choose"),
		);
		setTime(1900);
		landed.resolve();
		await Promise.all([flight, pick]);
		setTime(2400);
		await page.applyPlayAction({ type: "clock" });
		assert.equal(page.table.answerLeftMs, 119500);
	});

	it("reports a paint failure and services the next action on the same table", async () => {
		const { page, draft } = flashSession({
			paint: (_, events) => {
				if (events.some((event) => event.type === "questionOpened"))
					throw new Error("Paint refused the question");
			},
		});
		await page.start(draft);
		await assert.rejects(
			page.applyPlayAction(
				page.actions().find((action) => action.type === "choose"),
			),
			/Paint refused the question/,
		);
		await page.applyPlayAction({ type: "pause" });
		assert.deepEqual(page.table.covers, ["pause"]);
	});

	it("reads histories for the explicitly selected areas and all areas when omitted", async () => {
		const read = [];
		const { page, draft } = flashSession({
			history: {
				histories: (ids) => {
					read.push([...ids]);
					return {};
				},
			},
		});
		await assert.doesNotReject(page.start({ ...draft, areas: ["two"] }));
		await assert.doesNotReject(page.start(draft));
		assert.deepEqual(read, [["two"], ["one", "two"]]);
	});

	it("keeps settings through a verdict and clears them when leaving the game or opening Home", async () => {
		const resets = [],
			answers = [];
		const { page, draft, store } = flashSession({
			preferences: {
				save: () => {},
				clearTableSettings: (id) => resets.push(id),
			},
			history: {
				histories: () => ({}),
				saveAnsweredId: (area, id) => answers.push({ area, id }),
			},
		});
		await page.start(draft);
		await chooseFlashCard(page);
		await page.applyPlayAction(
			page.actions().find((action) => action.type === "show"),
		);
		await page.applyPlayAction(
			page
				.actions()
				.find((action) => action.type === "mark" && action.outcome === "right"),
		);
		assert.deepEqual(resets, []);
		assert.equal(answers.length, 1);
		const pointer = store.getItem("cloudforest.current-table-key");
		await page.applyPlayAction({ type: "pause" });
		assert.equal(store.getItem("cloudforest.current-table-key"), pointer);
		assert.deepEqual(JSON.parse(store.getItem(pointer)).covers, ["pause"]);
		assert.deepEqual(resets, []);
		const [ended, repeated] = await Promise.all([
			page.applyPlayAction({ type: "abandon" }),
			page.applyPlayAction({ type: "abandon" }),
		]);
		assert.deepEqual(ended?.events, [{ type: "abandoned" }]);
		assert.equal(repeated, undefined);
		assert.equal(store.getItem("cloudforest.current-table-key"), null);
		assert.equal(store.getItem(pointer), null);
		assert.equal(answers.length, 1);
		assert.deepEqual(resets, ["flash-table"]);
		await page.start(draft);
		assert.deepEqual(await page.clearPlaySession(), {
			table: null,
			events: [],
		});
		assert.deepEqual(resets, ["flash-table", "flash-table"]);
		assert.equal(store.getItem("cloudforest.current-table-key"), null);
	});

	it("opens an empty saved head without a question or inherited answer timer", async () => {
		const { page } = flashSession();
		await assert.doesNotReject(async () =>
			assert.deepEqual(await page.loadPlayCheckpoint(), {
				table: null,
				events: [],
			}),
		);
	});

	async function openSession() {
		const game = ladder,
			cards = forest.cards,
			areaOrder = forest.parts.map((part) => part.id);
		const rule = ruleBook.games[game.id],
			shared = ruleBook.shared;
		const engine = tableEngine({
			game,
			rule,
			cards,
			shared,
			areaOrder,
			seeded: buildSeededRandom,
			fingerprint: forest.fingerprint,
		});
		const store = storeFixture();
		let instant = 0,
			identity = 0;
		const open = (paint = () => {}) => {
			const keeper = buildCheckpointStore({
				store,
				exclusive: (operation) => operation(),
				isCheckpointValid: engine.isCheckpointValid,
			});
			return buildPlaySession({
				engine,
				keeper,
				now: () => instant,
				opening: () => ({ seed: 7, tableId: "table-" + ++identity }),
				paint,
			});
		};
		const page = open();
		const draft = {
			game: game.id,
			way: "pick",
			seats: [{ id: "1", slots: [0], animals: ["fox"] }],
			areas: areaOrder,
			height: rule.heights[0],
			answerSeconds: shared.timer.chosen,
		};
		await page.start(draft);
		return {
			page,
			open,
			draft,
			at: (time) => {
				instant = time;
			},
		};
	}

	it("AF.04 a queued clock checkpoint cannot discard a hide on the same table", async () => {
		const { page, open, at } = await openSession();
		const revision = page.table.revision;
		at(5000);
		const checkpoint = page.applyPlayAction({ type: "clock" });
		at(5001);
		const hide = page.applyVisibility(true);
		await Promise.all([checkpoint, hide]);
		assert.equal(page.table.revision, revision + 2);
		assert.deepEqual(page.table.covers, ["away"]);
		assert.equal(page.table.visible, false);
		assert.equal(page.table.runningSince, null);
		assert.equal(page.table.activeMs, 5001);
		at(3605001);
		const restored = open();
		await restored.loadPlayCheckpoint();
		assert.deepEqual(restored.table.covers, ["pause"]);
		assert.equal(restored.table.activeMs, 5001);
	});

	it("N089 a day away leaves the covered question paused at its saved time without repeating a verdict", async () => {
		const { page, open, at } = await openSession();
		const spentMs = 17000;
		const dayMs = 86400000;
		const choose = page.actions().find((action) => action.type === "play");
		assert.ok(choose, "the table offers a question");
		await page.applyPlayAction(choose);
		page.applyQuestionShown(page.table);
		at(spentMs);
		await page.applyPlayAction({ type: "pause" });
		assert.equal(page.table.answerLeftMs, 103000);
		assert.deepEqual(page.table.results, []);
		const question = structuredClone(page.table.question);
		at(spentMs + dayMs);
		const events = [];
		const restored = open((_, batch) => events.push(...batch));

		await restored.loadPlayCheckpoint();

		assert.deepEqual(restored.table?.covers, ["pause"]);
		assert.deepEqual(restored.table.question, question);
		assert.equal(restored.table.answerLeftMs, 103000);
		assert.equal(restored.table.runningSince, null);
		assert.deepEqual(restored.table.results, []);
		assert.deepEqual(events, []);
		await restored.applyPlayAction({ type: "resume" });
		const card = forest.cards.find((card) => card.id === question.id);
		assert.ok(card, "the saved question belongs to the current deck");
		for (const choice of card.right) {
			const pick = restored
				.actions()
				.find((action) => action.type === "pick" && action.choice === choice);
			assert.ok(pick, "the table offers the correct choice " + choice);
			await restored.applyPlayAction(pick);
		}
		const confirm = restored
			.actions()
			.find((action) => action.type === "confirm");
		assert.ok(confirm, "the chosen answer can be confirmed");
		const token = restored.table;
		await restored.applyPlayAction(confirm, token);
		await restored.applyPlayAction(confirm, token);
		assert.deepEqual(
			events
				.filter((event) => event.type === "verdict")
				.map((event) => event.id),
			[question.id],
		);
		assert.equal(restored.table.results.length, 1);
		assert.equal(restored.table.results[0].outcome, "right");

		const accepted = structuredClone(restored.table);
		const replayedEvents = [];
		at(spentMs + 2 * dayMs);
		const judged = open((_, batch) => replayedEvents.push(...batch));

		await judged.loadPlayCheckpoint();
		await judged.applyPlayAction(confirm, token);

		assert.deepEqual(judged.table?.covers, ["pause"]);
		assert.equal(judged.table.runningSince, null);
		assert.deepEqual(judged.table.question, accepted.question);
		assert.deepEqual(judged.table.results, accepted.results);
		assert.deepEqual(replayedEvents, []);
	});

	it("AF.04 a show queued after hide restores visibility and awaits explicit resume", async () => {
		const { page, at } = await openSession();
		await page.applyPlayAction({ type: "pause" });
		at(5001);
		const hide = page.applyVisibility(true);
		at(3605001);
		const visible = page.applyVisibility(false);
		await Promise.all([hide, visible]);
		assert.deepEqual(page.table.covers, ["pause"]);
		assert.equal(page.table.visible, true);
		assert.equal(page.table.runningSince, null);
		assert.equal(page.table.activeMs, 0);
	});

	it("AF.04 a visibility signal and a player move for a replaced table cannot act on its replacement", async () => {
		const { page, draft } = await openSession();
		const token = page.table;
		await Promise.all([
			page.start(draft),
			page.applyVisibility(true),
			page.applyPlayAction({ type: "pause" }, token),
		]);
		assert.notEqual(page.table.tableId, token.tableId);
		assert.deepEqual(page.table.covers, []);
	});

	it("AF.04 queued player input still requires the current revision", async () => {
		const { page, at } = await openSession();
		at(5000);
		await Promise.all([
			page.applyPlayAction({ type: "clock" }),
			page.applyPlayAction({ type: "pause" }),
		]);
		assert.deepEqual(page.table.covers, []);
		assert.equal(page.table.runningSince, 5000);
	});

	it("Show answer before expiry stops the timer while a clock save is queued", async () => {
		const cards = makeCards(Array(BOARD_SIZE).fill("low"));
		const { engine, draft, inputs } = makeTable({ cards, seed: 0 });
		const entered = Promise.withResolvers();
		const release = Promise.withResolvers();
		let holdNextCommit = false;
		const { keeper } = makeKeeper(new Map(), async (operation) => {
			if (holdNextCommit) {
				holdNextCommit = false;
				entered.resolve();
				await release.promise;
			}
			return operation();
		});
		let now = START_MS;
		const session = buildPlaySession({
			engine,
			keeper,
			now: () => now,
			opening: () => inputs,
			paint: () => {},
		});
		await session.start(draft);
		await session.applyPlayAction(
			availableAction(engine, session.table, "choose"),
		);
		session.applyQuestionShown(session.table);

		now = START_MS + 5_000;
		const token = session.table;
		holdNextCommit = true;
		const ticking = session.applyPlayAction(
			availableAction(engine, token, "clock"),
			token,
		);
		await entered.promise;
		const showing = session.applyPlayAction(
			availableAction(engine, session.table, "show"),
		);
		release.resolve();
		await Promise.all([ticking, showing]);

		now = START_MS + FLASH_ANSWER_MS;
		await session.applyPlayAction(
			availableAction(engine, session.table, "clock"),
		);
		assert.deepEqual(
			{
				phase: session.table.phase,
				outcome: session.table.results.at(-1)?.outcome ?? null,
			},
			{ phase: "shown", outcome: null },
			"The pre-deadline press must leave the revealed answer awaiting a verdict",
		);
	});
});
