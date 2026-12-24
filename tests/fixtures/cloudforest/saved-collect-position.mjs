import { readFileSync } from "node:fs";
import { collectGame as collect } from "../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { buildTableEngine as tableEngine } from "../../../src/cloudforest/features/table/engine/table.mjs";
import { buildSeededRandom } from "../../../src/shared/adapters/build-seeded-random.mjs";
import { card } from "./table-fixtures.mjs";
import { rule, shared } from "./sheet-table.mjs";

const savedCards = ["birch", "oak", "fir"].flatMap((service) =>
	["low", "court", "ace"].map((band) =>
		card(`${service}-${band}`, { service, band }),
	),
);
const readSavedJson = (name) =>
	JSON.parse(readFileSync(new URL(name, import.meta.url), "utf8"));
// The saved rule book is a file of its own so that neither file passes the length limit; the key keeps its place in the position.
export const savedCollect = () => ({
	...readSavedJson("./collect-with-added-spares.json"),
	rules: readSavedJson("./collect-rule-book.json"),
});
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
