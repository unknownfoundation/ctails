import assert from "node:assert/strict";
import test from "node:test";
import {
	paintDialHeld,
	paintDialVisible,
	paintSliderPlacement,
} from "../../../../../../src/cloudsunset/features/register/views/dial-state.mjs";
import {
	paintPeriodFacts,
	paintPeriodJump,
} from "../../../../../../src/cloudsunset/features/register/views/selected-day.mjs";
import { registerFixture } from "../../../../../fixtures/cloudsunset/register-fixture.mjs";

test("the held class is removed on release", (t) => {
	const { document } = registerFixture(t);
	paintDialHeld(document.documentElement, true);
	assert.equal(document.documentElement.classList.contains("is-held"), true);
	paintDialHeld(document.documentElement, false);
	assert.equal(document.documentElement.classList.contains("is-held"), false);
});

test("the move button receives the original count node before becoming visible", (t) => {
	const page = registerFixture(t);
	const button = page.find(".cell-press");
	const count = page.find(".cell-count");
	const previousFacts = button.previousElementSibling;
	paintPeriodFacts(button);
	paintPeriodJump(button);
	assert.equal(button.querySelector(".cell-count"), count);
	assert.equal(previousFacts.parentElement, null);
	assert.equal(button.hidden, false);
});

test("the slider returns to the beginning of the dial in wide layout", (t) => {
	const page = registerFixture(t);
	const dial = page.find(".dial");
	const input = page.select("when");
	paintSliderPlacement(dial, input, false);
	assert.equal(dial.children.at(-1), input);
	paintSliderPlacement(dial, input, true);
	assert.equal(dial.firstElementChild, input);
});

test("the dial’s own view reveals the control", (t) => {
	const dial = registerFixture(t).find(".dial");
	assert.equal(dial.hidden, true);
	paintDialVisible(dial);
	assert.equal(dial.hidden, false);
});
