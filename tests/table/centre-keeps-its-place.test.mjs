// node --test tests/table/centre-keeps-its-place.test.mjs
// The deck, the pile's place and the lantern each keep one fixed place for the whole game (an owner's frame of Last card after the first 'last-card': they
// stood in other places than before it). The pile's empty place and a pile with cards have the same box; nothing in the middle is laid out again
// when a card arrives, when the deck runs low or empties, or when the pile's rule label appears or changes (the label has its own place).
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { openPage } from "../../scripts/look/page.mjs";
import { openTable } from "./table-page.mjs";
import { pressNext, startGame } from "./live-table.mjs";

const WIDTHS = [
	{ width: 1440, height: 900 },
	{ width: 360, height: 740 },
];
const ROUNDING = 1;
const THROWS_TO_WATCH = 5;
const PRESSES_AT_MOST = 400;
const OBJECTS = [
	".heap",
	".heap .deck",
	".heap .pile",
	".heap .pile-stack",
	".heap .timer",
];
const BOXES = `(() => {
  const table = document.querySelector('#table').getBoundingClientRect();
  const heap = document.querySelector('.heap').getBoundingClientRect();
  return Object.fromEntries(${JSON.stringify(OBJECTS)}.map(selector => {
    const box = document.querySelector(selector).getBoundingClientRect();
    const origin = selector === '.heap' ? table : heap;
    return [selector,{x:box.left-origin.left,y:box.top-origin.top,width:box.width,height:box.height}];
  }));
})()`;

function assertSame(before, after, label) {
	assert.ok(
		after,
		label + ": the heap and all of its measured objects are back on the table",
	);
	for (const selector of OBJECTS)
		for (const side of ["x", "y", "width", "height"]) {
			assert.ok(
				Math.abs(before[selector][side] - after[selector][side]) <= ROUNDING,
				label +
					": " +
					selector +
					" " +
					side +
					" moved from " +
					before[selector][side] +
					" to " +
					after[selector][side],
			);
		}
}

let page;
describe("The middle of the table", () => {
	before(async () => {
		page = await openPage(process.env.FOREST_BROWSER_PORT);
	});
	after(async () => {
		await page?.close();
	});
	for (const { width, height } of WIDTHS) {
		it(
			"reserves the deck, lantern, pile and follow marker places with full and empty stacks at " +
				width,
			async () => {
				await openTable(page, "?state=must-take", width, height);
				const shown = await page.js(BOXES);
				assert.ok(
					shown && Object.values(shown).every((box) => box.width && box.height),
				);
				assert.equal(
					await page.js("document.querySelector('.pile-stack .sp-suit')"),
					null,
				);
				await page.js(
					"document.querySelector('.heap .top-card').replaceChildren()",
				);
				assert.equal(
					await page.js(
						"document.querySelector('.heap .top-card').childElementCount",
					),
					0,
				);
				assertSame(shown, await page.js(BOXES), "the pile empty");
				await page.js("document.querySelector('.heap .deck').hidden = true");
				assert.equal(
					await page.js(
						"getComputedStyle(document.querySelector('.heap .deck')).visibility",
					),
					"hidden",
				);
				assertSame(shown, await page.js(BOXES), "the deck gone");
				await page.js("document.querySelector('.heap .timer').hidden = true");
				assertSame(shown, await page.js(BOXES), "the lantern gone");
				await page.js(`(() => {
        document.querySelector('.heap .timer').hidden=false;
        document.querySelector('#table').dataset.questionFace='answer';
      })()`);
				assertSame(shown, await page.js(BOXES), "the lantern reads Stopped");
			},
		);
		it(
			"keeps the pile and follow marker in place through five throws in a real game at " +
				width,
			async () => {
				await startGame(page, {
					game: "last-card",
					seats: 2,
					width,
					height,
					seed: 11,
				});
				const first = await page.js(BOXES);
				assert.ok(
					first && Object.values(first).every((box) => box.width && box.height),
				);
				let throws = 0;
				let question = false;
				for (
					let presses = 0;
					presses < PRESSES_AT_MOST && throws < THROWS_TO_WATCH;
					presses++
				) {
					if (!(await pressNext(page, { settled: true }))) break;
					await page.js(`(async () => {
          for (let frame=0;frame<120 && document.activeElement===document.body;frame++) {
            await new Promise(resolve=>requestAnimationFrame(resolve));
          }
        })()`);
					if (
						await page.js("document.querySelector('#question-window').open")
					) {
						question = true;
						assert.equal(
							await page.js(
								"document.querySelectorAll('#question-window .pile').length",
							),
							0,
							"the question leaves the pile on the table",
						);
						assertSame(first, await page.js(BOXES), "during a question");
						continue;
					}
					if (
						await page.js(
							"document.querySelector('#main').dataset.screen==='end'",
						)
					)
						break;
					if (question) {
						throws++;
						question = false;
						assertSame(first, await page.js(BOXES), "after throw " + throws);
					}
				}
				assert.equal(
					throws,
					THROWS_TO_WATCH,
					"throws followed through a question and back to the table",
				);
			},
		);
	}
});
