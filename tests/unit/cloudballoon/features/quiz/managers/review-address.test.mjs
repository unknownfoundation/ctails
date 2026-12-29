import {
	areas,
	envelope,
	gzip,
	madePage,
} from "../../../../../fixtures/cloudballoon/startup-fixture.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { resolveReviewOpening } from "../../../../../../src/cloudballoon/features/quiz/managers/review-address.mjs";
import parameters from "../../../../../../src/cloudballoon/parameters.mjs";
import { supplyGlobals } from "../../../../../fixtures/cloudballoon/browser-values.mjs";
import { storeOf } from "../../../../../fixtures/cloudballoon/quiz-fixtures.mjs";

const openingOf = (test, query) => {
	const window = { localStorage: storeOf() };
	supplyGlobals(test, { window });
	const { isScripted, hasEntrance, visit } = resolveReviewOpening({
		params: Object.fromEntries(parameters.map(({ name }) => [name, name])),
		reviewQuery: new URLSearchParams(query),
	});
	return { isScripted, hasEntrance, visit, window };
};

it("a visit without a review address starts with nothing changed", (test) => {
	const { isScripted, hasEntrance, visit } = openingOf(test, "");
	assert.deepEqual(
		{ isScripted, hasEntrance, visit },
		{ isScripted: true, hasEntrance: true, visit: {} },
	);
});

it("the home and Set the quiz keep the reader's store, and a prepared sitting gets memory in its place", (test) => {
	for (const query of [
		"screen=home&dialog=about",
		"screen=home",
		"screen=setup",
	]) {
		const { visit, window } = openingOf(test, query);
		assert.equal(visit.origin, window, query);
	}
	const { visit, window } = openingOf(test, "screen=question");
	assert.notEqual(visit.origin, window);
});

it("only a visit that names no screen and no window has the entrance, and only the no-script address leaves the script out", (test) => {
	for (const [query, isScripted, hasEntrance] of [
		["sound=off", true, true],
		["screen=home&dialog=about", true, false],
		["screen=home", true, false],
		["screen=home&script=off", false, false],
	]) {
		const opening = openingOf(test, query);
		assert.equal(opening.isScripted, isScripted, query);
		assert.equal(opening.hasEntrance, hasEntrance, query);
	}
});

// A page out of layout has no boxes and refuses the focus, so a waiting page is only not painted.
const assertLaidOutUnpainted = (root) => {
	assert.equal(root.hidden, false);
	assert.notEqual(root.style.display, "none");
	assert.equal(root.style.opacity, "0");
};

const assertSetupPainted = (page) => {
	assert.equal(page.document.documentElement.style.opacity, "");
	assert.ok(page.set.open);
	assert.equal(page.start.disabled, true);
};

it("a failed load offers Retry, which loads the questions and enables Start", async () => {
	const page = madePage("?screen=setup&area=storage&loading=failed");
	await page.ready;
	assertSetupPainted(page);
	assert.equal(page.notice().label, "notice.questions");
	assert.deepEqual(page.logged, []);

	await page.retryNotice();
	assert.equal(page.start.disabled, false);
});

it("a waiting load of all areas stands at three areas", {
	timeout: 5000,
}, async () => {
	const page = madePage("?screen=setup&area=all&loading=waiting");
	await page.ready;
	assertSetupPainted(page);
	assert.equal(
		page.select(".set-load span[role=status]").textContent,
		"Loading the questions: 3 of 16 areas…",
	);
});

it("ordinary review uses its configured length and a drawn example uses the area’s first offer", async () => {
	const catalogue = JSON.stringify({
		...envelope,
		areaIds: gzip({ ...areas, storage: areas.storage.slice(0, 7) }),
		review: { length: 5, misses: [] },
	});
	const normal = madePage("?screen=question&area=storage", {
		catalogue,
		storageQuestions: 10,
	});
	await normal.ready;
	assert.equal(
		Number(normal.select(".world").style.getPropertyValue("--steps")),
		5,
	);
	const example = madePage(
		"?screen=question&state=picked&example=longest-two-answer-question&area=storage&quiz-length=20",
		{
			catalogue,
			storageQuestions: 10,
		},
	);
	await example.ready;
	assert.equal(
		Number(example.select(".world").style.getPropertyValue("--steps")),
		7,
	);
});

const review = { length: 8, misses: [] };

const configuredCatalogue = JSON.stringify({ ...envelope, review });

const questionCounter = (page) =>
	page.select(".question.is-current .counter").textContent;

it("keeps the home out of sight until the question stands, without opening setup", async () => {
	const page = madePage("?screen=question&area=storage", {
		catalogue: configuredCatalogue,
	});
	const root = page.document.documentElement;
	assertLaidOutUnpainted(root);
	page.decodeNext((part) => {
		assertLaidOutUnpainted(root);
		return part.json();
	});
	await page.ready;
	assert.deepEqual(page.openedDialogs, []);
	assert.equal(questionCounter(page), "Question 3 of 8");
	assert.equal(root.style.opacity, "");
});

it("shows a question load failure and lets the reader retry it without setup", async () => {
	const page = madePage("?screen=question&area=storage", {
		catalogue: configuredCatalogue,
	});
	page.decodeNext(() => Promise.reject(new Error("Missing area")));
	await page.ready;
	assert.equal(page.document.documentElement.style.opacity, "");
	assert.equal(page.notice()?.label, "notice.questions");
	await page.retryNotice();
	assert.equal(questionCounter(page), "Question 3 of 8");
	assert.deepEqual(page.openedDialogs, []);
});

for (const { steps, displayed } of [
	{ steps: 30, displayed: 30 },
	{ steps: 31, displayed: 8 },
	{ steps: 1, displayed: 8 },
]) {
	it(`a review address with steps=${steps} opens a sitting of ${displayed} questions`, async () => {
		const page = madePage(
			`?screen=question&area=storage&quiz-length=${steps}`,
			{
				catalogue: configuredCatalogue,
			},
		);
		await page.ready;

		assert.equal(questionCounter(page), `Question 3 of ${displayed}`);
	});
}

it("a review question without a position opens at the third question", async () => {
	const page = madePage("?screen=question&area=storage", {
		catalogue: configuredCatalogue,
	});
	await page.ready;

	assert.equal(questionCounter(page), "Question 3 of 8");
});

it("the long wrong-answer review opens at question four and shows the longest wrong statement", async () => {
	const longest =
		"The unpicked option needs a public network, even when both zones have a private route.";
	const page = madePage(
		"?screen=question&state=wrong&example=long-wrong-answer&area=storage",
		{
			catalogue: configuredCatalogue,
			prepareQuestion(question) {
				if (question.id !== "storage/000") return question;
				const prepared = structuredClone(question);
				prepared.choices[1].statement.text = longest;
				return prepared;
			},
		},
	);
	await page.ready;

	assert.equal(questionCounter(page), "Question 4 of 8");
	assert.equal(page.select(".world").dataset.state, "wrong");
	const picked = page.select(
		'.question.is-current .choice[data-state="wrong"]',
	);
	assert.equal(picked.dataset.choice, "b");
	assert.ok(page.select(".question.is-current").textContent.includes(longest));
});

it("the two-pick review puts its registered example at question six", async () => {
	const page = madePage(
		"?screen=question&state=picked&example=two-answers&area=storage",
		{
			catalogue: JSON.stringify({
				...envelope,
				review,
				reviewCases: { "two-answers": { id: "storage/004", area: "storage" } },
			}),
			prepareQuestion(question) {
				if (question.id !== "storage/004") return question;
				const prepared = structuredClone(question);
				prepared.choices[0].is_right = true;
				return prepared;
			},
		},
	);
	await page.ready;

	assert.equal(questionCounter(page), "Question 6 of 8");
	assert.equal(
		page.select(".question.is-current").dataset.question,
		"storage/004",
	);
	assert.equal(page.select(".question.is-current .confirm-two").hidden, false);
});

it("an expired review opens the late verdict and hides the timer", async () => {
	const page = madePage("?screen=question&state=time-up&area=storage", {
		catalogue: configuredCatalogue,
	});
	await page.ready;

	assert.equal(
		page.select(".question.is-current .verdict-late").textContent.trim(),
		"Time is up.",
	);
	assert.equal(page.select(".question.is-current .timer").hidden, true);
});

it("the thirty-second review opens with thirty seconds on the timer", async () => {
	const page = madePage("?screen=question&area=storage&seconds-left=30", {
		catalogue: configuredCatalogue,
	});
	await page.ready;

	assert.equal(
		page.select(".question.is-current .timer-figure").textContent,
		"0:30",
	);
	assert.equal(
		page.select(".signal-log span").dataset.label,
		"timer.thirtySecondsLeft",
	);
});

it("an ending review answers every question right except the positions the catalogue lists as missed, and a summit review misses none", async () => {
	const catalogue = JSON.stringify({
		...envelope,
		review: { length: 4, misses: [1] },
	});
	for (const [state, report] of [
		["end", "3 right. 1 missed."],
		["summit", "4 right. 0 missed."],
	]) {
		const page = madePage(
			`?screen=report&area=storage${state === "summit" ? "&earlier-answers=all-right" : ""}`,
			{ catalogue },
		);
		await page.ready;

		assert.equal(page.select(".world").dataset.state, state);
		assert.ok(page.select(".end").textContent.includes(report), state);
	}
});

it("a review address opens the away or the leave dialog over the question", async () => {
	for (const dialog of ["away", "leave"]) {
		const page = madePage(
			`?screen=question&area=storage&${dialog === "away" ? "pause=tab-hidden" : "dialog=leave"}`,
			{
				catalogue: configuredCatalogue,
			},
		);
		await page.ready;

		assert.equal(page.select(`#dialog-${dialog}`).open, true, dialog);
		assert.equal(page.select(".world").dataset.state, "question");
	}
});

it("the leave dialog keeps the focus it took during startup", async () => {
	const page = madePage("?screen=question&dialog=leave", {
		catalogue: configuredCatalogue,
	});
	const root = page.document.documentElement;
	assertLaidOutUnpainted(root);
	await page.ready;
	const dialog = page.select("#dialog-leave");
	assert.ok(dialog.open);
	assert.ok(dialog.contains(page.document.activeElement));
	assert.equal(root.style.opacity, "");
});
