// A handover gives focus to a playable control and keeps its signals together.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { setImmediate } from "node:timers/promises";
import { bindSpokenWordField } from "../../../../../../src/cloudforest/adapters/script-words.mjs";
import { readSiteWord } from "../../../../../../src/cloudforest/build/content/locales.mjs";
import { findSeatSignals } from "../../../../../../src/cloudforest/features/table/engine/table-scene.mjs";
import { applyActingSeat } from "../../../../../../src/cloudforest/features/table/managers/acting-seat.mjs";
import { applyAfterPlayFocus } from "../../../../../../src/cloudforest/features/table/managers/after-play-focus.mjs";
import {
	applyQuestionAttribution,
	bindQuestionWindowElements,
} from "../../../../../../src/cloudforest/features/table/managers/question-window.mjs";
import { findPlaySeat } from "../../../../../../src/cloudforest/features/table/managers/table-opening.mjs";
import {
	applyStoredTableScene,
	bindTablePainting,
	clearPreviousView,
	startTablePainting,
} from "../../../../../../src/cloudforest/features/table/managers/table-painting.mjs";
import { bindTableSessionActions } from "../../../../../../src/cloudforest/features/table/managers/table-session-actions.mjs";
import { formatSuitWord } from "../../../../../../src/cloudforest/shared/suit-words.mjs";
import { active } from "../../../../../fixtures/cloudforest/browser-stores-fixture.mjs";
import { chunks } from "../../../../../fixtures/cloudforest/compose-pages-fixture.mjs";
import { probeOwlSpeech } from "../../../../../fixtures/cloudforest/owl-speech-probe.mjs";
import { tableSceneFor } from "../../../../../fixtures/cloudforest/scene-fixture.mjs";
import { lastCardTable } from "../../../../../fixtures/cloudforest/sheet-table.mjs";

const YOU_DREW_CARD_FIND_PATTERN = /You drew 1 card to find a play\./;

describe("Focus when the table passes the turn", () => {
	const turnFocus = async (
		test,
		{ canDraw = false, hiddenFirst = false } = {},
	) => {
		const { page, play } = await active({
			test,
			gameId: canDraw ? "ladder" : "last-card",
			drawReady: canDraw,
		});
		if (canDraw) {
			assert.ok(play.actions().some((action) => action.type === "draw"));
		}
		const table = page.getElementById("table"),
			seat = findPlaySeat(play.table.turnSeat),
			hand = seat.querySelector(".hand");
		const scene = tableSceneFor(play.table, play.actions());
		const ids = scene.controls
			.filter((row) => row.action.type === "play")
			.map((row) => row.target);
		hand.innerHTML = canDraw
			? ""
			: ids
					.map(
						(id) =>
							`<li data-card="${id}"><button class="pick">Play</button></li>`,
					)
					.join("");
		for (const button of table.querySelectorAll(".pick"))
			if (!hand.contains(button)) button.disabled = true;
		const [first, second] = hand.querySelectorAll("button");
		if (hiddenFirst) first.hidden = true;
		const drawButton = page.getElementById("draw-card");
		drawButton.hidden = !canDraw;
		const question = page.createElement("dialog");
		question.hidden = true;
		table.append(question);
		bindQuestionWindowElements(question, {});
		applyStoredTableScene(scene);
		page.activeElement = page.body;
		applyAfterPlayFocus(play.table, { action: "next", handover: true });
		return { page, first, second, drawButton };
	};
	for (const input of ["keydown", "pointermove", "pointerdown"]) {
		it(`focuses the first playable card quietly until ${input}`, async (test) => {
			const { page, first } = await turnFocus(test);
			assert.equal(page.activeElement, first);
			assert.equal(first.hasAttribute("data-quiet-focus"), true);
			await page.fire(input);
			assert.equal(first.hasAttribute("data-quiet-focus"), false);
		});
	}
	it("a hidden first card passes focus to the next visible play", async (test) => {
		const { page, second } = await turnFocus(test, { hiddenFirst: true });
		assert.equal(page.activeElement, second);
		assert.ok(second.hasAttribute("data-quiet-focus"));
	});
	it("keeps the draw action reachable when the new hand has no play", async (test) => {
		const { page, drawButton } = await turnFocus(test, { canDraw: true });
		assert.equal(page.activeElement, drawButton);
	});
});

it("names the one draw that found a fitting Last card play", async (test) => {
	const table = lastCardTable(),
		cone = ["number", "cone"],
		leaf = ["number", "leaf"];
	table.arrange({
		hands: [[cone, leaf], [leaf]],
		stock: [cone],
		reserve: [leaf],
	});
	table.press("play");
	table.judge("right");
	table.press("next");
	table.press("draw");
	const position = table.table,
		scene = tableSceneFor(position, table.actions("play"));
	const words = Object.fromEntries(
		[
			"owl.detail.suit",
			formatSuitWord(position.lastCard.followSuit),
			"owl.detail.drawnForFit",
			"owl.detail.joker",
		].map((key) => [
			key,
			{ one: readSiteWord(key, 1), many: readSiteWord(key, 2) },
		]),
	);
	const fixture = await probeOwlSpeech(test, {
		scene,
		variants: {
			[scene.owl.key]: Array(scene.owl.index + 1).fill(
				"{name}, choose a card. {detail}",
			),
		},
		words,
	});
	const question = fixture.page.createElement("dialog");
	fixture.table.append(question);
	fixture.applyTableOwl(position, table.actions("play"), "focus");
	assert.match(fixture.prompt.textContent, YOU_DREW_CARD_FIND_PATTERN);
	assert.equal(question.textContent, "");
});

it("only the acting seat has aria-current and a cover clears it", async (test) => {
	const { page, play } = await active({
		test,
		gameId: "last-card",
		names: ["Fox", "Hare"],
	});
	const seats = play.table.seats.map((row) => findPlaySeat(row.id)),
		table = page.getElementById("table");
	seats[0].querySelector(".who b").textContent = "Fox";
	seats[1].querySelector(".who b").textContent = "Hare";
	const announcer = { textContent: "" };
	bindSpokenWordField(announcer);
	clearPreviousView();
	const [first, second] = play.table.seats.map((row) => row.id);
	const position = { ...play.table, turnSeat: second };
	let signals = findSeatSignals(position, [{ type: "play", seat: second }]);
	applyActingSeat(position, signals);
	assert.deepEqual(
		seats.map((seat) => seat.getAttribute("aria-current")),
		[null, "true"],
	);
	assert.equal(announcer.textContent, "Hare's turn.");
	const questioned = { ...position, question: { seats: [first] } };
	signals = findSeatSignals(questioned, [{ type: "pick", seat: first }]);
	applyActingSeat(questioned, signals);
	assert.deepEqual(
		seats.map((seat) => seat.getAttribute("aria-current")),
		["true", null],
	);
	const covered = { ...position, covers: ["pause"] };
	signals = findSeatSignals(covered, []);
	applyActingSeat(covered, signals);
	assert.ok(seats.every((seat) => !seat.hasAttribute("aria-current")));
	assert.equal(table.hasAttribute("data-current-seat"), false);
});

it("Last card keeps its signals on the seat whose answer's window is open, announces the owner of Next and keeps the answering portrait", async (test) => {
	const { page, play } = await active({
		test,
		gameId: "last-card",
		names: ["Fox", "Hare"],
	});
	const [first, second] = play.table.seats.map((row) => row.id),
		seats = [findPlaySeat(first), findPlaySeat(second)];
	const table = page.getElementById("table");
	seats[0].querySelector(".who b").textContent = "Fox";
	seats[1].querySelector(".who b").textContent = "Hare";
	table.insertAdjacentHTML("beforeend", chunks["game-last-card"].markup);
	const question = page.getElementById("question-window");
	bindQuestionWindowElements(question, chunks["game-last-card"].pieces.timer);
	const position = {
		...play.table,
		covers: [],
		turnSeat: first,
		question: { seats: [first], judged: true },
	};
	const { actor, inTurn, gold } = findSeatSignals(position, [
		{ type: "next", seat: second },
	]);
	applyActingSeat(position, { inTurn, gold });
	applyQuestionAttribution(position, findPlaySeat(actor));
	assert.deepEqual(
		seats.map((seat) => seat.getAttribute("aria-current")),
		["true", null],
	);
	assert.equal(
		question.querySelector(".question-turn").textContent,
		"Hare's turn.",
	);
	assert.deepEqual(
		question
			.querySelectorAll(".question-portraits .portrait")
			.map((portrait) => portrait.outerHTML),
		seats[0]
			.querySelectorAll(".portrait")
			.map((portrait) => portrait.outerHTML),
	);
});

it("reports a rejected visibility move when returning to a saved playing page", async (test) => {
	const error = new Error("visibility failed"),
		warnings = [];
	const { page, play, notices } = await active({
		test,
		paint: (_position, _events, action) => {
			if (action === "visible") throw error;
		},
	});
	await play.applyVisibility(true);
	assert.ok(play.table.covers.includes("away"));
	globalThis.window = Object.assign(new EventTarget(), globalThis.window);
	bindTablePainting({ observeViewportResize: () => undefined });
	bindTableSessionActions({
		startAfterRules: () => undefined,
		isSetupReview: () => false,
	});
	startTablePainting();
	test.mock.method(console, "error", (...messages) => warnings.push(messages));
	page.hidden = false;
	window.dispatchEvent(
		Object.assign(new Event("pageshow"), { persisted: true }),
	);
	await setImmediate();
	assert.deepEqual(warnings, [[error]]);
	assert.ok(notices.plate.matches(":popover-open"));
});

it("reports a failed resume action through the game problem notice", async (test) => {
	const error = new Error("resume failed"),
		warnings = [];
	const { page, play, notices } = await active({ test, query: "" });
	bindTablePainting({ observeViewportResize: () => undefined });
	bindTableSessionActions({
		startAfterRules: () => undefined,
		isSetupReview: () => false,
	});
	startTablePainting();
	test.mock.method(play, "actions", () => {
		throw error;
	});
	test.mock.method(console, "error", (...messages) => warnings.push(messages));
	await page.fire("resume");
	assert.deepEqual(warnings, [[error]]);
	assert.equal(notices.words.dataset.label, "notice.problem");
	assert.ok(notices.plate.matches(":popover-open"));
});

it("reports a rejected checkpoint match on a storage event", async (test) => {
	const error = new Error("checkpoint match failed"),
		warnings = [],
		events = new Map();
	const { keeper, notices } = await active({ test, query: "" });
	test.mock.method(window, "addEventListener", (type, listener) =>
		events.set(type, listener),
	);
	test.mock.method(keeper, "matches", () => Promise.reject(error));
	bindTablePainting({
		observeViewportResize: () => undefined,
		isSetupReview: () => false,
		readCheckpointStore: () => keeper,
	});
	startTablePainting();
	test.mock.method(console, "error", (...messages) => warnings.push(messages));
	await events.get("storage")({ key: "cloudforest.current-table-key" });
	assert.deepEqual(warnings, [[error]]);
	assert.equal(notices.words.dataset.label, "notice.problem");
	assert.ok(notices.plate.matches(":popover-open"));
});
