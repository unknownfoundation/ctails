import assert from "node:assert/strict";
import test from "node:test";
import { startPage } from "../../../../src/cloudsunset/app.mjs";
import { registerFixture } from "../../../fixtures/cloudsunset/register-fixture.mjs";

test("script controls open with the sound marker only when sound is available", (t) => {
	const page = registerFixture(t, { globals: true });
	page.browser.window.CTales = { sound: {} };
	startPage(page.settings);
	assert.equal(
		page.document.documentElement.classList.contains("has-sound"),
		true,
	);
});
