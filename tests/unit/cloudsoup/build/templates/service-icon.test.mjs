import assert from "node:assert/strict";
import { it } from "node:test";
import {
	listMarkupNodes,
	parseHtml,
} from "../../../../../src/shared/build/html.mjs";
import { signs } from "../../../../fixtures/cloudsoup/reference-presentation.mjs";

const ARCH_MADE_UP_SVG_PATTERN = /\/Arch_Made-Up_64\.svg$/;

const { renderServiceIcon: icon } = signs;

const AT = "cloudsoup/storage/amazon-ebs/index.html";

const text = (value, ref) => ({ text: value, ref });

it("uses a service’s own icon or its own initial", () => {
	const matched = {
		icon: "Arch_Made-Up_64.svg",
		name: text("Amazon Juniper", "made#juniper.name"),
	};
	const unmatched = { icon: null, name: text("AWS Wren", "made#wren.name") };
	const first = [...listMarkupNodes(parseHtml(icon(matched, 32, AT)))];
	const second = [...listMarkupNodes(parseHtml(icon(unmatched, 32, AT)))];
	assert.match(
		first.find((node) => node.name === "img").attributes.src,
		ARCH_MADE_UP_SVG_PATTERN,
	);
	assert.equal(
		second.some((node) => node.name === "img"),
		false,
	);
	assert.equal(
		second.find((node) => node.attributes?.class === "well letter-tile")
			.attributes["data-initial-field"],
		"made#wren.name",
	);
	assert.equal(
		second.find((node) => node.name === "text").children[0].text,
		"W",
	);
	assert.equal(second.find((node) => node.name === "text").attributes.y, "23");
});
