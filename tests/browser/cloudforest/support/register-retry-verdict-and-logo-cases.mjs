import assert from "node:assert/strict";
import { basename, join } from "node:path";
import { findScriptAddress } from "../../../../scripts/shared/delivery/script-addresses.mjs";
import { lastCardGame } from "../../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { applyQuestionBinding } from "../../../../src/cloudforest/features/table/engine/questions/question-ledger.mjs";
import { buildReviewTable as frozenTable } from "../../../fixtures/cloudforest/review-table-fixture.mjs";
import { forestControl } from "../../shared/support/addresses/measure-forest-control.mjs";
import {
	CARD_EFFECT_LOST_PATTERN,
	KING_RECEIVER_HAND_SIZES,
	TABLE_VIEWPORTS,
	TIME_UP_NO_ANSWER_PATTERN,
	YOUR_ANSWER_PATTERN,
} from "./forest-case-values.mjs";
import { readSaved, restore } from "./forest-checkpoint-actions.mjs";
import { forestEngine } from "./forest-ending-proof.mjs";
import { move, QUESTION, shown } from "./forest-page-observations.mjs";

const checkFailNextPart = ({ built, page, testAtViews }) => {
	const failNextPart = async (name) => {
		const file = basename(
			findScriptAddress(join(built, "parts", `${name}.js`)),
		);
		await page.read((sourceFile) => {
			const head = document.head;
			const append = head.appendChild.bind(head);
			head.appendChild = (node) => {
				if (!node.src?.endsWith(`/${sourceFile}`)) return append(node);
				Reflect.deleteProperty(head, "appendChild");
				queueMicrotask(() => node.dispatchEvent(new Event("error")));
				return node;
			};
		}, file);
		return file;
	};

	testAtViews({
		name: "retrying an area deck clears its warning",
		views: TABLE_VIEWPORTS,
		run: async () => {
			await page.open("?screen=setup&step=game&game=last-card&areas=storage");
			const failedFile = await failNextPart("deck-networking");
			const chip = "#set .chip[data-area=networking]";
			await page.read(forestControl, chip, "click");
			await page.expectConsoleError(
				`deck-networking: parts/${failedFile} did not load`,
				"ForestPartError",
			);
			assert.equal(
				await page.read(shown, ".page-notice[data-kind=error]:popover-open"),
				true,
			);
			await page.click("[data-notice-retry]");
			await page.until(
				() => !document.querySelector("#start").disabled,
				"The recovered deck did not enable Start",
			);
			await page.until(
				() => !document.querySelector(".page-notice:popover-open"),
				"A successful Retry dismisses the notice",
			);
		},
	});
};

const checkHandSizeKingReceiverHandSizes = ({ testAtViews, page }) => {
	for (const handSize of KING_RECEIVER_HAND_SIZES) {
		testAtViews({
			name:
				"a hand of " +
				handSize +
				" takes the king’s two cards on separate presses",
			views: TABLE_VIEWPORTS,
			run: async (_, opening) => {
				await restore(page, opening);
				await page.press(move("next"), shown, "#draw-card");
				const owing = await readSaved(page);
				assert.deepEqual(owing.owed[owing.turnSeat], [
					{ reason: "king", count: 2 },
				]);
				const handSelector = `.seat[data-seat="${owing.turnSeat}"] .hand li[data-card]`;
				assert.equal(owing.zones[`hand:${owing.turnSeat}`].length, handSize);
				const stock = owing.zones.deck.slice(0, 2);
				for (const count of [1, 2]) {
					await page.press(
						"#draw-card",
						(selector, size) =>
							!document.querySelector("#table[data-moving]") &&
							document.querySelectorAll(`${selector}:not(.gone,.drawn)`)
								.length === size,
						handSelector,
						handSize + count,
					);
					const saved = await readSaved(page);
					assert.equal(
						saved.zones[`hand:${owing.turnSeat}`].length,
						handSize + count,
					);
					assert.ok(
						saved.zones[`hand:${owing.turnSeat}`].includes(stock[count - 1]),
					);
					assert.deepEqual(
						saved.owed[owing.turnSeat],
						count === 1 ? [{ reason: "king", count: 1 }] : [],
					);
				}
			},
			options: {
				prepare: () => {
					const table = frozenTable(
						"last-card",
						new URLSearchParams(
							"screen=table&game=last-card&state=king-answered",
						),
					);
					const receiver = lastCardGame.nextSeat(table, table.turnSeat);
					const hand = table.zones[`hand:${receiver}`];
					for (const id of table.zones.deck.splice(0, handSize - hand.length)) {
						hand.push(id);
						applyQuestionBinding(table, id, () => 0);
					}
					assert.ok(forestEngine("last-card").isCheckpointValid(table));
					return table;
				},
			},
		});
	}

	testAtViews({
		name: "a missed special loses its effect and retains the penalty",
		views: TABLE_VIEWPORTS,
		run: async () => {
			await page.open("?screen=table&game=last-card&state=king-missed");
			assert.match(await page.words(QUESTION), CARD_EFFECT_LOST_PATTERN);
			await page.press(move("next"), shown, "#draw-card");
			const before = await page.read(() =>
				Number(document.querySelector(".deck-left").textContent),
			);
			for (const count of [1, 2]) {
				await page.press(
					"#draw-card",
					(target) =>
						!document.querySelector("#table[data-moving]") &&
						Number(document.querySelector(".deck-left").textContent) === target,
					before - count,
				);
				if (count === 1) await page.active("#draw-card:enabled");
			}
			assert.equal(await page.read(shown, "#draw-card"), false);
		},
	});
};

const checkTestAtViews = ({ testAtViews, page }) => {
	testAtViews({
		name: "a verdict links its current ask",
		views: TABLE_VIEWPORTS,
		run: async () => {
			const link = () => {
				const anchor = document.querySelector(
					"#question-window a[data-web-search]",
				);
				return {
					href: anchor?.href,
					target: anchor?.target,
					ask: document.querySelector("#question-heading").textContent,
				};
			};
			await page.open(
				"?screen=table&game=last-card&state=wrong&example=long-explanation",
			);
			const first = await page.read(link);
			assert.equal(first.target, "_blank");
			assert.ok(new URL(first.href).searchParams.get("q").includes(first.ask));
			assert.equal(
				await page.read(() => {
					const anchor = document.querySelector(
						"#question-window a[data-web-search]",
					);
					let followed = false;
					anchor.addEventListener(
						"click",
						(event) => {
							followed = !event.defaultPrevented;
							event.preventDefault();
						},
						{ once: true },
					);
					anchor.click();
					return followed;
				}),
				true,
				"the link must reach native activation without game interception",
			);
			await page.open(
				"?screen=table&game=last-card&state=wrong&example=longest-explanation",
			);
			const second = await page.read(link);
			assert.ok(
				new URL(second.href).searchParams.get("q").includes(second.ask),
			);
			assert.notEqual(second.href, first.href);
		},
	});

	testAtViews({
		name: "a timed-out question records no answer",
		views: TABLE_VIEWPORTS,
		run: async () => {
			await page.open("?screen=table&game=collect&state=time-up");
			assert.doesNotMatch(await page.words(QUESTION), YOUR_ANSWER_PATTERN);
			assert.match(await page.words(QUESTION), TIME_UP_NO_ANSWER_PATTERN);
		},
	});
};

const checkTestAtViews2 = ({ testAtViews, page }) => {
	testAtViews({
		name: "the catalogue logo replays only the star and the table logo has no home link",
		views: TABLE_VIEWPORTS,
		run: async () => {
			await page.open();
			// Both entrances start asynchronously; the absence of animations before they start is not a settled entrance.
			await page.until(
				() =>
					Boolean(
						document.querySelector(
							".forest-row.motion-grow,.forest-band.motion-grow,.forest-side.motion-grow",
						),
					),
				"The entrance trees did not begin their growth",
			);
			await page.until(
				() =>
					Boolean(
						document.querySelector(
							".masthead-large .masthead-logo.motion-twinkle",
						),
					),
				"The entrance star did not start",
			);
			await page.until(
				() =>
					!document.querySelector(
						".masthead-large .masthead-logo.motion-twinkle",
					),
				"The entrance star did not settle",
			);
			await page.until(
				() =>
					!document.querySelector(
						".forest-row.motion-grow,.forest-band.motion-grow,.forest-side.motion-grow",
					),
				"The entrance trees did not finish their growth",
			);
			const original = await page.read(() => location.href);
			await page.pointer(".masthead-large .masthead-logo");
			await page.until(
				() =>
					document
						.querySelector(".masthead-large .masthead-twinkle")
						.getAnimations()
						.some((animation) => animation.playState === "running"),
				"The catalogue press did not replay the star",
			);
			assert.equal(await page.read(() => location.href), original);
			const treesMove = await page.read(() =>
				[
					...document.querySelectorAll(
						".forest-row use,.forest-band use,.forest-side use",
					),
				].some((tree) =>
					tree
						.getAnimations()
						.some(
							(animation) =>
								animation.animationName === "fir-grow" &&
								animation.playState === "running",
						),
				),
			);
			assert.equal(treesMove, false, "the logo did not restart a tree");
			await page.open("?screen=table&game=last-card&state=your-turn");
			assert.equal(
				await page.read(() =>
					document
						.querySelector(".title .masthead-logo")
						.closest("a,[tabindex]"),
				),
				null,
			);
		},
	});
};

export const registerRetryVerdictAndLogoCases = ({
	built,
	page,
	testAtViews,
}) => {
	checkFailNextPart({ built, page, testAtViews });

	checkHandSizeKingReceiverHandSizes({ testAtViews, page });

	checkTestAtViews({ testAtViews, page });

	checkTestAtViews2({ testAtViews, page });
};
