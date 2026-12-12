// A verdict belongs to the group for one run. Filters select an occurrence satisfying all three choices.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { matchingPairs, reviewVerdicts } from "../../lib/review-controls.mjs";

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
		const review = reviewVerdicts("run", groups, storage, assert.fail);
		review.save(review.entries[0], "better", "Legible at 360.");
		const restored = reviewVerdicts(
			"run",
			[...groups].reverse(),
			storage,
			assert.fail,
		);
		assert.deepEqual(JSON.parse(restored.json()), {
			run: "run",
			groups: [
				{ ...groups[1], verdict: "", note: "" },
				{ ...groups[0], verdict: "better", note: "Legible at 360." },
			],
		});
		assert.equal(
			reviewVerdicts("another run", groups, storage, assert.fail).entries[0]
				.note,
			"",
		);
	});

	it("retains edits for export and reports when file storage is unavailable", () => {
		const messages = [];
		const review = reviewVerdicts(
			"run",
			groups,
			() => {
				throw new Error("unavailable");
			},
			(message) => messages.push(message),
		);
		review.save(review.entries[1], "worse", "Text shifted.");
		const result = JSON.parse(review.json());
		assert.equal(result.groups[1].note, "Text shifted.");
		assert.equal(result.groups[1].verdict, "worse");
		assert.equal(messages.length, 2);
	});

	it("shows the linked occurrence or the first that satisfies site, width and runner together", () => {
		const pair = (id, site, width, runner) => ({
			id,
			dataset: { site, width, runner },
		});
		const pairs = [
			pair("a", "soup", "360", "frames"),
			pair("b", "forest", "1440", "presses"),
			pair("c", "soup", "1440", "presses"),
			pair("d", "soup", "1440", "presses"),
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
