// Exercise count-only setup, the released minute snapshot and the answer timer.
import { buildOpeningSettings } from "../../../../../../src/cloudforest/engine/offer.mjs";
import { buildSourceFileReader } from "../../../../../../src/shared/build/source-files.mjs";
import {
	readSourceRecord,
	resolveSourceRecordPath,
} from "../../../../../../src/shared/build/source-record.mjs";
import { initializePageInputs } from "../../../../../../src/cloudforest/pages/page-inputs.mjs";
import { resolveSourceUrl } from "../../../../../../scripts/shared/testing/roots.mjs";
import { createTableEngine as tableEngine } from "../../../../../../src/cloudforest/features/table/engine/table.mjs";
import { selectedOffer } from "../../../../../../src/cloudforest/engine/offer.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { ruleBook } from "../../../../../../src/cloudforest/pages/page-data.mjs";
import { settings } from "../../../../../../src/cloudforest/adapters/table-settings.mjs";
import { ladderGame as ladder } from "../../../../../../src/cloudforest/pages/scheduled-rules.mjs";
import { buildSeededRandom } from "../../../../../../src/shared/adapters/build-seeded-random.mjs";
import { tableSetup } from "../../../../../support/cloudforest/build-markup.mjs";
import {
	card,
	makeSeats,
	storeFixture,
} from "../../../../../support/cloudforest/fixtures.mjs";

initializePageInputs();

const APP = new URL("../../../../../../src/cloudforest/", import.meta.url);
const read = (path) =>
	readFileSync(resolveSourceUrl(new URL(path, APP)), "utf8");
const sources = buildSourceFileReader();
const {
	games: { ladder: ladderRule },
	shared,
} = ruleBook;
const AREAS = ["one"];
const HEIGHT = 10;
const rule = ladderRule;
const CARDS = Array.from({ length: 12 }, (_, index) =>
	card(String(index), { band: index === 0 ? "ace" : "low" }),
);
const DRAFT = {
	game: "ladder",
	seats: makeSeats(1),
	way: "aloud",
	answerSeconds: 180,
	height: HEIGHT,
};
const START = { tableId: "count-length", seed: 8, now: 0 };

function engine() {
	return tableEngine({
		game: ladder,
		rule,
		shared,
		cards: CARDS,
		areaOrder: AREAS,
		seeded: buildSeededRandom,
		fingerprint: "count-length-fixture",
	});
}

function hasLengthTab(value) {
	if (value === "lengthTab") return true;

	return (
		value !== null &&
		typeof value === "object" &&
		(Object.hasOwn(value, "lengthTab") ||
			Object.values(value).some(hasLengthTab))
	);
}

describe("Count-only lengths", () => {
	it("setup offers the three ladder heights", () => {
		const store = storeFixture();
		const offer = selectedOffer({
			game: ladder,
			rule,
			cards: CARDS,
			areas: AREAS,
			seats: 1,
		});
		assert.deepEqual(
			settings({ store }).newTable(
				buildOpeningSettings({
					game: "ladder",
					rule,
					areas: AREAS,
					names: [],
					offer,
					shared,
				}),
			).height,
			HEIGHT,
		);
		assert.deepEqual(offer.counts, [5, 10, 15]);
		assert.equal(Object.hasOwn(offer, "minutes"), false);
		assert.doesNotMatch(
			tableSetup(),
			/length-minutes|minute-pause|length-panel/,
		);
	});

	it("the answer timer still pauses and resumes without repeating the pause instruction", () => {
		assert.doesNotMatch(tableSetup(), /data-label="setup.timerPause"/);
		const table = engine();
		let { table: position } = table.start(DRAFT, START);
		const act = (type, now, fields = {}) => {
			const next = table.step(position, {
				tableId: position.tableId,
				revision: position.revision,
				type,
				now,
				...fields,
			});
			assert.notEqual(next.table, position, type);
			position = next.table;
		};
		const play = table
			.legalActions(position)
			.find((action) => action.type === "play");
		act(play.type, 0, { seat: play.seat, id: play.id });
		act("pause", 30_000);
		assert.equal(position.answerLeftMs, 150_000);
		act("resume", 3_600_000);
		assert.equal(position.answerLeftMs, 150_000);
		act("clock", 3_750_000);
		assert.equal(position.endReason, null);
		assert.equal(position.activeMs, 180_000);
		assert.equal(position.results[0].outcome, "late");
	});

	it("a minute query cannot select a table length", () => {
		const { states } = readSourceRecord(read("pages.mjs"));
		assert.equal(
			states.some(
				({ state }) => new URLSearchParams(state).get("length") === "minutes",
			),
			false,
		);

		const keyboardFile = resolveSourceRecordPath(
			"src/cloudforest/config/keyboard.mjs",
			sources.exists,
		);
		const keyboard = readSourceRecord(sources.read(keyboardFile, "utf8"));

		assert.equal(
			hasLengthTab(keyboard),
			false,
			"keyboard record contains retired lengthTab",
		);
		assert.doesNotMatch(
			read("features/setup/managers/address-opening.mjs"),
			/UNIT_MINUTES/,
		);
		assert.doesNotMatch(
			read("features/setup/managers/areas.mjs"),
			/lengthTab|LENGTH_TABS/,
		);
	});
});
