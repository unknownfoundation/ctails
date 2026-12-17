import assert from "node:assert/strict";
import { test } from "node:test";
import { buildInstalledRecordValues } from "../../../../shared/testing/fixtures/installed-record-values.mjs";

const sunset = "data/cloudsunset/";

test("a non-null historical version service must resolve in Soup", () => {
	const values = buildInstalledRecordValues();

	values.checkRecordPlant(
		sunset + "register/versions.json",
		(rows) => {
			rows[1].record.version_service = "nonexistent-review-service";
		},
		{
			diagnostic:
				/\$\[1\]\.record\.version_service: no Soup service for nonexistent-review-service$/,
		},
	);
});

test("another existing service cannot keep Lambda artwork", () => {
	const values = buildInstalledRecordValues();

	values.checkRecordPlant(
		sunset + "register/versions.json",
		(rows) => {
			rows[1].record.version_service = "amazon-efs";
		},
		{
			diagnostic:
				/\$\[1\]\.icon: artwork must belong to the service of lambda-java11/,
		},
	);
});

test("a service without package artwork cannot keep Lambda artwork", () => {
	const values = buildInstalledRecordValues();

	values.checkRecordPlant(
		sunset + "register/versions.json",
		(rows) => {
			rows[1].record.version_service = "amazon-swf";
		},
		{
			diagnostic:
				/\$\[1\]\.icon: artwork must belong to the service of lambda-java11 \(expected null\)$/,
		},
	);
});

test("the resolved historical icon must also be on disk", () => {
	const values = buildInstalledRecordValues();
	const { stdout } = values.checkWithoutFile(
		"src/shared/assets/icons/aws/Arch_AWS-Lambda_64.svg",
	);
	assert.match(
		stdout,
		/register\/versions\.json: \$\[1\]\.icon\.file: .*Arch_AWS-Lambda_64\.svg/,
	);
});
