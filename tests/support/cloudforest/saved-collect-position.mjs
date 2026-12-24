import { readFileSync } from "node:fs";
import { collectGame as collect } from "../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { createTableEngine as tableEngine } from "../../../src/cloudforest/features/table/engine/table.mjs";
import { buildSeededRandom } from "../../../src/shared/adapters/build-seeded-random.mjs";
import { card } from "./fixtures.mjs";
import { rule, shared } from "./sheet-table.mjs";

const savedCards = ["birch", "oak", "fir"].flatMap((service) =>
	["low", "court", "ace"].map((band) =>
		card(service + "-" + band, { service, band }),
	),
);
export const savedCollect = () =>
	JSON.parse(
		readFileSync(
			new URL(
				"../../unit/cloudforest/collect-with-added-spares.json",
				import.meta.url,
			),
			"utf8",
		),
	);
export const savedEngine = () =>
	tableEngine({
		cards: savedCards,
		areaOrder: ["one"],
		game: collect,
		rule: rule("collect"),
		shared,
		seeded: buildSeededRandom,
		fingerprint: "sheet",
	});
