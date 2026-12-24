// Usage:
// On a live table the hedgehog and the mushroom answer a click or a tap with no plate: the creature is the target, of at least
// 24 px, and no control is a circle. They are decoration for the pointer alone: out of the Tab order and hidden from screen
// readers, while the owl, whose speech tells the game's prompts, stays in the Tab order.
import assert from "node:assert/strict";
import { test } from "../../shared/support/register-case.mjs";
import { openTablePreview } from "../support/table-preview.mjs";
import { openTable } from "../support/table-page.mjs";

const DESKTOP_WIDTH = 1440;
const LAST_CARD_TABLE = "?state=choose";
const CREATURES = [
	["hedgehog", LAST_CARD_TABLE],
	["mushroom", LAST_CARD_TABLE],
];
const TARGET_AT_LEAST = 24;
// enough presses of Tab to go once round every control of a table with four seats
const TABS_ROUND_THE_TABLE = 200;
// run in the page: how a creature's control is drawn and whether it is left to the pointer
const READ_CREATURE = (name) => `(() => {
  const control = document.querySelector('button.critter.creature-${name}');
  const style = getComputedStyle(control);
  const box = control.getBoundingClientRect();
  const radius = parseFloat(style.borderTopLeftRadius);
  return {width:box.width,height:box.height,radius,roundShare:radius/Math.min(box.width,box.height),background:style.backgroundColor,
    shadow:style.boxShadow,border:style.borderTopWidth,tabIndex:control.tabIndex,hiddenFromReaders:control.getAttribute('aria-hidden')};
})()`;
const FOCUSED_CRITTER = (
	name,
) => `(() => ({isCreature:document.activeElement.matches('button.critter.creature-${name}'),
  isOwl:document.activeElement.matches('button.critter.creature-owl')}))()`;

let page;
test.describe("The hedgehog and the mushroom on a live table", () => {
	openTablePreview((preview) => {
		page = preview;
	});
	const createPointerTargetLeastPxNoPlateCase =
		({ query, name }) =>
		async () => {
			await openTable({ page, query, width: DESKTOP_WIDTH });
			const control = await page.js(READ_CREATURE(name));
			assert.ok(
				control.width >= TARGET_AT_LEAST && control.height >= TARGET_AT_LEAST,
				`the target is ${control.width} by ${control.height}`,
			);
			assert.equal(control.tabIndex, -1);
			assert.equal(control.hiddenFromReaders, "true");
			assert.equal(
				control.background,
				"rgba(0, 0, 0, 0)",
				"a plate is drawn behind the creature",
			);
			assert.equal(control.shadow, "none");
			assert.equal(control.border, "0px");
			assert.ok(
				control.roundShare < 0.5,
				"the control is a circle: its radius is " +
					control.radius +
					" on " +
					control.width,
			);
		};
	const createNeverReachedTabKeyWhileOwlCase =
		({ query, name }) =>
		async () => {
			await openTable({ page, query, width: DESKTOP_WIDTH });
			let reachedCreature = false,
				reachedOwl = false;
			for (let tabs = 0; tabs < TABS_ROUND_THE_TABLE; tabs++) {
				await page.key("Tab");
				const focused = await page.js(FOCUSED_CRITTER(name));
				reachedCreature ||= focused.isCreature;
				reachedOwl ||= focused.isOwl;
			}
			assert.equal(
				reachedOwl,
				true,
				"Tab never reached the owl, so the round proves nothing",
			);
			assert.equal(reachedCreature, false, `the keyboard reached the ${name}`);
		};
	for (const [name, query] of CREATURES) {
		test(
			"is a pointer target of at least 24 px with no plate and no round shape, out of the Tab order and hidden from screen readers: the " +
				name,
			createPointerTargetLeastPxNoPlateCase({ query, name }),
		);
		test(
			`is never reached by the Tab key while the owl is: the ${name}`,
			createNeverReachedTabKeyWhileOwlCase({ query, name }),
		);
	}
});
