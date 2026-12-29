// The bundle connects the visitor's controls, focus and scene to the quiz.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	envelope,
	madePage,
} from "../../fixtures/cloudballoon/startup-fixture.mjs";
import { openArea } from "../../support/cloudballoon/startup-page.mjs";

it("the ordinary address parts the clouds after startup", async () => {
	const page = madePage("");
	await page.ready;

	assert.equal(page.select(".world").classList.contains("entering"), true);
});

it("Escape closes Setup and returns focus to the quiz that opened it", async () => {
	const page = madePage("");
	await page.ready;
	await openArea(page, "storage");
	assert.equal(page.set.open, true);

	assert.equal(
		await page.pressKey("Escape", page.document.activeElement),
		true,
	);

	assert.equal(page.set.open, false);
	assert.equal(
		page.document.activeElement,
		page.select('.quiz-row[data-area="storage"]'),
	);
});

it("a window change marks the page only while it needs scrollbar room", async () => {
	const page = madePage("");
	await page.ready;
	const root = page.document.documentElement;
	const VIEWPORT_HEIGHT = 600;
	const TALLER_CONTENT_HEIGHT = 1000;
	root.clientHeight = VIEWPORT_HEIGHT;
	root.scrollHeight = TALLER_CONTENT_HEIGHT;

	page.notifyWindowChange();
	assert.equal(root.hasAttribute("data-page-scrolls"), true);
	root.scrollHeight = VIEWPORT_HEIGHT;
	page.notifyWindowChange();
	assert.equal(root.hasAttribute("data-page-scrolls"), false);
});

it("a custom window makes the family bar inert until the window closes", async () => {
	const page = madePage("");
	await page.ready;
	const bar = page.select(".fam > ul");
	const window = page.document.createElement("section");
	page.document.body.append(window);
	window.setAttribute("data-window-open", "");

	page.notifyWindowChange();
	assert.equal(bar.inert, true);
	window.removeAttribute("data-window-open");
	page.notifyWindowChange();
	assert.equal(bar.inert, false);
});

it("Setup returns focus to the area with its keyboard ring after a keyboard input", async () => {
	const page = madePage("");
	await page.ready;
	const row = page.select('.quiz-row[data-area="cost"]');
	const exit = page.select('[data-do="back"]');
	await openArea(page, "cost");
	await page.document.fire("pointerdown");
	await exit.click();
	assert.equal(row.hasAttribute("data-quiet-focus"), true);

	await openArea(page, "cost");
	await page.pressKey("Tab", exit);
	await exit.click();

	assert.equal(page.document.activeElement, row);
	assert.equal(row.hasAttribute("data-quiet-focus"), false);
});

it("starting a fresh sitting clears the ending, lands the scene and focuses the question at the top", async () => {
	const page = madePage("");
	await page.ready;
	await openArea(page, "cost");
	const world = page.select(".world");
	world.classList.add("ending");

	await page.start.click();

	assert.equal(world.dataset.state, "question");
	assert.equal(world.classList.contains("ending"), false);
	assert.equal(world.classList.contains("landing"), true);
	assert.deepEqual(page.scrolls, [0]);
	assert.equal(
		page.document.activeElement,
		page.select(".question.is-current .stem"),
	);
});

it("an ordinary one-answer review shows its full initial clock and hides Confirm", async () => {
	const page = madePage("?screen=question&area=storage");
	await page.ready;

	assert.equal(
		page.select(".question.is-current .timer-figure").textContent,
		"2:00",
	);
	assert.equal(page.select(".question.is-current .confirm-two").hidden, true);
});

it("the two-pick review shows disabled Confirm while one choice remains", async () => {
	const page = madePage(
		"?screen=question&state=picked&example=two-answers&area=storage&answers-picked=1",
		{
			catalogue: JSON.stringify({
				...envelope,
				reviewCases: { "two-answers": { id: "storage/001", area: "storage" } },
			}),
			prepareQuestion(question) {
				if (question.id !== "storage/001") return question;
				const prepared = structuredClone(question);
				prepared.choices[0].is_right = true;
				return prepared;
			},
		},
	);
	await page.ready;

	const confirm = page.select(".question.is-current .confirm-two");
	assert.equal(confirm.hidden, false);
	assert.equal(confirm.getAttribute("aria-disabled"), "true");
	assert.equal(
		page.select(".question.is-current .choice[aria-checked=true]").dataset
			.choice,
		"a",
	);
});

it("a short live report replaces the reading example with the missed question and its counts", async () => {
	const page = madePage("?screen=question&area=storage");
	await page.ready;
	assert.ok(page.select("#end .missed").children.length > 1);
	await page.select('.question.is-current .choice[data-choice="a"]').click();

	await page.select(".question.is-current .next").click();

	assert.equal(page.select(".world").dataset.state, "end");
	assert.deepEqual(
		page.select("#end .missed").children.map((row) => row.dataset.question),
		["storage/000"],
	);
	assert.equal(page.select("#end-heading .e-up").textContent, "0 right.");
	assert.equal(page.select("#end-heading .e-miss").textContent, "1 missed.");
});

it("a two-answer question shows Confirm before the first pick", async () => {
	const page = madePage("?screen=question&area=storage", {
		prepareQuestion(question) {
			if (question.area !== "storage") return question;
			const prepared = structuredClone(question);
			prepared.choices[0].is_right = true;
			return prepared;
		},
	});
	await page.ready;

	const card = page.select(".question.is-current");
	assert.equal(card.querySelector(".confirm-two").hidden, false);
	assert.equal(
		card.querySelector(".confirm-two").getAttribute("aria-disabled"),
		"true",
	);
	assert.deepEqual(card.querySelectorAll('.choice[aria-checked="true"]'), []);
});
