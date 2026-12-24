// Tables, plays and helpers that the tests of play-session share.

import {
	forest,
	ruleBook,
} from "../../../src/cloudforest/build/content/page-data.mjs";
import { readPageInputs } from "../../../src/cloudforest/build/page-inputs.mjs";
import {
	flashGame as flash,
	ladderGame as ladder,
} from "../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { CHECKPOINT_INTERVAL_MS } from "../../../src/cloudforest/config/checkpoint.mjs";
import { buildTableEngine as tableEngine } from "../../../src/cloudforest/features/table/engine/table.mjs";
import { buildPlaySession } from "../../../src/cloudforest/features/table/managers/play-session.mjs";
import { buildSeededRandom } from "../../../src/shared/adapters/build-seeded-random.mjs";
import { makeDeck } from "./board-game-position.mjs";
import {
	buildCheckpointStore,
	makeSeats,
	storeFixture,
} from "./table-fixtures.mjs";

readPageInputs();

export const flashSession = ({
	paint = () => undefined,
	history,
	preferences,
	game = flash,
} = {}) => {
	const cards = makeDeck(40).map((card, index) => ({
		...card,
		area: index < 20 ? "one" : "two",
	}));
	const engine = tableEngine({
		checkpointIntervalMs: CHECKPOINT_INTERVAL_MS,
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
		validate: engine.isCheckpointValid,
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
};

export const chooseFlashCard = (page) =>
	page.applyPlayAction(
		page.actions().find((action) => action.type === "choose"),
	);

export const openSession = async () => {
	const game = ladder,
		cards = forest.cards,
		areaOrder = forest.parts.map((part) => part.id);
	const rule = ruleBook.games[game.id],
		shared = ruleBook.shared;
	const engine = tableEngine({
		checkpointIntervalMs: CHECKPOINT_INTERVAL_MS,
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
	const open = (paint = () => undefined) => {
		const keeper = buildCheckpointStore({
			store,
			exclusive: (operation) => operation(),
			validate: engine.isCheckpointValid,
		});
		return buildPlaySession({
			engine,
			keeper,
			now: () => instant,
			opening: () => ({ seed: 7, tableId: `table-${++identity}` }),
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
};
