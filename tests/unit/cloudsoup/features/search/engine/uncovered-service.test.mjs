import assert from "node:assert/strict";
import { it } from "node:test";
import { prepareUncoveredService } from "../../../../../../src/cloudsoup/features/search/engine/uncovered-service.mjs";

const entry = {
	id: "service",
	name: "Service",
	summary: "Retiring",
	replacement_status: "none-named",
	status: "ending",
	refs: { name: "service.name", summary: "service.summary" },
};

it("labels an uncovered lifecycle-list entry and keeps its field sources", () => {
	assert.deepEqual(
		prepareUncoveredService({
			...entry,
			listed_on: "https://aws.example/lifecycle",
		}),
		{
			name: { text: "Service", ref: "service.name" },
			summary: { text: "Retiring", ref: "service.summary" },
			replacement: { named: null },
			status: {
				word: "status.retiring",
				value: "ending",
				set: "cloudsunset/register#retirements[].status",
			},
			source: {
				address: "https://aws.example/lifecycle",
				label: "source.lifecycleList",
			},
		},
	);
});

it("names an explicitly supplied successor by its original field", () => {
	assert.deepEqual(
		prepareUncoveredService({
			...entry,
			replacement_status: "named",
			replacement: "Next service",
			refs: { ...entry.refs, replacement: "service.replacement" },
		}).replacement,
		{ named: { text: "Next service", ref: "service.replacement" } },
	);
});

it("refuses an AWS page whose evidence role has no word", () => {
	assert.throws(
		() =>
			prepareUncoveredService({
				...entry,
				page: "https://aws.example",
				page_role: "unknown",
			}),
		/role unknown/,
	);
});

it("refuses a replacement with an unknown status", () => {
	assert.throws(
		() => prepareUncoveredService({ ...entry, replacement_status: "made-up" }),
		/replacement status made-up/,
	);
});

it("refuses a named replacement whose record holds no name", () => {
	assert.throws(
		() =>
			prepareUncoveredService({
				...entry,
				replacement_status: "named",
				replacement: null,
			}),
		/holds none/,
	);
});
