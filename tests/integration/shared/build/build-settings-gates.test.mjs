// Settings refusals cross the real gate entry before delivery reads the built page.
import assert from "node:assert/strict";
import { it } from "node:test";
import { resolveSiteBuildSettings } from "../../../../src/shared/build/places.mjs";
import { BUILT_EVIDENCE } from "../../../../scripts/check/built-evidence/settings.mjs";
import {
	buildSettingsFailureReport,
	readCheckBuildSettings,
} from "../../../../scripts/check/build-settings/read-build-settings.mjs";
import { checkDelivered } from "../../../../scripts/check/laws/check-laws.mjs";
import { runLaws } from "../../../../scripts/check/laws/laws.mjs";
import {
	buildValidInputs,
	resolveRegisteredField,
	writeField,
} from "../../../../scripts/shared/testing/fixtures/build-settings-values.mjs";
import {
	asRegistry,
	checkContext,
	checkFinding,
	consumer,
	PRODUCT,
} from "../../../support/shared/build-settings-gate.mjs";

const ROOT_PATH_PATTERN = /root path/;

const readLawsSettings = (inputs) =>
	readCheckBuildSettings(checkContext, {
		readSettings: ({
			product,
			root: rootPath,
			distributionFolder,
			requirements,
		}) =>
			resolveSiteBuildSettings(asRegistry(inputs), {
				product,
				root: rootPath,
				distributionFolder,
				requirements,
			}),
	});

it("the actual delivery command stops before checking a wrong address", () => {
	let deliveries = 0;
	const inspectDelivery = (inputs) =>
		runLaws([PRODUCT], {
			readContext: () => checkContext,
			readSettings: ({
				product,
				root: rootPath,
				distributionFolder,
				requirements,
			}) =>
				resolveSiteBuildSettings(asRegistry(inputs), {
					product,
					root: rootPath,
					distributionFolder,
					requirements,
				}),
			judgeLaws: (_args, _context, settings) => {
				deliveries++;
				const { findings } = checkDelivered(
					{
						site: PRODUCT,
						pages: [
							{
								path: "dist/cloudforest/index.html",
								kind: "html",
								text: '<html data-part-list="/wrong" data-board-views="missing.js"><body><section id="table"></section></body></html>',
							},
						],
					},
					BUILT_EVIDENCE.partDelivery,
					{ consumer, settings: settings.get(PRODUCT) },
				);
				return { code: Number(findings.length > 0), lines: findings };
			},
		});

	const badAddressOnly = inspectDelivery(buildValidInputs());
	assert.equal(badAddressOnly.code, 1);
	assert.match(badAddressOnly.lines.join("\n"), ROOT_PATH_PATTERN);
	assert.equal(deliveries, 1);
	checkFinding(
		inspectDelivery(
			writeField(resolveRegisteredField("scripts", "out"), false),
		),
		{
			field: "scripts.out",
			reason: "must be a relative output path inside the product",
		},
	);
	assert.equal(deliveries, 1);
});

it("reports malformed settings through the source-links report", () => {
	const inputs = writeField(resolveRegisteredField("scripts", "out"), false);
	const result = readLawsSettings(inputs);

	checkFinding(buildSettingsFailureReport("source-links", result.failure), {
		check: "source-links",
		field: "scripts.out",
		reason: "must be a relative output path inside the product",
	});
});

it("exits one with the original error when an entry settings module fails to load", () => {
	const problem = new Error("forest settings evaluation failed");
	assert.throws(
		() =>
			runLaws([PRODUCT], {
				readContext: () => checkContext,
				readSettings: () => {
					throw problem;
				},
				judgeLaws: () =>
					assert.fail("delivery was read after the settings error"),
			}),
		(error) => error === problem,
	);
});
