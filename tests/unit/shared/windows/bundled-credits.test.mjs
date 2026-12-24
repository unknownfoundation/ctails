import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildBundledAssetCredits,
	readLicenceWordKey,
} from "../../../../src/shared/windows/bundled-credits.mjs";

const UNKNOWN_ASSET_LICENCE_UNKNOWN_PATTERN = /Unknown asset licence unknown/;

const aws = { architecture_icons: "https://example.test/icons" };

const icon = {
	id: "architecture-icons",
	source_address: "https://example.test/download",
	licence_address: "https://example.test/icons",
};

const font = {
	id: "besley",
	licence: "ofl-1.1",
	licence_address: "https://example.test/font-terms",
};

it("separates icon credits from fonts and groups only identical font licences", () => {
	const second = { ...font, id: "separate-face" };
	const credits = buildBundledAssetCredits([font, icon, second], aws);

	assert.equal(credits.icon, icon);
	assert.equal(credits.hasOwnIconSource, true);
	assert.equal(credits.hasOwnIconLicence, false);
	assert.deepEqual(
		[...credits.fontRows],
		[
			{ asset: font, nameKey: "attribution.besley" },
			{ asset: second, nameKey: null },
		],
	);
	assert.equal(credits.first, font);
	assert.equal(credits.hasSharedLicence, true);
	assert.equal(buildBundledAssetCredits([icon], aws).hasSharedLicence, false);
	assert.equal(
		buildBundledAssetCredits(
			[icon, font, { ...second, licence_address: "/other" }],
			aws,
		).hasSharedLicence,
		false,
	);
});

it("counts each contractual or repeated icon destination once", () => {
	const siteTerms = "https://example.test/terms";
	const contract = { ...aws, site_terms: siteTerms };
	const contractual = buildBundledAssetCredits(
		[{ ...icon, source_address: siteTerms }],
		contract,
	);
	assert.equal(contractual.hasOwnIconSource, false);
	const sameLicence = buildBundledAssetCredits(
		[{ ...icon, licence_address: icon.source_address }],
		contract,
	);
	assert.equal(sameLicence.hasOwnIconSource, true);
	assert.equal(sameLicence.hasOwnIconLicence, false);
});

it("goes on without an icon credit that was left out, and names an unsupported licence", () => {
	const credits = buildBundledAssetCredits([font], aws);
	assert.equal(credits.icon, undefined);
	assert.equal(credits.hasOwnIconSource, false);
	assert.equal(credits.hasOwnIconLicence, false);
	assert.equal(readLicenceWordKey(font), "credits.facesLicence");
	assert.equal(
		readLicenceWordKey({ licence: "mit" }),
		"attribution.mitLicence",
	);
	assert.throws(
		() => readLicenceWordKey({ licence: "unknown" }),
		new RegExp(UNKNOWN_ASSET_LICENCE_UNKNOWN_PATTERN),
	);
});
