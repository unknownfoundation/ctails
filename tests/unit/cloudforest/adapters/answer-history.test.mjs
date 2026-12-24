// Fresh records precede the saved answer history.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildAnswerHistory } from "../../../../src/cloudforest/adapters/answer-history.mjs";
import { storeFixture } from "../../../fixtures/cloudforest/table-fixtures.mjs";
import {
	buildPageNavigationProbe,
	installBrowserGlobals,
} from "../../../support/shared/install-browser-globals.mjs";

const AREAS = ["one", "two"];

describe("Answer history", () => {
	it("a repeat reveal writes no history and preserves the first-reveal order", () => {
		const raw = storeFixture(),
			store = raw;
		const history = buildAnswerHistory({ store, areas: { one: ["a", "b"] } });
		history.saveAnsweredId("one", "a");
		history.saveAnsweredId("one", "b");
		const key = "cloudforest.answered.one";
		const before = store.getItem(key);
		history.saveAnsweredId("one", "a");
		assert.deepEqual(raw.writes, [key, key]);
		assert.equal(store.getItem(key), before);
		assert.deepEqual(history.buildAnsweredIds("one"), ["a", "b"]);
	});

	it("a retired card is filtered only from the area that lost it", () => {
		const store = storeFixture();
		const original = buildAnswerHistory({
			store,
			areas: { one: ["retired", "first"], two: ["retired", "second"] },
		});
		original.saveAnsweredId("one", "retired");
		original.saveAnsweredId("one", "first");
		original.saveAnsweredId("two", "retired");
		original.saveAnsweredId("two", "second");
		const otherAreaKey = "cloudforest.answered.two";
		const otherAreaRecord = store.getItem(otherAreaKey);
		const revised = buildAnswerHistory({
			store,
			areas: { one: ["first"], two: ["retired", "second"] },
		});

		assert.deepEqual(revised.histories(AREAS), {
			one: ["first"],
			two: ["retired", "second"],
		});
		assert.equal(store.getItem(otherAreaKey), otherAreaRecord);
		assert.deepEqual(store.writes, [
			"cloudforest.answered.one",
			"cloudforest.answered.one",
			otherAreaKey,
			otherAreaKey,
		]);
	});
});

// Cloud Forest contract cases for answers.

const prefix = "cloudforest.answered.";

const manager = (raw) =>
	buildAnswerHistory({
		areas: { one: ["A", "B", "C", "D"], two: ["E"] },
		store: raw,
	});

describe("answers", () => {
	it("rereads concurrent additions and prunes retired IDs when the next card is answered right", () => {
		const raw = storeFixture(),
			a = manager(raw);
		raw.setItem(
			`${prefix}one`,
			JSON.stringify({ v: 1, ids: ["A", "B", "C", "retired"] }),
		);
		assert.deepEqual(a.buildAnsweredIds("one"), ["A", "B", "C"]);
		raw.setItem(
			`${prefix}one`,
			JSON.stringify({ v: 1, ids: ["A", "C", "D", "retired"] }),
		);
		a.saveAnsweredId("one", "B");
		assert.deepEqual(JSON.parse(raw.getItem(`${prefix}one`)), {
			v: 1,
			ids: ["A", "C", "D", "B"],
		});
	});
});

it("a malformed or legacy Forest answer record opens a lawful visit without navigation", (test) => {
	const { location, requests: navigation } = buildPageNavigationProbe();
	installBrowserGlobals(test, { location });
	for (const [raw, ids, remaining] of [
		["{", [], null],
		["[]", [], null],
		['{"v":1,"ids":["A",4]}', [], null],
		['{"v":1,"ids":["retired","B"]}', ["B"], '{"v":1,"ids":["retired","B"]}'],
		['{"v":1}', [], null],
		['{"v":1,"ids":["A"],"extra":7}', ["A"], '{"v":1,"ids":["A"],"extra":7}'],
		['{"v":0,"ids":["A"]}', [], null],
		['{"v":1,"ids":["C"]}', ["C"], '{"v":1,"ids":["C"]}'],
	]) {
		const store = storeFixture();
		store.setItem(`${prefix}one`, raw);
		store.setItem(`${prefix}two`, '{"v":1,"ids":["E"]}');
		store.setItem("sound", "off");
		const notices = [];
		const history = buildAnswerHistory({
			areas: { one: ["A", "B", "C", "D"], two: ["E"] },
			store,
			notice: () => notices.push("unavailable"),
		});
		assert.deepEqual(history.buildAnsweredIds("one"), ids, raw);
		assert.equal(store.getItem(`${prefix}one`), remaining, raw);
		assert.deepEqual(notices, []);
		history.saveAnsweredId("one", "D");
		assert.ok(history.buildAnsweredIds("one").includes("D"));
		assert.equal(store.getItem(`${prefix}two`), '{"v":1,"ids":["E"]}');
		assert.equal(store.getItem("sound"), "off");
		assert.deepEqual(navigation, []);
	}
});

it("reads the admitted answers and refuses an unknown area", () => {
	const history = buildAnswerHistory({
		areas: { compute: ["card:1"] },
		store: storeFixture(),
	});
	history.saveAnsweredId("compute", "card:1");
	assert.deepEqual(history.buildAnsweredIds("compute"), ["card:1"]);
	assert.throws(() => history.buildAnsweredIds("storage"), {
		message: "Unknown answer area storage",
	});
});
