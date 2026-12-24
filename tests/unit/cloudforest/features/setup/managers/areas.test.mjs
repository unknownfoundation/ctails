// Exercise count-only setup, the released minute snapshot and the answer timer.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { resolveSourceUrl } from "../../../../../../scripts/shared/testing/roots.mjs";
import { buildTableSettings } from "../../../../../../src/cloudforest/adapters/table-settings.mjs";
import { ruleBook } from "../../../../../../src/cloudforest/build/content/page-data.mjs";
import { readPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import { ladderGame as ladder } from "../../../../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { CHECKPOINT_INTERVAL_MS } from "../../../../../../src/cloudforest/config/checkpoint.mjs";
import {
	buildOpeningSettings,
	resolveSelectedOffer,
} from "../../../../../../src/cloudforest/engine/offer.mjs";
import { buildTableEngine as tableEngine } from "../../../../../../src/cloudforest/features/table/engine/table.mjs";
import { buildSeededRandom } from "../../../../../../src/shared/adapters/build-seeded-random.mjs";
import { readPageRegistry } from "../../../../../../src/shared/build/read-page-registry.mjs";
import { buildSourceFileReader } from "../../../../../../src/shared/build/source-files.mjs";
import {
	readSourceRecord,
	resolveSourceRecordPath,
} from "../../../../../../src/shared/build/source-record.mjs";
import {
	card,
	makeSeats,
	storeFixture,
} from "../../../../../fixtures/cloudforest/table-fixtures.mjs";
import { tableSetup } from "../../../../../support/cloudforest/build-markup.mjs";

const DATA_LABEL_SETUP_TIMER_PAUSE_PATTERN = /data-label="setup.timerPause"/;

const UNIT_MINUTES_PATTERN = /UNIT_MINUTES/;

const LENGTH_TAB_LENGTH_TABS_PATTERN = /lengthTab|LENGTH_TABS/;

const LENGTH_MINUTES_MINUTE_PAUSE_PATTERN =
	/length-minutes|minute-pause|length-panel/;

readPageInputs();

const siteSourceFolder = new URL(
	"../../../../../../src/cloudforest/",
	import.meta.url,
);

const read = (path) =>
	readFileSync(resolveSourceUrl(new URL(path, siteSourceFolder)), "utf8");

const sources = buildSourceFileReader();

const {
	games: { ladder: ladderRule },
	shared,
} = ruleBook;

const AREAS = ["one"];

const HEIGHT = 10;

const rule = ladderRule;

const cards = Array.from({ length: 12 }, (_, index) =>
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

const engine = () => {
	return tableEngine({
		checkpointIntervalMs: CHECKPOINT_INTERVAL_MS,
		game: ladder,
		rule,
		shared,
		cards,
		areaOrder: AREAS,
		seeded: buildSeededRandom,
		fingerprint: "count-length-fixture",
	});
};

const hasLengthTab = (value) => {
	if (value === "lengthTab") return true;

	return (
		value !== null &&
		typeof value === "object" &&
		(Object.hasOwn(value, "lengthTab") ||
			Object.values(value).some(hasLengthTab))
	);
};

describe("Count-only lengths", () => {
	it("setup offers the three ladder heights", () => {
		const store = storeFixture();
		const offer = resolveSelectedOffer({
			game: ladder,
			rule,
			cards,
			areas: AREAS,
			seats: 1,
		});
		assert.deepEqual(
			buildTableSettings({ store }).buildNewTableSettings(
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
		assert.doesNotMatch(tableSetup(), LENGTH_MINUTES_MINUTE_PAUSE_PATTERN);
	});

	it("the answer timer still pauses and resumes without repeating the pause instruction", () => {
		assert.doesNotMatch(tableSetup(), DATA_LABEL_SETUP_TIMER_PAUSE_PATTERN);
		const table = engine();
		let { table: position } = table.start(DRAFT, START);
		const act = (type, now, fields = {}) => {
			const next = table.applyTableAction(position, {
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
			.listLegalActions(position)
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
		const { states } = readPageRegistry(
			resolveSourceUrl(new URL("page-registry.mjs", siteSourceFolder)),
		);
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
			UNIT_MINUTES_PATTERN,
		);
		assert.doesNotMatch(
			read("features/setup/managers/areas.mjs"),
			LENGTH_TAB_LENGTH_TABS_PATTERN,
		);
	});
});
