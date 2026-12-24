import assert from "node:assert/strict";
import { test } from "node:test";
import { openSourceModulePage } from "./source-module-page.mjs";

test("the source fixture serves both the binding and its module dependencies", async () => {
	const routes = new Map();
	const page = {
		async route(address, handle) {
			routes.set(address, handle);
		},
		async goto(address) {
			assert.ok(routes.has(address));
		},
	};
	const source = new URL(
		"../../../../src/shared/windows/bind-notices.mjs",
		import.meta.url,
	);
	await openSourceModulePage({
		page,
		source,
		markup: "<main></main>",
		script: "",
	});
	const respond = routes.get("https://browser-fixture.invalid/binding.mjs");
	let response;
	await respond({
		fulfill(value) {
			response = value;
		},
	});
	assert.equal(response.contentType, "text/javascript");
	const module = await import(
		"data:text/javascript;base64," +
			Buffer.from(response.body).toString("base64")
	);
	assert.equal(typeof module.bindNotices, "function");
});
