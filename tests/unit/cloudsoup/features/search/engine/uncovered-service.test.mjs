import assert from "node:assert/strict";
import { it } from "node:test";
import { buildUncoveredService } from "../../../../../../src/cloudsoup/features/search/engine/uncovered-service.mjs";

const entry = {
	id: "service",
	name: "Service",
	summary: "Retiring",
	replacement_status: "none-named",
	replacement: null,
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
			id: "service",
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

it("names a page with a null role and omits the page with an unknown role", () => {
	assert.deepEqual(
		buildUncoveredService({
			...entry,
			page: "https://aws.example",
			page_role: null,
		}).source,
		{ address: "https://aws.example", label: "source.awsPage" },
	);
	assert.equal(
		buildUncoveredService({
			...entry,
			page: "https://aws.example",
			page_role: "unknown",
		}).source,
		null,
	);
});

it("omits a replacement with an unknown status", () => {
	assert.equal(
		buildUncoveredService({ ...entry, replacement_status: "made-up" })
			.replacement,
		null,
	);
});

it("omits a named replacement whose record holds no name", () => {
	assert.equal(
		buildUncoveredService({
			...entry,
			replacement_status: "named",
			replacement: null,
		}).replacement,
		null,
	);
});
