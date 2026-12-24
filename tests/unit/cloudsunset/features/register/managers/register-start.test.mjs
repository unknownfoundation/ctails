import assert from "node:assert/strict";
import test from "node:test";
import { buildLayout } from "../../../../../../src/cloudsunset/features/layout/layout.mjs";
import {
	bindRegisterControls,
	bindRegisterSearch,
	startRegisterPage,
	startLiveCounts,
	showRegisterVisibility,
	buildAddressedWalk,
	showDial,
	showOpeningDay,
} from "../../../../../../src/cloudsunset/features/register/register.mjs";
import {
	registerFixture,
	setupRegister,
} from "../../../../../fixtures/cloudsunset/register-fixture.mjs";

test("the entry freezes its walk day and moves the dial only when asked to apply it", (t) => {
	const page = registerFixture(t);
	const scene = [];
	startRegisterPage(
		page.settings,
		(...values) => scene.push(values),
		page.browser,
	);
	bindRegisterControls(buildLayout(page.browser));
	bindRegisterSearch();
	showOpeningDay();
	const walk = buildAddressedWalk("2027-01-05");
	assert.equal(page.select("when").value, "1");
	walk();
	assert.deepEqual(
		[page.select("when").value, scene],
		[
			"4",
			[
				[2, 2, 0.5],
				[1, 2, 0.5],
			],
		],
	);
});

test("the entry leaves the checked day in place for an unselected walk", (t) => {
	const page = setupRegister(t);
	buildAddressedWalk(null)();
	assert.equal(page.select("when").value, "1");
});

test("initial control binding places the slider after the plate on a narrow page", (t) => {
	const page = registerFixture(t);
	page.media.matches = false;
	page.bindRegister();
	assert.deepEqual(
		page.find(".dial").children.map(({ id }) => id),
		["plate", "back", "when"],
	);
});

test("the newly connected register starts with quiet search counts", (t) => {
	const previous = setupRegister(t);
	startLiveCounts();
	previous.select("find-input").value = "old";
	previous.emit(previous.select("find-input"), "input");
	assert.equal(
		previous.find(".group-count").classList.contains("is-recount"),
		true,
	);

	const next = setupRegister(t);
	next.select("find-input").value = "old";
	next.emit(next.select("find-input"), "input");
	assert.deepEqual(
		[
			next.find(".group-count").textContent,
			next.find(".group-count").classList.contains("is-recount"),
		],
		["1", false],
	);
});

test("opening the checked day keeps focus in its existing row", (t) => {
	const page = setupRegister(t);
	const knob = page.find("#old-service .row-knob");
	const rows = page.find("#ends-january .rows");
	const append = rows.append.bind(rows);
	rows.append = (...children) => {
		append(...children);
		page.document.activeElement = page.document.body;
	};
	knob.focus();
	showOpeningDay();
	assert.equal(page.document.activeElement, knob);
});

test("binding the controls lets the date slider preview its held day", (t) => {
	const page = setupRegister(t);
	const dial = page.select("when");
	dial.value = "4";
	page.emit(dial, "input");
	for (const frame of page.frames) frame();
	assert.equal(dial.getAttribute("aria-valuetext"), "5 Jan 2027");
});

test("binding the controls exposes the period jump button", (t) => {
	const page = setupRegister(t);
	assert.equal(page.find(".cell-press").hidden, false);
});

test("the live announcement occupies a visually hidden line before the register", (t) => {
	const page = setupRegister(t);
	const line = page.document.body.firstElementChild;
	assert.deepEqual(
		[line.tagName, line.className, line.getAttribute("aria-live")],
		["P", "visually-hidden", "polite"],
	);
});

test("initialization places the live line on the supplied page before controls are bound", (t) => {
	const page = registerFixture(t);
	startRegisterPage(page.settings, undefined, page.browser);
	assert.equal(
		page.document.body.firstElementChild.getAttribute("aria-live"),
		"polite",
	);
});

test("the entry makes its hidden dial available when startup exposes it", (t) => {
	const page = registerFixture(t);
	startRegisterPage(page.settings, undefined, page.browser);
	const dial = page.find(".dial");
	assert.equal(dial.hidden, true);
	showRegisterVisibility();
	showDial();
	assert.deepEqual(
		[dial.hidden, page.document.documentElement.classList.contains("has-dial")],
		[false, true],
	);
});
