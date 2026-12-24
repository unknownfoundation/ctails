// Cloud Forest contract cases for settings.

import assert from "node:assert/strict";
import { it } from "node:test";
import { buildTableSettings } from "../../../../src/cloudforest/adapters/table-settings.mjs";
import { ruleBook } from "../../../../src/cloudforest/build/content/page-data.mjs";
import { readPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { buildOpeningSettings } from "../../../../src/cloudforest/engine/offer.mjs";
import { storeFixture } from "../../../fixtures/cloudforest/table-fixtures.mjs";
import {
	buildPageNavigationProbe,
	installBrowserGlobals,
} from "../../../support/shared/install-browser-globals.mjs";

const flashDraft = () => ({
	game: "flash",
	seats: [],
	names: ["Ada"],
	areas: ["storage"],
	way: "aloud",
	answerSeconds: 60,
	captionShown: false,
});

const options = {
	areas: ["storage", "networking"],
	names: ["One", "A longer name"],
	game: "ladder",
	rule: {
		id: "ladder",
		unit: "rungs",
		captionShown: true,
		heights: [5, 10, 15],
		ways: ["pick", "aloud"],
	},
	offer: { counts: [5, 10, 15] },
	shared: { timer: { chosen: 120, choices: [60, 120, 180] } },
};

it("opens empty when only v6 settings exist and saves current settings under the stable key", () => {
	const store = storeFixture();
	store.setItem(
		"cloudforest.settings.v6",
		JSON.stringify({
			v: 6,
			names: ["Ada"],
			table: {
				game: "ladder",
				seats: [],
				areas: ["storage"],
				way: "aloud",
				answerSeconds: 120,
				height: 5,
				captionShown: false,
			},
		}),
	);
	const preferences = buildTableSettings({
		store,
		maximumSeats: 4,
		maximumCharacters: 20,
	});
	assert.deepEqual(preferences.read(), { names: [], table: null });
	const draft = {
		game: "ladder",
		seats: [],
		areas: ["storage"],
		way: "aloud",
		answerSeconds: 120,
		height: 5,
		captionShown: false,
		decks: 2,
		names: ["Bea"],
	};
	preferences.save(draft, "new-table");
	assert.equal(JSON.parse(store.getItem("cloudforest.settings"))?.v, 7);
	assert.deepEqual(
		buildTableSettings({
			store,
			maximumSeats: 4,
			maximumCharacters: 20,
		}).readSettingsForTable("new-table"),
		draft,
	);
});

it("checks each stored setting before the setup reads it", () => {
	const raw = storeFixture(),
		s = buildTableSettings({ store: raw });
	for (const areas of [{}, "storage", [false], null]) {
		raw.setItem(
			"cloudforest.settings",
			JSON.stringify({
				v: 7,
				names: ["Kay"],
				table: {
					game: "ladder",
					areas,
					seats: [],
					way: "pick",
					answerSeconds: 120,
					height: 5,
					captionShown: true,
				},
			}),
		);
		assert.deepEqual(s.read(), { names: [], table: null });
		assert.deepEqual(
			s.buildNewTableSettings(buildOpeningSettings(options)).areas,
			options.areas,
		);
		assert.equal(
			s.buildNewTableSettings(buildOpeningSettings(options)).way,
			"pick",
		);
	}
	raw.setItem(
		"cloudforest.settings",
		JSON.stringify({
			v: 7,
			names: ["Kay"],
			table: {
				game: "ladder",
				areas: ["storage"],
				seats: [],
				way: "pick",
				answerSeconds: 120,
				height: 5,
				captionShown: true,
			},
		}),
	);
	assert.deepEqual(s.read().table?.areas, ["storage"]);
});

it("a game with decks starts from its config\u2019s decks and keeps the number a table chose; a game without has none", () => {
	const raw = storeFixture();
	const preferences = buildTableSettings({ store: raw });
	const decked = {
		...options,
		rule: { ...options.rule, deckCount: 3, deckChoices: [1, 2, 3] },
	};
	assert.equal(
		preferences.buildNewTableSettings(buildOpeningSettings(decked)).decks,
		3,
	);
	assert.equal(
		Object.hasOwn(
			preferences.buildNewTableSettings(buildOpeningSettings(options)),
			"decks",
		),
		false,
	);
	preferences.save(
		{
			...preferences.buildNewTableSettings(buildOpeningSettings(decked)),
			decks: 2,
			seats: [],
		},
		"ladder-table",
	);
	assert.equal(buildTableSettings({ store: raw }).read().table.decks, 2);
	raw.setItem(
		"cloudforest.settings",
		JSON.stringify({
			v: 7,
			names: [],
			table: {
				game: "ladder",
				areas: [],
				seats: [],
				way: "pick",
				answerSeconds: 120,
				height: 10,
				captionShown: true,
				decks: "two",
			},
		}),
	);
	assert.equal(buildTableSettings({ store: raw }).read().table, null);
});

it("a fresh visitor with an empty store gets the answer picked on screen and two minutes", () => {
	readPageInputs();
	const s = buildTableSettings({ store: storeFixture() });
	const draft = s.buildNewTableSettings(
		buildOpeningSettings({ ...options, shared: ruleBook.shared }),
	);
	assert.equal(draft.way, "pick");
	assert.equal(draft.answerSeconds, 120);
});

it("a fresh setup selects the middle height when the table can start", () => {
	const s = buildTableSettings({ store: storeFixture() });
	const draftFor = (counts) =>
		s.buildNewTableSettings(
			buildOpeningSettings({ ...options, offer: { counts } }),
		);
	assert.equal(draftFor([5, 10, 15]).height, 10);
	assert.equal(draftFor([]).height, null);
});

it("a fresh Collect setup keeps its configured list size regardless of service supply", () => {
	const preferences = buildTableSettings({ store: storeFixture() });
	readPageInputs();
	const rule = ruleBook.games.collect;
	for (const counts of [[], [3], [3, 4], [3, 4, 5]]) {
		assert.equal(
			preferences.buildNewTableSettings(
				buildOpeningSettings({
					...options,
					game: "collect",
					rule,
					offer: { counts },
				}),
			).services,
			4,
		);
	}
});

it("remembers typed names and chooses the configured answer defaults for a new table", () => {
	const raw = storeFixture();
	const preferences = buildTableSettings({ store: raw });
	preferences.save({
		...preferences.buildNewTableSettings(buildOpeningSettings(options)),
		names: ["  Ada  ", ""],
		seats: [],
		answerSeconds: 60,
		way: "aloud",
		areas: [],
	});
	const reopened = buildTableSettings({ store: raw });
	assert.deepEqual(reopened.read().names, ["Ada", ""]);
	const draft = reopened.buildNewTableSettings(buildOpeningSettings(options));
	assert.deepEqual(draft.names, ["Ada", ""]);
	assert.deepEqual(draft.areas, options.areas);
	assert.equal(draft.answerSeconds, 120);
	assert.equal(draft.way, "pick");
});

it("remembers changed names once and keeps the active table settings", () => {
	const backing = storeFixture();
	const writes = [];
	const store = {
		getItem: (key) => backing.getItem(key),
		setItem(key, value) {
			writes.push(value);
			backing.setItem(key, value);
		},
	};
	const preferences = buildTableSettings({
		store,
		maximumSeats: 4,
		maximumCharacters: 20,
	});
	const draft = flashDraft();
	preferences.save(draft, "flash-table");
	preferences.saveSeatNames(["Ada"]);
	assert.equal(writes.length, 1);
	preferences.saveSeatNames(["Bea"]);
	assert.equal(writes.length, 2);
	assert.deepEqual(preferences.readSettingsForTable("flash-table"), {
		...draft,
		names: ["Bea"],
	});
});

it("retains the settings and table ID in memory if the browser refuses a write", () => {
	const backing = storeFixture();
	let writes = 0;
	let notices = 0;
	const store = {
		getItem: (key) => backing.getItem(key),
		setItem() {
			writes++;
			throw new Error("Storage is full");
		},
	};
	const preferences = buildTableSettings({
		store,
		maximumSeats: 4,
		maximumCharacters: 20,
		notice: () => notices++,
	});
	const draft = flashDraft();
	preferences.save(draft, "flash-table");
	assert.deepEqual(preferences.readSettingsForTable("flash-table"), draft);
	preferences.saveSeatNames(["Bea"]);
	assert.deepEqual(preferences.readSettingsForTable("flash-table"), {
		...draft,
		names: ["Bea"],
	});
	assert.equal(writes, 1);
	assert.equal(notices, 1);
});

it("opens empty settings without raising a storage warning or keeping an orphaned table ID", () => {
	const store = storeFixture();
	let notices = 0;
	const preferences = buildTableSettings({
		store,
		maximumSeats: 4,
		maximumCharacters: 20,
		notice: () => notices++,
	});
	assert.deepEqual(preferences.read(), { names: [], table: null });
	store.setItem(
		"cloudforest.settings",
		JSON.stringify({ v: 7, names: [], table: null, tableId: "orphan" }),
	);
	preferences.saveSeatNames(["Ada"]);
	assert.deepEqual(JSON.parse(store.getItem("cloudforest.settings")), {
		v: 7,
		names: ["Ada"],
		table: null,
	});
	assert.equal(notices, 0);
});

it("opens with empty settings when only first-format names are saved", () => {
	const store = storeFixture();
	store.setItem(
		"cloudforest.settings",
		JSON.stringify({ v: 1, shared: { names: ["Old player"] } }),
	);
	const preferences = buildTableSettings({
		store,
		maximumSeats: 4,
		maximumCharacters: 20,
	});
	assert.deepEqual(preferences.read(), { names: [], table: null });
	preferences.clearTableSettings();
	assert.equal(store.getItem("cloudforest.settings"), null);
});

it("two trips to game choice keep current names by slot and reset the table settings", () => {
	const store = storeFixture();
	const key = "cloudforest.settings";
	const names = ["Ada", "", "Lin"];
	const defaults = {
		game: "ladder",
		areas: ["storage", "networking"],
		way: "pick",
		answerSeconds: 120,
		height: 10,
		captionShown: true,
		names,
	};
	const first = buildTableSettings({
		store,
		maximumSeats: 4,
		maximumCharacters: 20,
	});
	first.saveSeatNames([" Ada ", "", "Lin"]);
	first.clearTableSettings();
	assert.deepEqual(
		first.buildNewTableSettings(buildOpeningSettings(options)),
		defaults,
	);
	first.save(
		{
			...defaults,
			seats: [],
			areas: ["networking"],
			way: "aloud",
			answerSeconds: 60,
			height: 15,
			captionShown: false,
		},
		"later-ladder",
	);
	assert.equal(first.read().table.way, "aloud");

	const second = buildTableSettings({
		store,
		maximumSeats: 4,
		maximumCharacters: 20,
	});
	second.clearTableSettings();
	assert.deepEqual(
		second.buildNewTableSettings(buildOpeningSettings(options)),
		defaults,
	);
	assert.deepEqual(JSON.parse(store.getItem(key)), {
		v: 7,
		names,
		table: null,
	});
});

const settings = "cloudforest.settings";

const profile = {
	v: 7,
	names: ["Ada"],
	table: {
		game: "ladder",
		seats: [],
		areas: ["one"],
		way: "pick",
		answerSeconds: 120,
		height: 5,
		captionShown: true,
	},
	tableId: "table",
};

const openSettings = (store) =>
	buildTableSettings({ store, maximumSeats: 4, maximumCharacters: 14 });

it("a malformed current settings record is removed on read", () => {
	const store = storeFixture();
	store.setItem(settings, JSON.stringify({ ...profile, names: ["Ada", 1] }));
	assert.deepEqual(openSettings(store).read(), { names: [], table: null });
	assert.equal(store.getItem(settings), null);
});

it("malformed or earlier settings give lawful names and setup without navigation", (test) => {
	const { location, requests: navigation } = buildPageNavigationProbe();
	installBrowserGlobals(test, { location });
	const valid = { v: 7, names: ["Ada"], table: null };
	for (const [key, raw, names, remaining] of [
		[settings, "{", [], null],
		[settings, "[]", [], null],
		[settings, '{"v":7,"names":["Ada"]}', [], null],
		[
			settings,
			'{"v":7,"names":["Ada"],"table":null,"extra":7}',
			["Ada"],
			'{"v":7,"names":["Ada"],"table":null,"extra":7}',
		],
		[
			settings,
			'{"v":7,"names":["abcdefghijklmnopq"],"table":null}',
			["abcdefghijklmn"],
			'{"v":7,"names":["abcdefghijklmnopq"],"table":null}',
		],
		[settings, JSON.stringify(valid), ["Ada"], JSON.stringify(valid)],
	]) {
		const store = storeFixture();
		store.setItem(key, raw);
		store.setItem("sound", "off");
		const notices = [];
		const preferences = buildTableSettings({
			store,
			maximumSeats: 4,
			maximumCharacters: 14,
			notice: () => notices.push("unavailable"),
		});
		assert.deepEqual(preferences.read(), { names, table: null }, raw);
		assert.equal(store.getItem(key), remaining);
		assert.equal(
			preferences.buildNewTableSettings({ game: "ladder", way: "pick" }).way,
			"pick",
		);
		assert.deepEqual(notices, []);
		assert.equal(store.getItem("sound"), "off");
		assert.deepEqual(navigation, []);
	}
});
