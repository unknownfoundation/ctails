import { expect, test } from "@playwright/test";
import { openPageWithRefusedStorage } from "../../shared/support/refused-storage.mjs";
import { registerJourneys } from "../../shared/support/register-journeys.mjs";

await registerJourneys("cloudforest");

const startLastCard = async (surface) => {
	await surface.locator(".game-open[data-game=last-card]").click();
	await surface.locator('#set label:has(input[name=seats][value="2"])').click();
	await surface.locator('#set[data-page="1"] .set-next').click();
	await surface.locator("#start").click();
	await expect(surface.locator("main")).toHaveAttribute("data-screen", "play");
	await expect(surface.locator("#table[data-opening-deal]")).toHaveCount(0);
	await expect(
		surface.locator("#table .seat[aria-current=true]"),
	).toBeVisible();
};

test("Enter on the paused table End game does not wake the owl @desktop", async ({
	page,
}) => {
	await page.goto(
		"/cloudforest/index.html?screen=table&game=last-card&state=question&pause=pressed",
	);
	const owl = page.locator(".pause-art");
	await expect(owl).toBeVisible();
	await expect(owl).not.toHaveAttribute("data-owl-mood", "wake");
	let owlWoke = false;
	await page.exposeFunction("recordOwlWake", () => {
		owlWoke = true;
	});
	await page.evaluate(() => {
		new MutationObserver((records) => {
			if (
				records.some(
					(record) => record.target.getAttribute("data-owl-mood") === "wake",
				)
			)
				window.recordOwlWake();
		}).observe(document.querySelector(".pause-art"), {
			attributes: true,
			attributeFilter: ["data-owl-mood"],
		});
	});
	const end = page.locator("#cover [data-paused-tool=end]");
	await end.focus();
	await expect(end).toBeFocused();
	await page.keyboard.press("Enter");
	await expect(
		page.getByRole("heading", { name: "Choose a game" }),
	).toBeVisible();
	expect(owlWoke).toBe(false);
});

test("Space activates Keep playing in the End game confirmation @desktop", async ({
	page,
}) => {
	await page.goto(
		"/cloudforest/index.html?screen=table&game=last-card&state=your-turn",
	);
	await page.locator("#over").click();
	const leave = page.locator("#leave");
	const safe = leave.getByRole("button", { name: "Keep playing" });
	await expect(leave).toBeVisible();
	await expect(safe).toBeFocused();
	await page.keyboard.press("Space");
	await expect(leave).toBeHidden();
	await expect(page.locator("main")).toHaveAttribute("data-screen", "play");
	await expect(page.locator("#over")).toBeFocused();
});

test("a refused store shows its warning on opening and permits play and ending @desktop", async ({
	page,
	baseURL,
}) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	const address = new URL("/cloudforest/index.html", baseURL).href;
	const { errors, expectRefusedAndEmpty } = await openPageWithRefusedStorage(
		page,
		address,
	);
	const notice = page.locator(".page-notice:popover-open .notice-words");
	const words = "This browser won’t keep your game if you leave the page.";
	await expect(notice).toHaveText(words);
	await startLastCard(page);
	await expect(notice).toHaveText(words);
	await expectRefusedAndEmpty();
	await expect(
		page.getByText(
			"This browser won’t keep the cards you answered right, so each visit starts over.",
		),
	).toBeHidden();
	await page.locator("#pause").click();
	await expect(page.locator("#table")).toHaveAttribute("data-cover", "paused");
	await page.locator("#cover [data-paused-tool=end]").click();
	await expect(
		page.getByRole("heading", { name: "Choose a game" }),
	).toBeVisible();
	await expect(notice).toHaveText(words);
	await expectRefusedAndEmpty();
	expect(errors).toEqual([]);
});

test("a move in another tab pauses this table and Play on restores the newer question @desktop", async ({
	page,
	context,
}) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto("/cloudforest/index.html");
	await startLastCard(page);
	const other = await context.newPage();
	try {
		await other.emulateMedia({ reducedMotion: "reduce" });
		await other.goto("/cloudforest/index.html");
		const resume = other.locator("#cover [data-go=resume]");
		await expect(resume).toBeVisible();
		await resume.click();
		await expect(other.locator("#table")).toHaveAttribute("data-cover", "");
		const card = other
			.locator(".seat[aria-current=true] .hand .pick:enabled")
			.first();
		await expect(card).toBeVisible();
		await card.focus();
		await expect(card).toBeFocused();
		await other.keyboard.press("Enter");
		const question = other.locator("#question-window");
		await expect(question).toBeVisible();
		const cardId = await question
			.locator(".question-panel")
			.getAttribute("data-card");
		expect(cardId).toBeTruthy();
		await expect(
			page.locator(".page-notice:popover-open .notice-words"),
		).toHaveText("This game went on in another tab. Play on to catch up.");
		await expect(page.locator("#table")).toHaveAttribute(
			"data-cover",
			"paused",
		);
		await page.bringToFront();
		const playOn = page.locator("#cover [data-go=resume]");
		await Promise.all([
			page.waitForEvent(
				"framenavigated",
				(frame) => frame === page.mainFrame(),
			),
			playOn.click(),
		]);
		await expect(page.locator("#table")).toHaveAttribute(
			"data-state",
			"played",
		);
		await expect(page.locator("#table")).toHaveAttribute(
			"data-question-face",
			"question",
		);
		await expect(page.locator("#table")).toHaveAttribute("data-cover", "");
		await expect(page.locator("#question-window")).toBeVisible();
		await expect(
			page.locator("#question-window .question-panel"),
		).toHaveAttribute("data-card", cardId);
	} finally {
		await other.close();
	}
});

for (const { width, height, tag } of [
	{ width: 320, height: 740, tag: "phone" },
	{ width: 360, height: 740, tag: "phone" },
	{ width: 740, height: 360, tag: "phone" },
	{ width: 1440, height: 900, tag: "desktop" },
]) {
	test(`the pause owl speech bubble fits ${width}x${height} @${tag}`, async ({
		page,
	}, testInfo) => {
		await page.setViewportSize({ width, height });
		await page.emulateMedia({ reducedMotion: "reduce" });
		await page.goto(
			"/cloudforest/index.html?screen=table&game=last-card&state=question&pause=pressed",
		);
		const owl = page.locator(".pause-owl");
		const bubble = page.locator(".pause-bubble");
		await expect(owl).toBeVisible();
		// A short line can fit even when the bubble's available width is wrong.
		const longLine = "Leave me to nap. Play your cards";
		for (let wake = 0; wake < 16; wake++) {
			await owl.click();
			if ((await bubble.textContent()) === longLine) break;
		}
		await expect(bubble).toHaveText(longLine);
		await expect(bubble).toBeVisible();
		const bounds = await bubble.boundingBox();
		const viewportWidth = await page.evaluate(
			() => document.documentElement.clientWidth,
		);
		await testInfo.attach("pause-cover", {
			body: await page.screenshot({ animations: "disabled" }),
			contentType: "image/png",
		});
		expect(bounds).not.toBeNull();
		expect(bounds.x).toBeGreaterThanOrEqual(0);
		expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewportWidth);
		expect(bounds.y).toBeGreaterThanOrEqual(0);
		expect(bounds.y + bounds.height).toBeLessThanOrEqual(height);
	});
}
