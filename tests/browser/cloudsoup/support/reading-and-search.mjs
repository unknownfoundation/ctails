// Work the reference's windows, sources and controls in the registered-address browser.
import assert from "node:assert/strict";

import { viewsOf } from "../../shared/support/browser-session.mjs";
import { soupControlCases } from "./controls.mjs";
import { soupLayoutCases } from "./card-layout.mjs";
import { soupSheetCases } from "./sheet.mjs";
import { buildSoupReadingAndNavigationCases } from "./build-soup-reading-and-navigation-cases.mjs";
import { buildSoupTabsAndBookmarksCases } from "./build-soup-tabs-and-bookmarks-cases.mjs";
import { buildSoupMarkupAndSearchCases } from "./build-soup-markup-and-search-cases.mjs";
import { appendSoupPhoneSearchCases } from "./append-soup-phone-search-cases.mjs";
import { appendSoupDesktopSearchCases } from "./append-soup-desktop-search-cases.mjs";
import {
	prepareUrl,
	send,
	SERVICE_SEARCH,
	STORAGE,
} from "./soup-reading-cases.mjs";

const prepareCases = ({
	page,
	url,
	tab,
	visit,
	placeAtLink,
	standsAt,
	pressBack,
	assembled,
	ready,
	checkCardStep,
	checkAddressedSearch,
	viewport,
	built,
}) => {
	const cases = [
		...buildSoupReadingAndNavigationCases({
			page,
			url,
			storage: STORAGE,
			tab,
			visit,
			s3: S3,
			placeAtLink,
			standsAt,
			pressBack,
			assembled,
			ready,
		}),
		...buildSoupTabsAndBookmarksCases({
			visit,
			s3: S3,
			page,
			reachablePoint,
			maxSectionTabs: MAX_SECTION_TABS,
			key,
			tab,
			checkCardStep,
			efs: EFS,
			url,
			storage: STORAGE,
			pressBottom,
		}),
		...buildSoupMarkupAndSearchCases({
			send,
			tab,
			page,
			url,
			s3: S3,
			paintedReading,
			visit,
			minActionHeight: MIN_ACTION_HEIGHT,
			checkAddressedSearch,
			storage: STORAGE,
			viewport,
		}),
	];
	appendSoupPhoneSearchCases({
		viewport,
		cases,
		page,
		url,
		storage: STORAGE,
		sameSearchRow,
		minActionHeight: MIN_ACTION_HEIGHT,
		reachablePoint,
		pressBottom,
		tab,
		visit,
		key,
		paintWidth,
		narrowView: NARROW_VIEW,
		s3: S3,
		phoneView: PHONE_VIEW,
	});
	appendSoupDesktopSearchCases({
		viewport,
		cases,
		page,
		url,
		storage: STORAGE,
		serviceSearch: SERVICE_SEARCH,
		built,
		send,
		tab,
		paintWidth,
		desktopViewHeight: DESKTOP_VIEW_HEIGHT,
		phoneViewWidth: PHONE_VIEW_WIDTH,
		visit,
		key,
		desktopView: DESKTOP_VIEW,
		cardGridColumns: CARD_GRID_COLUMNS,
		menuWidths: MENU_WIDTHS,
		efs: EFS,
		tabletViewWidth: TABLET_VIEW_WIDTH,
		minMenuTargetHeight: MIN_MENU_TARGET_HEIGHT,
		menuWellSize: MENU_WELL_SIZE,
		s3: S3,
		databaseLayouts: DATABASE_LAYOUTS,
		databaseGroupCount: DATABASE_GROUP_COUNT,
	});
	cases.push(
		...soupLayoutCases({ page, visit, viewport, built }),
		...soupSheetCases({ page, visit }),
		...soupControlCases({ tab, page, visit, viewport }),
	);
	return { cases };
};

const S3 = "storage/amazon-s3/index.html";
const EBS = "storage/amazon-ebs/index.html";
const EFS = "storage/amazon-efs/index.html";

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

const PHONE_SWIPE = { y: 260, start: 280, end: 60 };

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
		!(
			element?.textContent.trim() &&
			element.checkVisibility({
				opacityProperty: true,
				visibilityProperty: true,
			})
		)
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
		`${selector} is outside the viewport or covered`,
		selector,
	);
	const point = await page.read(reachablePoint, selector, true);
	assert.ok(point, `${selector} is covered at its lower edge`);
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

const paintWidth = async ({ tab, width, height, mobile }) => {
	await send(tab, "Emulation.setDeviceMetricsOverride", {
		width,
		height,
		deviceScaleFactor: 1,
		mobile,
	});
};

export const soupCases = ({ tab, page, built, assembled, viewport }) => {
	const {
		url,
		ready,
		visit,
		placeAtLink,
		pressBack,
		standsAt,
		checkAddressedSearch,
	} = prepareUrl({ built, page, tab });
	const checkCardStep = async () => {
		const input = "#find";
		await page.open(url(`${S3}?q=${encodeURIComponent(SERVICE_SEARCH)}`));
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
				`${id} can take keyboard focus`,
			);
			await tab.key("Enter");
			await page.until(
				(target) => location.href === target,
				`RR.05 ${id} follows the reading order`,
				destination,
			);
		}
	};
	const { cases } = prepareCases({
		page,
		url,
		tab,
		visit,
		placeAtLink,
		standsAt,
		pressBack,
		assembled,
		ready,
		checkCardStep,
		checkAddressedSearch,
		viewport,
		built,
	});
	return cases;
};
