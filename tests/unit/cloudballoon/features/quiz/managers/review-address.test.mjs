import {
	areas,
	envelope,
	gzip,
	madePage,
} from "../../../../../support/cloudballoon/startup-fixture.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	dialogAt,
	initializeReviewAddress,
	requestedSeconds,
} from "../../../../../../src/cloudballoon/features/quiz/managers/review-address.mjs";
import { supplyQuizDocument } from "../../../../../support/cloudballoon/browser-values.mjs";

it("takes the dialog and time from the supplied review address", (test) => {
	supplyQuizDocument(test, { query: "state=question&dialog=away&time=120" });
	initializeReviewAddress();
	assert.equal(dialogAt, "away");
	assert.equal(requestedSeconds, 120);
});

it("ordinary review uses its configured length and a drawn example uses the area’s first offer", async () => {
	const catalogue = JSON.stringify({
		...envelope,
		areaIds: gzip({ ...areas, storage: areas.storage.slice(0, 7) }),
		review: { length: 5, misses: [] },
	});
	const normal = madePage("?state=question&area=storage", {
		catalogue,
		storageQuestions: 10,
	});
	await normal.ready;
	assert.equal(
		Number(normal.select(".world").style.getPropertyValue("--steps")),
		5,
	);
	const example = madePage("?state=longstem&area=storage&length=20", {
		catalogue,
		storageQuestions: 10,
	});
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

for (const { steps, displayed } of [
	{ steps: 30, displayed: 30 },
	{ steps: 31, displayed: 8 },
	{ steps: 1, displayed: 8 },
]) {
	it(`a review address with steps=${steps} opens a sitting of ${displayed} questions`, async () => {
		const page = madePage(`?state=question&area=storage&steps=${steps}`, {
			catalogue: configuredCatalogue,
		});
		await page.ready;

		assert.equal(questionCounter(page), `Question 3 of ${displayed}`);
	});
}

it("a review question without a position opens at the third question", async () => {
	const page = madePage("?state=question&area=storage", {
		catalogue: configuredCatalogue,
	});
	await page.ready;

	assert.equal(questionCounter(page), "Question 3 of 8");
});

it("the long wrong-answer review opens at question four and shows the longest wrong statement", async () => {
	const longest =
		"The unpicked option needs a public network, even when both zones have a private route.";
	const page = madePage("?state=wrong140&area=storage", {
		catalogue: configuredCatalogue,
		prepareQuestion(question) {
			if (question.id !== "storage/000") return question;
			const prepared = structuredClone(question);
			prepared.choices[1].statement.text = longest;
			return prepared;
		},
	});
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
	const page = madePage("?state=picktwo&area=storage", {
		catalogue: JSON.stringify({
			...envelope,
			review,
			reviewCases: { picktwo: { id: "storage/004", area: "storage" } },
		}),
		prepareQuestion(question) {
			if (question.id !== "storage/004") return question;
			const prepared = structuredClone(question);
			prepared.choices[0].is_right = true;
			return prepared;
		},
	});
	await page.ready;

	assert.equal(questionCounter(page), "Question 6 of 8");
	assert.equal(
		page.select(".question.is-current").dataset.question,
		"storage/004",
	);
	assert.equal(page.select(".question.is-current .confirm-two").hidden, false);
});

it("an expired review opens the late verdict and hides the timer", async () => {
	const page = madePage("?state=late&area=storage", {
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
	const page = madePage("?state=question&area=storage&signal=30", {
		catalogue: configuredCatalogue,
	});
	await page.ready;

	assert.equal(
		page.select(".question.is-current .timer-fig").textContent,
		"0:30",
	);
	assert.equal(
		page.select(".signal-log span").dataset.label,
		"timer.thirtySecondsLeft",
	);
});

it("opening an ordinary review holds the question clock without scheduling an interval", async () => {
	const page = madePage("?state=question&area=storage", {
		catalogue: configuredCatalogue,
	});
	await page.ready;

	assert.ok(page.select(".question.is-current"));
	assert.deepEqual(page.intervals, []);
});
