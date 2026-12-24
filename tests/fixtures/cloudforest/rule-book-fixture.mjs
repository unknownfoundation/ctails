import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after } from "node:test";
import { buildTestScratch } from "../../../scripts/shared/testing/test-scratch.mjs";
import { copySourceFolder } from "../../../scripts/shared/testing/roots.mjs";
import { buildSeededRandom } from "../../../src/shared/adapters/build-seeded-random.mjs";
import {
	readSourceRecord,
	renderSourceRecord,
} from "../../../src/shared/build/source-record.mjs";
import { buildTableEngine as tableEngine } from "../../../src/cloudforest/features/table/engine/table.mjs";
import { collectGame as collect } from "../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import {
	flashGame as flash,
	ladderGame as ladder,
	lastCardGame,
} from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { readForest } from "../../../src/cloudforest/build/content/content.mjs";
import { startPageInputs } from "../../../src/cloudforest/build/page-inputs.mjs";
import { config } from "../../../src/cloudforest/build/content/page-settings.mjs";
import { buildEffectiveRules as effectiveRules } from "../../../src/cloudforest/build/content/rules.mjs";
import { card, makeSeats } from "./table-fixtures.mjs";

startPageInputs();
const exported = readForest().rules;
const source = new URL(
	"../../../src/cloudforest/config/rules/",
	import.meta.url,
);
const scratch = buildTestScratch("forest-rule-book-");
const cards = Array.from({ length: 240 }, (_, index) =>
	card(String(index), {
		band: ["low", "middle", "court", "ace"][index % 4],
		rank: ["2", "8", "J", "A"][index % 4],
	}),
);
const engines = { flash, collect, ladder, "last-card": lastCardGame };
const inputs = { seed: 8, now: 0, tableId: "table" };
let serial = 0;
after(() => rmSync(scratch, { recursive: true, force: true }));

function ruleBook(changes = {}, sharedConfig = config) {
	const rulesFolder = join(scratch, String(serial++));
	copySourceFolder(source, rulesFolder);
	for (const [game, change] of Object.entries(changes)) {
		const path = join(rulesFolder, `${game}.mjs`);
		const record = readSourceRecord(readFileSync(path, "utf8"));
		change(record);
		writeFileSync(path, renderSourceRecord(record));
	}
	return effectiveRules(exported, { rulesFolder, sharedConfig });
}

function tableFor(book, id, deck = cards) {
	return tableEngine({
		game: engines[id],
		rule: book.games[id],
		shared: book.shared,
		cards: deck,
		areaOrder: ["one"],
		seeded: buildSeededRandom,
		fingerprint: "head-saved-deck",
	});
}

function draft({ book, id, seats, way = book.games[id].ways[0] }) {
	const rule = book.games[id];
	return {
		game: id,
		seats: makeSeats(seats),
		way,
		answerSeconds: 180,
		areas: ["one"],
		...(rule.heights ? { height: rule.heights[0] } : {}),
	};
}

function doAction({ engine, table, type, fields = {}, now = 0 }) {
	const action = engine
		.listLegalActions(table)
		.find(
			(row) =>
				row.type === type &&
				Object.entries(fields).every(([key, value]) => row[key] === value),
		);
	assert.ok(action, type);
	const next = engine.applyTableAction(table, {
		...action,
		tableId: table.tableId,
		revision: table.revision,
		now,
	});
	assert.notEqual(next.table, table);
	return next;
}

export { cards, doAction, draft, exported, inputs, ruleBook, tableFor };
