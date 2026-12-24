import assert from "node:assert/strict";
import { it } from "node:test";
import { buildMastheadView } from "../../../../../src/cloudsoup/features/masthead/masthead-view.mjs";

const DATA_BOWL_NAMES_S3_PATTERN =
	/data-bowl-names="S3 EBS".*<h1.*data-animated-press/;
const CLASS_MASTHEAD_CONTENT_HREF_PATTERN =
	/<a class="masthead-content" href="storage\/index.html"/;
const IMG_CLASS_MASTHEAD_LOGO_PATTERN =
	/<img class="masthead-logo" src="logo\.svg" alt="" width="72" height="72">/;
const H1_DATA_ANIMATED_PRESS_PATTERN = /<h1|data-animated-press/;

it("renders an animated home bowl and a linked card masthead", () => {
	const view = buildMastheadView({
		renderLabelledWord: (name) => name,
		logoPath: "logo.svg",
		buildRelativeAddress: (_from, to) => to,
		buildAreaPagePath: (id) => `${id}/index.html`,
	});
	assert.match(
		view.renderAreaMasthead("home", ["S3", "EBS"]),
		DATA_BOWL_NAMES_S3_PATTERN,
	);
	const card = view.renderCardMasthead("card", { id: "storage" });
	assert.match(card, CLASS_MASTHEAD_CONTENT_HREF_PATTERN);
	assert.match(card, IMG_CLASS_MASTHEAD_LOGO_PATTERN);
	assert.doesNotMatch(card, H1_DATA_ANIMATED_PRESS_PATTERN);
});
