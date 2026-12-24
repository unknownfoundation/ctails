import assert from "node:assert/strict";
import { it } from "node:test";
import { areas } from "../../../../../src/cloudsoup/build/content/read-reference.mjs";
import {
	buildSearchPayload,
	masthead,
	readPageInputs,
	renderPagePhoneHead,
} from "../../../../../src/cloudsoup/build/templates/presentation.mjs";

readPageInputs();

it("builds only the requested areas when the caller supplies an explicit selection", () => {
	const area = areas.find(({ id }) => id === "storage");
	const index = buildSearchPayload([area], []);
	assert.equal(index.areas.length, 1);
	assert.equal(index.areas[0].headingId, "results-storage");
	assert.equal(index.areas[0].cards.length, area.services.length);
	assert.deepEqual(index.uncovered, []);
});

it("keeps the services of an area in the order the data gives them", () => {
	const area = areas.find(({ id }) => id === "storage");
	const services = [...area.services].reverse();
	const { cards } = buildSearchPayload([{ ...area, services }], []).areas[0];
	assert.deepEqual(
		cards.map(({ html }) =>
			services.findIndex(({ id }) => html.includes(`/${id}/`)),
		),
		services.map((_service, position) => position),
	);
});

const AREAS_ARIA_PATTERN =
	/aria-label="Areas" data-label-aria="areas\.heading"/;

const SEARCH_ARIA_PATTERN =
	/aria-label="Search" data-label-aria="search\.label"/;

it("the phone header names both controls and identifies the locale words behind their names", () => {
	const markup = renderPagePhoneHead();
	assert.match(markup, AREAS_ARIA_PATTERN);
	assert.match(markup, SEARCH_ARIA_PATTERN);
});

const DATA_BOWL_NAMES_S3_PATTERN =
	/data-bowl-names="S3 EBS".*<h1.*data-animated-press/;

const CLASS_MASTHEAD_CONTENT_HREF_PATTERN =
	/<a class="masthead-content" href="\.\.\/index.html"/;

const IMG_CLASS_MASTHEAD_LOGO_PATTERN =
	/<img class="masthead-logo" src="\.\.\/\.\.\/\.\.\/shared\/logos\/cloud-soup\.svg" alt="" width="72" height="72">/;

const H1_DATA_ANIMATED_PRESS_PATTERN = /<h1|data-animated-press/;

it("renders an animated home bowl and a linked card masthead", () => {
	readPageInputs();
	const view = masthead;
	assert.match(
		view.renderAreaMasthead("cloudsoup/storage/index.html", ["S3", "EBS"]),
		DATA_BOWL_NAMES_S3_PATTERN,
	);
	const card = view.renderCardMasthead("cloudsoup/storage/ebs/index.html", {
		id: "storage",
	});
	assert.match(card, CLASS_MASTHEAD_CONTENT_HREF_PATTERN);
	assert.match(card, IMG_CLASS_MASTHEAD_LOGO_PATTERN);
	assert.doesNotMatch(card, H1_DATA_ANIMATED_PRESS_PATTERN);
});
