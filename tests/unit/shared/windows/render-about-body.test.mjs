import assert from "node:assert/strict";
import { it } from "node:test";
import { renderAboutBody } from "../../../../src/shared/windows/render-about-body.mjs";
import {
	listElements,
	readTextContent,
} from "../../../support/shared/read-family-markup.mjs";
import {
	aboutWords,
	readFamilyWordLabel,
} from "../../../support/shared/read-family-words.mjs";

const ENTRY_LINKS_PAGE_WHERE_PATTERN =
	/an entry links its page where it is known/;

const DATA_NOTICE_UNOFFICIAL_PATTERN = /data-notice="unofficial"/;

const ANSWERS_STAY_THIS_BROWSER_PATTERN = /Answers stay in this browser/;

it("keeps the product’s marked description in the first shared About section", () => {
	const description =
		'<p data-field="cloudsoup/index.json#tagline">AWS service reference</p>';
	const html = renderAboutBody({
		about: aboutWords,
		product: "cloudsoup",
		label: readFamilyWordLabel,
		description,
		maker: "<p>Maker link</p>",
	});
	assert.ok(
		listElements(html, "section")[0].children.some(
			(node) =>
				node.attributes?.["data-field"] === "cloudsoup/index.json#tagline",
		),
	);
});

it("passes through the marked licences and maker sections", () => {
	const options = {
		id: "details",
		product: "cloudsoup",
		label: readFamilyWordLabel,
		credits: "<p>Licence credit</p>",
		maker: "<p>Maker link</p>",
	};
	const sections = listElements(
		renderAboutBody({ ...options, about: { order: ["licences", "maker"] } }),
		"section",
	);
	assert.deepEqual(
		sections.map((section) => [
			section.attributes["aria-labelledby"],
			readTextContent(section),
		]),
		[
			["details-licences-heading", "Licences and creditsLicence credit"],
			["details-maker-heading", "Who makes itMaker link"],
		],
	);
});

it("draws the About sections in order and includes the product’s storage text", () => {
	const label = readFamilyWordLabel;
	const body = renderAboutBody({
		about: aboutWords,
		product: "cloudforest",
		label,
		privacy: "<p>Answers stay in this browser.</p>",
		facts: "<p>AWS references</p>",
		credits: "<p>Product credits</p>",
		maker: "<p>Maker link</p>",
	});

	assert.deepEqual(listElements(body, "h3").map(readTextContent), [
		"What this is",
		"Where the facts come from",
		"Privacy",
		"Unofficial",
		"Licences and credits",
		"Who makes it",
	]);
	assert.match(body, ANSWERS_STAY_THIS_BROWSER_PATTERN);
	assert.match(body, DATA_NOTICE_UNOFFICIAL_PATTERN);
});

it("names the retirement facts section and gives it the source policy", () => {
	const label = readFamilyWordLabel;
	const body = renderAboutBody({
		id: "about",
		about: aboutWords,
		product: "cloudsunset",
		factWordKeys: ["cloudsunsetSources", "cloudsunset"],
		label,
		maker: "<p>Maker</p>",
	});

	const facts = listElements(body, "section").find(
		(section) => section.attributes["data-part"] === "facts",
	);
	assert.equal(facts?.attributes["aria-labelledby"], "about-facts-heading");
	assert.ok(
		listElements(body, "h3").some(
			(heading) => heading.attributes.id === "about-facts-heading",
		),
	);
	assert.match(readTextContent(facts), ENTRY_LINKS_PAGE_WHERE_PATTERN);
	const unofficial = listElements(body, "section").find(
		(section) => section.attributes["data-part"] === "unofficial",
	);
	assert.ok(
		readTextContent(unofficial).includes(
			"This site is not affiliated with, endorsed by or sponsored by Amazon Web Services.",
		),
	);
});
