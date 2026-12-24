import assert from "node:assert/strict";
import { it } from "node:test";
import { buildUncoveredService } from "../../../../../../src/cloudsoup/features/search/engine/uncovered-service.mjs";

const ROLE_UNKNOWN_PATTERN = /role unknown/;
const REPLACEMENT_STATUS_MADE_UP_PATTERN = /replacement status made-up/;
const HOLDS_NONE_PATTERN = /holds none/;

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
		buildUncoveredService({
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
		buildUncoveredService({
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
			buildUncoveredService({
				...entry,
				page: "https://aws.example",
				page_role: "unknown",
			}),
		new RegExp(ROLE_UNKNOWN_PATTERN),
	);
});

it("refuses a replacement with an unknown status", () => {
	assert.throws(
		() => buildUncoveredService({ ...entry, replacement_status: "made-up" }),
		new RegExp(REPLACEMENT_STATUS_MADE_UP_PATTERN),
	);
});

it("refuses a named replacement whose record holds no name", () => {
	assert.throws(
		() =>
			buildUncoveredService({
				...entry,
				replacement_status: "named",
				replacement: null,
			}),
		new RegExp(HOLDS_NONE_PATTERN),
	);
});
