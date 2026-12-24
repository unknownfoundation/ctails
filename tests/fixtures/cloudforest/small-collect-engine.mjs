import { CHECKPOINT_INTERVAL_MS } from "../../../src/cloudforest/config/checkpoint.mjs";
import { collectGame as collect } from "../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { buildTableEngine as tableEngine } from "../../../src/cloudforest/features/table/engine/table.mjs";
import { buildSeededRandom } from "../../../src/shared/adapters/build-seeded-random.mjs";
import { rule, shared } from "./sheet-table.mjs";
import { card } from "./table-fixtures.mjs";

const savedCards = ["birch", "oak", "fir"].flatMap((service) =>
	["low", "court", "ace"].map((band) =>
		card(`${service}-${band}`, { service, band }),
	),
);

export const buildSmallCollectEngine = () =>
	tableEngine({
		checkpointIntervalMs: CHECKPOINT_INTERVAL_MS,
		cards: savedCards,
		areaOrder: ["one"],
		game: collect,
		rule: rule("collect"),
		shared,
		seeded: buildSeededRandom,
		fingerprint: "sheet",
	});
