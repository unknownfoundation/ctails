import assert from "node:assert/strict";
import { it } from "node:test";
import { buildAboutView } from "../../../../../src/cloudsoup/features/about/about-view.mjs";
import { renderFieldDay } from "../../../../../src/cloudsoup/build/templates/field-markup.mjs";
import { renderField } from "../../../../../src/cloudsoup/build/templates/render-field.mjs";
import {
	aboutWords,
	formatWordPair,
	renderLabelledWord,
} from "../../../../../src/cloudsoup/build/content/locales.mjs";
import {
	renderNamedOutwardLink,
	renderOutwardLink,
} from "../../../../../src/cloudsoup/build/templates/outward-links.mjs";
import {
	awsAddresses,
	bundledAssets,
	siteIdentity,
} from "../../../../../src/cloudsoup/build/content/read-reference.mjs";
import { renderNamedSource } from "../../../../../src/cloudsoup/build/content/sources.mjs";

function renderAbout(assets) {
	const view = buildAboutView({
		aboutWords,
		awsAddresses,
		bundledAssets: assets,
		formatWordPair,
		renderField,
		renderFieldDay,
		renderLabelledWord,
		renderNamedOutwardLink,
		renderNamedSource,
		renderOutwardLink,
		siteIdentity,
	});
	return view.renderAboutSheet();
}

it("keeps the opening About heading and credit address inside the reading dialog", () => {
	const markup = renderAbout(bundledAssets);
	assert.match(markup, /<dialog[^>]+id="about"[^>]+open/);
	assert.match(markup, /id="about-h"/);
	assert.match(markup, /id="ab-licences"/);
});

const licence = "https://example.test/font-licence";
const otherLicence = "https://example.test/other-licence";
const firstFont = {
	id: "besley",
	licence: "ofl-1.1",
	licenceAddress: licence,
	sourceAddress: "https://example.test/source-a",
};
const secondFont = {
	id: "outfit",
	licence: "ofl-1.1",
	licenceAddress: licence,
	sourceAddress: "https://example.test/source-b",
};

it("lists two fonts under one shared licence while preserving each source", () => {
	const markup = renderAbout([firstFont, secondFont]);
	assert.match(markup, /data-label="credits.faces"/);
	assert.equal(markup.split(`href="${licence}"`).length, 2);
	assert.match(
		markup,
		/href="https:\/\/example.test\/source-a"[^>]*>.*data-label="credits.besley"/,
	);
	assert.match(
		markup,
		/href="https:\/\/example.test\/source-b"[^>]*>.*data-label="credits.outfit"/,
	);
});

it("renders each font's own licence when either the word or address differs", () => {
	for (const varied of [
		{ ...secondFont, licenceAddress: otherLicence },
		{ ...secondFont, licence: "mit" },
	]) {
		const markup = renderAbout([firstFont, varied]);
		assert.match(markup, /data-label="attribution.fonts"/);
		assert.doesNotMatch(markup, /data-label="credits.faces"/);
		assert.equal(
			(
				markup.match(
					/data-closed-set="cloudsoup\/index#bundled_assets\[\]\.licence"/g,
				) ?? []
			).length,
			2,
		);
	}
});

it("keeps an icon package's distinct source and licence out of the font list", () => {
	const icon = {
		id: "architecture-icons",
		licence: "aws-icon-terms",
		licenceAddress: otherLicence,
		sourceAddress: "https://example.test/icons",
	};
	const markup = renderAbout([icon]);
	assert.doesNotMatch(
		markup,
		/data-label="attribution.fonts"|data-label="credits.faces"/,
	);
	assert.match(
		markup,
		/href="https:\/\/example.test\/icons"[^>]*>.*data-label="credits.iconsPackage"/,
	);
	assert.match(markup, /href="https:\/\/example.test\/other-licence"/);
});

it("counts the icon package address once when it is also its licence", () => {
	const address = "https://example.test/icons-and-terms";
	const icon = {
		id: "architecture-icons",
		licence: "aws-icon-terms",
		licenceAddress: address,
		sourceAddress: address,
	};
	const markup = renderAbout([icon]);
	assert.equal(markup.split(`href="${address}"`).length, 2);
	assert.match(markup, /data-notice="icons"/);
});
