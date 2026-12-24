// A fixed deck and explicit seed give both checkpoint and action tests a live position.

import assert from "node:assert/strict";
import RULES from "../../../src/cloudforest/config/records/rules/book.mjs";
import { buildEffectiveRules as effectiveRules } from "../../../src/cloudforest/build/content/rules.mjs";
import { readPageInputs } from "../../../src/cloudforest/build/page-inputs.mjs";
import { CHECKPOINT_INTERVAL_MS } from "../../../src/cloudforest/config/checkpoint.mjs";
import { collectGame as collect } from "../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { buildTableEngine as tableEngine } from "../../../src/cloudforest/features/table/engine/table.mjs";
import { buildSeededRandom } from "../../../src/shared/adapters/build-seeded-random.mjs";
import { card, makeSeats } from "./table-fixtures.mjs";

readPageInputs();

const { games, shared } = effectiveRules(RULES);

const RANKS = [
	["2", "low", "number"],
	["7", "middle", "number"],
	["Q", "court", "court"],
	["A", "ace", "ace"],
];

export const seededCards = Array.from({ length: 128 }, (_, i) => {
	const [rank, band, height] = RANKS[i % RANKS.length];
	const restsOn = [`line-${i}`];
	if (i % 4 === 0) restsOn.push(`shared-${i % 3}`);
	return card(`card-${i}`, {
		rank,
		band,
		height,
		rests_on: restsOn,
		service: `service-${i % 3}`,
		kind: ["what", "how", "when"][i % 3],
	});
});

const seats = makeSeats(2);

export const openSeededTable = (game, seed) => {
	const rule = games[game.id];
	const questions =
		game === collect
			? seededCards.map((targetCard, index) => ({
					...targetCard,
					service: `service-${index % 5}`,
				}))
			: seededCards;
	const engine = tableEngine({
		checkpointIntervalMs: CHECKPOINT_INTERVAL_MS,
		game,
		rule,
		shared,
		cards: questions,
		areaOrder: ["one"],
		seeded: buildSeededRandom,
		fingerprint: "made",
	});
	const draft = {
		game: game.id,
		seats,
		height: rule.heights?.[0],
		...(game === collect && { services: 3 }),
		way: rule.ways[seed % rule.ways.length],
		answerSeconds: shared.timer.chosen,
	};
	const inputs = { seed, tableId: `${game.id}-${seed}`, now: 0 };
	const { table } = engine.start(draft, inputs);
	assert.ok(table, `opening ${inputs.tableId}`);
	return { engine, table };
};
