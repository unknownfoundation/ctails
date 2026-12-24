import { expect, test } from "@playwright/test";
import { registerJourneys } from "../../shared/support/register-journeys.mjs";

await registerJourneys("cloudsoup");

const CARD = "/cloudsoup/storage/amazon-s3/index.html";

test("opening either Storage overview fragment lands the named tile in view @desktop", async ({
	page,
}) => {
	await page.setViewportSize({ width: 1440, height: 500 });
	for (const id of ["ov-block", "ov-file-system"]) {
		await page.goto("/cloudsoup/index.html");
		await page.goto(`/cloudsoup/storage/index.html#${id}`);
		await expect(page.locator("html")).toHaveClass(/inks-ready/);
		const heading = page.locator(`#${id}`);
		await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
		await expect(heading).toBeVisible();
		await expect
			.poll(() =>
				heading.evaluate((target) => {
					const { top, bottom } = target.getBoundingClientRect();
					const barBottom = Math.max(
						0,
						document.querySelector(".fam").getBoundingClientRect().bottom,
					);
					// Native scrolling rounds fractional positions to a CSS pixel.
					return top >= barBottom - 1 && bottom <= innerHeight + 1;
				}),
			)
			.toBe(true);
	}
});

test("scrolling the card changes the current panel through the reading line and page end @desktop", async ({
	page,
}) => {
	await page.goto(CARD);
	await expect(page.locator("html")).toHaveClass(/inks-ready/);
	await page.mouse.move(1100, 600);
	for (const kind of ["rules", "parts", "choose", "cost"]) {
		const panel = page.locator(`.panel[data-kind=${kind}]`);
		const distance = await panel.evaluate(
			(target) =>
				target.getBoundingClientRect().top -
				document.querySelector(".marks").getBoundingClientRect().height +
				5,
		);
		await page.mouse.wheel(0, distance);
		await expect(page.locator(`.marks a[data-kind=${kind}]`)).toHaveAttribute(
			"aria-current",
			"location",
		);
	}
	await page.locator("body").focus();
	await page.keyboard.press("End");
	await expect
		.poll(() =>
			page.evaluate(() =>
				Math.abs(
					document.scrollingElement.scrollHeight - scrollY - innerHeight,
				),
			),
		)
		.toBeLessThan(2);
	await expect(page.locator(".marks a[data-kind=cost]")).toHaveAttribute(
		"aria-current",
		"location",
	);
});

test("Back from an open About restores the earlier card panel @desktop", async ({
	page,
}) => {
	await page.goto(`${CARD}#amazon-s3--parts`);
	await expect(page.locator("html")).toHaveClass(/inks-ready/);
	await page.locator(".marks a[data-kind=choose]").click();
	await expect(page).toHaveURL(/#amazon-s3--choosing$/);
	await page.getByRole("button", { name: "About this page" }).click();
	await expect(page.locator("#about")).toBeVisible();
	await page.goBack();
	await expect(page).toHaveURL(/#amazon-s3--parts$/);
	await expect(page.locator("#about")).toBeHidden();
	await expect(
		page.locator("#amazon-s3--parts > .kind-head h2"),
	).toBeInViewport();
	await expect(page.locator(".marks a[data-kind=parts]")).toHaveAttribute(
		"aria-current",
		"location",
	);
});

test("comparison fitting after delayed fonts matches the ordinary opening @desktop", async ({
	page,
}) => {
	let release;
	const held = new Promise((resolve) => {
		release = resolve;
	});
	let requested;
	const fontRequest = new Promise((resolve) => {
		requested = resolve;
	});
	await page.route("**/*.woff2", async (route) => {
		requested();
		await held;
		await route.continue();
	});
	const columns = () =>
		page
			.locator(".comparison thead tr")
			.evaluateAll((rows) =>
				rows.map((row) =>
					[...row.cells].map((cell) => cell.getBoundingClientRect().width),
				),
			);
	try {
		await page.goto(CARD, { waitUntil: "domcontentloaded" });
		await fontRequest;
		expect(await page.evaluate(() => document.fonts.status)).toBe("loading");
		release();
		await expect(page.locator("html")).toHaveClass(/inks-ready/);
		await page.evaluate(() => document.fonts.ready);
		const late = await columns();
		expect(late.length).toBeGreaterThan(0);
		expect(
			late.every((row) => row.length > 1 && row.every((width) => width > 0)),
		).toBe(true);
		await page.unroute("**/*.woff2");
		await page.goto("/cloudsoup/storage/amazon-efs/index.html");
		await expect(page.locator("html")).toHaveClass(/inks-ready/);
		await page.goto(CARD);
		await expect(page.locator("html")).toHaveClass(/inks-ready/);
		await page.evaluate(() => document.fonts.ready);
		expect(await page.evaluate(() => document.fonts.status)).toBe("loaded");
		expect(await columns()).toEqual(late);
	} finally {
		release();
		await page.unroute("**/*.woff2");
	}
});

test("widening an open Areas drawer restores the desktop side column @desktop", async ({
	page,
}) => {
	await page.setViewportSize({ width: 360, height: 740 });
	await page.goto("/cloudsoup/storage/index.html");
	await expect(page.locator("html")).toHaveClass(/inks-ready/);
	await page.getByRole("button", { name: "Areas" }).click();
	await expect(page.locator("#drawer")).toHaveAttribute("aria-modal", "true");
	await expect(page.locator("#side")).toHaveClass(/open/);
	await page.setViewportSize({ width: 1440, height: 900 });
	await expect(page.locator("#drawer")).not.toHaveAttribute(
		"aria-modal",
		"true",
	);
	await expect(page.locator("#side")).not.toHaveClass(/open/);
	await expect(page.locator("#side")).toBeVisible();
	await page.locator('#side a[href="amazon-s3/index.html"]').click();
	await expect(page).toHaveURL(/amazon-s3\/index\.html$/);
});
