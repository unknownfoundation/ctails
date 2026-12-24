import assert from "node:assert/strict";
import { it } from "node:test";
import { buildAboutSheetControls } from "../../../../../src/cloudsoup/features/about/about-adapter.mjs";

it("returns only addresses inside the sheet", () => {
	const section = {};
	const inside = {};
	const sheet = { contains: (target) => target === inside };
	const targets = { section, about: inside };
	const page = {
		findElement: (selector) => (selector === "#about" ? sheet : {}),
		pageDocument: { getElementById: (id) => targets[id] ?? null },
	};
	const about = buildAboutSheetControls(page);
	assert.equal(about.readTarget("section"), null);
	assert.equal(about.readTarget("about"), inside);
	assert.equal(about.readTarget("no-target"), null);
});
