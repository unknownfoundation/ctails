// Browser suites may omit a port override and report invalid overrides before starting Chrome.
import assert from "node:assert/strict";
import { it } from "node:test";
import { LOOK_PREVIEW } from "../../../../scripts/shared/browser-preview/settings.mjs";
import { loadPreviewPage } from "../../../browser/shared/load-preview-page.mjs";

for (const { name, override, port } of [
	{
		name: "uses the configured default without an override",
		port: LOOK_PREVIEW.port,
	},
	{
		name: "accepts the highest debugging port",
		override: "65535",
		port: LOOK_PREVIEW.lastPort,
	},
]) {
	it(name, async (testContext) => {
		const chrome = process.env.CHROME;

		testContext.after(() => {
			if (chrome === undefined) delete process.env.CHROME;
			else process.env.CHROME = chrome;
		});

		// Node exits on Chrome's flags before opening a debugging socket.
		process.env.CHROME = process.execPath;

		await assert.rejects(
			() => loadPreviewPage(override),
			new RegExp("before opening port " + port + "$"),
		);
	});
}

it("names empty, non-numeric and zero ports before starting Chrome", () => {
	assert.throws(() => loadPreviewPage(""), { message: "invalid port: " });
	assert.throws(() => loadPreviewPage("wrong"), {
		message: "invalid port: wrong",
	});
	assert.throws(() => loadPreviewPage("0"), { message: "invalid port: 0" });
});

it("names a port above the debugging range before starting Chrome", () => {
	assert.throws(() => loadPreviewPage("65536"), {
		message: "port out of range: 65536",
	});
});
