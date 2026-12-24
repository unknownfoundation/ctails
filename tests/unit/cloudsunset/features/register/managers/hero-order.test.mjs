import assert from "node:assert/strict";
import test from "node:test";
import { buildLayout } from "../../../../../../src/cloudsunset/features/layout/layout.mjs";
import { startRegisterPage } from "../../../../../../src/cloudsunset/features/register/register.mjs";
import { bindHeroOrder } from "../../../../../../src/cloudsunset/features/register/managers/hero-order.mjs";
import { registerFixture } from "../../../../../fixtures/cloudsunset/register-fixture.mjs";

test("only the slider crosses the plate as the viewport crosses the breakpoint", (t) => {
	const page = registerFixture(t);
	startRegisterPage(page.settings, undefined, page.browser);
	page.media.matches = false;
	bindHeroOrder(buildLayout(page.browser));
	const order = () => page.find(".dial").children.map(({ id }) => id);
	assert.deepEqual(order(), ["plate", "back", "when"]);
	page.media.matches = true;
	page.media.dispatchEvent(new Event("change"));
	assert.deepEqual(order(), ["when", "plate", "back"]);
	page.media.matches = false;
	page.media.dispatchEvent(new Event("change"));
	assert.deepEqual(order(), ["plate", "back", "when"]);
});

test("focus moves back to the same control only if reshuffling displaces it", (t) => {
	const page = registerFixture(t);
	startRegisterPage(page.settings, undefined, page.browser);
	bindHeroOrder(buildLayout(page.browser));
	const dial = page.find(".dial");
	const focused = page.select("when");
	const focus = [];
	focused.focus = (options) => {
		focus.push(options);
		page.document.activeElement = focused;
	};
	const append = dial.append.bind(dial);
	dial.append = (target) => {
		append(target);
		page.document.activeElement = page.document.body;
	};
	page.document.activeElement = focused;
	page.media.matches = false;
	page.media.dispatchEvent(new Event("change"));
	assert.deepEqual(focus, [{ preventScroll: true }]);
	page.media.matches = true;
	page.media.dispatchEvent(new Event("change"));
	assert.deepEqual(focus, [{ preventScroll: true }]);
});
