import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { setImmediate } from "node:timers/promises";
import { bindPauseControls } from "../../../../../../src/cloudforest/adapters/board-page.mjs";
import { applyAfterPlayFocus } from "../../../../../../src/cloudforest/features/table/managers/after-play-focus.mjs";
import { startCardPresses } from "../../../../../../src/cloudforest/features/table/managers/card-presses.mjs";
import { bindQuestionWindowElements } from "../../../../../../src/cloudforest/features/table/managers/question-window.mjs";
import { applySceneSoundCues } from "../../../../../../src/cloudforest/features/table/managers/scene-sound.mjs";
import {
	applyPointerPause,
	applyStoredTableFocus,
	applyStoredTableFocusTarget,
} from "../../../../../../src/cloudforest/features/table/managers/table-focus.mjs";
import {
	startTableMotion,
	startTableMotionState,
	tableMotionDone,
} from "../../../../../../src/cloudforest/features/table/managers/table-motion.mjs";
import {
	applyPlayingPosition,
	bindTablePainting,
} from "../../../../../../src/cloudforest/features/table/managers/table-painting.mjs";
import {
	applyPlayIntent,
	bindTableSessionActions,
} from "../../../../../../src/cloudforest/features/table/managers/table-session-actions.mjs";
import { bindKeyboard } from "../../../../../../src/shared/keyboard/keyboard.mjs";
import { probePauseCover } from "../../../../../fixtures/cloudforest/pause-cover-probe.mjs";

describe("Focus after pausing", () => {
	let page, play, table, pause, hand, first, second, secondId;
	const fixture = {};
	beforeEach(async (test) => {
		({ page, play, table } = await probePauseCover(test, {
			gameId: "last-card",
			paint: (position, events, action) =>
				action ? applyPlayingPosition(position, events, action) : undefined,
		}));
		const question = page.createElement("dialog");
		question.hidden = true;
		table.append(question);
		bindQuestionWindowElements(question, {});
		pause = page.getElementById("pause");
		bindPauseControls(null, pause, page.getElementById("lamp"));
		bindTableSessionActions({ isSetupReview: () => false });
		bindTablePainting({ applyAfterPlayFocus, applySceneSoundCues });
		const seat = table.querySelector(
			`.seat[data-seat="${play.table.turnSeat}"]`,
		);
		hand = seat.querySelector(".hand");
		const [firstId, id] = play.table.zones[`hand:${play.table.turnSeat}`];
		secondId = id;
		hand.innerHTML = `<li data-card="${firstId}"><button class="pick">First</button></li><li data-card="${secondId}"><button class="pick">Second</button></li>`;
		[first, second] = hand.querySelectorAll("button");
		Object.assign(fixture, { page, pause, hand, first, second, secondId });
		startCardPresses(() => undefined);
		bindKeyboard([{ action: "closeTopLayer", keys: ["Escape"] }], []);
		startTableMotionState();
		const motion = Promise.withResolvers();
		startTableMotion(() => motion.promise, assert.fail);
		test.after(async () => {
			motion.resolve();
			await tableMotionDone;
		});
	});
	it("Escape pause and resume return focus to the same card after the hand repaints", async () => {
		second.focus();
		for (const listener of page.listeners.get("keydown"))
			listener({
				key: "Escape",
				target: second,
				preventDefault: () => undefined,
			});
		await setImmediate();
		assert.deepEqual(play.table.covers, ["pause"]);
		second.closest("li").remove();
		hand.insertAdjacentHTML(
			"beforeend",
			`<li data-card="${secondId}"><button class="pick">Second</button></li>`,
		);
		const replacement = hand.querySelectorAll("button").at(-1);
		for (const listener of page.listeners.get("keydown"))
			listener({
				key: "Escape",
				target: table,
				preventDefault: () => undefined,
			});
		await setImmediate();
		assert.equal(page.activeElement, replacement);
		assert.deepEqual(play.table.covers, []);
	});
	it("hands focus back to the same card when the pause button takes focus and the card remounts", () => {
		second.focus();
		applyPointerPause({ target: pause });
		pause.focus();
		applyStoredTableFocus(pause, { detail: 1 });
		second.closest("li").remove();
		hand.insertAdjacentHTML(
			"beforeend",
			`<li data-card="${secondId}"><button class="pick">Second</button></li>`,
		);
		const replacement = hand.querySelectorAll("button").at(-1);
		assert.equal(applyStoredTableFocusTarget(), true);
		assert.equal(page.activeElement, replacement);
	});
	for (const remembered of ["pause button", "remounted card", "missing card"]) {
		it(
			"Play on during a deal restores visible focus after a pause on the " +
				remembered,
			async () => {
				const {
					page: currentPage,
					pause: pauseButton,
					hand: currentHand,
					first: firstCard,
					second: secondCard,
					secondId: cardId,
				} = fixture;
				(remembered === "pause button" ? pauseButton : secondCard).focus();
				applyStoredTableFocus(pauseButton);
				await applyPlayIntent("pause");
				assert.equal(
					currentPage.activeElement,
					currentPage.getElementById("cover-heading"),
				);
				secondCard.closest("li").remove();
				if (remembered !== "missing card")
					currentHand.insertAdjacentHTML(
						"beforeend",
						`<li data-card="${cardId}"><button class="pick">Second</button></li>`,
					);
				const replacement = currentHand.querySelectorAll("button").at(-1);
				await applyPlayIntent("resume");
				assert.equal(
					currentPage.activeElement,
					{
						"pause button": pauseButton,
						"missing card": firstCard,
						"remounted card": replacement,
					}[remembered],
				);
				assert.ok(currentPage.activeElement.checkVisibility());
			},
		);
	}
});
