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
	await page.goto("/cloudforest/index.html?state=must-take");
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
