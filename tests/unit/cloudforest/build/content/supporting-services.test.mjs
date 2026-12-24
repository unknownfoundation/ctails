import assert from "node:assert/strict";
import { it } from "node:test";
import { startPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";
import { buildAreaCardRecords } from "../../../../../src/cloudforest/build/content/game-data.mjs";
import { forest } from "../../../../../src/cloudforest/build/content/page-data.mjs";
import { listSupportingServices } from "../../../../../src/cloudforest/build/content/supporting-services.mjs";

const NO_NAME_SUPPORTING_SERVICE_PATTERN =
	/No name for supporting service unknown/;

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

it("names a service row whose card has no known name", () => {
	assert.throws(
		() =>
			listSupportingServices(
				[{ card: { service: "unknown" }, pointer: "rules" }],
				{
					serviceNames,
					buildCardAddress,
				},
			),
		new RegExp(NO_NAME_SUPPORTING_SERVICE_PATTERN),
	);
});

it("builds an area card whose thread holds a term row with the service rows alone as its supporting services", () => {
	startPageInputs();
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
