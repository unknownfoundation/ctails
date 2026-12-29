import assert from "node:assert/strict";
import test from "node:test";
import { startPage } from "../../../src/cloudsunset/app.mjs";
import { registerFixture } from "../../fixtures/cloudsunset/register-fixture.mjs";

test("an addressed entry lands after search and two frames of laid-out fonts", async (t) => {
	const page = registerFixture(t, {
		globals: true,
		address: "?day=2027-01-05&search=old#public-%25",
		animate: true,
	});
	startPage(page.settings);
	assert.equal(
		page.document.documentElement.classList.contains("is-live"),
		false,
	);
	assert.equal(page.select("when").value, "4");
	assert.equal(page.select("find-input").value, "old");
	assert.equal(page.select("old-service").classList.contains("is-open"), false);
	assert.deepEqual(page.landings, []);
	await page.settleFonts();
	page.frames.shift()();
	assert.deepEqual(page.landings, []);
	page.frames.shift()();
	assert.deepEqual(page.landings, [
		["finder", "start"],
		["old-service", "start"],
	]);
	assert.equal(page.select("old-service").classList.contains("is-open"), true);
	assert.equal(
		page.document.documentElement.classList.contains("is-live"),
		true,
	);
});

test("a plain animated opening enters only when the sun animation ends", (t) => {
	const page = registerFixture(t, { globals: true, animate: true });
	startPage(page.settings);
	assert.equal(
		page.document.documentElement.classList.contains("is-entered"),
		false,
	);
	assert.equal(page.select("when").value, "1");
	page.emit(page.find(".sun-disc"), "animationend");
	assert.equal(
		page.document.documentElement.classList.contains("is-entered"),
		true,
	);
});

test("the reduced-motion path applies a requested walk synchronously", (t) => {
	const page = registerFixture(t, {
		globals: true,
		address: "?day-moves-to=2027-01-05",
	});
	startPage(page.settings);
	assert.equal(
		page.document.documentElement.classList.contains("is-entered"),
		true,
	);
	assert.equal(page.select("when").value, "4");
});

test("addressed About opens through the app and puts focus inside its sheet", (t) => {
	const page = registerFixture(t, { globals: true, address: "?dialog=about" });
	startPage(page.settings);
	assert.equal(page.document.activeElement, page.find("#about h2"));
});

test("the app's family Escape shortcut requests that the open sheet close", (t) => {
	const page = registerFixture(t, { globals: true, address: "?dialog=about" });
	page.settings.familyBindings = [
		{ keys: ["Escape"], action: "closeTopLayer" },
	];
	startPage(page.settings);
	const title = page.find("#about h2");
	const dialog = page.select("about");
	const closest = title.closest.bind(title);
	title.closest = (selector) =>
		selector === "dialog:modal" ? dialog : closest(selector);
	let requested = 0;
	dialog.requestClose = () => {
		requested += 1;
	};
	page.emit(page.document, "keydown", { key: "Escape", target: title });
	assert.equal(requested, 1);
});

test("an overflowing page makes room for its scrollbar", (t) => {
	const page = registerFixture(t, { globals: true });
	const root = page.document.documentElement;
	root.scrollHeight = 10;
	root.clientHeight = 5;
	startPage(page.settings);
	assert.equal(root.hasAttribute("data-page-scrolls"), true);
});

test("keyboard and then pointer focus switch the finder's focus ring", (t) => {
	const page = registerFixture(t, { globals: true });
	startPage(page.settings);
	const field = page.select("find-input");
	page.emit(page.document, "keydown", { key: "Tab" });
	page.emit(field, "focus");
	assert.equal(field.hasAttribute("data-quiet-focus"), false);
	page.emit(page.document, "pointerdown");
	page.emit(field, "focus");
	assert.equal(field.hasAttribute("data-quiet-focus"), true);
});

const openOldServiceFromPage = async (t) => {
	const page = registerFixture(t, { globals: true });
	startPage(page.settings);
	const knob = page.find("#old-service .row-knob");
	await knob.click();
	return { page, knob };
};

test("a press on the disclosure knob opens its card through the app", async (t) => {
	const { knob } = await openOldServiceFromPage(t);
	assert.equal(knob.getAttribute("aria-expanded"), "true");
});

test("a link in a row head leaves that card closed", (t) => {
	const page = registerFixture(t, { globals: true });
	const link = page.document.createElement("a");
	page.find("#old-service .row-head").append(link);
	startPage(page.settings);
	page.emit(page.document, "click", { target: link });
	assert.equal(
		page.find("#old-service .row-knob").getAttribute("aria-expanded"),
		"false",
	);
});

test("pressing text inside an open card leaves it open", async (t) => {
	const { page, knob } = await openOldServiceFromPage(t);
	assert.equal(knob.getAttribute("aria-expanded"), "true");
	const text = page.document.createElement("p");
	page.find("#old-service .card").append(text);
	page.emit(page.document, "click", { target: text });
	assert.equal(knob.getAttribute("aria-expanded"), "true");
});

test("the app arms the group drawing when its observer is available", (t) => {
	const page = registerFixture(t, { globals: true, observes: true });
	startPage(page.settings);
	assert.equal(
		page.find(".section-drawing").classList.contains("is-armed"),
		true,
	);
});

test("the app exposes the date dial and marks the page ready", (t) => {
	const page = registerFixture(t, { globals: true });
	assert.equal(page.find(".dial").hidden, true);
	startPage(page.settings);
	assert.equal(
		page.document.documentElement.classList.contains("script-ready"),
		true,
	);
	assert.equal(page.find(".dial").hidden, false);
});

for (const [address, pecks] of [
	["", false],
	["?heron=pecks", true],
]) {
	test(`the app opens with peck animation ${pecks ? "on sight" : "after the natural delay"}`, (t) => {
		const page = registerFixture(t, { globals: true, address });
		startPage(page.settings);
		const bird = page.find(".hero-heron");
		assert.equal(bird.classList.contains("is-peck"), false);
		page.observers
			.find(({ targets }) => targets.includes(bird))
			.receive([{ target: bird, isIntersecting: true }]);
		assert.equal(bird.classList.contains("is-peck"), pecks);
		if (pecks) {
			page.emit(bird, "animationend", { animationName: "peck-tilt" });
			assert.equal(bird.classList.contains("is-peck"), false);
		}
	});
}

test("counts recount after the reader enters a search", (t) => {
	const page = registerFixture(t, { globals: true });
	startPage(page.settings);
	const field = page.select("find-input");
	field.value = "old";
	page.emit(field, "input");
	const count = page.find("#ends-january .group-count");
	assert.deepEqual(
		[count.textContent, count.classList.contains("is-recount")],
		["1", true],
	);
});

test("an unknown query key or window leaves the register at its plain day", (t) => {
	for (const address of ["", "?foo=bar", "?dialog=nothing"]) {
		const page = registerFixture(t, { globals: true, address });
		startPage(page.settings);
		assert.equal(page.select("when").value, "1", address);
		assert.equal(page.select("find-input").value, "", address);
		assert.equal(page.select("about").open, false, address);
	}
});
