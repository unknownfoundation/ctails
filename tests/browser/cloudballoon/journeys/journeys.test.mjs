import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { readFixtureSourceRecord } from "../../../../scripts/shared/testing/roots.mjs";
import { buildMissedPicks } from "../../../../src/cloudballoon/features/quiz/engine/evidence.mjs";
import { buildReviewQuestionOrder } from "../../../../src/cloudballoon/features/quiz/engine/review-arrangement.mjs";
import { openPageWithRefusedStorage } from "../../shared/support/refused-storage.mjs";
import { openStorageRefused } from "../../shared/support/sandboxed-storage.mjs";
import { registerJourneys } from "../../shared/support/register-journeys.mjs";

await registerJourneys("cloudballoon");

const storageQuestions = JSON.parse(
	readFileSync(
		new URL(
			"../../../../data/cloudballoon/areas/storage.json",
			import.meta.url,
		),
		"utf8",
	),
).questions;

test("Storage setup focuses its title and every close route returns focus to the row @desktop", async ({
	page,
}) => {
	await page.goto("/cloudballoon/index.html");
	const row = page.locator(".quiz-row[data-area=storage]");
	const setup = page.locator("#dialog-set");
	for (const close of ["Back", "Space", "Escape", "backdrop"]) {
		await row.click();
		await expect(setup).toBeVisible();
		await expect(
			setup.getByRole("heading", { name: "Set the quiz" }),
		).toBeFocused();
		await expect(setup.locator(".set-name")).toHaveText("Storage");
		await expect(setup.locator(`input[name=len]:checked`)).toHaveValue("20");
		await expect(setup.locator(`input[name=time]:checked`)).toHaveValue("120");
		expect(await setup.evaluate((dialog) => dialog.matches(":modal"))).toBe(
			true,
		);
		const before = await page
			.locator(".fam-sound")
			.getAttribute("aria-pressed");
		const soundBounds = await page.locator(".fam-sound").boundingBox();
		expect(soundBounds).not.toBeNull();
		await page.mouse.click(
			soundBounds.x + soundBounds.width / 2,
			soundBounds.y + soundBounds.height / 2,
		);
		await expect(page.locator(".fam-sound")).toHaveAttribute(
			"aria-pressed",
			before,
		);
		await expect(setup).toBeVisible();
		if (close === "Back")
			await setup.getByRole("button", { name: "Back" }).click();
		else if (close === "Space") {
			const back = setup.getByRole("button", { name: "Back" });
			await back.focus();
			await expect(back).toBeFocused();
			await page.keyboard.press("Space");
		} else if (close === "Escape") await page.keyboard.press("Escape");
		else {
			const bounds = await setup.boundingBox();
			expect(bounds.x).toBeGreaterThan(1);
			await page.mouse.click(1, bounds.y + bounds.height / 2);
		}
		await expect(setup).toBeHidden();
		await expect(row).toBeFocused();
	}
});

for (const [area, field, before, after, label] of [
	["identity", "len", "20", "20", "question count"],
	["cost", "time", "120", "180", "answer time"],
	["storage", "len", "20", "40", "question count"],
]) {
	test(`ArrowRight selects an available ${label} on ${area} @desktop`, async ({
		page,
	}) => {
		await page.goto("/cloudballoon/index.html");
		await page.locator(`.quiz-row[data-area=${area}]`).click();
		const setup = page.locator("#dialog-set");
		const checked = setup.locator(`input[name=${field}]:checked`);
		await expect(checked).toHaveValue(before);
		if (area === "identity") {
			await expect(setup.locator(`input[name=len][value="40"]`)).toBeDisabled();
			await expect(setup.locator(`input[name=len][value="60"]`)).toBeDisabled();
		}
		await checked.focus();
		await page.keyboard.press("ArrowRight");
		await expect(checked).toHaveValue(after);
		await expect(checked).toBeFocused();
	});
}

test("Space on the AWS page link keeps the current verdict @desktop", async ({
	page,
}) => {
	await page.goto(
		"/cloudballoon/index.html?screen=question&state=right&question-number=6",
	);
	const verdict = page.locator(".question.is-current.has-verdict");
	const link = verdict.getByRole("link", { name: /^AWS page/ }).first();
	await expect(verdict).toBeVisible();
	const question = await verdict.getAttribute("data-question");
	await link.focus();
	await expect(link).toBeFocused();
	await page.keyboard.press("Space");
	await expect(verdict).toHaveAttribute("data-question", question);
	await expect(link).toBeFocused();
	await expect(page.locator(".world")).toHaveAttribute("data-state", "right");
});

test("Space presses Stay and returns to the same question @desktop", async ({
	page,
}) => {
	await page.goto("/cloudballoon/index.html?screen=question");
	const question = page.locator(".question.is-current");
	await expect(question).toBeVisible();
	const id = await question.getAttribute("data-question");
	await page.locator(".fam-forest").click();
	const leave = page.locator("#dialog-leave");
	await expect(leave).toBeVisible();
	await expect(leave.locator("[data-do=stay]")).toBeFocused();
	await page.keyboard.press("Space");
	await expect(leave).toBeHidden();
	await expect(question).toHaveAttribute("data-question", id);
});

test("a modified Forest link opens a new tab and preserves the quiz @desktop", async ({
	page,
	context,
}) => {
	await page.goto("/cloudballoon/index.html?screen=question");
	const question = page.locator(".question.is-current");
	await expect(question).toBeVisible();
	const popup = context.waitForEvent("page");
	await page.locator(".fam-forest").click({ modifiers: ["ControlOrMeta"] });
	const forest = await popup;
	try {
		await expect(forest).toHaveURL(/cloudforest\/index\.html$/);
		await expect(page.locator("#dialog-leave")).toBeHidden();
		await expect(question).toBeVisible();
		await expect(page.locator(".world")).toHaveAttribute(
			"data-state",
			"question",
		);
	} finally {
		await forest.close();
	}
});

test("the browser refusing storage keeps two complete sittings playable with right answers retained @desktop", async ({
	page,
	baseURL,
}) => {
	const address = new URL("/cloudballoon/index.html", baseURL).href;
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.addInitScript(() => {
		crypto.getRandomValues = (values) => values.fill(11);
	});
	const { errors, expectRefusedAndEmpty } = await openPageWithRefusedStorage(
		page,
		address,
	);
	const notice = page.locator(".page-notice:popover-open .notice-words");
	await expect(notice).toHaveText(
		"This browser won’t keep the questions you answered right, so each visit starts over.",
	);

	const row = page.locator(".quiz-row[data-area=storage]");
	const start = async () => {
		await row.click();
		await page.locator("#dialog-set [data-do=start]").click();
		await expect(page.locator(".question.is-current")).toBeVisible();
	};
	const answered = new Set();
	for (const sitting of [1, 2]) {
		await start();
		for (let index = 1; index <= 20; index++) {
			const question = page.locator(".question.is-current");
			await expect(question.locator(".counter")).toHaveText(
				`Question ${index} of 20`,
			);
			const id = await question.getAttribute("data-question");
			expect(answered.has(id)).toBe(false);
			const record = storageQuestions.find((entry) => entry.id === id);
			expect(record).toBeTruthy();
			const correct = record.choices.filter((choice) => choice.is_right);
			for (const choice of correct)
				await question.locator(`.choice[data-choice="${choice.id}"]`).click();
			if (correct.length > 1)
				await question.getByRole("button", { name: "Confirm" }).click();
			await expect(question).toHaveClass(/is-right/);
			answered.add(id);
			await question.locator(".next").click();
		}
		await expect(page.locator(".world")).toHaveAttribute(
			"data-state",
			"summit",
		);
		await expectRefusedAndEmpty();
		if (sitting === 1)
			await page.getByRole("link", { name: "Other quizzes" }).click();
	}
	expect(answered.size).toBe(40);
	expect(errors).toEqual([]);
});

test("a family bar link works while the storage notice is showing @desktop", async ({
	page,
	baseURL,
}) => {
	const address = new URL("/cloudballoon/index.html", baseURL).href;
	const { frame, errors } = await openStorageRefused(page, address);
	await expect(
		frame.locator(".page-notice:popover-open .notice-words"),
	).toHaveText(
		"This browser won’t keep the questions you answered right, so each visit starts over.",
	);
	const navigation = page.waitForEvent("framenavigated", (target) =>
		target.url().endsWith("/cloudsoup/index.html"),
	);
	await frame.locator(".fam-soup").click();
	await navigation;
	await expect(frame.locator(".fam-soup")).toBeVisible();
	expect(errors).toEqual([]);
});

test("summit rays complete three turns within five seconds and replay on a press @desktop", async ({
	page,
}) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.addInitScript(() => {
		window.rayRuns = [];
		window.rayIterations = 0;
		document.addEventListener("animationiteration", (event) => {
			if (event.animationName === "rays-round") window.rayIterations++;
		});
		document.addEventListener("animationend", (event) => {
			// A rewind can emit an end event at zero elapsed time before the next run.
			if (event.animationName === "rays-round" && event.elapsedTime > 0)
				window.rayRuns.push({
					at: performance.now(),
					iterations: window.rayIterations,
				});
		});
	});
	await page.goto(
		"/cloudballoon/index.html?screen=report&earlier-answers=all-right",
	);
	await expect(page.locator(".world")).toHaveAttribute("data-state", "summit");
	const rays = page.locator(".rays");
	await expect
		.poll(() =>
			rays.evaluate((element) =>
				element
					.getAnimations()
					.some(
						(animation) =>
							animation.animationName === "rays-round" &&
							animation.effect.getTiming().iterations === 3,
					),
			),
		)
		.toBe(true);
	await expect.poll(() => page.evaluate(() => window.rayRuns.length)).toBe(1);
	const turn = await rays.evaluate((element) => {
		const effect = element
			.getAnimations()
			.find((animation) => animation.animationName === "rays-round").effect;
		const frames = effect.getKeyframes();
		return parseFloat(frames.at(-1).rotate) - parseFloat(frames[0].rotate);
	});
	expect(turn).toBe(30);
	const first = await page.evaluate(() => window.rayRuns[0]);
	expect(first.iterations).toBe(2);
	expect(first.at).toBeLessThanOrEqual(5000);
	const sun = await page.locator(".sun").boundingBox();
	expect(sun).not.toBeNull();
	const pressedAt = await page.evaluate(() => performance.now());
	await page.mouse.click(sun.x + sun.width / 2, sun.y + sun.height / 2);
	await expect.poll(() => page.evaluate(() => window.rayRuns.length)).toBe(2);
	const second = await page.evaluate(() => window.rayRuns[1]);
	expect(second.iterations).toBe(4);
	expect(second.at - pressedAt).toBeLessThanOrEqual(5000);
});

test("the ordinary report shows five right, three missed and all missed detail rows @desktop", async ({
	page,
}) => {
	await page.goto("/cloudballoon/index.html?screen=report");
	const report = page.locator(".end-ordinary");
	await expect(report.getByText("5 right.", { exact: true })).toBeVisible();
	await expect(report.getByText("3 missed.", { exact: true })).toBeVisible();
	await expect(
		report.getByText("Missed answers", { exact: true }),
	).toBeVisible();
	const questionWords = readFixtureSourceRecord(
		"src/shared/locales/question.mjs",
	);
	await expect(page.locator(".flag-number")).toHaveText(
		questionWords.right.replace("{n}", "5"),
	);
	const review = readFixtureSourceRecord(
		"src/cloudballoon/features/quiz/config/review.mjs",
	);
	const { questions } = buildReviewQuestionOrder({
		candidates: storageQuestions,
		special: null,
		length: review.lengthCount,
		position: 1,
	});
	const rows = report.locator(".missed > li");
	await expect(rows).toHaveCount(review.missPositionsIndex.length);
	for (const [at, index] of review.missPositionsIndex.entries()) {
		const question = questions[index];
		expect(question.choices.filter((choice) => choice.is_right)).toHaveLength(
			1,
		);
		const wrong = question.choices.find((choice) => !choice.is_right);
		const pick = buildMissedPicks(question, { pickedIds: [wrong.id] })(
			wrong.id,
		);
		const row = rows.nth(at);
		await expect(row).toHaveAttribute("data-question", question.id);
		await row.locator("summary").click();
		const paragraphs = row.locator(".missed-pick");
		await expect(paragraphs).toHaveCount(1 + Number(pick.showsDifference));
		for (const paragraph of await paragraphs.all()) {
			await expect(paragraph).not.toBeEmpty();
			await expect(paragraph).toBeVisible();
		}
	}
});

for (const [outcome, height, verdict, animation] of [
	["right", 3, "Right", "rays-turn"],
	["wrong", 1, "Not this one", "pass"],
]) {
	test(`a ${outcome} answer moves the aerostat from two steps to ${height} and plays the sun response @desktop`, async ({
		page,
	}) => {
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await page.goto(
			"/cloudballoon/index.html?screen=question&earlier-answers=all-right&area=storage&question-number=3",
		);
		const question = page.locator(".question.is-current");
		await expect(question).toBeVisible();
		const world = page.locator(".world");
		const scoreHeight = () =>
			world.evaluate((element) =>
				Number(getComputedStyle(element).getPropertyValue("--balloon-height")),
			);
		await expect.poll(scoreHeight).toBe(2);
		const flyer = page.locator(".flyer");
		await flyer.evaluate((element) =>
			Promise.all(
				element
					.getAnimations({ subtree: true })
					.filter(
						(motion) => motion.effect.getComputedTiming().endTime !== Infinity,
					)
					.map((motion) => motion.finished),
			),
		);
		const before = await flyer.boundingBox();
		expect(before).not.toBeNull();
		const id = await question.getAttribute("data-question");
		const record = storageQuestions.find((entry) => entry.id === id);
		expect(record).toBeTruthy();
		expect(
			record.choices.filter((candidate) => candidate.is_right),
		).toHaveLength(1);
		const choice = record.choices.find(
			(candidate) => candidate.is_right === (outcome === "right"),
		);
		await page.evaluate((name) => {
			window.sunPlayed = false;
			document.addEventListener("animationstart", (event) => {
				if (event.animationName === name) window.sunPlayed = true;
			});
		}, animation);
		await question.locator(`.choice[data-choice="${choice.id}"]`).click();
		const result = question.locator(`.verdict-${outcome}`);
		await expect(result).toHaveText(verdict);
		await expect(result).toBeFocused();
		await expect.poll(scoreHeight).toBe(height);
		await expect.poll(() => page.evaluate(() => window.sunPlayed)).toBe(true);
		const restingTop = async () => (await flyer.boundingBox()).y;
		if (outcome === "right")
			await expect.poll(restingTop).toBeLessThan(before.y);
		else await expect.poll(restingTop).toBeGreaterThan(before.y);
	});
}
