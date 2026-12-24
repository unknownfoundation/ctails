import assert from "node:assert/strict";
import { it } from "node:test";
import { checkRelations } from "../../../../check/product-records/check-record-relations.mjs";
import { checkSharedRecords } from "../../../../check/product-records/check-shared-records.mjs";
import { AWS_CREDIT_RECORDS } from "../../../../check/product-records/credit-records.mjs";
import { PRODUCT_RECORDS } from "../../../../check/product-records/settings.mjs";

it("reports an intake fingerprint that disagrees with the sibling product", () => {
	const product = "cloudforest";
	const source = PRODUCT_RECORDS.files.source;
	const findings = [];
	const products = new Map([
		[product, { records: new Map([[source, { fingerprint: "a" }]]) }],
		["cloudsoup", { records: new Map([[source, { fingerprint: "b" }]]) }],
	]);
	const reader = checkRelations("/record-values", products, {
		findings,
		settings: PRODUCT_RECORDS,
		sources: {},
	});

	checkSharedRecords(
		reader,
		{},
		{ product, creditRecords: AWS_CREDIT_RECORDS },
	);
	assert.deepEqual(findings, [
		'data/cloudforest/source.json: $.fingerprint: intake fingerprint must agree with cloudsoup (expected "b")',
	]);
});
