// Focus stays quiet during a handover and scrolls the active control when needed.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	focusHandoverTarget,
	focusPlayTarget,
	focusQuietTarget,
	scrollFocusedHandCard,
} from "../../../../../../src/cloudforest/features/table/adapters/focus-effects.mjs";
import { builtDocument } from "../../../../../fixtures/shared/built-document.mjs";

const focusPage = () =>
	builtDocument(`
		<h2 id="heading">Table</h2>
		<h3 id="note" tabindex="1">Player</h3>
		<ul class="hand"><li><button class="pick" id="card">Card</button></li></ul>
		<button id="pause">Pause</button>
	`);

it("gives a static heading quiet focus while preserving an assigned tabindex", () => {
	const page = focusPage();
	const heading = page.getElementById("heading");
	const note = page.getElementById("note");
	const focused = [];
	const isStacked = false;

	heading.focus = (options) => focused.push(options);
	assert.equal(heading.hasAttribute("tabindex"), false);
	focusQuietTarget(heading, isStacked);
	focusQuietTarget(note, isStacked);

	assert.equal(heading.getAttribute("tabindex"), "-1");
	assert.deepEqual(focused, [{ preventScroll: true }]);
	assert.equal(note.getAttribute("tabindex"), "1");
	assert.equal(page.activeElement, note);
});

it("scrolls only the hand card during quiet focus on a narrow viewport or a scrolling hand", () => {
	const page = focusPage();
	const card = page.getElementById("card");
	const pause = page.getElementById("pause");
	const scrolls = [];

	card.scrollIntoView = (options) => scrolls.push(["card", options]);
	pause.scrollIntoView = (options) => scrolls.push(["pause", options]);
	focusQuietTarget(card, false);
	focusQuietTarget(pause, true);
	assert.deepEqual(scrolls, []);
	focusQuietTarget(card, true);
	page.querySelector(".hand").setAttribute("data-hand-scroll", "");
	focusQuietTarget(card, false);

	assert.equal(page.activeElement, card);
	assert.equal(card.hasAttribute("tabindex"), false);
	assert.deepEqual(scrolls, [
		["card", { block: "nearest", inline: "nearest", behavior: "instant" }],
		["card", { block: "nearest", inline: "nearest", behavior: "instant" }],
	]);
});

it("scrolls a play control only after it becomes the active element", () => {
	const page = focusPage();
	const pause = page.getElementById("pause");
	const scrolls = [];
	const isStacked = false;
	const originalFocus = pause.focus;

	pause.scrollIntoView = (options) => scrolls.push(options);
	pause.focus = () => undefined;
	focusPlayTarget(pause, page, isStacked);
	assert.deepEqual(scrolls, []);
	pause.focus = originalFocus;
	focusPlayTarget(pause, page, isStacked);

	assert.equal(page.activeElement, pause);
	assert.deepEqual(scrolls, [
		{ block: "nearest", inline: "nearest", behavior: "instant" },
	]);
});

for (const trigger of ["keydown", "pointermove", "pointerdown", "blur"]) {
	it(`releases quiet handover focus once on ${trigger}`, () => {
		const page = focusPage();
		const card = page.getElementById("card");
		const documentEvents = new EventTarget();
		const cardEvents = new EventTarget();
		const table = { ownerDocument: documentEvents };
		const atFocus = [];
		const releaseOn = trigger === "blur" ? cardEvents : documentEvents;

		card.addEventListener = cardEvents.addEventListener.bind(cardEvents);
		focusHandoverTarget(table, card, (control) => {
			atFocus.push([control.id, control.hasAttribute("data-quiet-focus")]);
			control.focus();
		});
		assert.deepEqual(atFocus, [["card", true]]);
		assert.equal(page.activeElement, card);
		documentEvents.dispatchEvent(new Event("change"));
		assert.equal(card.hasAttribute("data-quiet-focus"), true);

		releaseOn.dispatchEvent(new Event(trigger));

		assert.equal(card.hasAttribute("data-quiet-focus"), false);
		card.setAttribute("data-quiet-focus", "");
		releaseOn.dispatchEvent(new Event(trigger));
		cardEvents.dispatchEvent(
			new Event(trigger === "blur" ? "keydown" : "blur"),
		);
		documentEvents.dispatchEvent(new Event("pointerdown"));
		assert.equal(card.hasAttribute("data-quiet-focus"), true);
	});
}

it("scrolls a focused hand card on a phone or a scrollable hand and leaves other controls alone", (t) => {
	const page = focusPage();
	const card = page.getElementById("card");
	const pause = page.getElementById("pause");
	const hand = page.querySelector(".hand");
	const scrollCard = t.mock.method(card, "scrollIntoView").mock;
	const scrollPause = t.mock.method(pause, "scrollIntoView").mock;
	const nearest = { block: "nearest", inline: "nearest", behavior: "instant" };

	scrollFocusedHandCard(pause, true);
	scrollFocusedHandCard(card, false);
	assert.equal(scrollPause.callCount(), 0);
	assert.equal(scrollCard.callCount(), 0);

	scrollFocusedHandCard(card, true);
	hand.setAttribute("data-hand-scroll", "");
	scrollFocusedHandCard(card, false);

	assert.deepEqual(
		scrollCard.calls.map((call) => call.arguments),
		[[nearest], [nearest]],
	);
});
