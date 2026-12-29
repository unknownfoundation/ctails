// Usage:
// The incoming cards keep their own tilt as their faces grow to acting size.

import assert from "node:assert/strict";
import { tableLayoutSettings as tableLayout } from "../../../../src/cloudforest/build/content/page-settings.mjs";
import { readPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { calculateLaidTiltShare } from "../../../../src/cloudforest/features/table/engine/layout/laid-tilt.mjs";
import { test } from "../../shared/support/register-case.mjs";
import { openTable, setSeatInTurn } from "../support/table-page.mjs";
import { openTablePreview } from "../support/table-preview.mjs";
import { registerActingHandCases } from "./register-acting-hand-cases.mjs";
import { registerHandStepCases } from "./register-hand-step-cases.mjs";
import { registerHandsAndStumpCases } from "./register-hands-and-stump-cases.mjs";
import { registerWaitingAndReviewHandCases } from "./register-waiting-and-review-hand-cases.mjs";

readPageInputs();

const WIDTH = 1440;

const TWO_SEAT_LAST_CARD =
	"?screen=table&game=last-card&state=your-turn&seats=2";

const MARK_THE_CARDS =
	"[...document.querySelectorAll('.seat .hand > li')].forEach((li,index)=>{li.dataset.mark = index;})";

const MARKS =
	"[...document.querySelectorAll('.seat .hand > li')].map(li=>li.dataset.mark ?? null)";

const handPose = (seat) => {
	const hand = document.querySelector(`.seat[data-seat="${seat}"] .hand`);
	const slots = [...hand.querySelectorAll("li:not(.drawn,.gone)")];
	return slots.map((slot) => {
		const mark = slot.querySelector(".corner");
		const { x, y, width, height } = mark.getBoundingClientRect();
		const hit = document
			.elementsFromPoint(x + width / 2, y + height / 2)
			.map((node) => node.closest(".hand > li"))
			.find((node) => node?.parentElement === hand);
		return {
			id: slot.dataset.card,
			turn: parseFloat(getComputedStyle(slot).rotate),
			width: slot.offsetWidth,
			readable: slot === hit,
		};
	});
};

const liveBindings = { page: undefined };

test.describe("The hands when the turn passes", () => {
	openTablePreview((preview) => {
		liveBindings.page = preview;
	});
	test("keeps each incoming card’s own tilt as its waiting face opens to acting size", async () => {
		await openTable({
			page: liveBindings.page,
			query: TWO_SEAT_LAST_CARD,
			width: WIDTH,
		});
		await liveBindings.page.settle();
		const waiting = await liveBindings.page.js(
			"document.querySelector('.seat:not([hidden],.is-turn)').dataset.seat",
		);
		const poses = () =>
			liveBindings.page.js(`(${handPose})(${JSON.stringify(waiting)})`);
		const before = await poses();
		assert.ok(before.some((card) => Math.abs(card.turn) > 0));
		await setSeatInTurn(liveBindings.page, waiting);
		await liveBindings.page.settle();
		const after = await poses();
		assert.deepEqual(
			after.map((card) => card.id),
			before.map((card) => card.id),
		);
		assert.ok(after.every((card, i) => card.width > before[i].width));
		for (const handPoses of [before, after]) {
			assert.equal(handPoses[0].turn, 0);
			assert.ok(
				handPoses.every((card) => card.readable),
				"every corner stays readable",
			);
			for (const card of handPoses.slice(1)) {
				const full =
					calculateLaidTiltShare(card.id) * tableLayout.cardTilt.turn;
				assert.ok(Math.abs(card.turn) <= Math.abs(full) + 0.00001);
				assert.ok(card.turn === 0 || Math.sign(card.turn) === Math.sign(full));
			}
		}
		await setSeatInTurn(liveBindings.page, String(4 - Number(waiting)));
		await liveBindings.page.settle();
		assert.deepEqual(await poses(), before);
	});
	test("keeps the element of every card of every hand through a repaint of the table, so its move can be a transition", async () => {
		await openTable({
			page: liveBindings.page,
			query: TWO_SEAT_LAST_CARD,
			width: WIDTH,
		});
		await liveBindings.page.js(MARK_THE_CARDS);
		const before = await liveBindings.page.js(MARKS);
		assert.ok(before.length > 1, "cards to follow");
		assert.ok(
			await liveBindings.page.press("document.querySelector('#pause')"),
			"the pause is pressed",
		);
		assert.deepEqual(await liveBindings.page.js(MARKS), before);
	});
});

const { rounding: ROUNDING } = registerHandsAndStumpCases({
	liveBindings: liveBindings,
});

registerHandStepCases({
	rounding: ROUNDING,
	liveBindings: liveBindings,
});

const { lastCardTable: LAST_CARD_TABLE } = registerActingHandCases({
	liveBindings: liveBindings,
});

registerWaitingAndReviewHandCases({
	lastCardTable: LAST_CARD_TABLE,
	liveBindings: liveBindings,
});
