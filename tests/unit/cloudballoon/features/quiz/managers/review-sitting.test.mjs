// A prepared sitting stands still and leaves the reader's store alone; an ordinary visit has the running clock and the real store.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	answerKey,
	envelope,
	madePage,
} from "../../../../../fixtures/cloudballoon/startup-fixture.mjs";
import { openArea } from "../../../../../support/cloudballoon/startup-page.mjs";

const PAST_THE_QUESTION_MS = 600_000;

const TICK_MS = 1000;

const catalogue = JSON.stringify({
	...envelope,
	review: { length: 8, misses: [] },
});

// A record of an earlier catalogue is rewritten by whichever visit owns the store.
const savedAnswers = {
	[answerKey]: JSON.stringify({
		v: 2,
		fingerprint: "earlier",
		ids: ["storage/002"],
	}),
};

const RIGHT_CHOICE = '.choice[data-choice="c"]';

const currentCard = (page) => page.select(".question.is-current");

const shownScreen = (page) => ({
	state: page.select(".world").dataset.state,
	figure: currentCard(page)?.querySelector(".timer-figure").textContent,
	card: currentCard(page)?.outerHTML,
});

const passTime = (page, instant) => {
	page.setTime(instant);
	for (const { callback } of [...page.intervals]) callback();
};

for (const address of [
	"?screen=question&area=storage",
	"?screen=question&area=storage&question-time=120&seconds-left=10",
	"?screen=question&pause=tab-hidden&area=storage",
	"?screen=question&dialog=leave&area=storage",
])
	it(`${address} stands still while time passes`, async () => {
		const page = madePage(address, { catalogue });
		await page.ready;
		const shown = shownScreen(page);

		passTime(page, PAST_THE_QUESTION_MS);

		assert.equal(shown.state, "question");
		assert.deepEqual(shownScreen(page), shown);
		assert.deepEqual(page.intervals, []);
	});

it("the reader's first act sets the clock of a prepared question going from the instant it stood at", async () => {
	const page = madePage(
		"?screen=question&pause=tab-hidden&area=storage&question-time=120",
		{
			catalogue,
		},
	);
	await page.ready;
	page.setTime(PAST_THE_QUESTION_MS);
	await page.select('[data-do="resume"]').click();
	assert.equal(shownScreen(page).figure, "2:00");

	passTime(page, PAST_THE_QUESTION_MS + TICK_MS);

	assert.equal(shownScreen(page).figure, "1:59");
});

for (const address of [
	"?screen=question&area=storage&question-number=1",
	"?screen=question&state=right&area=storage",
	"?screen=question&state=time-up&area=storage",
	"?screen=report&area=storage",
])
	it(`${address} writes nothing to the reader's store, whatever the reader then answers`, async () => {
		const page = madePage(address, { catalogue, savedAnswers });
		await page.ready;
		if (address.includes("screen=question"))
			await currentCard(page).querySelector(RIGHT_CHOICE).click();

		assert.deepEqual(Object.fromEntries(page.storage.data), savedAnswers);
	});

it("an ordinary question runs its clock and saves a right answer in the reader's store", async () => {
	const page = madePage("", { savedAnswers });
	await page.ready;
	await openArea(page, "storage");
	await page.start.click();
	assert.equal(shownScreen(page).figure, "2:00");
	passTime(page, TICK_MS + 10);
	assert.equal(shownScreen(page).figure, "1:59");
	const { question } = currentCard(page).dataset;

	await currentCard(page).querySelector(RIGHT_CHOICE).click();

	assert.deepEqual(JSON.parse(page.storage.getItem(answerKey)).ids, [
		"storage/002",
		question,
	]);
});
