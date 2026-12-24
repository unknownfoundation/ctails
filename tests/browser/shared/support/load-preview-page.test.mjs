// Browser suites may omit a port override and report invalid overrides before starting Playwright.
import assert from "node:assert/strict";
import { it } from "node:test";
import { loadPreviewPage } from "./load-preview-page.mjs";

it("names empty, non-numeric and zero ports before starting Playwright", () => {
	assert.throws(() => loadPreviewPage(""), { message: "invalid port: " });
	assert.throws(() => loadPreviewPage("wrong"), {
		message: "invalid port: wrong",
	});
	assert.throws(() => loadPreviewPage("0"), { message: "invalid port: 0" });
});

it("names a port above the debugging range before starting Playwright", () => {
	assert.throws(() => loadPreviewPage("65536"), {
		message: "port out of range: 65536",
	});
});
