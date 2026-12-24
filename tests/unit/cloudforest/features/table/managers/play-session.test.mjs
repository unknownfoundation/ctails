// Play and reload a table through the page's session.

import assert from "node:assert/strict";
import { it } from "node:test";
import { buildAnswerHistory } from "../../../../../../src/cloudforest/adapters/answer-history.mjs";
import { buildTableSettings } from "../../../../../../src/cloudforest/adapters/table-settings.mjs";
import {
	forest,
	ruleBook,
} from "../../../../../../src/cloudforest/build/content/page-data.mjs";
import { readPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import {
	flashGame as flash,
	ladderGame as ladder,
	lastCardGame,
} from "../../../../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { CHECKPOINT_INTERVAL_MS } from "../../../../../../src/cloudforest/config/checkpoint.mjs";
import { buildTableEngine as tableEngine } from "../../../../../../src/cloudforest/features/table/engine/table.mjs";
import { buildPlaySession } from "../../../../../../src/cloudforest/features/table/managers/play-session.mjs";
import { buildSeededRandom } from "../../../../../../src/shared/adapters/build-seeded-random.mjs";
import { buildAreaCardRecords } from "../../../../../fixtures/cloudforest/area-card-records.mjs";
import {
	chooseFlashCard,
	flashSession,
	openSession,
} from "../../../../../fixtures/cloudforest/play-session-fixture.mjs";
import {
	buildCheckpointStore,
	storeFixture,
} from "../../../../../fixtures/cloudforest/table-fixtures.mjs";
import { registerPlaySessionSettingsCase } from "./register-play-session-settings-case.mjs";

const checkMoveMovePageTableReport = async ({
	open,
	cards,
	createPlaysStartPlacesModeIncludingReloadCase,
	createPlaysStartPlacesModeIncludingReloadCase2,
	events,
	seats,
	game,
	history,
	keeper,
	stepState,
}) => {
	for (let move = 0; move < 1000 && !stepState.page.table?.report; move++) {
		const { question, phase } = stepState.page.table;
		const actions = stepState.page.actions();
		const find = (type) =>
			actions.find((requestedAction) => requestedAction.type === type);
		if (question && !stepState.restored) {
			if (find("pick")) await stepState.page.applyPlayAction(find("pick"));
			stepState.instant += 17000;
			await stepState.page.applyPlayAction({ type: "hide" });
			assert.deepEqual(stepState.page.table.covers, ["away"]);
			assert.equal(
				stepState.page.table.answerLeftMs,
				stepState.page.table.answerMs - 17000,
			);
			stepState.instant += 3600000;
			await stepState.page.applyPlayAction({ type: "visible" });
			assert.deepEqual(stepState.page.table.covers, ["pause"]);
			const before = structuredClone(stepState.page.table);
			assert.equal(before.activeMs, 17000);
			stepState.page = open();
			await stepState.page.applyPlayCheckpoint();
			assert.deepEqual(stepState.page.table.question, before.question);
			assert.deepEqual(stepState.page.table.zones, before.zones);
			assert.equal(stepState.page.table.answerLeftMs, before.answerLeftMs);
			assert.equal(stepState.page.table.draws, before.draws);
			assert.deepEqual(stepState.page.table.covers, ["pause"]);
			await stepState.page.applyPlayAction({ type: "resume" });
			stepState.instant += stepState.page.table.answerLeftMs - 30000;
			await stepState.page.applyPlayAction({ type: "clock" });
			assert.equal(stepState.page.table.answerLeftMs, 30000);
			assert.deepEqual(stepState.page.table.signalsSent, [30]);
			assert.equal(
				stepState.page.actions().some((a) => a.type === "extend"),
				false,
			);
			stepState.restored = true;
			continue;
		}
		const record = question && cards.find((card) => card.id === question.id);
		const correct = actions.find(
			(requestedAction) =>
				requestedAction.type === "pick" &&
				record?.right.includes(requestedAction.choice) &&
				!question.picks.includes(requestedAction.choice),
		);
		const markedRight = actions.find(
			(requestedAction) =>
				requestedAction.type === "mark" && requestedAction.outcome === "right",
		);
		const hand =
			stepState.page.table.zones[`hand:${stepState.page.table.turnSeat}`];
		const priorities = ["queen", "number", "ace", "jack", "joker", "king"];
		const preferred = actions
			.filter((requestedAction) => requestedAction.type === "play")
			.toSorted(
				createPlaysStartPlacesModeIncludingReloadCase({ priorities }),
			)[0];
		const suit = actions.find(
			createPlaysStartPlacesModeIncludingReloadCase2({ hand }),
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
		await stepState.page.applyPlayAction(action);
	}
	assert.equal(stepState.restored, true);
	assert.equal(events.filter((e) => e.type === "ended").length, 1);
	assert.equal(stepState.page.table.report.places.length, seats.length);
	const reveals = events.filter((e) => e.type === "answerShown");
	assert.ok(reveals.length);
	if (game !== lastCardGame)
		assert.equal(new Set(reveals.map((e) => e.id)).size, reveals.length);
	for (const { area, id } of reveals)
		assert.equal(
			history.buildAnsweredIds(area).includes(id),
			stepState.page.table.results.some(
				(row) => row.id === id && row.outcome === "right",
			),
		);
	assert.equal((await keeper.loadPlayCheckpoint()).table, null);
};

const PAINT_REFUSED_QUESTION_PATTERN = /Paint refused the question/;

readPageInputs();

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
				checkpointIntervalMs: CHECKPOINT_INTERVAL_MS,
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
				validate: engine.isCheckpointValid,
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
			const createPlaysStartPlacesModeIncludingReloadCase =
				({ priorities }) =>
				(first, second) =>
					priorities.indexOf(page.table.cardPlaces[first.id].kind) -
					priorities.indexOf(page.table.cardPlaces[second.id].kind);
			const createPlaysStartPlacesModeIncludingReloadCase2 =
				({ hand }) =>
				(requestedAction) =>
					requestedAction.type === "nameSuit" &&
					hand.some(
						(id) => page.table.cardPlaces[id].suit === requestedAction.suit,
					);
			await checkMoveMovePageTableReport({
				open,
				cards,
				createPlaysStartPlacesModeIncludingReloadCase,
				createPlaysStartPlacesModeIncludingReloadCase2,
				events,
				seats,
				game,
				history,
				keeper,
				stepState: {
					get page() {
						return page;
					},
					set page(value) {
						page = value;
					},
					get restored() {
						return restored;
					},
					set restored(value) {
						restored = value;
					},
					get instant() {
						return instant;
					},
					set instant(value) {
						instant = value;
					},
				},
			});
		},
	);
}

it("a flight counts towards table time and answer time starts when the question appears", async () => {
	const cards = forest.parts.flatMap((part) =>
		buildAreaCardRecords(part.cards),
	);
	const game = lastCardGame,
		rule = ruleBook.games[game.id],
		shared = ruleBook.shared;
	const engine = tableEngine({
		checkpointIntervalMs: CHECKPOINT_INTERVAL_MS,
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
			if (events.some((event) => event.type === "questionOpened")) slowPaint();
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
		new RegExp(PAINT_REFUSED_QUESTION_PATTERN),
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

registerPlaySessionSettingsCase();

it("opens an empty saved head without a question or inherited answer timer", async () => {
	const { page } = flashSession();
	await assert.doesNotReject(async () =>
		assert.deepEqual(await page.applyPlayCheckpoint(), {
			table: null,
			events: [],
		}),
	);
});

it("a queued clock checkpoint cannot discard a hide on the same table", async () => {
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
	await restored.applyPlayCheckpoint();
	assert.deepEqual(restored.table.covers, ["pause"]);
	assert.equal(restored.table.activeMs, 5001);
});
