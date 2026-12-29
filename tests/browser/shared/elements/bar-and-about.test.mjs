// The shared project name, natural button sizing and grouped links in each product’s About.
import assert from "node:assert/strict";
import { expect } from "@playwright/test";
import { openStorageRefused } from "../support/sandboxed-storage.mjs";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "../support/register-case.mjs";
import { loadPreviewPage } from "../support/load-preview-page.mjs";
import { viewsOf } from "../support/browser-session.mjs";

const registerAboutContentCases = () => {
	test.beforeAll(async () => {
		page = await loadPreviewPage(process.env.LOOK_BROWSER_PORT);
	});
	test.afterAll(async () => {
		await page?.close();
	});

	registerCase(
		"project-name",
		"names the project in the bar and About",
		async () => {
			assert.deepEqual(
				await read(() => [
					document.querySelector(".fam-title")?.textContent.trim(),
					document.querySelector("dialog[open] h2")?.textContent.trim(),
					document
						.querySelector("dialog[open] .about-sheet-body > p")
						?.textContent.trim(),
				]),
				["CTales", "CTales", "Once upon a cloud..."],
			);
		},
	);
	registerCase(
		"foot-version",
		"shows the package version in the foot as v and its number, and not in About",
		async () => {
			const reading = await read(() => {
				const body = document.querySelector("dialog[open] .about-sheet-body");
				const line = document.querySelector(".foot .foot-version");
				return {
					about: /\d+\.\d+\.\d+/.test(body.textContent),
					text: line.textContent.trim(),
					label: line.dataset.label,
					visible: line.checkVisibility(),
				};
			});
			assert.deepEqual(reading, {
				about: false,
				text: `v${version}`,
				label: "about.foot.version",
				visible: true,
			});
			const close =
				"document.querySelector('dialog[open] .dialog-sheet-actions > button')";
			assert.ok(await page.press(close));
			assert.equal(
				await page.js("Boolean(document.querySelector('dialog[open]'))"),
				false,
			);
		},
	);

	registerCase(
		"dialog-action-sizing",
		"sizes the dialog action to its content",
		async () => {
			assert.equal(
				await read(() => {
					const button = document.querySelector(
						"dialog[open] .dialog-sheet-actions > button",
					);
					const face = button.firstElementChild,
						range = document.createRange(),
						style = getComputedStyle(face);
					range.selectNodeContents(face);
					const natural =
						range.getBoundingClientRect().width +
						parseFloat(style.paddingLeft) +
						parseFloat(style.paddingRight);
					return Math.abs(button.getBoundingClientRect().width - natural) <= 1;
				}),
				true,
			);
		},
	);
	registerCase(
		"about-link-groups",
		"groups About links with one link style",
		async () => {
			assert.equal(
				await read(() => {
					const body = document.querySelector("dialog[open] .about-sheet-body");
					const links = [...body.querySelectorAll("a[href]")];
					return (
						links.length > 0 &&
						links.every(
							(link) =>
								link.closest("section[aria-labelledby]") &&
								getComputedStyle(link).display === "inline" &&
								getComputedStyle(link).textDecorationLine === "underline" &&
								getComputedStyle(link).backgroundColor === "rgba(0, 0, 0, 0)",
						) &&
						!body.querySelector("button,[role=button]")
					);
				}),
				true,
			);
		},
	);
};

const registerAboutLinkSpacingCases = () => {
	registerCase(
		"about-link-separation",
		"separates adjacent underlined About links",
		async () => {
			const credits = await read(() => {
				const body = document.querySelector("dialog[open] .about-sheet-body");
				const links = [...body.querySelectorAll("a[href]")];
				return {
					touching: links
						.filter((link) => link.nextSibling?.matches?.("a[href]"))
						.map((link) => link.textContent.trim()),
					underlines: links.map(
						(link) => getComputedStyle(link).textDecorationLine,
					),
					text: body.innerText,
				};
			});
			assert.deepEqual(
				credits.touching,
				[],
				"Adjacent links need a space between them",
			);
			assert.doesNotMatch(credits.text, ICONS_AWS_PATTERN);
			assert.ok(
				credits.underlines.length &&
					credits.underlines.every((line) => line === "underline"),
			);
		},
	);

	const createKeepsPhoneBreakpointFitsBarCase =
		({ product }) =>
		async () => {
			for (const [, width, height] of BAR_VIEWS) {
				await page.load(new URL(`${product}/index.html`, build).href, {
					width,
					height,
					wait: SETTLE,
				});
				await page.settle();
				const bar = await read(() => {
					const nav = document.querySelector(".fam");
					const items = [...nav.querySelectorAll(".fam-item")];
					const rect = (element) => element.getBoundingClientRect().toJSON();
					return {
						layout: getComputedStyle(items[0]).flexDirection,
						bounds: rect(nav),
						plates: [
							...nav.querySelectorAll(".fam-project,.fam-item,.family-button"),
						]
							.filter((el) => el.checkVisibility())
							.map(rect),
						words: items.map((item) => [
							rect(item),
							rect(item.querySelector(".fam-word")),
						]),
					};
				});
				assert.equal(
					bar.layout,
					width <= PHONE_BAR_LIMIT ? "column" : "row",
					`${width} px bar layout`,
				);
				assert.ok(
					bar.plates.every(
						(plate, index) =>
							plate.left >= bar.bounds.left - EDGE_TOLERANCE &&
							plate.right <= bar.bounds.right + EDGE_TOLERANCE &&
							(!index ||
								plate.left >= bar.plates[index - 1].right - EDGE_TOLERANCE),
					),
					`${width} px plates ${JSON.stringify(bar.plates)}`,
				);
				assert.ok(
					bar.words.every(
						([plate, word]) =>
							word.left >= plate.left - EDGE_TOLERANCE &&
							word.right <= plate.right + EDGE_TOLERANCE,
					),
					`${width} px wordmarks fit their plates`,
				);
				assert.deepEqual(page.errors(), []);
			}
		};
	for (const product of products)
		test(
			`keeps the phone breakpoint and fits the bar on ${product}`,
			createKeepsPhoneBreakpointFitsBarCase({ product }),
		);
};

const ICONS_AWS_PATTERN = /IconsAWS/;

const VIEWS = viewsOf("360,1440");

const { version } = JSON.parse(
	readFileSync(new URL("../../../../package.json", import.meta.url), "utf8"),
);

const BAR_VIEWS = [
	["320", 320, 740],
	["640", 640, 740],
	["641", 641, 740],
	...viewsOf("768,1024"),
];

const PHONE_BAR_LIMIT = 640;

const EDGE_TOLERANCE = 1;

const SETTLE = 300;

const products = ["cloudsoup", "cloudballoon", "cloudforest", "cloudsunset"];

const build = process.env.FOREST_TEST_BUILD
	? pathToFileURL(`${process.env.FOREST_TEST_BUILD}/`)
	: new URL("../../../../dist/", import.meta.url);

let page;

const registerCase = (id, title, check) => {
	const createBarAboutProductWidthHeightCase =
		({ product, width, height }) =>
		async () => {
			const address = new URL(`${product}/index.html?dialog=about`, build);
			await page.load(address.href, { width, height, wait: SETTLE });
			await page.settle();
			const frames = process.env.FOREST_LAYOUT_FRAMES;
			if (frames)
				writeFileSync(
					join(frames, `${id}-${product}-${width}.png`),
					await page.captureFrame(),
				);
			await check();
			assert.deepEqual(page.errors(), []);
		};
	for (const product of products)
		for (const [, width, height] of VIEWS)
			test(
				`${title} on ${product} at ${width}`,
				createBarAboutProductWidthHeightCase({ product, width, height }),
			);
};

const read = (measure) => page.js(`(${measure})()`);

test.describe("The family bar and About", () => {
	registerAboutContentCases();

	registerAboutLinkSpacingCases();
});

for (const product of products) {
	test(`About opens from the footer and restores focus after Close, Escape or backdrop on ${product} @desktop`, async ({
		page: visitor,
	}) => {
		await visitor.setViewportSize({ width: 1440, height: 900 });
		await visitor.goto(`/${product}/index.html`);
		const opener = visitor.getByRole("button", { name: "About this page" });
		const dialog = visitor.getByRole("dialog", { name: "CTales" });
		for (const close of ["button", "Escape", "backdrop"]) {
			await opener.click();
			await expect(dialog).toBeVisible();
			await expect(
				dialog.getByRole("heading", { name: "CTales" }),
			).toBeFocused();
			expect(
				await dialog.locator(".about-sheet-body section h3").allTextContents(),
			).toEqual([
				"What this is",
				"Where the facts come from",
				"Privacy",
				"Unofficial",
				"Licences and credits",
				"Who makes it",
			]);
			const bounds = await dialog.boundingBox();
			expect(bounds).not.toBeNull();
			if (close === "button")
				await dialog.getByRole("button", { name: "Close" }).click();
			else if (close === "Escape") await visitor.keyboard.press("Escape");
			else {
				expect(bounds.x).toBeGreaterThan(1);
				await visitor.mouse.click(1, bounds.y + bounds.height / 2);
			}
			await expect(dialog).toBeHidden();
			await expect(opener).toBeFocused();
		}
	});
}

test("sound changes for the visit and resets after real storage refusal and reload @desktop", async ({
	page: visitor,
	baseURL,
}) => {
	const address = new URL("/cloudsoup/index.html", baseURL).href;
	const { frame, iframe, errors } = await openStorageRefused(visitor, address);
	await expect(frame.locator("html")).toHaveClass(/inks-ready/);
	const sound = frame.locator(".fam-sound");
	await expect(sound).toHaveAttribute("aria-pressed", "true");
	await sound.click();
	await expect(sound).toHaveAttribute("aria-pressed", "false");
	const loaded = visitor.waitForEvent(
		"framenavigated",
		(navigated) => navigated.url() === address,
	);
	await iframe.evaluate((element, source) => {
		element.src = source;
	}, address);
	await loaded;
	await expect(frame.locator("html")).toHaveClass(/inks-ready/);
	await expect(sound).toHaveAttribute("aria-pressed", "true");
	expect(errors).toEqual([]);
});

for (const product of products) {
	test(`a preview visit to ${product} requests only its own resources and sets no cookies @desktop`, async ({
		page: visitor,
		context,
		baseURL,
	}) => {
		const origin = new URL(baseURL).origin;
		const external = [];
		const outgoing = [];
		await context.route("**/*", async (route) => {
			const request = route.request();
			const url = new URL(request.url());
			if (url.origin !== origin && !["data:", "blob:"].includes(url.protocol)) {
				external.push(url.href);
				await route.abort();
				return;
			}
			if (
				["xhr", "fetch", "ping"].includes(request.resourceType()) ||
				request.method() !== "GET"
			)
				outgoing.push(url.href);
			await route.continue();
		});
		await visitor.goto(`/${product}/index.html`);
		const policy = await visitor
			.locator("meta[http-equiv=Content-Security-Policy]")
			.getAttribute("content");
		expect(policy).toContain("default-src 'none'");
		expect(policy).toContain("connect-src 'self'");
		expect(await visitor.locator(".fam").isVisible()).toBe(true);
		await visitor.locator(".fam-sound").click();
		await visitor.getByRole("button", { name: "About this page" }).click();
		await visitor.keyboard.press("Escape");
		expect(external).toEqual([]);
		expect(outgoing).toEqual([]);
		expect(await context.cookies()).toEqual([]);
	});
}

test("forced colours leave verdict words, selected tab, urgency days and the active plate distinguishable @desktop", async ({
	page: visitor,
}) => {
	await visitor.emulateMedia({ forcedColors: "active" });
	for (const [state, verdict] of [
		["right", "Right"],
		["wrong", "Not this one"],
	]) {
		await visitor.goto(
			`/cloudballoon/index.html?screen=question&state=${state}`,
		);
		await expect(
			visitor.locator(`.question.is-current .verdict-${state}`),
		).toHaveText(verdict);
		await expect(
			visitor.locator(`.question.is-current .verdict-${state}`),
		).toBeVisible();
	}
	await visitor.goto(
		"/cloudsoup/storage/amazon-s3/index.html#amazon-s3--choosing",
	);
	const mark = visitor.locator(".marks a[data-kind=choose]");
	await expect(mark).toHaveAttribute("aria-current", "location");
	await expect(mark).toBeVisible();
	expect(
		await mark.evaluate((element) => getComputedStyle(element).borderTopStyle),
	).toBe("double");
	expect(
		await visitor
			.locator(".marks a:not([aria-current])")
			.first()
			.evaluate((element) => getComputedStyle(element).borderTopStyle),
	).toBe("solid");

	await visitor.goto("/cloudsunset/index.html");
	const urgent = visitor.locator(".row[data-soon=near] .days-left");
	await expect(urgent.first()).toBeVisible();
	for (const days of await urgent.all()) {
		await expect(days).toBeVisible();
		await expect(days).toContainText(/\d+/);
	}
	await visitor.goto(
		"/cloudforest/index.html?screen=table&game=last-card&state=your-turn",
	);
	const active = visitor.locator(".seat[aria-current=true] .plate");
	await expect(active).toBeVisible();
	expect(
		await active.evaluate((element) => getComputedStyle(element).outlineStyle),
	).toBe("solid");
	expect(
		await active.evaluate((element) =>
			parseFloat(getComputedStyle(element).outlineWidth),
		),
	).toBeGreaterThan(0);
	const others = visitor.locator(
		".seat:not([aria-current=true]):visible .plate",
	);
	await expect(others.first()).toBeVisible();
	for (const plate of await others.all())
		expect(
			await plate.evaluate((element) => getComputedStyle(element).outlineStyle),
		).toBe("none");
});

test("Forest About remains in the reading and Close is hidden with scripts disabled @desktop", async ({
	browser,
	baseURL,
}) => {
	const context = await browser.newContext({
		javaScriptEnabled: false,
		viewport: { width: 1440, height: 900 },
	});
	try {
		const visitor = await context.newPage();
		await visitor.goto(new URL("/cloudforest/index.html", baseURL).href);
		const about = visitor.locator("#about");
		await expect(about).toBeVisible();
		await expect(about.getByRole("heading", { name: "Privacy" })).toBeVisible();
		await expect(about.locator("[data-do=close]")).toBeAttached();
		await expect(about.locator("[data-do=close]")).toBeHidden();
		expect(
			await visitor
				.locator("main, #about")
				.evaluateAll((elements) => elements.map((element) => element.id)),
		).toEqual(["main", "about"]);
	} finally {
		await context.close();
	}
});
