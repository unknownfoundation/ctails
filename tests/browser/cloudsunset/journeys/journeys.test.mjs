import { expect, test } from "@playwright/test";
import { registerJourneys } from "../../shared/support/register-journeys.mjs";

await registerJourneys("cloudsunset");

test("Next to go opens and reveals its entry even when the fragment is unchanged @desktop", async ({
	page,
}) => {
	await page.goto("/cloudsunset/index.html");
	const firstNext = page.locator(".next-name:visible").first();
	await expect(firstNext).toBeVisible();
	const href = await firstNext.getAttribute("href");
	expect(href).toMatch(/^#[a-z0-9-]+$/);
	const next = page.locator(`.next-name[href="${href}"]`);
	const entry = page.locator(href);
	for (const search of ["zzzzzz", ""]) {
		const finder = page.locator("#find-input");
		await finder.fill(search);
		if (search) await expect(entry).toBeHidden();
		else {
			// Closing the entry leaves its fragment in place, so the second link must reopen it.
			await entry.locator(".row-knob").click();
			await expect(entry.locator(".card")).toBeHidden();
			await expect(page).toHaveURL(new RegExp(`${href}$`));
		}
		await next.click();
		await expect(page).toHaveURL(new RegExp(`${href}$`));
		await expect(entry.locator(".card")).toBeVisible();
		await expect(entry.locator(".entry-context-back")).toBeInViewport();
		await expect(finder).toHaveValue("");
	}
});

test("the native date range supports all six navigation keys @desktop", async ({
	page,
}) => {
	await page.goto("/cloudsunset/index.html");
	const range = page.locator("#when");
	await expect(range).toBeVisible();
	await range.focus();
	const read = async () => Number(await range.inputValue());
	const start = await read();
	const date = page.locator(".dial-date");
	const firstDate = await date.getAttribute("datetime");
	const dateForValue = (value) => {
		const day = new Date(firstDate);
		day.setUTCDate(day.getUTCDate() + value - start);
		return day.toISOString().slice(0, 10);
	};
	for (const [key, expected] of [
		["ArrowRight", start + 1],
		["ArrowLeft", start],
	]) {
		await page.keyboard.press(key);
		await expect.poll(read).toBe(expected);
		await expect(date).toHaveAttribute("datetime", dateForValue(expected));
	}
	await page.keyboard.press("PageUp");
	await expect.poll(read).toBeGreaterThan(start);
	const up = await read();
	await expect(date).toHaveAttribute("datetime", dateForValue(up));
	await page.keyboard.press("PageDown");
	await expect.poll(read).toBeLessThan(up);
	await expect(date).toHaveAttribute("datetime", dateForValue(await read()));
	for (const [key, attribute] of [
		["Home", "min"],
		["End", "max"],
	]) {
		await page.keyboard.press(key);
		const expected = await range.getAttribute(attribute);
		await expect(range).toHaveValue(expected);
		await expect(date).toHaveAttribute(
			"datetime",
			dateForValue(Number(expected)),
		);
	}
});

test("dragging the date knob moves the sun and changes the shown day @desktop", async ({
	page,
}) => {
	await page.goto("/cloudsunset/index.html");
	const range = page.locator("#when");
	await expect(range).toBeVisible();
	await range.focus();
	const date = page.locator(".dial-date");
	const startIndex = Number(await range.inputValue());
	const dayAtStart = new Date(await date.getAttribute("datetime"));
	await page.keyboard.press("Home");
	const initial = await range.inputValue();
	dayAtStart.setUTCDate(dayAtStart.getUTCDate() + Number(initial) - startIndex);
	const before = dayAtStart.toISOString().slice(0, 10);
	await expect(date).toHaveAttribute("datetime", before);
	const knob = page.locator(".knob");
	const start = await knob.boundingBox();
	const track = await range.boundingBox();
	const sun = page.locator(".sun-carrier");
	await expect
		.poll(() =>
			sun.evaluate((element) =>
				element
					.getAnimations()
					.every((motion) => motion.playState !== "running"),
			),
		)
		.toBe(true);
	const firstSun = await sun.boundingBox();
	expect(start && track && firstSun).toBeTruthy();
	await page.mouse.move(start.x + start.width / 2, track.y + track.height / 2);
	await page.mouse.down();
	await page.mouse.move(
		track.x + track.width * 0.75,
		track.y + track.height / 2,
		{ steps: 10 },
	);
	await expect
		.poll(async () => Number(await range.inputValue()))
		.toBeGreaterThan(Number(initial));
	await expect(date).not.toHaveAttribute("datetime", before);
	await expect
		.poll(async () => (await sun.boundingBox()).x)
		.toBeGreaterThan(firstSun.x);
	await page.mouse.up();
	const after = await range.inputValue();
	await expect(range).toHaveValue(after);
	const day = new Date(before);
	day.setUTCDate(day.getUTCDate() + Number(after) - Number(initial));
	await expect(date).toHaveAttribute(
		"datetime",
		day.toISOString().slice(0, 10),
	);
});

test("a natural heron peck waits out of view and occurs only once after returning @desktop", async ({
	page,
}) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.addInitScript(() => {
		window.pecks = 0;
		document.addEventListener("animationstart", (event) => {
			if (event.animationName === "peck-tilt") window.pecks++;
		});
	});
	await page.goto("/cloudsunset/index.html");
	const bird = page.locator(".hero-heron");
	await expect(bird).toBeVisible();
	await page.evaluate(() =>
		window.scrollTo({
			top: document.documentElement.scrollHeight,
			behavior: "instant",
		}),
	);
	await expect(bird).not.toBeInViewport();
	// The natural peck is due at ten seconds, while the heron is out of view.
	await page.waitForFunction(() => performance.now() >= 12000);
	expect(await page.evaluate(() => window.pecks)).toBe(0);
	await bird.scrollIntoViewIfNeeded();
	await expect(bird).toBeInViewport();
	await expect.poll(() => page.evaluate(() => window.pecks)).toBe(1);
	await expect(bird).not.toHaveClass(/is-peck/);
	await page.evaluate(() =>
		window.scrollTo({
			top: document.documentElement.scrollHeight,
			behavior: "instant",
		}),
	);
	await expect(bird).not.toBeInViewport();
	await bird.scrollIntoViewIfNeeded();
	await expect(bird).toBeInViewport();
	await page.evaluate(
		() =>
			new Promise((resolve) =>
				requestAnimationFrame(() => requestAnimationFrame(resolve)),
			),
	);
	expect(await page.evaluate(() => window.pecks)).toBe(1);
});
