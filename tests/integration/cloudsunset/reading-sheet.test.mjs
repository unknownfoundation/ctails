import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseHtml, readTextContent } from "../../../src/shared/build/html.mjs";
import { elementDescendants as elements } from "../../support/cloudsunset/element-descendants.mjs";
import { readSunsetFile } from "../../support/cloudsunset/read-sunset-file.mjs";

const DIALOG_SHEET_READING_PATTERN = /\bdialog-sheet-reading\b/;

const AWS_AMAZON_COM_AMAZONAWS_PATTERN =
	/(?:^|\.)(?:aws\.amazon\.com|amazonaws\.com)$/;

const EACH_PRODUCT_LISTS_FONTS_PATTERN =
	/Each product lists the fonts|The passages this page quotes/i;

const AWS_PUBLISHES_DOCUMENTATION_UNDER_PATTERN =
	/AWS publishes its documentation under/i;

const page = parseHtml(readSunsetFile("../../dist/cloudsunset/index.html"));

const all = elements(page);

const byId = (id) => all.find((node) => node.attributes.id === id);

const about = byId("about");

describe("Cloud Sunset family reading sheet", () => {
	it("publishes the family reading sheet and its Close button before scripts run", () => {
		assert.match(about.attributes.class, DIALOG_SHEET_READING_PATTERN);
		assert.ok("open" in about.attributes);
		assert.equal(byId(about.attributes["aria-labelledby"]).name, "h2");
		assert.equal(
			elements(about).find((node) => node.attributes["data-do"] === "close")
				?.name,
			"button",
		);
	});

	it("names each reading sheet section with a heading", () => {
		const sections = elements(about).filter((node) => node.name === "section");
		assert.deepEqual(
			sections.map((node) => node.attributes["data-part"]),
			["what", "facts", "privacy", "unofficial", "licences", "maker"],
		);
		assert.ok(
			sections.every(
				(node) => byId(node.attributes["aria-labelledby"])?.name === "h3",
			),
		);
	});

	it("credits AWS through named family source links", () => {
		const MIN_AWS_CREDITS = 5;
		const credits = elements(about).filter(
			(node) =>
				node.name === "a" &&
				!Object.hasOwn(node.attributes, "data-web-search") &&
				AWS_AMAZON_COM_AMAZONAWS_PATTERN.test(
					new URL(node.attributes.href).hostname,
				),
		);
		assert.ok(credits.length > MIN_AWS_CREDITS);
		assert.ok(credits.every((node) => node.attributes.class === "source-link"));
	});

	it("carries the AWS documentation notice as the reading sheet's licence copy", () => {
		assert.doesNotMatch(
			readTextContent(about),
			EACH_PRODUCT_LISTS_FONTS_PATTERN,
		);
		const licence = elements(about).find(
			(node) => node.attributes["data-notice"] === "text-licence",
		);
		assert.match(
			readTextContent(licence),
			AWS_PUBLISHES_DOCUMENTATION_UNDER_PATTERN,
		);
	});
});
