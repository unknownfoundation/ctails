import assert from "node:assert/strict";
import { forest } from "../../../../src/cloudforest/build/content/page-data.mjs";
import {
	TABLE_VIEWPORTS,
	CARD_TARGET,
	WHOLE_PIXEL,
	FLASH_BOARD_BY_SEATS,
	FOUR_SEATS,
	TABLE_CONTROLS,
	LADDER_CAPTION_SAMPLE_SHARES,
	LADDER_HAND,
} from "./forest-case-values.mjs";
import { exists, settledHands } from "./forest-page-observations.mjs";

const checkTestAtViews = ({ testAtViews, page }) => {
	testAtViews({
		name: "the twenty cards of the Flash board stand whole in the window at 1440 by 900 and reach by scrolling the page at 360 by 740",
		views: TABLE_VIEWPORTS,
		run: async ({ width, mobile }) => {
			await page.open("?screen=table&game=flash&state=your-turn&seats=4");
			await page.until(
				exists,
				"Expected the complete Flash board",
				".flash-board button",
			);
			const result = await page.read(
				(target, rounding) => {
					const board = document.querySelector(".flash-board");
					const seats = [...document.querySelectorAll(".seat .plate")];
					const controls = [
						...document.querySelectorAll(".table .tools :is(button,a[href])"),
					];
					const bounds = (element) => element.getBoundingClientRect();
					const fits = (element) => {
						const box = bounds(element);
						return (
							box.top >= 0 &&
							box.left >= 0 &&
							box.right <= innerWidth &&
							box.bottom <= innerHeight &&
							box.width > 0 &&
							box.height > 0
						);
					};
					const root = document.documentElement;
					return {
						slots: board.children.length,
						seats: seats.length,
						seatsInWindow: seats.filter(fits).length,
						controls: controls.length,
						fit: [...board.children].every(fits),
						controlsFit: controls.every(fits),
						targets: [...board.querySelectorAll("button")].every(
							(button) => bounds(button).height >= target,
						),
						scrollDown: root.scrollHeight - innerHeight,
						scrollAcross: root.scrollWidth - innerWidth,
						scrollBelowTable:
							root.scrollHeight -
							Math.max(
								innerHeight,
								bounds(document.querySelector("#table")).bottom,
							),
						footHeight: bounds(document.querySelector(".foot")).height,
						names: seats.every((plate) =>
							[...plate.querySelectorAll(".who .name-word")].every((word) => {
								const range = document.createRange();
								range.selectNodeContents(word);
								const [box, ...rest] = range.getClientRects(),
									slot = plate.getBoundingClientRect();
								return (
									box &&
									!rest.length &&
									box.left >= slot.left &&
									box.right <= slot.right
								);
							}),
						),
						cards: [...board.querySelectorAll("li .card")].map((card) => ({
							area: card.querySelector(".caption").textContent,
							field: card
								.querySelector(".caption")
								.dataset.field.match(/id=([^\]]+)/)[1],
							fit:
								card.querySelector(".caption").scrollWidth <=
								card.querySelector(".caption").clientWidth + rounding,
						})),
						records: new Set(
							[...board.children].map((tile) => tile.dataset.recordId),
						).size,
						worths: [...board.querySelectorAll(".rank.worth")].every((points) =>
							/^\d+$/.test(points.textContent),
						),
						loose: document.querySelector(".flash-unit"),
					};
				},
				CARD_TARGET,
				WHOLE_PIXEL,
			);
			assert.equal(result.slots, FLASH_BOARD_BY_SEATS[FOUR_SEATS - 1]);
			assert.equal(result.seats, FOUR_SEATS, `${width} seats`);
			if (!mobile)
				assert.equal(
					result.seatsInWindow,
					FOUR_SEATS,
					`${width} seats in the window`,
				);
			assert.equal(result.controls, TABLE_CONTROLS, `${width} controls`);
			assert.equal(result.controlsFit, true, `${width} controls`);
			assert.equal(result.targets, true, `${width} card targets`);
			assert.equal(result.scrollAcross, 0, `${width} page overflow sideways`);
			assert.equal(result.cards.length, FLASH_BOARD_BY_SEATS[FOUR_SEATS - 1]);
			assert.ok(
				result.cards.every(
					(card) => card.fit && card.area === forest.areaNames[card.field],
				),
				JSON.stringify(result.cards),
			);
			assert.ok(result.names, `${width} full seat names`);
			assert.equal(result.worths, true);
			assert.equal(result.loose, null, "no loose word over the board");
			assert.equal(result.records, FLASH_BOARD_BY_SEATS[FOUR_SEATS - 1]);
			if (mobile) {
				assert.ok(result.scrollDown > 0, "the board scrolls as the page");
			} else {
				assert.equal(result.fit, true, "the whole board stands in the window");
				assert.ok(
					Math.abs(result.scrollDown - result.footHeight) <= WHOLE_PIXEL &&
						result.scrollBelowTable >= result.footHeight - WHOLE_PIXEL,
					"only the footer lies below the playing window",
				);
			}
		},
	});
};

const checkTestAtViews2 = ({ testAtViews, page }) => {
	testAtViews({
		name: "each Ladder hand uses equal full faces and keeps every card's area on its caption visible",
		views: TABLE_VIEWPORTS,
		run: async ({ width, mobile }) => {
			await page.open("?screen=table&game=ladder&state=your-turn&seats=4");
			await page.active(".hand button[data-move]");
			await page.until(
				(wide) =>
					document
						.querySelector(".seat:not([hidden])")
						.hasAttribute("data-place") === wide,
				"The caption lanes did not settle at the requested width",
				!mobile,
			);
			if (mobile) {
				const waiting = await page.read(() =>
					[
						...document.querySelectorAll(".seat:not(.is-turn) .hand-toggle"),
					].map((button) => button.closest(".seat").dataset.seat),
				);
				for (const seat of waiting)
					await page.click(`.seat[data-seat="${seat}"] .hand-toggle`);
			}
			await page.read(() => window.scrollTo({ top: 0, behavior: "instant" }));
			await page.read(settledHands);
			const hands = await page.read(
				(sampleShares) =>
					[...document.querySelectorAll(".seat .hand")].map((hand) =>
						[...hand.querySelectorAll(".card")].map((face) => {
							face.scrollIntoView({
								block: "center",
								inline: "center",
								behavior: "instant",
							});
							const label = face.querySelector(".caption");
							const bounds = label?.getBoundingClientRect();
							const hasClearCaption =
								!hand.checkVisibility() ||
								(Boolean(bounds) &&
									sampleShares.every((share) =>
										face.contains(
											document.elementFromPoint(
												bounds.left + bounds.width * share,
												bounds.top + bounds.height / 2,
											),
										),
									));
							return {
								width: face.offsetWidth,
								height: face.offsetHeight,
								turn: face.closest(".seat").classList.contains("is-turn"),
								suit: Boolean(face.querySelector(".corner .sign use")),
								rank: Boolean(face.querySelector(".corner .rank")?.textContent),
								label:
									!hand.checkVisibility() ||
									(Boolean(bounds) &&
										bounds.width > 0 &&
										bounds.height > 0 &&
										getComputedStyle(label).clipPath === "none"),
								visible:
									hasClearCaption &&
									(!hand.checkVisibility() ||
										(bounds && bounds.left >= 0 && bounds.right <= innerWidth)),
								fullName:
									!face.closest("button") ||
									face
										.closest("button")
										.getAttribute("aria-label")
										?.includes(label.textContent),
								wholeWords: getComputedStyle(label).overflowWrap === "normal",
								concealed: !face.querySelector(
									".service-name,.long-name,.caption img,.caption .letter-tile",
								),
							};
						}),
					),
				LADDER_CAPTION_SAMPLE_SHARES,
			);
			assert.deepEqual(
				hands.map((hand) => hand.length),
				Array(FOUR_SEATS).fill(LADDER_HAND),
			);
			const faces = hands.flat();
			const seen = faces.filter((face) => face.width > 0);
			assert.ok(seen.length >= LADDER_HAND);
			const sizes = (turn) =>
				new Set(
					seen.filter((face) => face.turn === turn).map((face) => face.width),
				);
			assert.equal(sizes(true).size, 1);
			assert.equal(sizes(false).size, 1);
			const [[acting], [waiting]] = [sizes(true), sizes(false)];
			assert.ok(
				mobile ? acting === waiting : acting > waiting,
				JSON.stringify({ acting, waiting }),
			);
			assert.ok(
				seen.every(
					(face) =>
						face.width >= CARD_TARGET &&
						face.suit &&
						face.rank &&
						face.label &&
						face.visible &&
						face.concealed &&
						face.fullName &&
						face.wholeWords,
				),
				JSON.stringify({ width, seen }),
			);
		},
	});
};

export const registerFlashAndLadderLayoutCases = ({ testAtViews, page }) => {
	checkTestAtViews({ testAtViews, page });

	checkTestAtViews2({ testAtViews, page });
};
