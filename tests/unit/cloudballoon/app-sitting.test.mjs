// Exercise the production quiz through the rendered setup, loader and answer controls.

import assert from "node:assert/strict";
import { it } from "node:test";
import { calculateTextOrder } from "../../../scripts/shared/repository/calculate-text-order.mjs";
import {
	answerKey,
	areas,
	madePage,
} from "../../fixtures/cloudballoon/startup-fixture.mjs";
import {
	lengthChoices,
	openArea,
	playQuiz,
} from "../../support/cloudballoon/startup-page.mjs";

const SUMMIT_HEADING_PATTERN = /Nothing missed\./;

const COST_PATTERN = /Cost/;

it("Start new keeps the selected topic, time and length and leaves the preceding questions out", async () => {
	const prior = ["cost/000", "cost/001"];
	const earlier = areas.cost.slice(2);
	const page = madePage(
		"?screen=report&earlier-answers=all-right&area=cost&question-time=120&quiz-length=2",
		{
			savedAnswers: {
				"cloudballoon.answered.cost": JSON.stringify({
					v: 2,
					fingerprint: "fixture",
					ids: earlier,
				}),
			},
		},
	);
	await page.ready;
	assert.equal(page.select(".world").dataset.state, "summit");
	const again = page.select(".end-summit .again");
	assert.equal(again.textContent.trim(), "Start new");
	await again.click();
	assert.equal(page.set.open, false);
	assert.match(page.document.title, COST_PATTERN);
	const card = () => page.select(".question.is-current");
	assert.equal(
		card().querySelector(".counter").textContent.trim(),
		"Question 1 of 2",
	);
	assert.equal(
		card().querySelector(".timer-figure").textContent.trim(),
		"2:00",
	);
	const dealt = [card().dataset.question];
	await card().querySelector(".choice").click();
	await card().querySelector(".next").click();
	dealt.push(card().dataset.question);
	assert.deepEqual(dealt.sort(calculateTextOrder), ["cost/002", "cost/003"]);
	assert.ok(dealt.every((id) => !prior.includes(id)));
});

it("Start new starts a new draw of the completed sitting length", async () => {
	const page = madePage("?screen=setup&area=cost&quiz-length=60");
	await page.ready;
	await playQuiz(page, 18);
	const world = page.select(".world");
	assert.equal(world.dataset.state, "end");
	const again = page
		.select("#end-heading")
		.parentElement.querySelector(".again");
	assert.equal(again.textContent.trim(), "Start new");
	await again.click();
	assert.equal(world.dataset.state, "question");
	assert.equal(page.sittingLength, 18);
	assert.ok(page.select(".question.is-current").dataset.question);
});

it("a live right answer moves one step before the next answer, and a miss drops one step", async () => {
	const page = madePage("");
	await page.ready;
	await openArea(page, "cost");
	await page.start.click();
	const world = page.select(".world");
	for (const [id, height, verdict, mood, cues] of [
		[
			"c",
			"1",
			"right",
			"sun-right",
			[
				["right", 100],
				["climb", 300],
			],
		],
		[
			"c",
			"2",
			"right",
			"sun-right",
			[
				["right", 100],
				["climb", 300],
			],
		],
		["a", "1", "wrong", "sun-wrong", [["wrong", 100]]],
	]) {
		const card = page.select(".question.is-current");
		page.played.length = 0;
		await card.querySelector(`.choice[data-choice="${id}"]`).click();
		assert.equal(world.dataset.state, verdict);
		assert.equal(world.style.getPropertyValue("--balloon-height"), height);
		assert.ok(world.classList.contains(mood));
		assert.equal(
			page.document.activeElement,
			card.querySelector(`.verdict-${verdict}`),
		);
		assert.deepEqual(
			page.played.filter(([cue]) => ["right", "climb", "wrong"].includes(cue)),
			cues,
		);
		await card.querySelector(".next").click();
	}
});

it("the last verdict's action opens and focuses the appropriate report", async () => {
	for (const [id, heading, state] of [
		["a", "#end-heading", "end"],
		["c", "#summit-heading", "summit"],
	]) {
		const page = madePage("");
		await page.ready;
		await openArea(page, "analytics");
		await page.start.click();
		const card = page.select(".question.is-current");
		await card.querySelector(`.choice[data-choice="${id}"]`).click();
		const next = card.querySelector(".next");
		assert.equal(next.textContent.trim(), "See where you are");
		await next.click();
		assert.equal(page.select(".world").dataset.state, state);
		assert.equal(page.document.activeElement, page.select(heading));
		if (state === "summit") {
			assert.match(page.select(heading).textContent, SUMMIT_HEADING_PATTERN);
			assert.deepEqual(
				page
					.select(".end-summit")
					.querySelectorAll(".question-actions a,.question-actions button")
					.map((control) => control.textContent.trim()),
				["Other quizzes", "Start new"],
			);
			assert.ok(page.played.some(([cue]) => cue === "summit"));
		} else {
			const ordinary = page.select(".end-ordinary");
			assert.equal(
				ordinary.querySelector(".retry").textContent.trim(),
				"Retry missed",
			);
			assert.equal(ordinary.querySelector(".retry").disabled, false);
			assert.equal(
				ordinary.querySelector(".again").textContent.trim(),
				"Start new",
			);
		}
	}
});

it("the leave window starts with its safe action and leaves for the chosen family address only when confirmed", async () => {
	const page = madePage("");
	await page.ready;
	await openArea(page, "storage");
	await page.start.click();
	const masthead = page.select(".question.is-current .masthead-small a");
	await masthead.click();
	const dialog = page.select("#dialog-leave");
	assert.equal(dialog.open, true);
	assert.equal(
		dialog.querySelector("h2").textContent.trim(),
		"Leave the quiz?",
	);
	assert.ok(
		dialog.textContent.includes(
			"The quiz ends here. Your right answers stay in this browser.",
		),
	);
	const actions = dialog.querySelectorAll("button");
	assert.deepEqual(
		actions.map((action) => action.textContent.trim()),
		["Keep answering", "Leave quiz"],
	);
	assert.equal(page.document.activeElement, actions[0]);
	assert.ok(actions[0].hasAttribute("autofocus"));
	// The browser activates a focused button on Space; dispatching that button's click exercises the action.
	assert.equal(await page.pressKey(" ", actions[0]), false);
	await actions[0].click();
	assert.equal(dialog.open, false);
	const soup = page.select(".fam-soup");
	soup.href = "https://example.test/cloudsoup/index.html";
	await soup.click();
	assert.equal(dialog.open, true);
	await actions[1].click();
	assert.equal(dialog.open, false);
	assert.equal(page.address.href, "https://example.test/cloudsoup/index.html");
});

it("modified family presses and report presses pass through while a plain verdict press opens Leave", async () => {
	const page = madePage("");
	await page.ready;
	await openArea(page, "analytics");
	await page.start.click();
	const forest = page.select(".fam-forest");
	const dialog = page.select("#dialog-leave");
	for (const modifier of ["ctrlKey", "metaKey"]) {
		assert.equal(await forest.fire("click", { [modifier]: true }), true);
		assert.equal(dialog.open, false);
		assert.equal(page.select(".world").dataset.state, "question");
	}
	const card = page.select(".question.is-current");
	await card.querySelector('.choice[data-choice="a"]').click();
	assert.equal(await forest.fire("click"), false);
	assert.equal(dialog.open, true);
	await dialog.querySelector('[data-do="stay"]').click();
	await card.querySelector(".next").click();
	assert.equal(page.select(".world").dataset.state, "end");
	assert.equal(await forest.fire("click"), true);
	assert.equal(dialog.open, false);
});

it("keeps an exact-fit length available after confirming an answer", async () => {
	const page = madePage("?screen=setup&area=storage&quiz-length=40");
	await page.ready;
	assert.deepEqual(lengthChoices(page), [
		[20, false, false],
		[40, false, true],
		[60, true, false],
	]);
	const dealt = await playQuiz(page, 40);
	assert.ok(
		JSON.parse(page.storage.getItem(answerKey)).ids.some((id) =>
			dealt.includes(id),
		),
	);
	await page.select("#end .masthead-small a").click();
	await openArea(page, "storage");
	assert.deepEqual(lengthChoices(page), [
		[20, false, false],
		[40, false, true],
		[60, true, false],
	]);
});
