// Each review opens a real control. A deck press adds one visible card to the receiving hand.
import assert from "node:assert/strict";
import { test } from "../../shared/register-case.mjs";
import { openTablePreview } from "./table-preview.mjs";
import { sleep } from "../../shared/browser-session.mjs";
import { openTable } from "./table-page.mjs";

const reviews = {
	"last-card": {
		"must-take": "draw",
		"king-take": "draw",
		"no-deck": "play",
		shuffle: "draw",
		"last-deck": "draw",
		"round-finishing": "play",
	},
	ladder: {
		choose: "play",
		"no-deck": "play",
		shuffle: "draw",
		"last-deck": "draw",
		"round-finishing": "draw",
	},
	collect: {
		ready: "play",
		"must-take": "draw",
		shuffle: "play",
		"last-deck": "play",
		"round-finishing": "play",
	},
};

const waitForPaint = async (page, expression) => {
	for (let poll = 0; poll < 200; poll++) {
		if (await page.js(expression)) return;
		await sleep(30);
	}
	assert.fail("The table did not paint the expected result: " + expression);
};

test.describe("The deck games through the page scene", () => {
	let page;
	openTablePreview((preview) => {
		page = preview;
	});
	for (const [game, states] of Object.entries(reviews))
		for (const [state, action] of Object.entries(states)) {
			test(
				game + " opens " + state + " with a working " + action + " control",
				async () => {
					await openTable(
						page,
						"?" +
							(game === "last-card" ? "" : "game=" + game + "&") +
							"state=" +
							state,
						1440,
					);
					if (state === "shuffle") {
						assert.ok(await page.press("document.querySelector('#lamp')"));
						await waitForPaint(
							page,
							"document.querySelector('#cover [data-go=resume]').checkVisibility()",
						);
						assert.ok(
							await page.press(
								"document.querySelector('#cover [data-go=resume]')",
							),
						);
						await waitForPaint(
							page,
							"!document.querySelector('.shuffle-card')",
						);
					}
					if (state === "no-deck") {
						const visibleCounts =
							await page.js(`['.title .decks-left','.deck .deck-left'].map(selector=>
          document.querySelector(selector).checkVisibility())`);
						assert.deepEqual(visibleCounts, [false, false]);
					}
					if (action === "draw") {
						const seat = await page.js(
							"document.querySelector('.seat.is-turn').dataset.seat",
						);
						const hand = '.seat[data-seat="' + seat + '"] .hand li[data-card]';
						const cards =
							"Array.from(document.querySelectorAll(" +
							JSON.stringify(hand) +
							"))";
						const before = await page.js(cards + ".map(row=>row.dataset.card)");
						const button = "document.querySelector('#draw-card')";
						await waitForPaint(
							page,
							`(()=>{const b=${button}, r=b.getBoundingClientRect();
          return !b.hidden && !b.disabled && b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));})()`,
						);
						assert.ok(await page.press(button));
						await waitForPaint(
							page,
							`(()=>{const rows=${cards};
          const added=rows.filter(row=>!${JSON.stringify(before)}.includes(row.dataset.card));
          return rows.length===${before.length + 1} && added.length===1 && added[0].checkVisibility() &&
            added[0].getBoundingClientRect().width>0;})()`,
						);
					} else {
						const control =
							"document.querySelector('.seat.is-turn .hand .pick:enabled')";
						assert.ok(await page.press(control));
						await waitForPaint(
							page,
							`(()=>{const heading=document.querySelector('#question-heading');
          return heading?.checkVisibility() && heading.textContent.trim().length>0 && heading.getBoundingClientRect().height>0;})()`,
						);
					}
					assert.deepEqual(page.errors(), []);
				},
			);
		}
});
