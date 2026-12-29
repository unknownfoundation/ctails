// Each motion scene at 1440 with the reduced-motion preference of the browser context: the scene's steps are played and its
// end state is shown without a moving animation. Finite opacity fades retain their timing.
import { expect, test } from "@playwright/test";
import { readSceneList } from "../support/scene-list.mjs";
import { viewsOf } from "../support/viewports.mjs";
import {
	movingAnimations,
	observeReducedMotion,
} from "../support/motion/reduced-motion-observation.mjs";

const SITES = ["cloudballoon", "cloudforest", "cloudsoup", "cloudsunset"];

const [, width, height] = viewsOf("1440")[0];

const STILL_WITHIN_MS = 5000;

test.use({ reducedMotion: "reduce", viewport: { width, height } });

const play = async (page, step) => {
	if (step.wait) return; // the preference shows the end state without waiting for the motion
	if (step.expect) {
		await expect(page.locator(step.expect).first()).toBeVisible({
			timeout: STILL_WITHIN_MS,
		});
		return;
	}
	if (step.press) await page.locator(step.press).first().click();
	else if (step.key) await page.keyboard.press(step.key);
	else if (step.type) await page.locator(step.type).first().fill(step.text);
	else if (step.call) await page.evaluate(step.call);
};

for (const site of SITES) {
	for (const scene of readSceneList(site, "motion")) {
		test(`motion ${scene.name} shows its end state without the motion under reduced motion at ${width} @desktop`, async ({
			page,
		}, testInfo) => {
			await page.goto(`/${scene.page}${scene.state}`);
			for (const step of scene.steps ?? []) await play(page, step);
			const { before, after } = await observeReducedMotion(page);
			expect(before).toEqual([]);
			expect(after).toEqual([]);
			await testInfo.attach("end state", {
				body: await page.screenshot(),
				contentType: "image/png",
			});
			expect(
				await page.evaluate(
					() => matchMedia("(prefers-reduced-motion: reduce)").matches,
				),
			).toBe(true);
		});
	}
}

test("the Forest deck arrow settles when the system's preference changes during motion @desktop", async ({
	page,
}) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(
		"/cloudforest/index.html?screen=table&game=last-card&state=must-draw",
	);
	const arrow = page.locator(".deck-arrow");
	await expect(arrow).toBeVisible();
	await page.waitForFunction(() =>
		document
			.querySelector(".deck-arrow")
			.getAnimations()
			.some((animation) => animation.playState === "running"),
	);
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.waitForFunction(() =>
		document
			.querySelector(".deck-arrow")
			.getAnimations()
			.every((animation) => animation.playState !== "running"),
	);
	await expect(arrow).toBeVisible();
	expect(await page.evaluate(movingAnimations)).toEqual([]);
});

test("a running Balloon summit animation settles when reduced motion is enabled @desktop", async ({
	page,
}) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(
		"/cloudballoon/index.html?screen=report&earlier-answers=all-right",
	);
	const rays = page.locator(".rays");
	await expect
		.poll(() =>
			rays.evaluate((element) =>
				element
					.getAnimations()
					.some(
						(motion) =>
							motion.animationName === "rays-round" &&
							motion.playState === "running",
					),
			),
		)
		.toBe(true);
	await page.emulateMedia({ reducedMotion: "reduce" });
	await expect
		.poll(() =>
			rays.evaluate((element) =>
				element
					.getAnimations()
					.every((motion) => motion.playState !== "running" && !motion.pending),
			),
		)
		.toBe(true);
	expect(await page.evaluate(movingAnimations)).toEqual([]);
});

test("reduced motion brings a requested Soup panel into view on the next frame @desktop", async ({
	page,
}) => {
	await page.goto("/cloudsoup/storage/amazon-s3/index.html");
	await expect(page.locator("html")).toHaveClass(/inks-ready/);
	const mark = page.locator(".marks a[data-kind=cost]");
	const target = page.locator("#amazon-s3--cost > .kind-head h2");
	await expect(target).not.toBeInViewport();
	await page.evaluate(() => {
		document.querySelector(".marks a[data-kind=cost]").addEventListener(
			"click",
			() => {
				requestAnimationFrame(() => {
					const heading = document.querySelector(
						"#amazon-s3--cost > .kind-head h2",
					);
					const bounds = heading.getBoundingClientRect();
					window.reducedLanding =
						bounds.top >= 0 && bounds.bottom <= innerHeight;
				});
			},
			{ once: true },
		);
	});
	await mark.click();
	await expect
		.poll(() => page.evaluate(() => window.reducedLanding))
		.toBe(true);
	await expect(target).toBeInViewport();
});

test("pressing the Soup bowl under reduced motion produces no rising letters @desktop", async ({
	page,
}) => {
	await page.goto("/cloudsoup/index.html");
	await expect(page.locator("html")).toHaveClass(/inks-ready/);
	const bowl = page.locator("#mast .masthead-logo");
	await expect(bowl).toBeVisible();
	await page.evaluate(() => {
		window.bowlPlayed = false;
		new MutationObserver((records) => {
			for (const record of records)
				for (const node of record.addedNodes)
					if (node instanceof Element && node.matches(".soup-bits"))
						window.bowlPlayed = true;
		}).observe(document.querySelector("#mast"), {
			childList: true,
			subtree: true,
		});
	});
	await bowl.click();
	await expect.poll(() => page.evaluate(() => window.bowlPlayed)).toBe(true);
	const observation = await observeReducedMotion(page);
	expect(observation.before).toEqual([]);
	expect(observation.after).toEqual([]);
});

test("Sunset opens with the sun at rest and every period count shown under reduced motion @desktop", async ({
	page,
	context,
}) => {
	const ordinaryPage = await context.newPage();
	try {
		await ordinaryPage.emulateMedia({ reducedMotion: "no-preference" });
		await ordinaryPage.goto("/cloudsunset/index.html");
		await expect(ordinaryPage.locator("html")).toHaveClass(/is-entered/);
		const expectedCounts = await ordinaryPage
			.locator(".cell-count")
			.allTextContents();
		expect(expectedCounts.length).toBeGreaterThan(0);
		expect(expectedCounts.every((count) => /^\d+$/.test(count))).toBe(true);
		await page.goto("/cloudsunset/index.html");
		await expect(page.locator("html")).toHaveClass(/is-entered/);
		expect(await page.locator(".cell-count").allTextContents()).toEqual(
			expectedCounts,
		);
		expect(
			await page
				.locator(".sun-disc")
				.evaluate((sun) => getComputedStyle(sun).transform),
		).toBe("none");
		expect(await page.evaluate(movingAnimations)).toEqual([]);
	} finally {
		await ordinaryPage.close();
	}
});

test("Sunset's opening sun sinks and its period counts rise to their displayed numbers @desktop", async ({
	page,
}) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.addInitScript(() => {
		window.sunStarted = false;
		window.risingCounts = new Set();
		document.addEventListener("animationstart", (event) => {
			if (event.animationName === "sun-sink")
				window.sunStarted = getComputedStyle(event.target).transform !== "none";
			if (
				event.animationName === "count-rise" &&
				getComputedStyle(event.target).transform !== "none"
			)
				window.risingCounts.add(event.target);
		});
	});
	await page.goto("/cloudsunset/index.html");
	await expect.poll(() => page.evaluate(() => window.sunStarted)).toBe(true);
	const count = await page.locator(".cell-count").count();
	expect(count).toBeGreaterThan(0);
	await expect
		.poll(() => page.evaluate(() => window.risingCounts.size))
		.toBe(count);
	await expect(page.locator("html")).toHaveClass(/is-entered/);
	expect(
		await page
			.locator(".sun-disc")
			.evaluate((sun) => getComputedStyle(sun).transform),
	).toBe("none");
	for (const tile of await page.locator(".cell-count").all()) {
		await expect(tile).toBeVisible();
		await expect(tile).toHaveText(/^\d+$/);
		expect(
			await tile.evaluate((element) => getComputedStyle(element).transform),
		).toBe("none");
	}
});
