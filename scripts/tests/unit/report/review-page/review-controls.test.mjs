import assert from "node:assert/strict";
import { it, describe } from "node:test";
import {
	matchingPairs,
	reviewVerdicts,
} from "../../../../report/review-page/review-controls.mjs";

it("retains allowed verdicts by stable group when the run's cases are regenerated", () => {
	const key = "frame-review/accepted";
	const state = new Map([
		[
			key,
			JSON.stringify({
				first: { verdict: "better", note: "Preserved" },
				second: { verdict: "unknown", note: 12 },
			}),
		],
	]);
	const groups = [
		{ id: "first", pairs: [{ id: "pair-3" }] },
		{ id: "second", pairs: [] },
	];
	const review = reviewVerdicts({
		run: "accepted",
		groups,
		storage: () => ({
			getItem: (name) => state.get(name),
			setItem: (name, value) => state.set(name, value),
		}),
		report: () => assert.fail("available storage must not report a failure"),
	});

	assert.deepEqual(
		review.entries.map(({ verdict, note }) => [verdict, note]),
		[
			["better", "Preserved"],
			["", ""],
		],
	);
	review.save(review.entries[1], "same", "Kept");
	assert.deepEqual(JSON.parse(state.get(key)), {
		first: { verdict: "better", note: "Preserved" },
		second: { verdict: "same", note: "Kept" },
	});
	assert.deepEqual(JSON.parse(review.json()), {
		run: "accepted",
		groups: review.entries,
	});
});

it("keeps a verdict exportable when storage refuses reads and writes", () => {
	const messages = [];
	const review = reviewVerdicts({
		run: "accepted",
		groups: [{ id: "first", pairs: [] }],
		storage: () => {
			throw Error("unavailable");
		},
		report: (message) => messages.push(message),
	});
	review.save(review.entries[0], "worse", "Compare again");
	assert.equal(JSON.parse(review.json()).groups[0].note, "Compare again");
	assert.deepEqual(messages, [
		"Browser storage is unavailable or unreadable. Export to keep your verdicts.",
		"Browser storage could not save this edit. Export to keep your verdicts.",
	]);
});

it("selects an anchored pair among matches and falls back to the first visible pair", () => {
	const first = {
		id: "pair-1",
		dataset: { site: "cloudsunset", width: "360" },
	};
	const second = { id: "pair-2", dataset: { site: "cloudsoup", width: "360" } };
	const third = { id: "pair-3", dataset: { site: "cloudsoup", width: "1440" } };
	const pairs = [first, second, third];
	const filters = [
		{ dataset: { filter: "site" }, value: "cloudsoup" },
		{ dataset: { filter: "width" }, value: "" },
	];
	assert.deepEqual(matchingPairs(pairs, filters, "#pair-3"), {
		matches: [second, third],
		selected: third,
	});
	assert.deepEqual(matchingPairs(pairs, filters, "#pair-1"), {
		matches: [second, third],
		selected: second,
	});
	filters[1].value = "768";
	assert.deepEqual(matchingPairs(pairs, filters, "#pair-3"), {
		matches: [],
		selected: undefined,
	});
});

const groups = [
	{ id: "first", pairs: [{ id: "pair-1" }, { id: "pair-3" }] },
	{ id: "other", pairs: [{ id: "pair-2" }] },
];

describe("review controls", () => {
	it("restores notes by group across a reorder and exports every occurrence, even unreviewed groups", () => {
		const values = new Map();
		const storage = () => ({
			getItem: (key) => values.get(key),
			setItem: (key, value) => values.set(key, value),
		});
		const review = reviewVerdicts({
			run: "run",
			groups,
			storage,
			report: assert.fail,
		});
		review.save(review.entries[0], "better", "Legible at 360.");
		const restored = reviewVerdicts({
			run: "run",
			groups: [...groups].reverse(),
			storage,
			report: assert.fail,
		});
		assert.deepEqual(JSON.parse(restored.json()), {
			run: "run",
			groups: [
				{ ...groups[1], verdict: "", note: "" },
				{ ...groups[0], verdict: "better", note: "Legible at 360." },
			],
		});
		assert.equal(
			reviewVerdicts({
				run: "another run",
				groups,
				storage,
				report: assert.fail,
			}).entries[0].note,
			"",
		);
	});

	it("shows the linked occurrence or the first that satisfies site, width and runner together", () => {
		const pair = (id, [site, width, runner]) => ({
			id,
			dataset: { site, width, runner },
		});
		const pairs = [
			pair("a", ["soup", "360", "frames"]),
			pair("b", ["forest", "1440", "presses"]),
			pair("c", ["soup", "1440", "presses"]),
			pair("d", ["soup", "1440", "presses"]),
		];
		const filters = Object.entries({
			site: "soup",
			width: "1440",
			runner: "presses",
		}).map(([filter, value]) => ({ dataset: { filter }, value }));
		const linked = matchingPairs(pairs, filters, "#d");
		assert.deepEqual(
			linked.matches.map((p) => p.id),
			["c", "d"],
		);
		assert.equal(linked.selected.id, "d");
		assert.equal(matchingPairs(pairs, filters, "#a").selected.id, "c");
		filters[2].value = "motion";
		assert.equal(matchingPairs(pairs, filters, "").selected, undefined);
	});
});
