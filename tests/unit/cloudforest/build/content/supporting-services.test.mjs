import assert from "node:assert/strict";
import { it } from "node:test";
import { forest } from "../../../../../src/cloudforest/build/content/page-data.mjs";
import { listSupportingServices } from "../../../../../src/cloudforest/build/content/supporting-services.mjs";
import { readPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";
import { buildAreaCardRecords } from "../../../../fixtures/cloudforest/area-card-records.mjs";

const serviceNames = new Map([["amazon-s3", "Amazon S3"]]);

const buildCardAddress = ({ service }, pointer) => `${service}#${pointer}`;

it("lists each supporting service once under its card address", () => {
	assert.deepEqual(
		listSupportingServices(
			[
				{ card: { service: "amazon-s3" }, pointer: "rules" },
				{ card: { service: "amazon-s3" }, pointer: "rules" },
			],
			{ serviceNames, buildCardAddress },
		),
		[["amazon-s3#rules", "Amazon S3"]],
	);
});

it("reads a term row by its own form and lists no service for it", () => {
	assert.deepEqual(
		listSupportingServices(
			[
				{
					card: { area: "storage", term: "bucket" },
					pointer: "terms/storage/bucket",
				},
				{ card: { service: "amazon-s3" }, pointer: "rules" },
			],
			{ serviceNames, buildCardAddress },
		),
		[["amazon-s3#rules", "Amazon S3"]],
	);
});

it("keeps the address of a supporting service whose authored name is blank", () => {
	assert.deepEqual(
		listSupportingServices(
			[{ card: { service: "amazon-s3" }, pointer: "rules" }],
			{ serviceNames: new Map([["amazon-s3", ""]]), buildCardAddress },
		),
		[["amazon-s3#rules", ""]],
	);
});

it("builds an area card whose thread holds a term row with the service rows alone as its supporting services", () => {
	readPageInputs();
	const [dealt] = forest.parts[0].cards;
	const original = forest.pages[dealt.id];
	const [withoutTerm] = buildAreaCardRecords([dealt]);
	forest.pages[dealt.id] = {
		...original,
		thread: [
			...original.thread,
			{
				card: { area: dealt.area, term: "bucket" },
				pages: original.thread[0].pages,
				pointer: `terms/${dealt.area}/bucket`,
			},
		],
	};
	try {
		const [withTerm] = buildAreaCardRecords([dealt]);
		assert.ok(withTerm.page.soup.length > 0);
		assert.deepEqual(withTerm.page.soup, withoutTerm.page.soup);
		assert.deepEqual(withTerm.page.soupNames, withoutTerm.page.soupNames);
	} finally {
		forest.pages[dealt.id] = original;
	}
});

it("keeps a card while omitting its absent supporting service", () => {
	readPageInputs();
	const [dealt] = forest.parts[0].cards;
	const original = forest.pages[dealt.id];
	const [before] = buildAreaCardRecords([dealt]);
	forest.pages[dealt.id] = {
		...original,
		thread: [
			...original.thread,
			{
				card: { service: "absent-service", area: dealt.area },
				pointer: "rules",
				pages: [],
			},
		],
	};
	try {
		const [card] = buildAreaCardRecords([dealt]);
		assert.equal(card.id, dealt.id);
		assert.deepEqual(card.page.soup, before.page.soup);
		assert.deepEqual(card.page.soupNames, before.page.soupNames);
		assert.deepEqual(card.page.sources, before.page.sources);
	} finally {
		forest.pages[dealt.id] = original;
	}
});

it("keeps a card whose lawful empty thread has no AWS source", () => {
	readPageInputs();
	const [dealt] = forest.parts[0].cards;
	const original = forest.pages[dealt.id];
	forest.pages[dealt.id] = { ...original, thread: [], quote: null };
	try {
		const [card] = buildAreaCardRecords([dealt]);
		assert.equal(card.id, dealt.id);
		assert.deepEqual(card.page.sources, []);
		assert.deepEqual(card.page.prompt, original.prompt);
	} finally {
		forest.pages[dealt.id] = original;
	}
});
