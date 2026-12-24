// Work the reference's windows, sources and controls in the registered-address browser.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { viewsOf } from "../../shared/browser-session.mjs";
import {
	cardAddresses,
	cardGridMeasurements,
	readComparisonMeasurements,
	GRID_CARDS,
	soupLayoutCases,
	TABLE_WIDTHS,
} from "./soup-layout.mjs";
import { soupSheetCases } from "./soup-sheet.mjs";
import { soupControlCases } from "./soup-controls.mjs";
const STORAGE = "storage/index.html";
const S3 = "storage/amazon-s3/index.html";
const EBS = "storage/amazon-ebs/index.html";
const EFS = "storage/amazon-efs/index.html";
const SERVICE_SEARCH = "elastic disaster recovery";
const SERVICE_RESULT = "storage/aws-elastic-disaster-recovery/index.html";
const EMPTY_SEARCH = "zzzz";
const [
	[, PHONE_VIEW_WIDTH, PHONE_VIEW_HEIGHT],
	[, TABLET_VIEW_WIDTH],
	[, COMPACT_DESKTOP_WIDTH],
	[, DESKTOP_VIEW_WIDTH, DESKTOP_VIEW_HEIGHT],
] = viewsOf("360,768,1024,1440");
const PHONE_VIEW = [PHONE_VIEW_WIDTH, PHONE_VIEW_HEIGHT, true];
const NARROW_VIEW = [320, 740, true];
const DESKTOP_VIEW = [DESKTOP_VIEW_WIDTH, DESKTOP_VIEW_HEIGHT, false];
const WIDE_DESKTOP_WIDTH = 1920;
const CARD_GRID_COLUMNS = [
	[DESKTOP_VIEW_WIDTH, 2],
	[COMPACT_DESKTOP_WIDTH, 1],
	[PHONE_VIEW_WIDTH, 1],
];
const MENU_WIDTHS = [
	TABLET_VIEW_WIDTH,
	COMPACT_DESKTOP_WIDTH,
	WIDE_DESKTOP_WIDTH,
];
const MIN_MENU_TARGET_HEIGHT = 44;
const MENU_WELL_SIZE = 26;
const DATABASE_LAYOUTS = [
	[1024, "2", "none"],
	[1280, "3", "all"],
];
const DATABASE_GROUP_COUNT = 4;
const KEY_CODES = { Tab: 9, Escape: 27, ArrowRight: 39 };
const SHIFT_MODIFIER = 8;
const MIN_ACTION_HEIGHT = 44;
const MAX_SECTION_TABS = 40;
// where a returning page may differ from where it was left: a box edge is measured in fractions of a pixel
const SCROLL_TOLERANCE = 2;
const PHONE_SWIPE = { y: 260, start: 280, end: 60 };

const send = async (tab, method, params) => {
	const result = await tab.send(method, params);
	if (result.message) throw new Error(method + ": " + result.message);
	return result;
};

// Check the entire box against the viewport before testing points on each rendered fragment.
export const reachablePoint = (selector, lowerEdge = false) => {
	const control = document.querySelector(selector);
	if (!control || control.closest("[inert]")) return null;
	const { left, right, top, bottom } = control.getBoundingClientRect();
	if (
		left < 0 ||
		top < 0 ||
		right > innerWidth ||
		bottom > innerHeight ||
		right <= left ||
		bottom <= top
	)
		return null;
	const fragments = [...control.getClientRects()];
	if (!fragments.length) return null;
	const points = fragments.flatMap((rect) => {
		const x = (rect.left + rect.right) / 2;
		return [rect.top + 1, (rect.top + rect.bottom) / 2, rect.bottom - 1].map(
			(y) => ({ x, y }),
		);
	});
	if (
		points.some(
			({ x, y }) => !control.contains(document.elementFromPoint(x, y)),
		)
	)
		return null;
	return lowerEdge ? points[points.length - 1] : points[0];
};

export const paintedReading = (selector, bringIntoView = false) => {
	const element = document.querySelector(selector);
	if (
		!element?.textContent.trim() ||
		!element.checkVisibility({
			opacityProperty: true,
			visibilityProperty: true,
		})
	)
		return false;
	if (bringIntoView) element.scrollIntoView({ block: "center" });
	const { left, right, top, bottom } = element.getBoundingClientRect();
	return (
		right > left &&
		bottom > top &&
		left < innerWidth &&
		right > 0 &&
		top < innerHeight &&
		bottom > 0
	);
};

export const sameSearchRow = () => {
	const row = [
		"#search .field",
		"#find-clear",
		"#search-close .press-face",
	].map((selector) => document.querySelector(selector));
	if (row.some((element) => !element?.checkVisibility())) return false;
	const boxes = row.map((element) => element.getBoundingClientRect());
	return boxes.every(
		(box) =>
			box.height > 0 &&
			Math.abs(box.top - boxes[0].top) <= 1 &&
			Math.abs(box.bottom - boxes[0].bottom) <= 1,
	);
};

const pressBottom = async ({ tab, page, selector }) => {
	await page.until(
		reachablePoint,
		selector + " is outside the viewport or covered",
		selector,
	);
	const point = await page.read(reachablePoint, selector, true);
	assert.ok(point, selector + " is covered at its lower edge");
	for (const type of ["mousePressed", "mouseReleased"]) {
		await send(tab, "Input.dispatchMouseEvent", {
			...point,
			type,
			button: "left",
			clickCount: 1,
		});
	}
};

const key = async (tab, name, { shift = false } = {}) => {
	const code = KEY_CODES[name];
	for (const type of ["rawKeyDown", "keyUp"]) {
		await send(tab, "Input.dispatchKeyEvent", {
			type,
			key: name,
			code: name,
			windowsVirtualKeyCode: code,
			modifiers: shift ? SHIFT_MODIFIER : 0,
		});
	}
};

const setWidth = async (tab, width, height, mobile) => {
	await send(tab, "Emulation.setDeviceMetricsOverride", {
		width,
		height,
		deviceScaleFactor: 1,
		mobile,
	});
};

export const soupCases = ({ tab, page, built, assembled, viewport }) => {
	const url = (address) =>
		new URL(address, pathToFileURL(resolve(built) + "/")).href;
	const ready = () =>
		page.until(
			() => document.documentElement.classList.contains("inks-ready"),
			"The card did not finish opening",
		);
	const visit = async (address) => {
		await page.open(url(address));
		await ready();
	};
	// The card is scrolled this far before the reader leaves; a link of the card is then brought to the middle of the
	// window, so the position kept is the one a link was pressed at.
	const placeAtLink = async () => {
		const placed = await page.read(() => {
			const link = [
				...document.querySelectorAll("main a[href], #bar a[href]"),
			].find(
				(candidate) =>
					!candidate.target &&
					!candidate.getAttribute("href").startsWith("#") &&
					candidate.href.endsWith("/index.html") &&
					candidate.getBoundingClientRect().top + scrollY > innerHeight * 2,
			);
			if (!link) return null;
			link.dataset.leaveBy = "true";
			scrollTo(0, link.getBoundingClientRect().top + scrollY - innerHeight / 2);
			return Math.round(scrollY);
		});
		assert.ok(
			placed > 0,
			"The card holds no link below its second screen to leave by",
		);
		await page.until(
			(expected) => Math.round(scrollY) === expected,
			"The scroll did not settle",
			placed,
		);
		return placed;
	};
	const pressBack = async () => {
		const { currentIndex, entries } = await send(
			tab,
			"Page.getNavigationHistory",
			{},
		);
		assert.ok(currentIndex > 0, "The tab holds no earlier page to go back to");
		await send(tab, "Page.navigateToHistoryEntry", {
			entryId: entries[currentIndex - 1].id,
		});
	};
	const standsAt = (expected, description) =>
		page.until(
			(position, tolerance) =>
				document.readyState === "complete" &&
				Math.abs(scrollY - position) <= tolerance,
			description,
			expected,
			SCROLL_TOLERANCE,
		);
	const checkSearchDestinations = async () => {
		for (const [query, status, destinations] of [
			[
				SERVICE_SEARCH,
				"1 found for “elastic disaster recovery”",
				[SERVICE_RESULT],
			],
			[EMPTY_SEARCH, "Nothing here yet. No service matches “zzzz”.", []],
			[
				"longest prefix match",
				"Nothing here yet. No service matches “longest prefix match”.",
				[],
			],
		]) {
			const address = url(STORAGE + "?q=" + encodeURIComponent(query));
			await page.open(address);
			await page.until(
				() =>
					document.querySelector("#drop").dataset.partState === "ready" &&
					Boolean(document.querySelector("#search-status").textContent.trim()),
				"The search did not finish",
			);
			const observed = await page.read(() => ({
				query: document.querySelector("#find").value,
				status: document.querySelector("#search-status").textContent.trim(),
				empty: document.querySelector("#empty").checkVisibility(),
				results: [
					...document.querySelectorAll("#results .results > li a.ov-name"),
				]
					.filter((link) => link.checkVisibility())
					.map((link) => link.href),
			}));
			assert.equal(observed.query, query);
			assert.equal(
				observed.status,
				status,
				"N118 the search status shows the expected count and query",
			);
			assert.equal(observed.empty, destinations.length === 0);
			assert.deepEqual(observed.results, destinations.map(url));
		}
	};
	const checkCardStep = async () => {
		const input = "#find";
		await page.open(url(S3 + "?q=" + encodeURIComponent(SERVICE_SEARCH)));
		await page.until(
			() => document.querySelector("#drop").dataset.partState === "ready",
			"The search did not finish",
		);
		await page.read((selector) => {
			const field = document.querySelector(selector);
			field.focus();
			field.setSelectionRange(0, 0);
		}, input);
		await key(tab, "ArrowRight");
		assert.deepEqual(
			await page.read((selector) => {
				const field = document.querySelector(selector);
				return {
					focus: document.activeElement.id,
					at: field.selectionStart,
					value: field.value,
				};
			}, input),
			{ focus: "find", at: 1, value: SERVICE_SEARCH },
		);
		assert.equal(await page.read(() => location.href), page.address);

		await visit(S3);
		const next = url(EBS);
		assert.equal(
			await page.read(() => document.querySelector("#next")?.href),
			next,
			"N119 Next leads from S3 to EBS",
		);
		await page.read(() => document.querySelector("#amazon-s3--name").focus());
		assert.equal(
			await page.read(() => document.activeElement.id),
			"amazon-s3--name",
			"N119 focus is on the S3 card",
		);
		const intercepted = await page.read(
			(phone, swipe) => {
				let followed = false;
				const nextLink = document.querySelector("#next");
				const intercept = (event) => {
					followed = true;
					event.preventDefault();
				};
				nextLink.addEventListener("click", intercept);
				const card = document.querySelector("#amazon-s3--name");
				card.dispatchEvent(
					new KeyboardEvent("keydown", {
						key: "ArrowRight",
						bubbles: true,
						cancelable: true,
					}),
				);
				if (phone) {
					const touch = (name, field, x) => {
						const event = new Event(name, { bubbles: true });
						Object.defineProperty(event, field, {
							value: [{ clientX: x, clientY: swipe.y }],
						});
						card.dispatchEvent(event);
					};
					touch("touchstart", "touches", swipe.start);
					touch("touchend", "changedTouches", swipe.end);
				}
				nextLink.removeEventListener("click", intercept);
				return followed;
			},
			viewport === "phone",
			PHONE_SWIPE,
		);
		assert.equal(
			intercepted,
			false,
			"RR.05 ArrowRight and a phone swipe leave the current card open",
		);
		assert.equal(await page.read(() => location.href), url(S3));
		for (const [id, destination] of [
			["next", next],
			["prev", url(S3)],
		]) {
			await ready();
			assert.equal(
				await page.read(
					(linkId) => document.getElementById(linkId).checkVisibility(),
					id,
				),
				true,
				"RR.05 the reading-order link is visible at this width",
			);
			assert.equal(
				await page.read((linkId) => {
					const link = document.getElementById(linkId);
					link.focus();
					return document.activeElement === link;
				}, id),
				true,
				id + " can take keyboard focus",
			);
			await tab.key("Enter");
			await page.until(
				(target) => location.href === target,
				"RR.05 " + id + " follows the reading order",
				destination,
			);
		}
	};
	const cases = [
		{
			name: "RR.04 Enter opens the first card or the Sunset entry",
			async run() {
				for (const [query, selector] of [
					["storage", "#results a.ov-name"],
					["amazon chime", '#no-cards a[href*="#amazon-chime"]'],
				]) {
					await page.open(url(STORAGE + "?q=" + encodeURIComponent(query)));
					await page.until(
						(target) => document.querySelector(target),
						"The expected first result did not appear",
						selector,
					);
					await page.read((target) => {
						const link = document.querySelector(target);
						window.followed = false;
						link.addEventListener("click", (event) => {
							window.followed = true;
							event.preventDefault();
						});
						document.querySelector("#find").focus();
					}, selector);
					await tab.key("Enter");
					assert.equal(
						await page.read(() => window.followed),
						true,
						"Enter should open the first match for " + query,
					);
				}
			},
		},
		{
			name: "RR.06 R020 R021 section links write fragments and unknown fragments stay",
			async run() {
				await visit(S3 + "#unknown-section");
				assert.equal(await page.read(() => location.hash), "#unknown-section");
				const hash = await page.read(() => {
					const link = document.querySelector('.marks a[href^="#"]');
					link.click();
					return link.hash;
				});
				assert.equal(await page.read(() => location.hash), hash);
			},
		},
		{
			name: "R087 the Soup bowl raises its abbreviations again when pressed",
			async run() {
				await visit("index.html");
				const letters = async () =>
					page.read(() =>
						[...document.querySelectorAll(".mh-home .soup-bits b")].map(
							(bit) => ({
								name: bit.textContent,
								plays: bit
									.getAnimations()
									.some((animation) => animation.animationName === "soup-bit"),
							}),
						),
					);
				const expected = ["S3", "EBS", "EFS"].map((name) => ({
					name,
					plays: true,
				}));
				await page.until(() => {
					const names = [
						...document.querySelectorAll(".mh-home .soup-bits b"),
					].map((bit) => bit.textContent);
					return names.length && names;
				}, "The bowl did not play at the end of the entrance");
				assert.deepEqual(await letters(), expected);
				await page.until(
					() => !document.querySelector(".soup-bits"),
					"The entrance letters did not sink back",
				);
				await page.pointer(".mh-home .masthead-logo");
				assert.deepEqual(await letters(), expected);
				await page.until(
					() => !document.querySelector(".soup-bits"),
					"The pressed letters did not sink back",
				);
			},
		},
		{
			name: "The events of leaving a tab and returning to it leave the page where it was",
			async run() {
				await visit(S3);
				const placed = await placeAtLink();
				await page.read(() => {
					for (const [target, type] of [
						[document, "visibilitychange"],
						[window, "blur"],
						[window, "focus"],
						[window, "pageshow"],
						[window, "pagehide"],
					]) {
						target.dispatchEvent(new Event(type));
					}
				});
				await standsAt(
					placed,
					"The page moved when the reader left the tab and returned",
				);
			},
		},
		{
			name: "Back from a link followed inside Soup returns to the place the reader left",
			async run() {
				await visit(S3);
				const placed = await placeAtLink();
				await page.pointer("[data-leave-by]");
				await page.until(
					() =>
						!document.querySelector("[data-leave-by]") &&
						document.readyState === "complete",
					"The link did not open its page",
				);
				await pressBack();
				await page.until(
					() =>
						location.pathname.endsWith("/amazon-s3/index.html") &&
						document.readyState === "complete",
					"Back did not return to the card",
				);
				await standsAt(
					placed,
					"The card did not return to where the reader left it",
				);
			},
		},
		{
			name: "Back from a sibling product reached through the bar returns to the place the reader left",
			async run() {
				// Open the assembled siblings so the actual same-tab link has a working destination.
				await page.open(new URL(S3, pathToFileURL(assembled + "/")).href);
				await ready();
				const placed = await placeAtLink();
				const sibling = await page.read(() => {
					const link = document.querySelector(
						'.fam-item[href*="cloudballoon"]',
					);
					if (link.target && link.target !== "_self")
						throw new Error("The family link must keep this tab");
					setTimeout(() => link.click(), 0);
					return new URL(link.href).pathname;
				});
				await page.until(
					(path) =>
						location.pathname === path &&
						document.querySelector("#home")?.checkVisibility(),
					"The family link did not open the sibling product",
					sibling,
				);
				await pressBack();
				await page.until(
					() =>
						location.pathname.endsWith("/amazon-s3/index.html") &&
						document.readyState === "complete",
					"Back did not return to the card",
				);
				await standsAt(
					placed,
					"The card did not return to where the reader left it",
				);
			},
		},
		{
			name: "RR.05 Sticky tabs leave landings and focus clear and reading order follows the Next link",
			async run() {
				await visit(S3 + "#amazon-s3--parts");
				await page.until(
					reachablePoint,
					"The Parts heading is covered after the initial jump",
					"#amazon-s3--parts > .kind-head h2",
				);
				for (const [address, id, link] of [
					// The first beta mend (302b1e88) removes in-text jumps. Measure the retained Search the web control.
					[S3, "#amazon-s3--limits", "[data-web-search]"],
				]) {
					await visit(address + id);
					await page.until(
						reachablePoint,
						"The heading is covered after the initial jump",
						id + " > .sec-head h3",
					);
					const selector = id + " " + link;
					await page.until(
						reachablePoint,
						"The content link is covered after the initial jump",
						selector,
					);
					for (
						let step = 0;
						step < MAX_SECTION_TABS &&
						!(await page.read(
							(sel) => document.activeElement === document.querySelector(sel),
							selector,
						));
						step++
					) {
						await key(tab, "Tab");
					}
					assert.ok(
						await page.read(
							(sel) => document.activeElement === document.querySelector(sel),
							selector,
						),
						"Tab did not find " + selector,
					);
					await page.until(
						reachablePoint,
						"Sticky chrome covers keyboard focus",
						selector,
					);
				}
				await checkCardStep();
			},
		},
		{
			name: "A jump to a section lands the section below the sticky tabs, whose height sets the margin",
			async run() {
				for (const address of [
					S3 + "#amazon-s3--parts",
					EFS + "#amazon-efs--file-system-comparison",
					EFS + "#amazon-efs--throughput-modes",
				]) {
					await visit(address);
					const { tabsBottom, targetTop, margin } = await page.read(() => ({
						tabsBottom: document.querySelector(".marks").getBoundingClientRect()
							.bottom,
						targetTop: document
							.getElementById(location.hash.slice(1))
							.getBoundingClientRect().top,
						margin: parseFloat(
							getComputedStyle(document.documentElement).scrollPaddingTop,
						),
					}));
					assert.ok(
						targetTop >= tabsBottom,
						address +
							": the section lands under the tabs (" +
							targetTop +
							" against " +
							tabsBottom +
							")",
					);
					assert.ok(
						margin >= tabsBottom,
						address +
							": the scroll margin is shorter than the tabs (" +
							margin +
							" against " +
							tabsBottom +
							")",
					);
				}
			},
		},
		{
			name: "N2 The pinned tabs cover the full card width with the page ground",
			async run() {
				await visit(S3);
				const measured = await page.read(() => {
					const row = document.querySelector(".marks");
					const card = row.closest(".soup-svc");
					// The first beta mend (302b1e88) keeps the Search the web control and removes in-text jumps.
					const link = card.querySelector(
						"#amazon-s3--limits [data-web-search]",
					);
					const height = row.getBoundingClientRect().height;
					scrollTo({
						top: scrollY + link.getBoundingClientRect().top - height / 2,
						behavior: "instant",
					});
					const bounds = row.getBoundingClientRect();
					const cardBounds = card.getBoundingClientRect();
					const inset = 1;
					return {
						pinned: bounds.top === 0,
						coversCard:
							bounds.left <= cardBounds.left + inset &&
							bounds.right >= cardBounds.right - inset,
						ground: getComputedStyle(row).backgroundColor,
						paper: getComputedStyle(document.documentElement).backgroundColor,
						height: bounds.height,
						scrollPadding: parseFloat(
							getComputedStyle(document.documentElement).scrollPaddingTop,
						),
						coversLink: [...link.getClientRects()].some((rect) => {
							const point = [rect.left + rect.width / 2, rect.top + inset];
							return (
								point[1] > 0 &&
								point[1] < bounds.bottom &&
								row.contains(document.elementFromPoint(...point))
							);
						}),
					};
				});
				assert.equal(measured.ground, measured.paper);
				assert.ok(
					measured.pinned && measured.coversCard && measured.coversLink,
					JSON.stringify(measured),
				);
				assert.ok(
					measured.scrollPadding >= measured.height,
					JSON.stringify(measured),
				);
				await visit(S3 + "#amazon-s3--parts");
				await page.until(
					reachablePoint,
					"The Parts heading is covered by the pinned row",
					"#amazon-s3--parts > .kind-head h2",
				);
			},
		},
		{
			name: "About restores focus and bookmarked headings still open",
			async run() {
				await page.open(url(STORAGE + "?dialog=about"));
				await page.until(
					() =>
						Boolean(
							document
								.querySelector("#about:modal")
								?.contains(document.activeElement),
						),
					"About did not open",
				);
				assert.equal(
					await page.read(() => document.activeElement.id),
					"about-heading",
				);
				await pressBottom({ tab, page, selector: '#about [data-do="close"]' });
				await page.until(
					() =>
						!document.querySelector("#about").open &&
						document.activeElement.classList.contains("about-open"),
					"About did not close and return focus to its opener",
				);
				await page.open(url("index.html#ab-facts"));
				await page.until(
					() => Boolean(document.querySelector("#about:modal #ab-facts")),
					"The bookmarked About heading did not open",
				);
			},
		},
		{
			name: "With scripts off the main, a claim and About are painted",
			async run() {
				await send(tab, "Emulation.setScriptExecutionDisabled", {
					value: true,
				});
				try {
					await page.open(url(S3));
					assert.ok(
						await page.read(
							() => !document.documentElement.classList.contains("js"),
						),
					);
					assert.ok(
						await page.read(paintedReading, "main", true),
						"The scripts-off main is hidden",
					);
					assert.ok(
						await page.read(paintedReading, ".defs .claim", true),
						"The scripts-off claim is hidden",
					);
					await page.open(url("index.html#ab-facts"));
					assert.ok(
						await page.read(
							paintedReading,
							"#about[open]:not(:modal) #ab-facts",
						),
						"The scripts-off About bookmark did not land",
					);
					assert.ok(
						await page.read(
							paintedReading,
							"#about[open]:not(:modal) [data-part=facts] p",
							true,
						),
						"The scripts-off About text is hidden",
					);
				} finally {
					await send(tab, "Emulation.setScriptExecutionDisabled", {
						value: false,
					});
				}
			},
		},
		{
			name: "P3 and N1 The four S3 kind tabs fit and match their plates",
			async run() {
				await visit(S3);
				const expected = ["rules", "parts", "choose", "cost"];
				const tabs = await page.read(() =>
					[...document.querySelectorAll(".marks a[data-kind]")].map((tab) => {
						const kind = tab.dataset.kind;
						const heading = document.querySelector(
							'.panel[data-kind="' + kind + '"] h2',
						);
						const face = getComputedStyle(tab);
						const shape = (element) => {
							const style = getComputedStyle(
								element.querySelector(".mark"),
								"::before",
							);
							return [
								style.backgroundColor,
								style.borderRadius,
								style.clipPath,
								style.transform,
							].join(" ");
						};
						const rect = tab.getBoundingClientRect();
						return {
							kind,
							height: rect.height,
							radius: face.borderRadius,
							fits: rect.left >= 0 && rect.right <= innerWidth,
							matches: Boolean(
								heading &&
									tab.hash === "#" + heading.closest(".panel").id &&
									tab.textContent.trim() === heading.textContent.trim() &&
									face.backgroundColor ===
										getComputedStyle(heading).backgroundColor &&
									shape(tab) === shape(heading),
							),
						};
					}),
				);
				assert.deepEqual(
					tabs.map((tab) => tab.kind),
					expected,
				);
				assert.ok(
					tabs.every(
						(tab) =>
							tab.matches &&
							tab.fits &&
							tab.height >= MIN_ACTION_HEIGHT &&
							tab.height === tabs[0].height &&
							tab.radius === tabs[0].radius,
					),
				);
			},
		},
		{
			name: "Search keeps the no-card sources and shows the exact single and empty results",
			async run() {
				await page.open(url(STORAGE + "?q=qldb"));
				await page.until(
					() => Boolean(document.querySelector("#no-cards .nocard")),
					"No-card results did not load",
				);
				assert.deepEqual(
					await page.read(() =>
						[
							...document.querySelectorAll("#no-cards .nocard .source-link"),
						].map((link) => [
							link.textContent.trim(),
							link.target,
							link.relList.contains("noopener"),
						]),
					),
					[
						["AWS page", "_blank", true],
						["Cloud Sunset", "_blank", true],
					],
				);
				await checkSearchDestinations();
			},
		},
		{
			name: "SM.01 D01 typing data pipeline keeps the matching card and the named retirement",
			async run() {
				await visit(STORAGE);
				if (viewport === "phone") await page.pointer("#search-open");
				else await page.read(() => document.querySelector("#find").focus());
				await tab.send("Input.insertText", { text: "data pipeline" });
				await page.until(
					() =>
						document.querySelector("#drop").dataset.partState === "ready" &&
						document.querySelector("#search-status").textContent.trim(),
					"The mixed search did not finish",
				);
				const observed = await page.read(() => {
					const link = document.querySelector(
						'#no-cards a:has([data-label="source.cloudSunset"])',
					);
					const card = document.querySelector("#results a.ov-name");
					return {
						card: card?.textContent.trim(),
						retirement: link?.closest(".nocard").querySelector(".nc-name")
							.textContent,
						destination: link?.href.split("/cloudsunset/").at(-1),
						target: link?.target,
						visible: Boolean(
							card?.checkVisibility() && link?.checkVisibility(),
						),
						announced: document
							.querySelector("#search-status")
							.textContent.includes("AWS Data Pipeline"),
					};
				});
				assert.deepEqual(observed, {
					card: "Amazon MWAA",
					retirement: "AWS Data Pipeline",
					destination: "index.html#data-pipeline",
					target: "_blank",
					visible: true,
					announced: true,
				});
				await page.read(() => {
					for (const link of document.querySelectorAll(
						"#results a.ov-name, #no-cards a",
					)) {
						link.addEventListener(
							"click",
							(event) => {
								event.preventDefault();
								document.body.dataset.selected =
									event.currentTarget.textContent.trim();
							},
							{ once: true },
						);
					}
				});
				await tab.key("Enter");
				assert.equal(
					await page.read(() => document.body.dataset.selected),
					"Amazon MWAA",
				);
			},
		},
	];
	if (viewport === "phone")
		cases.push(
			{
				name: "SM.03 D10 the field rim, Clear and Close have equal heights in each search state with a query",
				async run() {
					for (const query of ["s3", "elastic%20disaster%20recovery", "qldb"]) {
						await page.open(url(STORAGE + "?q=" + query));
						await page.until(
							() =>
								Boolean(
									document.querySelector("#search-status")?.textContent.trim(),
								),
							"Search did not return a result",
						);
						assert.ok(
							await page.read(sameSearchRow),
							"The field rim and buttons differ in height or alignment",
						);
						assert.equal(
							await page.read(
								() =>
									document
										.querySelector("#search .field")
										.getBoundingClientRect().height,
							),
							MIN_ACTION_HEIGHT,
						);
						assert.equal(
							await page.read(
								() =>
									document.querySelector("#find-clear").getBoundingClientRect()
										.height,
							),
							MIN_ACTION_HEIGHT,
						);
						await page.until(
							reachablePoint,
							"Search Close is covered",
							"#search-close",
						);
						await pressBottom({ tab, page, selector: "#find-clear" });
						await page.until(
							() =>
								!document.querySelector("#find").value &&
								document.activeElement.id === "find",
							"Clear did not clear and restore focus to the field",
						);
					}
				},
			},
			{
				name: "FM3.04 M4 The drawer holds its exit, wraps Tab and closes by Escape and pointer",
				async run() {
					const address = STORAGE + "?drawer=open";
					const open = async () => {
						await visit(address);
						await page.until(
							() =>
								Boolean(
									document.querySelector(
										"#drawer[role=dialog][aria-modal=true] #side.open",
									),
								),
							"The drawer did not open",
						);
						assert.ok(
							await page.read(() => {
								const drawer = document
									.querySelector("#services")
									.closest("[role=dialog][aria-modal=true]");
								return (
									drawer?.contains(document.querySelector("#side")) &&
									document.querySelector("#search-open").inert &&
									document.querySelector("main").inert
								);
							}),
						);
					};
					const closed = () =>
						page.until(
							() =>
								!document.querySelector("#side.open") &&
								document.activeElement.id === "services" &&
								!document.querySelector("#search-open").inert,
							"The drawer did not close and restore the top bar",
						);
					await open();
					await page.until(
						reachablePoint,
						"The drawer exit is covered or offscreen",
						"#services",
					);
					await page.read(() => document.querySelector("#services").focus());
					await key(tab, "Tab", { shift: true });
					assert.ok(
						await page.read(() =>
							document.querySelector("#side").contains(document.activeElement),
						),
					);
					await key(tab, "Tab");
					assert.equal(
						await page.read(() => document.activeElement.id),
						"services",
					);
					await key(tab, "Escape");
					await closed();
					await open();
					await pressBottom({ tab, page, selector: "#services" });
					await closed();
				},
			},
			{
				name: "The four tabs and their focus ring stay reachable at 320 pixels",
				async run() {
					await setWidth(tab, ...NARROW_VIEW);
					try {
						await visit(S3);
						// :focus-visible follows the last input: a script's focus draws the ring only after a key was pressed
						await key(tab, "Tab");
						for (const kind of ["rules", "parts", "choose", "cost"]) {
							const selector = '.marks a[data-kind="' + kind + '"]';
							await page.read(
								(sel) => document.querySelector(sel).focus(),
								selector,
							);
							await page.until(
								reachablePoint,
								"A focused narrow tab is clipped",
								selector,
							);
							assert.ok(
								await page.read((sel) => {
									const tab = document.querySelector(sel);
									const style = getComputedStyle(tab);
									const bounds = tab.getBoundingClientRect();
									const extent =
										parseFloat(style.outlineOffset) +
										parseFloat(style.outlineWidth);
									return (
										style.outlineColor === "rgb(0, 0, 0)" &&
										style.outlineStyle === "solid" &&
										extent > 0 &&
										bounds.left - extent >= 0 &&
										bounds.right + extent <= innerWidth &&
										bounds.top - extent >= 0 &&
										bounds.bottom + extent <= innerHeight
									);
								}, selector),
								"The black focus ring must stay within the narrow viewport",
							);
						}
					} finally {
						await setWidth(tab, ...PHONE_VIEW);
					}
				},
			},
		);
	if (viewport === "desktop")
		cases.push(
			{
				name: "RR.06 R018 clicking outside desktop search keeps the query and visible first result",
				async run() {
					await page.open(
						url(STORAGE + "?q=" + encodeURIComponent(SERVICE_SEARCH)),
					);
					await page.until(
						() => document.querySelector("#results a.ov-name"),
						"The expected result did not appear",
					);
					const search = () =>
						page.read(() => {
							const first = document.querySelector("#results a.ov-name");
							const visible = first?.checkVisibility({
								visibilityProperty: true,
							});
							return {
								query: document.querySelector("#find").value,
								first: visible ? first.textContent.trim() : null,
							};
						});
					assert.deepEqual(await search(), {
						query: SERVICE_SEARCH,
						first: "AWS Elastic Disaster Recovery",
					});
					await page.read(() => document.querySelector(".fam").click());
					assert.deepEqual(await search(), {
						query: SERVICE_SEARCH,
						first: "AWS Elastic Disaster Recovery",
					});
					await page.read(() => {
						const field = document.querySelector("#find");
						field.value = "";
						field.dispatchEvent(new Event("input", { bubbles: true }));
					});
					assert.deepEqual(await search(), { query: "", first: null });
				},
			},
			{
				name: "Every comparison fits or exposes its named keyboard scroller at all five widths",
				async run() {
					const addresses = cardAddresses(built)
						.map((address) => ({
							address,
							count: [
								...readFileSync(resolve(built, address), "utf8").matchAll(
									/<table class="cmp"/g,
								),
							].length,
						}))
						.filter((entry) => entry.count > 0);
					const failures = [];
					let tables = 0;
					let usedKeyboard = false;
					try {
						await send(tab, "Emulation.setScrollbarsHidden", { hidden: false });
						for (const width of TABLE_WIDTHS) {
							await setWidth(
								tab,
								width,
								DESKTOP_VIEW_HEIGHT,
								width === PHONE_VIEW_WIDTH,
							);
							for (const { address, count } of addresses) {
								await visit(address);
								const measurements = await readComparisonMeasurements(page);
								assert.equal(
									measurements.length,
									count,
									address + " at " + width,
								);
								tables += measurements.length;
								for (const table of measurements) {
									if (
										table.oldCue ||
										table.headsOutside ||
										table.scrolledHeadsOutside ||
										table.scrolledHeadsCovered ||
										table.cellsOutside ||
										table.pageOverflow ||
										table.loneIcon ||
										table.bars ||
										table.missingLabels ||
										table.misplacedCondition ||
										(table.overflows &&
											!(
												table.cue &&
												table.labelled &&
												table.keyboard &&
												table.endScroll > 0
											)) ||
										(!table.overflows &&
											(table.hasRail || table.keyboard || table.endScroll > 0))
									) {
										failures.push({ width, address, ...table });
									}
								}
								if (
									!usedKeyboard &&
									measurements.some(
										(table) => table.overflows && table.keyboard,
									)
								) {
									const focused = await page.read(() => {
										const frame = [
											...document.querySelectorAll('.tframe[tabindex="0"]'),
										].find((region) => region.scrollWidth > region.clientWidth);
										frame.scrollLeft = 0;
										frame.focus();
										return document.activeElement === frame;
									});
									assert.ok(
										focused,
										address + ": the scroll region did not take focus",
									);
									await key(tab, "ArrowRight");
									await page.until(
										() => document.activeElement.scrollLeft > 0,
										"Arrow Right did not scroll the focused comparison",
									);
									usedKeyboard = true;
								}
							}
						}
					} finally {
						await send(tab, "Emulation.setScrollbarsHidden", { hidden: true });
						await setWidth(tab, ...DESKTOP_VIEW);
					}
					assert.ok(tables > 0, "Measured no comparisons");
					assert.deepEqual(failures, []);
				},
			},
			{
				name: "R7 A card has two aligned columns at 1440 and one at 1024, with full-width tables",
				async run() {
					try {
						for (const [width, expected] of CARD_GRID_COLUMNS) {
							const isPhone = width === PHONE_VIEW_WIDTH;
							await setWidth(tab, width, DESKTOP_VIEW_HEIGHT, isPhone);
							for (const address of GRID_CARDS) {
								await visit(address);
								const result = await page.read(cardGridMeasurements);
								const label = address + " at " + width;
								assert.ok(
									result.panels.length > 0 &&
										result.panels.every((count) => count === expected),
									label,
								);
								assert.ok(
									result.grids.length > 0 &&
										result.grids.every(
											({ items, actual, nested }) =>
												actual ===
												(nested ? 1 : Math.max(1, Math.min(items, expected))),
										),
									label + ": " + JSON.stringify(result.grids),
								);
								assert.deepEqual(result.misaligned, [], label);
								assert.ok(result.fullTables.every(Boolean), label);
								const bodySize = await page.read((token) => {
									const probe = document.createElement("span");
									probe.style.fontSize = `var(${token})`;
									document.querySelector(".soup-svc").append(probe);
									const size = parseFloat(getComputedStyle(probe).fontSize);
									probe.remove();
									return size;
								}, "--t-1");
								assert.equal(result.bodySize, bodySize, label);
								assert.ok(
									result.tabSize === result.bodySize &&
										result.tabSize < result.titleSize,
									label,
								);
							}
						}
					} finally {
						await setWidth(tab, ...DESKTOP_VIEW);
					}
				},
			},
			{
				name: "Default lines, options and section gaps stay in their place in the card grid",
				async run() {
					const results = [];
					for (const address of GRID_CARDS) {
						await visit(address);
						results.push(await page.read(cardGridMeasurements));
					}
					for (const field of ["underDefault", "options", "fullTables"]) {
						const resultsForField = results.flatMap((result) => result[field]);
						assert.ok(
							resultsForField.length > 0 && resultsForField.every(Boolean),
							field,
						);
					}
					const gaps = results.flatMap((result) => result.sectionGaps);
					assert.ok(gaps.length > 0, "no adjacent sections were measured");
					assert.deepEqual(
						gaps.filter(({ gap, limit }) => gap > limit + 1 || gap < limit - 1),
						[],
					);
				},
			},
			{
				name: "M2 and M4 the menu marks the current service and its rows fit the icon and keyboard target",
				async run() {
					try {
						for (const width of MENU_WIDTHS) {
							await setWidth(tab, width, DESKTOP_VIEW_HEIGHT, false);
							await visit(
								EFS + (width === TABLET_VIEW_WIDTH ? "?drawer=open" : ""),
							);
							const selector = '.side-rows .go[aria-current="page"]';
							await key(tab, "Tab");
							assert.ok(
								await page.read(
									(target, minTargetHeight, wellSize) => {
										const active = document.querySelector(target);
										if (!active?.checkVisibility() || active.closest("[inert]"))
											return false;
										active.focus();
										const focus = getComputedStyle(active);
										const rows = [
											...document.querySelectorAll(".side :is(.go-aa, .go)"),
										];
										return (
											document.activeElement === active &&
											focus.outlineStyle !== "none" &&
											rows.every(
												(row) =>
													row.getBoundingClientRect().height >= minTargetHeight,
											) &&
											[...document.querySelectorAll(".side-rows .well")].every(
												(well) =>
													well.offsetHeight === wellSize &&
													well.offsetWidth === wellSize,
											)
										);
									},
									selector,
									MIN_MENU_TARGET_HEIGHT,
									MENU_WELL_SIZE,
								),
								"Menu geometry or focus at " + width,
							);
						}
					} finally {
						await setWidth(tab, ...DESKTOP_VIEW);
					}
				},
			},
			{
				name: "T1a the S3 storage-class comparison fits its desktop frame",
				async run() {
					await visit(S3 + "#amazon-s3--storage-classes");
					assert.ok(
						await page.read(() => {
							const frame = document.querySelector(
								"#amazon-s3--storage-classes .tframe",
							);
							return (
								frame?.clientWidth > 0 &&
								frame.scrollWidth === frame.clientWidth
							);
						}),
					);
				},
			},
			{
				name: "The trailing Databases tile lands at the first column in the three-column layout",
				async run() {
					try {
						for (const [width, columns, span] of DATABASE_LAYOUTS) {
							await setWidth(tab, width, ...DESKTOP_VIEW.slice(1));
							await visit("databases/index.html");
							assert.ok(
								await page.read(
									(count, expected, total) => {
										const groups = document.querySelector(".ov-groups");
										const last = groups.lastElementChild;
										return (
											groups.children.length === total &&
											getComputedStyle(groups).columnCount === count &&
											getComputedStyle(last).columnSpan === expected &&
											(expected !== "all" ||
												Math.abs(
													last.getBoundingClientRect().left -
														groups.getBoundingClientRect().left,
												) <= 1)
										);
									},
									columns,
									span,
									DATABASE_GROUP_COUNT,
								),
							);
						}
					} finally {
						await setWidth(tab, ...DESKTOP_VIEW);
					}
				},
			},
		);
	cases.push(
		...soupLayoutCases({ page, visit, viewport, built }),
		...soupSheetCases({ page, visit }),
		...soupControlCases({ tab, page, visit, viewport }),
	);
	return cases;
};
