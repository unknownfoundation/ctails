import assert from "node:assert/strict";

const buildStickyTabsLeaveLandingsFocusCases = ({
	visit,
	s3,
	page,
	reachablePoint,
	caseMaxSectionTabs,
	key,
	tab,
	checkCardStep,
	caseEfs,
}) => [
	{
		name: "Sticky tabs leave landings and focus clear and reading order follows the Next link",
		async run() {
			await visit(`${s3}#amazon-s3--parts`);
			await page.until(
				reachablePoint,
				"The Parts heading is covered after the initial jump",
				"#amazon-s3--parts > .kind-head h2",
			);
			for (const [address, id, link] of [
				// Measure the Search the web control beside the card text.
				[s3, "#amazon-s3--limits", "[data-web-search]"],
			]) {
				await visit(address + id);
				await page.until(
					reachablePoint,
					"The heading is covered after the initial jump",
					`${id} > .section-head h3`,
				);
				const selector = `${id} ${link}`;
				await page.until(
					reachablePoint,
					"The content link is covered after the initial jump",
					selector,
				);
				for (
					let step = 0;
					step < caseMaxSectionTabs &&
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
					`Tab did not find ${selector}`,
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
				`${s3}#amazon-s3--parts`,
				`${caseEfs}#amazon-efs--file-system-comparison`,
				`${caseEfs}#amazon-efs--throughput-modes`,
				`${s3}#amazon-s3--choosing`,
			]) {
				await visit(address);
				const { tabsBottom, targetTop, margin, viewportBottom } =
					await page.read(() => ({
						tabsBottom: document.querySelector(".marks").getBoundingClientRect()
							.bottom,
						targetTop: document
							.getElementById(location.hash.slice(1))
							.getBoundingClientRect().top,
						viewportBottom: innerHeight,
						margin: parseFloat(
							getComputedStyle(document.documentElement).scrollPaddingTop,
						),
					}));
				assert.ok(
					targetTop >= tabsBottom && targetTop < viewportBottom,
					address +
						": the section lands under the tabs (" +
						targetTop +
						" against " +
						tabsBottom +
						")",
				);
				if (address.endsWith("--choosing"))
					await page.until(
						() =>
							document.querySelector(".marks a[aria-current]")?.hash ===
							location.hash,
						"the Choosing mark did not become current",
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
];

const buildPinnedTabsCoverFullCardCases = ({
	visit,
	s3,
	page,
	reachablePoint,
	url,
	caseStorage,
	pressBottom,
	tab,
}) => [
	{
		name: "The pinned tabs cover the full card width with the page ground",
		async run() {
			await visit(s3);
			const measured = await page.read(() => {
				const row = document.querySelector(".marks");
				const card = row.closest(".soup-service");
				// Search the web is the control for this measurement.
				const link = card.querySelector("#amazon-s3--limits [data-web-search]");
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
			await visit(`${s3}#amazon-s3--parts`);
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
			await page.open(url(`${caseStorage}?dialog=about`));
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
			await page.until(() => {
				const heading = document.querySelector("#about:modal #ab-facts");
				if (!heading) return false;
				const box = heading.getBoundingClientRect();
				const hit = document.elementFromPoint(
					box.left + box.width / 2,
					box.top + box.height / 2,
				);
				return heading.contains(hit);
			}, "The bookmarked About heading did not open");
		},
	},
];

export const buildSoupTabsAndBookmarksCases = ({
	visit,
	s3: S3,
	page,
	reachablePoint,
	maxSectionTabs: caseMaxSectionTabs,
	key,
	tab,
	checkCardStep,
	efs: caseEfs,
	url,
	storage: caseStorage,
	pressBottom,
}) => [
	...buildStickyTabsLeaveLandingsFocusCases({
		visit,
		s3: S3,
		page,
		reachablePoint,
		caseMaxSectionTabs,
		key,
		tab,
		checkCardStep,
		caseEfs,
	}),
	...buildPinnedTabsCoverFullCardCases({
		visit,
		s3: S3,
		page,
		reachablePoint,
		url,
		caseStorage,
		pressBottom,
		tab,
	}),
];
