// Exercise the production quiz through the rendered setup, loader and answer controls.

import assert from "node:assert/strict";
import { it } from "node:test";
import { setImmediate } from "node:timers/promises";
import { readSceneList } from "../../browser/shared/support/scene-list.mjs";
import {
	answerKey,
	areas,
	envelope,
	gzip,
	madePage,
	questionWithReasons,
} from "../../fixtures/cloudballoon/startup-fixture.mjs";
import {
	lengthChoices,
	openArea,
} from "../../support/cloudballoon/startup-page.mjs";

it("registers one storage listener for the visit", async () => {
	const page = madePage("");
	assert.equal(page.notifyStorage(), 1);
	await page.ready;
	assert.equal(page.notifyStorage(), 1);
});

it("a storage refusal reports unavailable answers and leaves setup reachable", async () => {
	const page = madePage("");
	page.storage.getItem = () => {
		throw new DOMException("Refused", "SecurityError");
	};
	await page.ready;
	assert.equal(
		page.notice().words,
		"This browser won’t keep the questions you answered right, so each visit starts over.",
	);
	await openArea(page, "compute");
	assert.equal(page.set.open, true);
});

it("a corrupt save reports lost answers and clears the saved record", async () => {
	const page = madePage("", { savedAnswers: { [answerKey]: "{" } });
	await page.ready;
	assert.equal(
		page.notice().words,
		"Your saved right answers couldn’t be restored, so questions you answered may come up again.",
	);
	assert.equal(page.storage.getItem(answerKey), null);
});

it("setup keeps the name and source of the selected area together", async () => {
	const page = madePage("?screen=setup&area=storage");
	await page.ready;
	for (const [id, name] of [
		["storage", "Storage"],
		["compute", "Compute"],
	]) {
		if (id === "compute") {
			await page.select('[data-do="back"]').click();
			await openArea(page, id);
		}
		const source = page.select(`.quiz-row[data-area="${id}"] .quiz-name`);
		const target = page.select(".set-name");
		assert.equal(target.textContent, name);
		assert.ok(source.getAttribute("data-field"));
		assert.equal(
			target.getAttribute("data-field"),
			source.getAttribute("data-field"),
		);
	}
});

it("shows all three lengths and disables only those outside the selected pool", async () => {
	const page = madePage("?screen=setup&area=compute&quiz-length=60");
	await page.ready;
	assert.deepEqual(lengthChoices(page), [
		[20, false, false],
		[40, false, false],
		[60, false, true],
	]);
	for (const [id, choices] of [
		[
			"storage",
			[
				[20, false, false],
				[40, false, true],
				[60, true, false],
			],
		],
		[
			"cost",
			[
				[20, true, false],
				[40, true, false],
				[60, true, false],
			],
		],
		[
			"all",
			[
				[20, false, false],
				[40, false, false],
				[60, false, true],
			],
		],
	]) {
		await page.select('[data-do="back"]').click();
		await openArea(page, id);
		if (id === "cost") {
			assert.equal(page.select(".setup-length").hidden, true);
			assert.equal(page.select(".set-pool-length"), null);
		} else assert.deepEqual(lengthChoices(page), choices);
	}
	assert.deepEqual(page.logged, []);
});

it("opens the nearest offered length from an older setup address", async () => {
	const page = madePage("?screen=setup&area=all&quiz-length=80");
	await page.ready;
	assert.equal(page.select(".set-pool-length"), null);
	assert.deepEqual(lengthChoices(page), [
		[20, false, false],
		[40, false, false],
		[60, false, true],
	]);
	assert.deepEqual(page.logged, []);
});

it("checks 40 at each end of the length-retention press scene", async () => {
	const scenes = readSceneList("cloudballoon", "presses", { required: true });
	const scene = scenes.find((candidate) =>
		candidate.name.startsWith("choose a length,"),
	);
	assert.ok(scene);
	const page = madePage(scene.state);
	await page.ready;
	const checks = [];
	for (const step of scene.steps) {
		if (step.press?.startsWith(".quiz-row")) {
			await openArea(page, page.select(step.press).dataset.area);
		} else if (step.press) {
			const control = page.select(step.press);
			if (step.press.includes("40")) assert.equal(control.localName, "label");
			await control.click();
		} else if (step.expect) {
			const picked = page.select(step.expect);
			assert.ok(picked?.checked, step.instruction);
			assert.equal(picked.value, "40");
			assert.equal(picked.closest("#dialog-set").open, true);
			checks.push(page.set.dataset.area);
		}
	}
	assert.deepEqual(checks, ["storage", "compute"]);
});

it("unknown review keys, windows and screen names leave the Balloon home open", async () => {
	for (const query of ["", "?foo=bar", "?dialog=nothing", "?state=nothing"]) {
		const page = madePage(query);
		await page.ready;
		assert.equal(page.select(".world").dataset.state, "home", query);
		assert.equal(page.set.open, false, query);
		assert.equal(page.select("#dialog-about").open, false, query);
		assert.deepEqual(page.logged, [], query);
	}
});

it("the closest offered setup length wins and an exact tie takes the smaller", async () => {
	for (const [requested, expected] of [
		[45, 40],
		[50, 40],
		[55, 60],
	]) {
		// The fixture's Compute pool admits all three offered lengths.
		const page = madePage(
			`?screen=setup&area=compute&quiz-length=${requested}`,
		);
		await page.ready;
		assert.equal(page.set.open, true);
		assert.deepEqual(
			lengthChoices(page)
				.filter(([, , selected]) => selected)
				.map(([count]) => count),
			[expected],
		);
	}
});

it("an unknown preview signal keeps a fresh question clock, while 30 has its warning", async () => {
	for (const [signal, expected] of [
		[45, "none"],
		[30, "30"],
	]) {
		const page = madePage(
			`?screen=question&area=storage&question-time=120&seconds-left=${signal}`,
		);
		await page.ready;
		assert.equal(
			page.select(".question.is-current .timer").dataset.signal,
			expected,
		);
		assert.equal(
			page.select(".signal-log").textContent.trim(),
			signal === 45 ? "" : "30 seconds left",
		);
	}
});

it("a 25-question pool offers only 20, and explains each unavailable count", async () => {
	const catalogue = JSON.stringify({
		...envelope,
		areaIds: gzip({ ...areas, storage: areas.storage.slice(0, 25) }),
	});
	const page = madePage("?screen=setup&area=storage", {
		catalogue,
		storageQuestions: 25,
	});
	await page.ready;
	assert.deepEqual(lengthChoices(page), [
		[20, false, true],
		[40, true, false],
		[60, true, false],
	]);
	const hints = page.set
		.querySelectorAll('input[name="len"]:disabled')
		.map((radio) =>
			radio
				.closest("label")
				.querySelector(".visually-hidden")
				.textContent.trim(),
		);
	assert.deepEqual(hints, [
		", This area has too few questions for this length.",
		", This area has too few questions for this length.",
	]);
});

it("Back, Escape and an outside press each close Setup and return to the opening row", async () => {
	const page = madePage("");
	await page.ready;
	const row = page.select('.quiz-row[data-area="cost"]');
	for (const action of ["back", "escape", "backdrop"]) {
		await openArea(page, "cost");
		if (action === "back") await page.select('[data-do="back"]').click();
		else if (action === "escape")
			await page.pressKey("Escape", page.document.activeElement);
		else await page.set.fire("click", { clientX: -1, clientY: -1 });
		assert.equal(page.set.open, false, action);
		assert.equal(page.document.activeElement, row, action);
	}
});

it("the loading Setup owns Space and the ready Setup starts the first question", async () => {
	const page = madePage("");
	await page.ready;
	let release;
	page.decodeNext(
		(response) =>
			new Promise((resolve) => {
				release = () => resolve(response.json());
			}),
	);
	const opening = page.select('.quiz-row[data-area="storage"]').click();
	while (!release) await setImmediate();
	const heading = page.set.querySelector("h2");
	heading.focus();
	assert.equal(page.start.disabled, true);
	await page.pressKey(" ", heading);
	assert.equal(page.set.open, true);
	assert.equal(page.select(".world").dataset.state, "home");
	release();
	await opening;
	while (page.start.disabled) await setImmediate();
	assert.equal(await page.pressKey(" ", heading), true);
	assert.equal(page.set.open, false);
	assert.equal(page.select(".world").dataset.state, "question");
});

it("setup leaves arrow keys to native enabled length and time radio controls", async () => {
	const catalogue = JSON.stringify({
		...envelope,
		areaIds: gzip({ ...areas, storage: areas.storage.slice(0, 25) }),
	});
	const short = madePage("?screen=setup&area=storage", {
		catalogue,
		storageQuestions: 25,
	});
	await short.ready;
	const only = short.select('input[name="len"][value="20"]');
	only.focus();
	assert.equal(only.getAttribute("type"), "radio");
	assert.equal(await short.pressKey("ArrowRight", only), false);
	assert.deepEqual(lengthChoices(short), [
		[20, false, true],
		[40, true, false],
		[60, true, false],
	]);
	const cost = madePage("?screen=setup&area=cost");
	await cost.ready;
	assert.equal(cost.select("fieldset.setup-length").hidden, true);
	const time = cost.select('input[name="time"][value="120"]');
	time.focus();
	assert.equal(time.getAttribute("type"), "radio");
	assert.equal(await cost.pressKey("ArrowRight", time), false);
	await cost.select('input[name="time"][value="180"]').click();
	assert.equal(cost.select('input[name="time"]:checked').value, "180");
	const storage = madePage("?screen=setup&area=storage&quiz-length=20");
	await storage.ready;
	const current = storage.select('input[name="len"][value="20"]');
	current.focus();
	assert.equal(await storage.pressKey("ArrowRight", current), false);
	await storage.select('input[name="len"][value="40"]').click();
	assert.deepEqual(lengthChoices(storage), [
		[20, false, false],
		[40, false, true],
		[60, true, false],
	]);
});

it("no-script reading presents home, eight open answers, report and About in order", async () => {
	const page = madePage("?screen=home&script=off");
	await page.ready;
	assert.equal(page.document.documentElement.className, "script-not-ready");
	assert.deepEqual(
		page.document
			.querySelectorAll("#home,.questions,#end,#dialog-about")
			.map((node) => node.id || node.className),
		["home", "questions", "end", "dialog-about"],
	);
	assert.equal(
		page.document.querySelectorAll(".question .static-answer").length,
		8,
	);
});

it("submitting a wrong choice puts the recorded reasons under their choices", async () => {
	const page = madePage(
		"?screen=question&state=picked&example=longest-two-answer-question&question-number=1",
	);
	await page.ready;
	const card = page.select(".question.is-current");
	assert.equal(card.dataset.question, questionWithReasons);
	await card.querySelector('.choice[data-choice="a"]').click();
	const reasons = card
		.querySelectorAll(".choice-say")
		.map((paragraph) => [paragraph.dataset.field, paragraph.textContent]);
	assert.ok(
		reasons.some(
			([field, reason]) =>
				field === "fixture#question.choices[0].statement.text" &&
				reason === "The selected option only works in one zone.",
		),
	);
	assert.ok(
		reasons.some(
			([field, reason]) =>
				field === "fixture#question.choices[2].statement.text" &&
				reason === "The right option reaches both zones.",
		),
	);
});

it("the live question and answers have no kind or service icons, and search appears only after answering", async () => {
	const page = madePage(
		"?screen=question&state=picked&example=longest-two-answer-question&question-number=1",
	);
	await page.ready;
	const card = page.select(".question.is-current");
	assert.equal(card.querySelectorAll("[data-web-search]").length, 0);
	for (const before of [true, false]) {
		assert.equal(
			card.querySelectorAll(
				".stem img,.stem svg,.choice-text img,.choice-text svg,.kind-mark,[data-question-kind]",
			).length,
			0,
		);
		if (before) await card.querySelector('.choice[data-choice="a"]').click();
	}
	assert.ok(
		card
			.querySelectorAll("[data-web-search]")
			.some((link) => link.textContent.trim() === "Search the web"),
	);
});
