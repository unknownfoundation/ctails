// An opaque sandbox origin refuses the real localStorage getter before a Storage method can run.
import { expect } from "@playwright/test";
import { DESKTOP_PROJECT } from "./viewports.mjs";

export const openStorageRefused = async (page, address) => {
	const { width, height } = DESKTOP_PROJECT.viewport;
	await page.setViewportSize(DESKTOP_PROJECT.viewport);
	const errors = [];
	page.on("pageerror", (error) => errors.push(error.message));
	await page.setContent(
		`<style>body{margin:0}</style><iframe sandbox="allow-scripts" width="${width}" height="${height}" style="border:0;display:block"></iframe>`,
	);
	const iframe = page.locator("iframe");
	await iframe.evaluate((element, source) => {
		element.src = source;
	}, address);
	const frame = page.frameLocator("iframe");
	await expect(frame.locator(".fam")).toBeVisible();
	expect(
		await frame.locator("html").evaluate(() => {
			try {
				return window.localStorage ? "available" : "missing";
			} catch (error) {
				return error.name;
			}
		}),
	).toBe("SecurityError");
	return { frame, iframe, errors };
};
