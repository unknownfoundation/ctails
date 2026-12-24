import assert from "node:assert/strict";
import { it } from "node:test";
import { buildBundledAssetCredits } from "../../../../src/shared/windows/bundled-credits.mjs";
import {
	renderAwsDocumentation,
	renderAwsLicences,
	renderBundledCredits,
} from "../../../../src/shared/windows/credits.mjs";
import {
	listElements,
	readTextContent,
} from "../../../support/shared/read-family-markup.mjs";

const EXAMPLE_TEXT_PATTERN = /^example\.text/;

const aws = {
	documentation: "/documentation",
	glossary: "/glossary",
	lifecycle_changes: "/lifecycle",
	documentation_licence: "/own-licence",
	trademark_guidelines: "/marks",
	architecture_icons: "/icons",
	site_terms: "/terms",
};

const readWord = (key) =>
	({ "credits.documentation": "Docs & guides" })[key] ?? key;

const outLink = (href, words) =>
	`<a href="${href}" target="_blank">${words}</a>`;

const links = (html) =>
	listElements(html, "a").map(({ attributes }) => attributes.href);

it("draws the documentation, glossary and lifecycle destinations with their escaped words", () => {
	const markup = renderAwsDocumentation({ aws, readWord, outLink });

	assert.deepEqual(links(markup), [
		"/documentation",
		"/glossary",
		"/lifecycle",
	]);
	assert.equal(readTextContent(listElements(markup, "a")[0]), "Docs & guides");
});

it("gives text licensing, AWS marks and the code licence their own paragraphs", () => {
	const markup = renderAwsLicences({
		aws,
		readWord,
		outLink,
		licenceWordKey: "example.text",
	});

	assert.deepEqual(
		listElements(markup, "p").map(
			({ attributes }) => attributes["data-notice"],
		),
		["text-licence", "marks", "code-licence"],
	);
	assert.deepEqual(links(markup), ["/own-licence", "/marks"]);
	assert.match(
		readTextContent(listElements(markup, "p")[0]),
		EXAMPLE_TEXT_PATTERN,
	);
});

it("credits a shared font licence once and keeps the separate icon package and terms links", () => {
	const font = { licence: "ofl-1.1", licence_address: "/font-terms" };
	const icon = {
		id: "architecture-icons",
		source_address: "/icon-package",
		licence_address: "/icons",
	};
	const assets = [
		icon,
		{ ...font, id: "besley", source_address: "/besley" },
		{ ...font, id: "outfit", source_address: "/outfit" },
	];
	const options = {
		product: "cloudsoup",
		aws,
		credits: buildBundledAssetCredits(assets, aws),
		readWord,
		outLink,
	};

	assert.deepEqual(links(renderBundledCredits(options)), [
		"/font-terms",
		"/besley",
		"/outfit",
		"/icons",
		"/icon-package",
		"/terms",
	]);
	assert.deepEqual(
		links(
			renderBundledCredits({
				...options,
				credits: buildBundledAssetCredits([icon], aws),
			}),
		),
		["/icons", "/icon-package", "/terms"],
	);
});
