// node --test tests/table/title-place.test.mjs
// On the wide table the game's name is the page's title under the logo, with its deal or round line under the name, from the table's
// top left, as the earlier build had it; not beside the logo.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { openPage } from "../../scripts/look/page.mjs";
import { openTable } from "./table-page.mjs";

const LAST_CARD_TABLE = "?state=choose";
const DESKTOP = [1440, 900];
const ROUNDING = 1;
// the earlier build's head at 1440 x 900, measured from the table's top left corner: the logo, the game's name and its line
const EARLIER = {
	logo: { x: 24, y: 16 },
	name: { x: 24, y: 56 },
	line: { x: 24, y: 97.4 },
};
const BOXES = `(() => {
  const table = document.querySelector('#table').getBoundingClientRect();
  const box = element => {
    const rect = element.getBoundingClientRect();
    return {x:rect.x-table.x,y:rect.y-table.y,bottom:rect.bottom-table.y};
  };
  const title = document.querySelector('.title');
  return {logo:box(title.querySelector('.mh')),name:box(title.querySelector('h1')),line:box(title.querySelector('.clock'))};
})()`;

let page;
describe("The head of the wide table", () => {
	before(async () => {
		page = await openPage(process.env.FOREST_BROWSER_PORT);
	});
	after(async () => {
		await page?.close();
	});
	it("stands the game's name under the logo and its line under the name, not beside the logo", async () => {
		await openTable(page, LAST_CARD_TABLE, ...DESKTOP);
		const { logo, name, line } = await page.js(BOXES);
		assert.ok(
			Math.abs(name.x - logo.x) <= ROUNDING,
			"the name starts at " + name.x + ", the logo at " + logo.x,
		);
		assert.ok(
			Math.abs(line.x - logo.x) <= ROUNDING,
			"the line starts at " + line.x + ", the logo at " + logo.x,
		);
		assert.ok(
			name.y >= logo.bottom - ROUNDING,
			"the name starts at " +
				name.y +
				" above the logo's foot at " +
				logo.bottom,
		);
		assert.ok(
			line.y >= name.bottom - ROUNDING,
			"the line starts at " +
				line.y +
				" above the name's foot at " +
				name.bottom,
		);
	});
	it("LS.06 puts the logo, name and clock at the approved desktop inset within one pixel", async () => {
		await openTable(page, LAST_CARD_TABLE, ...DESKTOP);
		const found = await page.js(BOXES);
		for (const part of Object.keys(EARLIER))
			for (const side of ["x", "y"]) {
				assert.ok(
					Math.abs(found[part][side] - EARLIER[part][side]) <= ROUNDING,
					part +
						" " +
						side +
						" is " +
						found[part][side] +
						", the earlier build's is " +
						EARLIER[part][side],
				);
			}
	});
});
