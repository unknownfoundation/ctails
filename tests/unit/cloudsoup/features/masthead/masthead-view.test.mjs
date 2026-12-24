import assert from "node:assert/strict";
import { it } from "node:test";
import { createMastheadView } from "../../../../../src/cloudsoup/features/masthead/masthead-view.mjs";

it("renders an animated home bowl and a linked card masthead", () => {
	const view = createMastheadView({
		renderLabelledWord: (name) => name,
		LOGO_PATH: "logo.svg",
		buildRelativeAddress: (_from, to) => to,
		buildAreaPagePath: (id) => id + "/index.html",
	});
	assert.match(
		view.renderAreaMasthead("home", ["S3", "EBS"]),
		/data-bowl-names="S3 EBS".*<h1.*data-animated-press/,
	);
	const card = view.renderCardMasthead("card", { id: "storage" });
	assert.match(card, /<a class="masthead-content" href="storage\/index.html"/);
	assert.match(
		card,
		/<img class="masthead-logo" src="logo\.svg" alt="" width="72" height="72">/,
	);
	assert.doesNotMatch(card, /<h1|data-animated-press/);
});
