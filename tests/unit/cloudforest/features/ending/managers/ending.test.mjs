// reaches the ending draw only after the accepted table has a report.
import assert from "node:assert/strict";
import { it } from "node:test";
import { forest } from "../../../../../../src/cloudforest/build/content/page-data.mjs";
import {
	bindEnding,
	showPlayReport,
} from "../../../../../../src/cloudforest/features/ending/managers/ending.mjs";
import { buildTableElement } from "../../../../../../src/cloudforest/features/table/adapters/table-elements.mjs";
import { buildOwlLineParts } from "../../../../../../src/cloudforest/features/table/managers/owl-prompt.mjs";
import { formatPlaceLabel } from "../../../../../../src/cloudforest/features/table/managers/seats.mjs";
import owlWords from "../../../../../../src/cloudforest/locales/owl.mjs";
import { applyTableWords } from "../../../../../../src/cloudforest/shared/script-word-book.mjs";
import { buildAreaCardRecords } from "../../../../../fixtures/cloudforest/area-card-records.mjs";
import { finished } from "../../../../../fixtures/cloudforest/browser-stores-fixture.mjs";
import {
	chunks,
	setup,
} from "../../../../../fixtures/cloudforest/compose-pages-fixture.mjs";
import { tableSceneFor } from "../../../../../fixtures/cloudforest/scene-fixture.mjs";

it("reaches the ending draw only after the accepted table has a report", async (test) => {
	const calls = [];
	const { page } = setup("", test);
	applyTableWords(chunks.table.words);
	const main = page.getElementById("main");
	const styleEnd = page.getElementById("table-style-end");
	styleEnd.before = (sheet) => sheet.onload();
	const insert = main.insertAdjacentHTML.bind(main);
	main.insertAdjacentHTML = (position, markup) => {
		assert.equal(position, "beforeend");
		insert(position, markup);
		calls.push("draw");
	};
	globalThis.window.scrollTo = () => calls.push("scroll");
	const { play } = await finished();
	const table = play.table;
	table.report.activeMs = 1_234_000;
	table.report.completedTurns = 20;
	for (const row of table.report.places) row.turnMs = 60_000;
	for (const seat of table.seats)
		table.answerCounts[seat.id] = { rightAnswers: 3, missedAnswers: 2 };
	const scene = tableSceneFor(table);
	bindEnding({
		buildTableElement,
		buildOwlLineParts,
		formatPlaceLabel,
		readTableScene: () => scene,
		readPlayName: (id) => id,
		applyPlayFocus: (heading) => calls.push(["focus", heading.id]),
	});
	await showPlayReport(table, false);
	assert.deepEqual(calls, ["draw", "scroll", ["focus", "end-heading"]]);
	assert.equal(main.dataset.screen, "end");
	assert.equal(page.getElementById("end").dataset.game, "flash");
	assert.equal(page.querySelector(".end-time").textContent, "Game time 20:34");
	assert.equal(page.querySelector(".end-turns").textContent, "20 turns played");
	assert.ok(
		owlWords.ended["board-empty"].includes(
			page.querySelector(".end-owl").textContent.trim(),
		),
	);
	for (const seat of page.querySelectorAll(".end-seat")) {
		assert.equal(
			seat.querySelector(".end-seat-time").textContent,
			"1:00 in turns",
		);
		assert.equal(seat.querySelector(".end-seat-right").textContent, "3 right");
		assert.equal(
			seat.querySelector(".end-seat-missed").textContent,
			"2 missed",
		);
	}
	assert.deepEqual(
		page
			.querySelectorAll(".end-seat")
			.map((seat) => seat.dataset.seat)
			.sort(),
		table.seats.map((seat) => seat.id).sort(),
	);
});

it("a missed card with a blank service name keeps its question, answer and icon at the ending", async (test) => {
	const { page } = setup("", test);
	applyTableWords(chunks.table.words);
	const styleEnd = page.getElementById("table-style-end");
	styleEnd.before = (sheet) => sheet.onload();
	globalThis.window.scrollTo = () => undefined;
	const { play } = await finished();
	const table = play.table;
	const record = forest.cards.find(
		(candidate) =>
			candidate.id === "amazon-api-gateway/constraint-2#component-to-job",
	);
	const [projected] = buildAreaCardRecords([record]);
	const card = { ...projected, page: { ...projected.page, service: "" } };
	table.report.misses = [{ id: card.id, seat: table.seats[0].id, count: 1 }];
	const scene = tableSceneFor(table);
	bindEnding({
		buildTableElement,
		buildOwlLineParts,
		formatPlaceLabel,
		readTableScene: () => scene,
		readMissedCard: () => card,
		readPlayName: (id) => id,
		applyPlayFocus: () => undefined,
	});
	await showPlayReport(table, false);
	const miss = page.querySelector(".end-miss");
	assert.equal(miss.querySelector(".end-rank").dataset.suit, card.suit);
	assert.equal(
		miss.querySelector(".end-rank .sign use").getAttribute("href"),
		`#suit-${card.suit}`,
	);
	assert.equal(miss.querySelector(".end-miss-head b"), null);
	assert.ok(miss.querySelector(".end-miss-head img"));
	assert.ok(
		miss
			.querySelector(".end-miss-question")
			.textContent.includes(card.page.prompt.ask),
	);
	assert.equal(
		miss.querySelector(".end-miss-answer b").textContent,
		"Amazon API Gateway",
	);
});
