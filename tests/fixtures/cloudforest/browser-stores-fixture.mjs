// Stores, tables and checkpoint helpers that the Forest browser store tests share.
import { startPageInputs } from "../../../src/cloudforest/build/page-inputs.mjs";
import assert from "node:assert/strict";
import { buildTableSettings } from "../../../src/cloudforest/adapters/table-settings.mjs";
import { buildAnswerHistory } from "../../../src/cloudforest/adapters/answer-history.mjs";
import { buildPlaySession } from "../../../src/cloudforest/features/table/managers/play-session.mjs";
import { flashGame as flash } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { ladderGame as ladder } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { makeDeck, startBoardGame } from "./board-game-position.mjs";
import {
	buildCheckpointStore,
	makeSeats,
	storeFixture,
} from "./table-fixtures.mjs";

startPageInputs();

export const current = "cloudforest.current-table-key";

export const settingsKey = "cloudforest.settings";

export const answerKey = "cloudforest.answered.one";

export const soundKey = "sound";

export const flashKey = "cloudforest.table-checkpoint.flash";

export const ladderKey = "cloudforest.table-checkpoint.ladder";

const TEST_DECK_SIZE = 100;

const ANSWER_SECONDS = 120;

const DEFAULT_ANSWER_SECONDS = 60;

const TABLE_SEED = 9;

const MAXIMUM_NAME_LENGTH = 20;

const MAXIMUM_SEATS = 4;

export const MILLISECONDS_PER_SECOND = 1000;

export const cards = makeDeck(TEST_DECK_SIZE);

export const ids = cards.map((card) => card.id);

export const seats = makeSeats(2);

export const BOARD_SIZE = 20;

export const draft = {
	game: "flash",
	seats,
	names: ["Ada", "", "Lin"],
	way: "aloud",
	captionShown: false,
	areas: ["one"],
	answerSeconds: ANSWER_SECONDS,
};

export const engine = startBoardGame(flash, { seats: 2, cards }).engine;

export const oneBoardDeck = cards.slice(0, BOARD_SIZE);

export const oneBoardEngine = startBoardGame(flash, {
	cards: oneBoardDeck,
}).engine;

const LADDER_HEIGHT = 5;

export const ladderDraft = {
	game: "ladder",
	seats,
	names: draft.names,
	way: "aloud",
	height: LADDER_HEIGHT,
	captionShown: true,
	areas: ["one"],
	answerSeconds: ANSWER_SECONDS,
};

export const ladderEngine = startBoardGame(ladder, {
	count: LADDER_HEIGHT,
	seats: 2,
	cards,
}).engine;

export const exclusive = (operation) => operation();

export const startInputs = { seed: TABLE_SEED, tableId: "first-table", now: 0 };

export const defaults = {
	game: "flash",
	seats: makeSeats(1),
	areas: ["one"],
	way: "aloud",
	answerSeconds: DEFAULT_ANSWER_SECONDS,
	captionShown: true,
};

export const newKeeper = (
	store,
	isCheckpointValid = engine.isCheckpointValid,
) => buildCheckpointStore({ store, exclusive, isCheckpointValid });

export function visit(
	store = storeFixture(),
	tableEngine = engine,
	tableId = startInputs.tableId,
) {
	const keeper = newKeeper(store, tableEngine.isCheckpointValid);
	const preferences = buildTableSettings({
		store,
		maximumCharacters: MAXIMUM_NAME_LENGTH,
		maximumSeats: MAXIMUM_SEATS,
	});
	const history = buildAnswerHistory({ store, areas: { one: ids } });
	const play = buildPlaySession({
		engine: tableEngine,
		keeper,
		preferences,
		answerHistory: history,
		areaOf: () => "one",
		now: () => 0,
		opening: () => ({ seed: TABLE_SEED, tableId }),
		paint: () => undefined,
	});
	return { store, keeper, preferences, history, play };
}

export async function act(play, type, fields = {}) {
	const action = play
		.actions()
		.find(
			(row) =>
				row.type === type &&
				Object.entries(fields).every(([key, value]) => row[key] === value),
		);
	assert.ok(action, `${type} at ${play.table.phase}`);
	return play.applyPlayAction(action);
}

export async function active() {
	const table = visit();
	await table.play.start(draft);
	assert.ok(table.play.table, "the table started");
	table.history.saveAnsweredId("one", ids[0]);
	return table;
}

export async function finished() {
	const table = await active();
	await finish(table.play);
	return table;
}

export async function finish(play, check = () => undefined) {
	for (let turn = 0; !play.table.report && turn < BOARD_SIZE; turn++) {
		await act(play, "choose");
		await act(play, "show");
		await act(play, "mark", { outcome: "right" });
		await act(play, "next");
		check();
	}
	assert.ok(play.table.report, "the longest board finished");
}
