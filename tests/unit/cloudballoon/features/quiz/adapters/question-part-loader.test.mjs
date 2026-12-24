import assert from "node:assert/strict";
import { it } from "node:test";
import {
	startQuestionPartLoader,
	readArea,
} from "../../../../../../src/cloudballoon/features/quiz/adapters/question-part-loader.mjs";
import {
	supplyQuizDocument,
	gzip,
} from "../../../../../fixtures/cloudballoon/browser-values.mjs";

const MISSING_PART_PATTERN = /missing part/;

it("passes through the first failure, retries the same ID and caches only a checked part", async (test) => {
	const calls = [];
	const area = {
		id: "storage",
		areaName: { name: "Storage", field: "areas#storage.name" },
		questions: [{ id: "sample" }],
		services: {},
		groups: {},
	};
	supplyQuizDocument(test, {
		documentElement: { dataset: { partList: "parts.json" } },
		window: {
			CTales: {
				parts: {
					start(config) {
						calls.push(config);
						return {
							load(id) {
								calls.push(["load", id]);
								return Promise.resolve({
									state: "failed",
									reason: "missing part",
								});
							},
							async retry(id) {
								calls.push(["retry", id]);
								return { state: "ready", content: gzip(area) };
							},
						};
					},
				},
			},
		},
	});
	startQuestionPartLoader();
	await assert.rejects(
		() => readArea("storage"),
		new RegExp(MISSING_PART_PATTERN),
	);
	assert.deepEqual(await readArea("storage", true), area);
	assert.deepEqual(await readArea("storage"), area);
	assert.deepEqual(calls, [
		{ base: "parts/", index: "parts.json" },
		["load", "storage"],
		["retry", "storage"],
	]);
});
