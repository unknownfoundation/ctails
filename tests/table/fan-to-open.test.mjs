// node --test tests/table/fan-to-open.test.mjs
// The incoming cards keep their own tilt as their faces grow to acting size.
import { initializePageInputs } from "../../src/cloudforest/pages/page-inputs.mjs";
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { openPage } from "../../scripts/look/page.mjs";
import { openTable, setSeatInTurn } from "./table-page.mjs";
import { laidTiltShare } from "../../src/cloudforest/features/table/managers/laid-tilt.mjs";
import { TABLE_LAYOUT } from "../../src/cloudforest/pages/page-settings.mjs";

initializePageInputs();

const WIDTH = 1440;
const TWO_SEAT_LAST_CARD = "?state=choose&seats=2";
const MARK_THE_CARDS =
	"[...document.querySelectorAll('.seat .hand > li')].forEach((li,index)=>{li.dataset.mark = index;})";
const MARKS =
	"[...document.querySelectorAll('.seat .hand > li')].map(li=>li.dataset.mark ?? null)";

function handPose(seat) {
	const hand = document.querySelector('.seat[data-p="' + seat + '"] .hand');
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
}

let page;
describe("The hands when the turn passes", () => {
	before(async () => {
		page = await openPage(process.env.FOREST_BROWSER_PORT);
	});
	after(async () => {
		await page?.close();
	});
	it("keeps each incoming card’s own tilt as its waiting face opens to acting size", async () => {
		await openTable(page, TWO_SEAT_LAST_CARD, WIDTH);
		await page.settle();
		const waiting = await page.js(
			"document.querySelector('.seat:not([hidden],.is-turn)').dataset.p",
		);
		const poses = () => page.js(`(${handPose})(${JSON.stringify(waiting)})`);
		const before = await poses();
		assert.ok(before.some((card) => Math.abs(card.turn) > 0));
		await setSeatInTurn(page, waiting);
		await page.settle();
		const after = await poses();
		assert.deepEqual(
			after.map((card) => card.id),
			before.map((card) => card.id),
		);
		assert.ok(after.every((card, i) => card.width > before[i].width));
		for (const poses of [before, after]) {
			assert.equal(poses[0].turn, 0);
			assert.ok(
				poses.every((card) => card.readable),
				"every corner stays readable",
			);
			for (const card of poses.slice(1)) {
				const full = laidTiltShare(card.id) * TABLE_LAYOUT.cardTilt.turn;
				assert.ok(Math.abs(card.turn) <= Math.abs(full) + 0.00001);
				assert.ok(card.turn === 0 || Math.sign(card.turn) === Math.sign(full));
			}
		}
		await setSeatInTurn(page, String(4 - Number(waiting)));
		await page.settle();
		assert.deepEqual(await poses(), before);
	});
	it("keeps the element of every card of every hand through a repaint of the table, so its move can be a transition", async () => {
		await openTable(page, TWO_SEAT_LAST_CARD, WIDTH);
		await page.js(MARK_THE_CARDS);
		const before = await page.js(MARKS);
		assert.ok(before.length > 1, "cards to follow");
		assert.ok(
			await page.press("document.querySelector('#pause')"),
			"the pause is pressed",
		);
		assert.deepEqual(await page.js(MARKS), before);
	});
});
