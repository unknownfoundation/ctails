// Exercise the production quiz through the rendered setup, loader and answer controls.

import assert from "node:assert/strict";
import { it } from "node:test";
import { calculateTextOrder } from "../../../scripts/shared/repository/calculate-text-order.mjs";
import { reviewHistory } from "../../fixtures/cloudballoon/app-fixture.mjs";
import {
	answerKey,
	areas,
	envelope,
	gzip,
	madePage,
} from "../../fixtures/cloudballoon/startup-fixture.mjs";
import {
	openArea,
	playQuiz,
} from "../../support/cloudballoon/startup-page.mjs";

it("Start offers the one answered question after a different quiz ends", async () => {
	const analyticsKey = "cloudballoon.answered.analytics";
	const record = '{"v":2,"fingerprint":"fixture","ids":["analytics/000"]}';
	const page = madePage("", { savedAnswers: { [analyticsKey]: record } });
	await page.ready;
	await openArea(page, "cost");
	await playQuiz(page, 18);
	await page.select("#end .masthead-small a").click();
	assert.equal(page.select(".world").dataset.state, "home");
	await openArea(page, "analytics");
	assert.equal(page.select(".set-pool-length"), null);
	await page.start.click();
	assert.equal(page.sittingLength, 1);
	assert.equal(
		page.select(".question.is-current")?.dataset.question,
		"analytics/000",
	);
	assert.equal(page.storage.getItem(analyticsKey), record);
});

it("Start restarts only the exhausted area and leaves both records in order", async () => {
	const storageIds = Array.from(
		{ length: 40 },
		(_, index) => `storage/${String(index).padStart(3, "0")}`,
	);
	const storageRecord = JSON.stringify({
		v: 2,
		fingerprint: "fixture",
		ids: [...storageIds].reverse(),
	});
	const computeKey = "cloudballoon.answered.compute";
	const computeRecord =
		'{"v":2,"fingerprint":"fixture","ids":["compute/001","compute/000"]}';
	const page = madePage("", {
		savedAnswers: { [answerKey]: storageRecord, [computeKey]: computeRecord },
	});
	await page.ready;
	await openArea(page, "storage");
	await page.select('input[name="len"][value="40"]').click();
	await page.start.click();
	assert.equal(
		page.select(".restart-say").textContent,
		"All answered. The questions start over.",
	);
	assert.equal(page.sittingLength, 40);
	assert.equal(page.storage.getItem(answerKey), storageRecord);
	assert.equal(page.storage.getItem(computeKey), computeRecord);
	const dealt = [];
	for (const _ of storageIds) {
		const card = page.select(".question.is-current");
		dealt.push(card.dataset.question);
		await card.querySelector('.choice[data-choice="a"]').click();
		await card.querySelector(".next").click();
	}
	assert.deepEqual(dealt.sort(calculateTextOrder), storageIds);
	assert.equal(page.select(".world").dataset.state, "end");
	assert.equal(page.storage.getItem(answerKey), storageRecord);
	assert.equal(page.storage.getItem(computeKey), computeRecord);
});

it("a drawn review verdict keeps the saved answer IDs in order", async () => {
	const page = madePage(
		"?screen=question&state=right&area=storage&question-number=1",
		{
			savedAnswers: { [answerKey]: reviewHistory },
		},
	);
	await page.ready;
	assert.equal(
		page.select(".question.is-current.is-right")?.dataset.question,
		"storage/000",
	);
	assert.equal(page.storage.getItem(answerKey), reviewHistory);
});

it("manually answering a review keeps the saved answer IDs in order", async () => {
	const page = madePage(
		"?screen=question&area=storage&question-number=1&quiz-length=2",
		{
			savedAnswers: { [answerKey]: reviewHistory },
		},
	);
	await page.ready;
	for (const id of ["storage/000", "storage/001"]) {
		const card = page.select(".question.is-current");
		assert.equal(card.dataset.question, id);
		await card.querySelector('.choice[data-choice="c"]').click();
		assert.equal(page.select(".world").dataset.state, "right");
		assert.equal(page.storage.getItem(answerKey), reviewHistory);
		await card.querySelector(".next").click();
	}
});

it("a correct ordinary answer is written to the live history", async () => {
	const page = madePage("", { savedAnswers: { [answerKey]: reviewHistory } });
	await page.ready;
	await openArea(page, "analytics");
	await page.start.click();
	const card = page.select(".question.is-current");
	assert.equal(card.dataset.question, "analytics/000");
	await card.querySelector('.choice[data-choice="c"]').click();
	assert.equal(page.select(".world").dataset.state, "right");
	assert.equal(
		page.storage.getItem("cloudballoon.answered.analytics"),
		'{"v":2,"fingerprint":"fixture","ids":["analytics/000"]}',
	);
	assert.equal(page.storage.getItem(answerKey), reviewHistory);
});

it("keeps a saved answer out of the entire sitting while enough unanswered questions remain", async () => {
	const address = "?screen=setup&area=storage";
	const control = madePage(address);
	await control.ready;
	const baseline = await playQuiz(control, 20);
	const answeredId = baseline[0];
	const saved = madePage(address, {
		savedAnswers: {
			[answerKey]: JSON.stringify({
				v: 2,
				fingerprint: "fixture",
				ids: [answeredId],
			}),
		},
	});
	await saved.ready;
	const dealt = await playQuiz(saved, 20);
	assert.equal(new Set(dealt).size, 20);
	assert.ok(dealt.every((id) => areas.storage.includes(id)));
	assert.ok(
		!dealt.includes(answeredId),
		`previously answered ${answeredId} was dealt`,
	);
});

it("Forest's stored answers never exhaust the Balloon pool", async () => {
	const key = "cloudforest.answered.storage";
	const saved = JSON.stringify({ v: 1, ids: areas.storage });
	const page = madePage("", { savedAnswers: { [key]: saved } });
	await page.ready;
	await openArea(page, "storage");
	await page.start.click();
	assert.equal(page.select(".restart-say").textContent.trim(), "");
	assert.equal(page.storage.getItem(answerKey), null);
	assert.equal(page.storage.getItem(key), saved);
});

it("two damaged area records are removed with one lost-answers notice", async () => {
	const compute = "cloudballoon.answered.compute";
	const page = madePage("", {
		savedAnswers: { [answerKey]: "{", [compute]: "[]" },
	});
	await page.ready;
	assert.equal(page.noticeCount, 1);
	assert.equal(
		page.notice().words,
		"Your saved right answers couldn’t be restored, so questions you answered may come up again.",
	);
	assert.equal(page.storage.getItem(answerKey), null);
	assert.equal(page.storage.getItem(compute), null);
});

it("the completed answers survive reopening at the home", async () => {
	const page = madePage("");
	await page.ready;
	await openArea(page, "storage");
	await page.start.click();
	const ids = [];
	for (let count = 0; count < 2; count++) {
		const card = page.select(".question.is-current");
		ids.push(card.dataset.question);
		await card.querySelector('.choice[data-choice="c"]').click();
		await card.querySelector(".next").click();
	}
	const saved = page.storage.getItem(answerKey);
	assert.deepEqual(JSON.parse(saved).ids, ids);
	const reloaded = madePage("", { savedAnswers: { [answerKey]: saved } });
	await reloaded.ready;
	assert.equal(reloaded.select(".world").dataset.state, "home");
	assert.equal(reloaded.storage.getItem(answerKey), saved);
});

for (const [title, act] of [
	[
		"a wrong pair shows and locks its picks",
		async (page) => {
			const card = page.select(".question.is-current");
			await card.querySelector('.choice[data-choice="a"]').click();
			await card.querySelector('.choice[data-choice="b"]').click();
			await card.querySelector(".confirm-two").click();
			assert.equal(page.select(".world").dataset.state, "wrong");
			assert.equal(
				card.querySelector(".verdict-wrong").textContent.trim(),
				"Not this one",
			);
			assert.deepEqual(
				["a", "b", "c"].map((id) => {
					const choice = card.querySelector(`.choice[data-choice="${id}"]`);
					return [
						choice.dataset.state,
						choice.getAttribute("aria-checked"),
						choice.getAttribute("aria-disabled"),
					];
				}),
				[
					["wrong", "true", "true"],
					["right", "true", "true"],
					["answer", "false", "true"],
				],
			);
			await card.querySelector('.choice[data-choice="c"]').click();
			assert.equal(
				card.querySelector('.choice[data-choice="c"]').dataset.state,
				"answer",
			);
		},
	],
	[
		"a late answer",
		(page) => {
			assert.equal(page.select(".world").dataset.state, "question");
			page.setTime(120011);
			page.intervals.at(-1).callback();
			assert.equal(page.select(".world").dataset.state, "wrong");
			assert.ok(
				page.select(".question.is-current").classList.contains("is-late"),
			);
		},
	],
	[
		"leaving a question with one pending pick",
		async (page) => {
			const card = page.select(".question.is-current");
			await card.querySelector('.choice[data-choice="b"]').click();
			assert.equal(page.select(".world").dataset.state, "question");
			const soup = page.select(".fam-soup");
			soup.href = "https://example.test/cloudsoup/index.html";
			await soup.click();
			await page.select('[data-do="leave"]').click();
		},
	],
]) {
	it(`${title} leaves saved history intact`, async () => {
		const saved =
			'{"v":2,"fingerprint":"fixture","ids":["storage/010","storage/011"]}';
		const page = madePage("", {
			savedAnswers: { [answerKey]: saved },
			prepareQuestion: (question) => ({
				...question,
				choices: question.choices.map((choice) => ({
					...choice,
					is_right: choice.id !== "a",
				})),
			}),
		});
		await page.ready;
		await openArea(page, "storage");
		await page.start.click();
		await act(page);
		assert.equal(page.storage.getItem(answerKey), saved);
	});
}

it("a live re-answer moves the oldest ID to the newest position once", async () => {
	// The selected pool contains two saved answers.
	const all = areas.storage.slice(0, 2);
	const catalogue = JSON.stringify({
		...envelope,
		areaIds: gzip({ ...areas, storage: all }),
	});
	const saved = JSON.stringify({ v: 2, fingerprint: "fixture", ids: all });
	const page = madePage("", {
		catalogue,
		storageQuestions: 2,
		savedAnswers: { [answerKey]: saved },
	});
	await page.ready;
	await openArea(page, "storage");
	await page.start.click();
	const first = page.select(".question.is-current");
	assert.equal(first.dataset.question, "storage/000");
	await first.querySelector('.choice[data-choice="c"]').click();
	assert.deepEqual(JSON.parse(page.storage.getItem(answerKey)).ids, [
		"storage/001",
		"storage/000",
	]);
});
