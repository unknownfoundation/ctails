import assert from "node:assert/strict";
import { it } from "node:test";
import { buildLayout } from "../../../../../src/cloudsunset/features/layout/layout.mjs";

it("supplies the desktop decision from the family condition and reports each crossing", () => {
	const desktop = new EventTarget();
	desktop.matches = false;
	const queries = [];
	const browser = {
		matchMedia(condition) {
			queries.push(condition);
			return desktop;
		},
	};
	const layout = buildLayout(browser);
	const changes = [];
	layout.onResponsiveChange(() => changes.push(layout.isDesktop()));

	assert.deepEqual(queries, ["(min-width: 64rem)"]);
	assert.equal(layout.isDesktop(), false);
	assert.deepEqual(changes, []);
	desktop.matches = true;
	desktop.dispatchEvent(new Event("change"));
	desktop.matches = false;
	desktop.dispatchEvent(new Event("change"));
	assert.deepEqual(changes, [true, false]);
});
