// Confirmed answers, refusal of storage and isolation between products and origins.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { storeOf } from "../../../fixtures/cloudballoon/quiz-fixtures.mjs";

const openCurrentHistory = async (reportUnavailable) => {
	const { answers } = await subject();
	const store = storeOf({ [`${key}A`]: value(["a"]) });
	const notices = [];
	const history = answers({
		areas,
		store,
		fingerprint: "current",
		notice: () => notices.push("lost"),
		...(reportUnavailable && {
			unavailable: () => notices.push("unavailable"),
		}),
	});
	return { store, notices, history };
};

const GONE_PATTERN = /gone/;
const UNKNOWN_PATTERN = /unknown/;

const subject = () =>
	import("../../../../src/cloudballoon/adapters/answer-history.mjs").then(
		({ buildAnswerHistory, buildBrowserAnswerHistory }) => ({
			answers: buildAnswerHistory,
			buildBrowserAnswerHistory,
		}),
	);
const key = "cloudballoon.answered.";
const value = (ids) => JSON.stringify({ v: 2, fingerprint: "current", ids });
const areas = { A: ["a", "b", "c"], B: ["d"] };
describe("Confirmed answers by area", () => {
	it("Validate the version and IDs against the current area on every read", async () => {
		const { answers } = await subject();
		for (const raw of [
			"{",
			"null",
			"[]",
			"{}",
			'{"v":1,"ids":2}',
			'{"v":1,"ids":[2,"a"]}',
			'{"v":2,"ids":["a"]}',
		]) {
			const store = storeOf({ [`${key}A`]: raw });
			const history = answers({ fingerprint: "current", areas, store });
			assert.deepEqual(history.readAnsweredIds("A"), []);
			history.saveAnsweredId("A", "b");
			assert.equal(store.getItem(`${key}A`), value(["b"]));
		}
		const store = storeOf({ [`${key}A`]: value(["gone", "a", "a"]) });
		const history = answers({
			fingerprint: "current",
			areas: { A: ["b", "a"], B: ["gone"] },
			store,
		});
		assert.deepEqual(history.readAnsweredIds("A"), ["a"]);
		assert.deepEqual(history.readAnsweredIds("B"), []);
		assert.equal(store.getItem(`${key}A`), value(["gone", "a", "a"]));
		history.saveAnsweredId("A", "b");
		assert.equal(store.getItem(`${key}A`), value(["a", "b"]));
		assert.deepEqual(history.readAnsweredIds("A"), ["a", "b"]);
		assert.throws(
			() => history.saveAnsweredId("A", "gone"),
			new RegExp(GONE_PATTERN),
		);
		assert.throws(
			() => history.readAnsweredIds("unknown"),
			new RegExp(UNKNOWN_PATTERN),
		);
	});
	it("A second tab merges the last completed write before adding", async () => {
		const { answers } = await subject();
		const store = storeOf({ [`${key}A`]: value(["a"]) });
		const one = answers({ fingerprint: "current", areas, store }),
			two = answers({ fingerprint: "current", areas, store });
		const openDraw = two.readAnsweredIds("A");
		assert.deepEqual(one.readAnsweredIds("A"), ["a"]);
		one.saveAnsweredId("A", "b");
		two.saveAnsweredId("A", "c");
		assert.deepEqual(one.readAnsweredIds("A"), ["a", "b", "c"]);
		assert.deepEqual(openDraw, ["a"]);
		two.saveAnsweredId("A", "a");
		assert.equal(store.getItem(`${key}A`), value(["b", "c", "a"]));
	});
});

it("keeps surviving answers after a redeploy and drops the corrupt area while retaining healthy progress", async () => {
	const { answers } = await subject();
	const store = storeOf({
		[`${key}A`]: JSON.stringify({
			v: 2,
			fingerprint: "old",
			ids: ["gone", "b", "retired"],
		}),
		[`${key}B`]: value(["d"]),
	});
	let notices = 0;
	const open = () =>
		answers({ areas, fingerprint: "current", store, notice: () => notices++ });
	let history = open();
	assert.deepEqual(history.readAnsweredIds("A"), ["b"]);
	assert.equal(store.getItem(`${key}A`), value(["b"]));
	assert.equal(notices, 0);
	store.setItem(`${key}B`, "{");
	history = open();
	assert.deepEqual(history.readAnsweredIds("B"), []);
	assert.deepEqual(history.readAnsweredIds("A"), ["b"]);
	assert.equal(notices, 1);
	assert.deepEqual(open().readAnsweredIds("B"), []);
	assert.equal(notices, 1);
});

it("keeps an answered question when its old area disappears or the question changes area", async () => {
	const { answers } = await subject();
	const older = (ids) => JSON.stringify({ v: 2, fingerprint: "previous", ids });
	const store = storeOf({
		[`${key}Retired`]: older(["c", "removed"]),
		[`${key}A`]: older(["d", "b"]),
		[`${key}B`]: value([]),
	});
	let notices = 0;
	const history = answers({
		areas,
		fingerprint: "current",
		store,
		notice: () => notices++,
	});
	assert.deepEqual(history.readAnsweredIds("A").sort(), ["b", "c"]);
	assert.deepEqual(history.readAnsweredIds("B"), ["d"]);
	assert.equal(store.getItem(`${key}Retired`), null);
	assert.equal(notices, 0);
});

for (const [name, raw] of [
	["another format", '{"v":7,"ids":["a"]}'],
	["corrupt JSON", "{"],
	["a corrupt legacy record", '{"v":1,"ids":["a",2]}'],
]) {
	it(`${name} drops the corrupt area and shows the lost-progress notice once`, async () => {
		const { answers } = await subject();
		const store = storeOf({
			[`${key}A`]: raw,
			[`${key}B`]: value(["d"]),
			unrelated: "keep",
		});
		const notices = [];
		const open = () =>
			answers({
				areas,
				fingerprint: "current",
				store,
				notice: () => notices.push("lost"),
				unavailable: () => notices.push("unavailable"),
			});
		const history = open();
		assert.deepEqual(history.readAnsweredIds("A"), []);
		assert.deepEqual(history.readAnsweredIds("B"), ["d"]);
		assert.equal(store.getItem(`${key}A`), null);
		assert.equal(store.getItem(`${key}B`), value(["d"]));
		assert.equal(store.getItem("unrelated"), "keep");
		assert.deepEqual(open().readAnsweredIds("B"), ["d"]);
		assert.deepEqual(notices, ["lost"]);
	});
}

for (const [area, expected] of [
	["A", ["a"]],
	["B", []],
]) {
	it(
		(expected.length ? "a current" : "a missing") +
			" record opens silently and keeps the neighbouring area",
		async () => {
			const { store, notices, history } = await openCurrentHistory(true);
			assert.deepEqual(history.readAnsweredIds(area), expected);
			assert.equal(store.getItem(`${key}B`), null);
			assert.equal(store.getItem(`${key}A`), value(["a"]));
			assert.deepEqual(notices, []);
		},
	);
}

it("a previous-format record keeps every surviving id in its current area and rewrites it silently", async () => {
	const { answers } = await subject();
	const store = storeOf({
		[`${key}Old`]: '{"v":1,"ids":["gone","a","d","a"]}',
		[`${key}A`]: value(["b"]),
	});
	const notices = [];
	const history = answers({
		areas,
		store,
		fingerprint: "current",
		notice: () => notices.push("lost"),
	});
	assert.deepEqual(history.readAnsweredIds("A"), ["b", "a"]);
	assert.deepEqual(history.readAnsweredIds("B"), ["d"]);
	assert.equal(store.getItem(`${key}Old`), null);
	assert.equal(store.getItem(`${key}A`), value(["b", "a"]));
	assert.equal(store.getItem(`${key}B`), value(["d"]));
	assert.deepEqual(notices, []);
});

it("a previous-build tab can finish more writes after the new tab migrates", async () => {
	const { answers } = await subject();
	const store = storeOf({ [`${key}A`]: '{"v":1,"ids":["a"]}' });
	// Two tab-local storage objects address the same origin. The old writer still emits v1.
	const oldTab = { setItem: store.setItem };
	const notices = [];
	const currentTab = answers({
		areas,
		store,
		fingerprint: "current",
		notice: () => notices.push("lost"),
	});
	assert.equal(store.getItem(`${key}A`), value(["a"]));
	for (const [id, kept] of [
		["b", ["a", "b"]],
		["c", ["a", "b", "c"]],
	]) {
		oldTab.setItem(`${key}A`, JSON.stringify({ v: 1, ids: ["removed", id] }));
		assert.deepEqual(currentTab.readAnsweredIds("A"), kept);
		assert.deepEqual(currentTab.readAnsweredIds("A"), kept);
		assert.equal(store.getItem(`${key}A`), value(kept));
	}
	assert.deepEqual(notices, []);
});

it("refreshing after a v1 tab writes a retired area recovers its surviving ids in their current groups", async () => {
	const { store, notices, history } = await openCurrentHistory(false);
	store.setItem(`${key}Retired`, '{"v":1,"ids":["d","removed"]}');
	history.loadPreviousProgress();
	assert.equal(store.getItem(`${key}Retired`), null);
	assert.deepEqual(history.readAnsweredIds("A"), ["a"]);
	assert.deepEqual(history.readAnsweredIds("B"), ["d"]);
	assert.equal(store.getItem(`${key}B`), value(["d"]));
	assert.deepEqual(notices, []);
});

for (const operation of ["getItem", "setItem"]) {
	it(
		"a refused " +
			operation +
			" keeps the visit playable with one quiet line and preserves saved areas",
		async () => {
			const { answers } = await subject();
			const store = storeOf({
				[`${key}A`]: value(["a"]),
				[`${key}B`]: value(["d"]),
			});
			const notices = [];
			const history = answers({
				areas,
				fingerprint: "current",
				store,
				notice: () => notices.push("lost"),
				unavailable: () => notices.push("unavailable"),
			});
			const working = store[operation];
			let attempts = 0;
			store[operation] = () => {
				attempts++;
				throw new DOMException(
					"Storage refused",
					operation === "getItem" ? "SecurityError" : "QuotaExceededError",
				);
			};
			history.saveAnsweredId("A", "b");
			history.saveAnsweredId("A", "c");
			assert.deepEqual(history.readAnsweredIds("A"), ["a", "b", "c"]);
			assert.deepEqual(history.readAnsweredIds("B"), ["d"]);
			assert.deepEqual(notices, ["unavailable"]);
			assert.equal(attempts, 1);
			store[operation] = working;
			assert.equal(store.getItem(`${key}A`), value(["a"]));
			assert.equal(store.getItem(`${key}B`), value(["d"]));
		},
	);
}

it("a refused first read leaves a fresh playable visit and shows only the quiet line", async () => {
	const { buildBrowserAnswerHistory } = await subject();
	const origin = {
		get localStorage() {
			throw new DOMException("Refused", "SecurityError");
		},
	};
	const notices = [];
	const history = buildBrowserAnswerHistory({
		catalogue: { areas, fingerprint: "current" },
		origin,
		notice: () => notices.push("lost"),
		unavailable: () => notices.push("unavailable"),
	});
	history.saveAnsweredId("A", "c");
	assert.deepEqual(history.readAnsweredIds("A"), ["c"]);
	assert.deepEqual(notices, ["unavailable"]);
});

it("a store that throws a plain denial also uses only the quiet line", async () => {
	const { answers } = await subject();
	const store = storeOf();
	store.getItem = () => {
		throw new Error("Storage disabled");
	};
	const notices = [];
	const history = answers({
		areas,
		store,
		fingerprint: "current",
		notice: () => notices.push("lost"),
		unavailable: () => notices.push("unavailable"),
	});
	assert.deepEqual(history.readAnsweredIds("A"), []);
	assert.deepEqual(notices, ["unavailable"]);
});

it("a code error while reporting a lost record reaches the caller unchanged", async () => {
	const { answers } = await subject();
	const store = storeOf({ [`${key}A`]: "{" });
	const failure = new TypeError("The notice renderer failed");
	assert.throws(
		() =>
			answers({
				areas,
				fingerprint: "current",
				store,
				notice() {
					throw failure;
				},
			}),
		(error) => error === failure,
	);
});

it("a malformed Balloon area is removed without resetting a valid neighboring area", async () => {
	const { answers } = await subject();
	const store = storeOf();
	store.setItem("cloudballoon.answered.one", "{");
	const healthy = JSON.stringify({ v: 2, fingerprint: "current", ids: ["b"] });
	store.setItem("cloudballoon.answered.two", healthy);
	const history = answers({
		store,
		areas: { one: ["a"], two: ["b"] },
		fingerprint: "current",
	});
	assert.deepEqual(history.readAnsweredIds("one"), []);
	assert.equal(store.getItem("cloudballoon.answered.one"), null);
	assert.deepEqual(history.readAnsweredIds("two"), ["b"]);
	assert.equal(store.getItem("cloudballoon.answered.two"), healthy);
});
