// Usage:
import { readPageRegistry } from "../../../../src/shared/build/read-page-registry.mjs";
import { startPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { resolveSourceUrl } from "../../../../scripts/shared/testing/roots.mjs";
import assert from "node:assert/strict";
import { test } from "../../shared/register-case.mjs";
import { gunzipSync } from "node:zlib";
import { readFileSync, writeFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { openTablePreview } from "./table-preview.mjs";
import { forestBuildIndex, forestIndex, forestOrigin } from "./table-page.mjs";
import { podiumMoves } from "./podium-moves.mjs";
import { pressNext } from "./live-table.mjs";
import { sleep, viewsOf } from "../../shared/browser-session.mjs";
import { buildLadderReviewPosition as ladderReview } from "../../../../src/cloudforest/build/review-states/ladder-review.mjs";
import { findCheckpointKey } from "../../../../src/cloudforest/engine/checkpoint-keys.mjs";
import { buildFlashReviewPosition as flashReview } from "../../../../src/cloudforest/build/review-states/flash-review.mjs";
import {
	forest,
	ruleBook,
} from "../../../../src/cloudforest/build/content/page-data.mjs";
import { measureQuestionWindow } from "./measure-question-window.mjs";

startPageInputs();

const app = new URL("../../../../src/cloudforest/", import.meta.url);

const states = readPageRegistry(
	resolveSourceUrl(new URL("page-registry.mjs", app)),
).states;
// the pause window holds Play on, so the table's own tools stand hidden behind its cover
const PLAY_ON = "#cover [data-go=resume]";
const longestChoices =
	Math.max(...forest.cards.map((card) => card.right.length)) +
	ruleBook.shared.wrongChoiceCount;
const questionAddresses = {
	"?state=picked": ["confirm", longestChoices],
	"?state=right": ["next", 0, "right"],
	"?state=wrong": ["next", 0, "wrong"],
	"?state=late": ["next", 0, "late"],
	"?state=shown&answers=aloud": ["mark"],
	"?state=played&face=clue": ["confirm", longestChoices],
	"?state=played&face=long": ["confirm", longestChoices],
	"?state=wrong&face=explanation": ["next", 0, "wrong"],
	"?game=ladder&state=question": ["confirm", longestChoices],
	"?game=ladder&state=shown&answers=aloud": ["mark"],
	"?game=collect&state=question": ["confirm", longestChoices],
	"?game=collect&state=right": ["next", 0, "right"],
	"?game=flash&state=question": ["show"],
	"?game=flash&state=shown": ["mark"],
};
let page;

const open = async (
	query,
	width,
	height = width === 360 ? 740 : 900,
	wait = 300,
) => {
	assert.ok(
		await page.load(forestIndex.href + query, {
			width,
			height,
			wait,
			origin: forestOrigin,
		}),
	);
	for (
		let i = 0;
		i < 100 &&
		(await page.js(
			"document.documentElement.hasAttribute('data-opening-table')",
		));
		i++
	)
		await sleep(30);
	assert.equal(
		await page.js(
			"document.documentElement.hasAttribute('data-opening-table')",
		),
		false,
		query,
	);
	if (new URLSearchParams(query).has("step")) {
		for (
			let i = 0;
			i < 100 &&
			!(await page.js("document.querySelector('#set').checkVisibility()"));
			i++
		)
			await sleep(30);
		assert.ok(
			await page.js("document.querySelector('#set').checkVisibility()"),
			query,
		);
	}
	assert.deepEqual(page.errors(), [], query);
	assert.ok(
		await page.js(
			"!document.querySelector('.page-notice[data-kind=error]:popover-open')",
		),
		query + " loader failed",
	);
};
const enter = async (selector, index = 0, successor) => {
	// A control is closed while a move runs (the deal included); wait for it to open before pressing it.
	const open = `[...document.querySelectorAll(${JSON.stringify(selector)})].filter(e=>e.checkVisibility({visibilityProperty:true}) && !e.disabled && e.getAttribute('aria-disabled')!=='true' && !e.closest('[inert]'))[${index}]!==undefined`;
	for (let i = 0; i < 100 && !(await page.js(open)); i++) {
		if (
			await page.js(
				"document.querySelector('#table')?.hasAttribute('data-opening-deal')",
			)
		)
			await page.settle();
		else await sleep(30);
	}
	const label = await page.js(`(() => {
    const control=[...document.querySelectorAll(${JSON.stringify(selector)})].filter(e=>e.checkVisibility({visibilityProperty:true}) && !e.disabled && e.getAttribute('aria-disabled')!=='true' && !e.closest('[inert]'))[${index}];
    if (!control) return null;
    control.focus(); return document.activeElement===control && (control.outerHTML.slice(0,180));
  })()`);
	assert.ok(label, selector + " [" + index + "]");
	await page.key("Enter");
	// Finish the painted response before reading focus, including a card's flight and the window that follows it.
	await page.settle();
	await page.settle();
	if (successor) {
		for (let i = 0; i < 60 && !(await page.js(successor)); i++) await sleep(30);
		assert.ok(
			await page.js(successor),
			"Successor did not open after " + label,
		);
	}
	assert.deepEqual(page.errors(), [], label);
	assert.ok(
		await page.js(
			"!document.querySelector('.page-notice[data-kind=error]:popover-open')",
		),
		"Loader failed after " + label,
	);
	await page.js(`(async () => {
    const deadline=performance.now()+5000;
    while (performance.now()<deadline) {
      if (document.activeElement.closest('#table,#question-window,#end')) return true;
      await new Promise(resolve=>requestAnimationFrame(resolve));
    }
    return false;
  })()`);
	await page.settle();
	const focus = await page.js(`(() => {
    const e=document.activeElement,r=e.getBoundingClientRect();
    return {address:location.search,element:e.outerHTML.slice(0,180),table:!!e.closest('#table,#question-window,#end'),
      bounds:r.toJSON(),visible:e.checkVisibility({visibilityProperty:true})&&!e.closest('[inert]') && r.width>0 && r.height>0 &&
      r.top>=-1 && r.bottom<=innerHeight+1 && r.left>=-1 && r.right<=innerWidth+1};
  })()`);
	assert.ok(
		focus?.table,
		"Focus left the game after " + label + " " + JSON.stringify(focus),
	);
	assert.ok(
		focus?.visible,
		"Focus outside view after " + label + " " + JSON.stringify(focus),
	);
};

const enterPodiumMove = async (selector) => {
	const turn = "document.querySelector('.seat.is-turn')?.dataset.seat";
	const before = await page.js(turn);
	await enter(selector);
	if (
		!before ||
		(await page.js(turn)) === before ||
		(await page.js(
			"document.querySelector('#main').dataset.screen!=='play' || !document.querySelector('#question-window').hidden",
		))
	)
		return;
	const focused = await page.js(`(() => {
    const visible=element=>element.checkVisibility({visibilityProperty:true}) && !element.closest('[inert]');
    const first=selectors=>[...document.querySelectorAll(selectors)].find(visible);
    const target=first('#table .pick:enabled') ?? first('#draw-card:enabled');
    return Boolean(target && target===document.activeElement);
  })()`);
	assert.ok(
		focused,
		"the first playable control has focus after the seat changes",
	);
};

const startFromSetup = async (game, width, { aloud = false } = {}) => {
	await open("?step=3&game=" + game + "&seats=2", width);
	await page.js("crypto.getRandomValues = values => values.fill(11)");
	if (aloud) {
		assert.ok(
			await page.press(
				"document.querySelector('#set label:has(input[name=answers][value=aloud])')",
			),
		);
		assert.equal(
			await page.js(
				"document.querySelector('#set input[name=answers]:checked').value",
			),
			"aloud",
		);
	}
	await enter(
		"#start",
		0,
		`document.querySelector('#table').dataset.engine===${JSON.stringify(game)} && !document.querySelector('#set').open`,
	);
	assert.equal(
		await page.js("document.activeElement.id"),
		"h1",
		"Start focuses the table heading",
	);
};

const interruptPlay = async () => {
	const cover = () => page.js("document.querySelector('#table').dataset.cover");
	const focusIs = async (selector, press) =>
		assert.ok(
			await page.js(
				`document.activeElement.matches(${JSON.stringify(selector)})`,
			),
			press + " focuses " + selector,
		);
	await enter("#pause");
	assert.equal(await cover(), "paused");
	await focusIs("#cover-heading", "Pause");
	await enter(PLAY_ON);
	assert.equal(await cover(), "");
	await focusIs("#pause", "Play on");
	// Rules is a link to the game's own page: it leaves the table, so its pressing is proved with the rules pages, not here.
	await enter("#over", 0, "document.querySelector('#leave')?.open");
	await focusIs("#leave [data-go=resume]", "#over");
	await enter("#leave [data-go=resume]");
	assert.equal(await cover(), "");
	await focusIs("#over", "Play on");
};

test.describe("The built Forest table in a browser", () => {
	openTablePreview((preview) => {
		page = preview;
	});
	for (const width of [320, 360, 768, 1440]) {
		test(
			"D1 End game confirms before ending and focuses Choose a game at " +
				width,
			async () => {
				await open("?state=choose", width);
				const before = await page.js("location.href");
				assert.ok(await page.press("document.querySelector('#over')"));
				await page.settle();
				if (
					process.env.FOREST_CONFIRMATION_FRAMES &&
					[360, 1440].includes(width)
				) {
					writeFileSync(
						process.env.FOREST_CONFIRMATION_FRAMES + "-" + width + ".png",
						await page.frame(),
					);
				}
				assert.equal(
					await page.js(
						"Boolean(document.querySelector('#leave[open]')?.checkVisibility())",
					),
					true,
				);
				assert.equal(await page.js("location.href"), before);
				assert.equal(
					await page.js(
						"document.activeElement.matches('#leave [data-go=resume]')",
					),
					true,
				);
				const actions =
					await page.js(`[...document.querySelectorAll('#leave .dialog-sheet-actions > *')].map(action=>{
        const {left,right,top,bottom}=action.getBoundingClientRect();
        return {text:action.textContent.trim(),visible:action.checkVisibility() &&
          left>=0 && right<=innerWidth && top>=0 && bottom<=innerHeight &&
          action.contains(document.elementFromPoint((left+right)/2,(top+bottom)/2))};
      })`);
				assert.deepEqual(
					actions,
					["Keep playing", "Restart game", "Leave"].map((text) => ({
						text,
						visible: true,
					})),
				);
				assert.ok(
					await page.js(
						"document.querySelector('#leave-owl').textContent.trim().length>0",
					),
				);
				if (width >= 360)
					assert.equal(
						await page.js(
							"new Set([...document.querySelectorAll('#leave .dialog-sheet-actions > *')].map(control=>control.getBoundingClientRect().top)).size",
						),
						1,
					);
				assert.notEqual(
					await page.js(
						"getComputedStyle(document.querySelector('#leave')).boxShadow",
					),
					"none",
				);
				await page.key("Escape");
				await page.settle();
				assert.equal(
					await page.js("document.querySelector('#table').dataset.cover"),
					"",
				);
				assert.equal(await page.js("document.activeElement.id"), "over");
				assert.ok(await page.press("document.querySelector('.fam-forest')"));
				await page.settle();
				assert.equal(
					await page.js("document.querySelector('#table').dataset.cover"),
					"abandon",
				);
				assert.equal(await page.js("location.href"), before);
				assert.ok(
					await page.press("document.querySelector('#leave .leave-button')"),
				);
				for (
					let attempt = 0;
					attempt < 100 &&
					(await page.js("document.activeElement.id")) !== "setup-heading";
					attempt++
				)
					await sleep(30);
				assert.equal(
					await page.js("document.activeElement.id"),
					"setup-heading",
				);
				assert.equal(
					await page.js("document.querySelector('main').dataset.screen"),
					"setup",
				);
				assert.deepEqual(page.errors(), []);
			},
		);
	}

	for (const width of [360, 1440]) {
		for (const way of ["bar", "back", "back-reloaded", "ended", "podium"]) {
			test("Exit ways: " + way + " at " + width, async () => {
				const tableAddress = forestIndex.href;
				const previous = new URL("rules-ladder.html", tableAddress).href;
				assert.ok(
					await page.load(previous, {
						width,
						height: width === 360 ? 740 : 900,
						wait: 500,
						origin: forestOrigin,
					}),
				);
				await page.js("localStorage.clear()");
				await page.send("Page.navigate", { url: tableAddress });
				const waitFor = async (expression) => {
					for (let i = 0; i < 160 && !(await page.js(expression)); i++)
						await sleep(50);
					assert.ok(await page.js(expression), expression);
				};
				const press = async (selector) => {
					await waitFor(
						`Boolean(document.querySelector(${JSON.stringify(selector)})?.checkVisibility())`,
					);
					assert.ok(
						await page.press(
							"document.querySelector(" + JSON.stringify(selector) + ")",
						),
						selector,
					);
				};
				await waitFor(
					`location.href===${JSON.stringify(tableAddress)} && document.readyState==='complete' && !document.documentElement.hasAttribute('data-opening-table')`,
				);
				const setupPress = async (selector, successor) => {
					await page.settle();
					const control =
						"document.querySelector(" + JSON.stringify(selector) + ")";
					await waitFor(
						"Boolean(" +
							control +
							"?.checkVisibility() && !" +
							control +
							".disabled)",
					);
					assert.ok(
						await page.js(
							`(() => {const button=${control};button.focus();return document.activeElement===button;})()`,
						),
						selector,
					);
					await page.key("Enter");
					await waitFor(successor);
				};
				await setupPress(
					".game-open[data-game=ladder]",
					"document.querySelector('#set[open]')?.dataset.page==='1'",
				);
				await page.settle();
				await press(
					'#set label:has(input[name=seats][value="' +
						(way === "podium" ? "1" : "2") +
						'"])',
				);
				await setupPress(
					'#set[data-page="1"] .set-next',
					"document.querySelector('#set').dataset.page==='2'",
				);
				if (way === "podium") {
					await press("#set label:has(input[name=answers][value=aloud])");
					await press('#set label:has(input[name=length][value="5"])');
				}
				await page.js("crypto.getRandomValues = values => values.fill(11)");
				await setupPress(
					"#start",
					"document.querySelector('main').dataset.screen==='play'",
				);
				await waitFor(
					"Boolean(document.querySelector('main[data-screen=play] #table:not([data-opening-deal],[data-moving])'))",
				);
				const position = () =>
					page.js(`(() => {
          const saved=JSON.parse(localStorage.getItem(localStorage.getItem('cloudforest.current-table-key')));
          return {id:saved.tableId,zones:saved.zones,turn:saved.turnSeat,completed:saved.completedTurns,phase:saved.phase};
        })()`);
				if (way === "podium") {
					for (
						let presses = 0;
						presses < 100 &&
						!(await page.js(
							"document.querySelector('main').dataset.screen==='end'",
						));
						presses++
					)
						assert.ok(
							await pressNext(page, { settled: true }),
							"the Ladder offers the next play",
						);
					await waitFor(
						"document.querySelector('main').dataset.screen==='end'",
					);
					await page.js("history.back()");
					await waitFor("location.href===" + JSON.stringify(previous));
					assert.equal(
						await page.js("Boolean(document.querySelector('#leave[open]'))"),
						false,
					);
					assert.deepEqual(page.errors(), []);
					return;
				}
				const first = await position();
				const opened = "Boolean(document.querySelector('#leave[open]'))";
				const resumed =
					"document.querySelector('#table')?.dataset.cover==='' && !document.querySelector('#leave').open";
				const confirm = async (origin) => {
					if (origin === "back") await page.js("history.back()");
					else await press(origin === "bar" ? ".fam-forest" : "#over");
					try {
						await waitFor(opened);
					} catch (error) {
						if (process.env.FOREST_CONFIRMATION_FRAMES)
							writeFileSync(
								process.env.FOREST_CONFIRMATION_FRAMES +
									"-" +
									way +
									"-" +
									origin +
									"-missing-" +
									width +
									".png",
								await page.frame(),
							);
						throw error;
					}
					await page.settle();
					assert.equal(await page.js("location.href"), tableAddress);
					assert.equal(
						await page.js(
							'document.activeElement.matches("#leave [data-go=resume]")',
						),
						true,
					);
					assert.deepEqual(await position(), first);
					const window = await page.js(`(() => {
            const dialog=document.querySelector('#leave');
            const controls=[...dialog.querySelectorAll('.dialog-sheet-actions > *')];
            return {heading:dialog.querySelector('#leave-heading').textContent.trim(),owl:dialog.querySelector('#leave-owl').textContent,
              shadow:getComputedStyle(dialog).boxShadow,actions:controls.map(control=>{
                const r=control.getBoundingClientRect();
                return {text:control.textContent.trim(),reachable:r.left>=0 && r.top>=0 && r.right<=innerWidth &&
                  r.bottom<=innerHeight && control.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
              })};
          })()`);
					assert.equal(window.heading, "End the game?");
					assert.deepEqual(
						window.actions,
						["Keep playing", "Restart game", "Leave"].map((text) => ({
							text,
							reachable: true,
						})),
					);
					if (process.env.FOREST_CONFIRMATION_FRAMES)
						writeFileSync(
							process.env.FOREST_CONFIRMATION_FRAMES +
								"-" +
								way +
								"-" +
								origin +
								"-" +
								width +
								".png",
							await page.frame(),
						);
					return window;
				};
				const before = await confirm("table");
				await press("#leave [data-go=resume]");
				await waitFor(resumed);
				assert.equal(await page.js("document.activeElement.id"), "over");
				if (way === "back-reloaded") {
					await page.send("Page.reload");
					await waitFor(
						"document.querySelector('main[data-screen=play] #table')?.dataset.cover==='paused'",
					);
					await press("#cover [data-go=resume]");
					await waitFor(resumed);
					assert.deepEqual(await position(), first);
				}
				const exitWay = way.startsWith("back") ? "back" : way;
				if (way !== "ended") {
					assert.deepEqual(await confirm(exitWay), before);
					await press("#leave [data-go=resume]");
					await waitFor(resumed);
					assert.equal(await page.js("document.activeElement.id"), "over");
					assert.deepEqual(await position(), first);
					assert.deepEqual(await confirm(exitWay), before);
					await page.key("Escape");
					await waitFor(resumed);
					assert.deepEqual(await position(), first);
					assert.deepEqual(await confirm(exitWay), before);
				} else await confirm("table");
				await press("#leave .leave-button");
				if (exitWay === "back")
					await waitFor("location.href===" + JSON.stringify(previous));
				else {
					await waitFor(
						"document.querySelector('main')?.dataset.screen==='setup'",
					);
					assert.equal(
						await page.js(
							"localStorage.getItem('cloudforest.current-table-key')",
						),
						null,
					);
					if (way === "ended") {
						await page.js("history.back()");
						await waitFor("location.href===" + JSON.stringify(previous));
					}
				}
				assert.equal(await page.js(opened), false);
				assert.deepEqual(page.errors(), []);
			});
		}
	}

	for (const width of [360, 1440]) {
		test(
			"D1 a live Ladder can cancel, restart the same game, Leave, and end straight from Pause at " +
				width,
			async () => {
				await open("", width);
				const startLadder = async () => {
					for (const selector of [
						".game-open[data-game=ladder]",
						'#set label:has(input[name=seats][value="2"])',
						'#set[data-page="1"] .set-next',
						"#start",
					]) {
						const control =
							"document.querySelector(" + JSON.stringify(selector) + ")";
						for (
							let i = 0;
							i < 100 &&
							!(await page.js(
								`Boolean(${control}?.checkVisibility() && !${control}.disabled)`,
							));
							i++
						)
							await sleep(30);
						assert.ok(await page.press(control), selector);
					}
				};
				await startLadder();
				const playing =
					"document.querySelector('main[data-screen=play] #table:not([data-opening-deal],[data-moving])')?.dataset.engine==='ladder'";
				for (let i = 0; i < 160 && !(await page.js(playing)); i++)
					await sleep(30);
				assert.ok(await page.js(playing));
				const saved = () =>
					page.js(
						"JSON.parse(localStorage.getItem(localStorage.getItem('cloudforest.current-table-key')))",
					);
				const first = await saved();
				assert.equal(first.game, "ladder");
				await enter("#over", 0, "document.querySelector('#leave')?.open");
				assert.equal(
					await page.js(
						"document.querySelector('#leave-heading').textContent.trim()",
					),
					"End the game?",
				);
				assert.equal(
					await page.js(
						"getComputedStyle(document.querySelector('#leave .leave-button')).getPropertyValue('--button-face').trim()",
					),
					await page.js(
						"getComputedStyle(document.querySelector('#leave')).getPropertyValue('--verdict-wrong').trim()",
					),
				);
				await enter("#leave [data-go=resume]");
				assert.equal(await page.js("document.activeElement.id"), "over");
				assert.equal((await saved()).tableId, first.tableId);
				await enter("#over", 0, "document.querySelector('#leave')?.open");
				await enter(
					"#leave [data-go=replay]",
					0,
					"!document.querySelector('#leave').open",
				);
				for (let i = 0; i < 400 && !(await page.js(playing)); i++)
					await sleep(30);
				assert.ok(
					await page.js(playing),
					"the restarted game finished dealing",
				);
				const restarted = await saved();
				assert.notEqual(restarted.tableId, first.tableId);
				assert.equal(restarted.game, first.game);
				assert.deepEqual(restarted.seats, first.seats);
				assert.deepEqual(restarted.areas, first.areas);
				assert.deepEqual(restarted.rules.game, first.rules.game);
				assert.equal(restarted.answerMs, first.answerMs);
				assert.equal(restarted.way, first.way);
				assert.deepEqual(restarted.playerNames, first.playerNames);
				await enter("#over", 0, "document.querySelector('#leave')?.open");
				assert.ok(
					await page.press("document.querySelector('#leave .leave-button')"),
				);
				for (
					let i = 0;
					i < 100 &&
					!(await page.js(
						"document.querySelector('main').dataset.screen==='setup'",
					));
					i++
				)
					await sleep(30);
				assert.equal(
					await page.js(
						"localStorage.getItem('cloudforest.current-table-key')",
					),
					null,
				);
				assert.equal(
					await page.js("document.querySelector('main').dataset.screen"),
					"setup",
				);
				await startLadder();
				for (let i = 0; i < 400 && !(await page.js(playing)); i++)
					await sleep(30);
				await enter(
					"#pause",
					0,
					"document.querySelector('#cover').checkVisibility()",
				);
				assert.ok(
					await page.press(
						"document.querySelector('#cover [data-paused-tool=end]')",
					),
				);
				for (
					let i = 0;
					i < 100 &&
					!(await page.js(
						"document.querySelector('main').dataset.screen==='setup'",
					));
					i++
				)
					await sleep(30);
				assert.equal(
					await page.js(
						"localStorage.getItem('cloudforest.current-table-key')",
					),
					null,
				);
				assert.equal(
					await page.js("document.querySelector('main').dataset.screen"),
					"setup",
				);
				assert.deepEqual(page.errors(), []);
			},
		);
	}

	for (const [, width, height] of viewsOf("360,768,1280,1440,1280x720")) {
		for (const [query, expected] of Object.entries(questionAddresses))
			test(
				"keeps the question window and its actions whole at " +
					width +
					"×" +
					height +
					" " +
					query,
				async () => {
					await open(query, width, height);
					const problems = await page.js(
						`(${measureQuestionWindow})(${JSON.stringify(expected)})`,
					);
					assert.deepEqual(problems, []);
				},
			);
	}
	for (const width of [360, 1440]) {
		test(
			"returns Next turn after a right Collect answer to the deck its refill owes at " +
				width,
			async () => {
				await open("?game=collect&state=right", width);
				await enter("#question-window [data-game-go=next]");
				assert.ok(
					await page.js("document.activeElement.matches('#draw-card:enabled')"),
				);
			},
		);
		test(
			"returns Next turn after a wrong Collect answer to the hand of the next seat at " +
				width,
			async () => {
				await open("?game=collect&state=wrong", width);
				await enter("#question-window [data-game-go=next]");
				assert.ok(
					await page.js(
						"document.activeElement.matches('.seat[aria-current=true] .hand .pick')",
					),
				);
			},
		);
		test(
			"shows the focused Last card verdict after Choose at " + width,
			async () => {
				await open("?state=picked", width);
				await enter("#question-window .confirm");
				assert.ok(
					await page.js("document.activeElement.id==='question-heading'"),
				);
			},
		);
		for (const game of ["last-card", "collect", "ladder", "flash"]) {
			test(
				game +
					" keeps visible focus after every enabled play control at " +
					width,
				async () => {
					const selector =
						"#table :is(.game-panel,.name-suit,.hand,.deck .stack) button,#question-window .question-panel button";
					const queries = states
						.map((row) => row.state)
						.filter((query) => {
							const p = new URLSearchParams(query);
							return (
								(p.get("game") ?? "last-card") === game &&
								p.has("state") &&
								!p.has("step") &&
								!p.has("screen")
							);
						});
					let presses = 0;
					for (const query of queries) {
						await open(query, width, undefined, 0);
						await page.settle();
						const controls = await page.js(
							`[...document.querySelectorAll(${JSON.stringify(selector)})].filter(e=>e.checkVisibility({visibilityProperty:true}) && !e.disabled && e.getAttribute('aria-disabled')!=='true' && !e.closest('[inert]')).map(e=>e.id)`,
						);
						const count = controls.length;
						if (new URLSearchParams(query).get("state") === "must-take")
							assert.ok(controls.includes("draw-card"), query);
						if (!count) {
							const covering = await page.js(
								"Boolean(document.querySelector('#table').dataset.cover)",
							);
							assert.ok(covering, query + " has no playable control");
							if (covering)
								assert.ok(
									await page.js(
										"document.querySelector('#pause').checkVisibility()",
									),
									query + " has no resume",
								);
						}
						for (let i = 0; i < count; i++) {
							if (i) {
								await open(query, width, undefined, 0);
								await page.settle();
							}
							await enter(selector, i);
							if (
								await page.js(
									"document.activeElement.matches('.hand li.picked .pick')",
								)
							)
								await enter(".hand li.picked .pick");
							presses++;
						}
					}
					assert.ok(presses > 0, game);
				},
			);
		}
	}
	for (const [game, query, width] of [
		["last-card", "?state=choose&seats=2", 360],
		["collect", "?game=collect&state=ready&seats=2", 1440],
	])
		test(
			game + " plays to its podium with visible focus after every press",
			async () => {
				await startFromSetup(game, width);
				await interruptPlay();
				const sequence = podiumMoves(game, query);
				await open(query, width);
				for (const action of sequence) {
					const shown = await page.js(`(() => {
        const action=${JSON.stringify(action)};
        const controls=[...document.querySelectorAll('#table button,#question-window button')];
        const control=controls.find(button=>{
          const move=button.dataset.suit ? {type:'nameSuit',suit:button.dataset.suit} : button.id==='draw-card' ? {type:'draw'} :
            JSON.parse(button.dataset.move || button.dataset.intent || '{}');
          return button.checkVisibility({visibilityProperty:true}) && !button.disabled && !button.closest('[inert]') &&
            Object.entries(move).every(([key,value])=>action[key]===value) && move.type===action.type;
        });
        document.querySelector('[data-podium-move]')?.removeAttribute('data-podium-move');
        if (control) control.setAttribute('data-podium-move','');
        return Boolean(control);
      })()`);
					assert.ok(shown, game + " offers " + JSON.stringify(action));
					await enterPodiumMove("[data-podium-move]");
				}
				assert.equal(
					await page.js("document.querySelector('#main').dataset.screen"),
					"end",
				);
				assert.equal(await page.js("document.activeElement.id"), "end-heading");
			},
		);

	for (const game of ["ladder", "flash"])
		test(
			game + " plays to its podium with visible focus after every press",
			async () => {
				const width = game === "flash" ? 360 : 1440;
				await startFromSetup(game, width, { aloud: game === "ladder" });
				await interruptPlay();
				for (let presses = 0; presses < 1000; presses++) {
					if (
						await page.js(
							"document.querySelector('#main').dataset.screen==='end'",
						)
					) {
						assert.ok(presses > 0);
						assert.ok(
							await page.js("document.activeElement.matches('#end-heading')"),
						);
						return;
					}
					const next = await page.js(`(() => {
        const table=document.querySelector('#table');
        const available=[...document.querySelectorAll('#table button,#question-window .question-panel button')].filter(b=>b.checkVisibility({visibilityProperty:true}) &&
          !b.disabled && b.getAttribute('aria-disabled')!=='true' && !b.closest('[inert]'));
        const move=b=>JSON.parse(b.dataset.intent||b.dataset.move||'{}');
        const ordered=['next','confirm','show','ask','choose','pay','remove'];
        let control=ordered.map(type=>available.find(b=>move(b).type===type)).find(Boolean);
        control??=available.find(b=>b.matches('#draw-card,[data-game-go=next],.suits button,.hand .pick:has([data-playable]),[data-verdict-pick=right]'));
        control??=available.find(b=>move(b).type==='pick' && move(b).choice==='answer' && b.getAttribute('aria-checked')!=='true');
        control??=available.find(b=>move(b).type==='pick' && b.getAttribute('aria-checked')!=='true');
        control??=available.find(b=>move(b).type==='mark' && move(b).outcome==='right');
        document.querySelector('[data-test-press]')?.removeAttribute('data-test-press');
        if(control) control.setAttribute('data-test-press','');
        return {found:!!control,state:table.dataset.state,phase:table.dataset.gameState,
          cover:table.dataset.cover,focus:document.activeElement.outerHTML.slice(0,180)};
      })()`);
					assert.ok(
						next?.found,
						game + " has no next press " + JSON.stringify(next),
					);
					await enterPodiumMove("[data-test-press]");
				}
				assert.fail(game + " did not reach its podium");
			},
		);
	test("scrolls the longest explanation under a stationary Continue action", async () => {
		await open("?state=wrong&face=explanation", 360, 460);
		const scroll = await page.js(`(() => {
      const body=document.querySelector('#question-window .question-body');
      const button=document.querySelector('#question-window [data-game-go=next]');
      const before=button.getBoundingClientRect();
      const top=scrollY;
      const explanation=document.querySelector('#question-window .why');
      const readingTop=explanation.getBoundingClientRect().top;
      body.scrollTop=body.scrollHeight;
      const after=button.getBoundingClientRect();
      return {scrolled:body.scrollTop>0 && Math.abs(readingTop-explanation.getBoundingClientRect().top-body.scrollTop)<=1,
        stayed:Math.abs(before.top-after.top)<=1 && scrollY===top,
        hit:button.contains(document.elementFromPoint(after.x+after.width/2,after.y+after.height/2))};
    })()`);
		assert.deepEqual(scroll, { scrolled: true, stayed: true, hit: true });
		const readVerdict = () =>
			page.js(`({
      scroll:document.querySelector('#question-window .question-body').scrollTop,
      explanation:document.querySelector('#question-window .why').textContent,
      verdict:document.querySelector('#question-window .verdict-wrong').textContent,
      focus:document.activeElement.dataset.gameGo
    })`);
		await page.js(
			"document.querySelector('#question-window [data-game-go=next]').focus({preventScroll:true})",
		);
		const verdict = await readVerdict();
		assert.ok(verdict.scroll > 0 && verdict.focus === "next");
		await enter("#over");
		await enter(
			"#leave [data-go=resume]",
			0,
			"document.querySelector('#question-window').open",
		);
		assert.deepEqual(await readVerdict(), verdict);
	});
	test("restores the held question, its choice and focus after Pause and End game", async () => {
		await open("?state=played", 360);
		await enter("#question-window .choice-item button");
		for (const opener of ["#pause", "#over"]) {
			await enter(opener);
			assert.equal(
				await page.js("document.querySelector('#question-window').hidden"),
				true,
			);
			const readings = () =>
				page.js(
					`['#cover .game-elapsed','#question-window .timer-figure .timer-chosen'].map(selector=>document.querySelector(selector).textContent)`,
				);
			const held = await readings();
			assert.ok(held.every(Boolean));
			await sleep(1_100);
			assert.deepEqual(await readings(), held);
			await enter(
				opener === "#pause" ? PLAY_ON : "#leave [data-go=resume]",
				0,
				"document.querySelector('#question-window').open",
			);
			assert.equal(
				await page.js("document.activeElement.getAttribute('aria-labelledby')"),
				"board-choice-0",
			);
			assert.equal(
				await page.js("document.activeElement.getAttribute('aria-checked')"),
				"true",
			);
		}
	});
	test("moves focus to the heading at each spoken and Flash answer transition", async () => {
		for (const game of ["last-card", "collect", "flash"]) {
			if (game === "collect") {
				await startFromSetup(game, 360, { aloud: true });
				// a card pressed while the opening deal is still laid is not played
				for (
					let wait = 0;
					wait < 100 &&
					(await page.js(
						"document.querySelector('#table').hasAttribute('data-opening-deal')",
					));
					wait++
				)
					await page.settle();
				await enter(
					"#table .seat.is-turn .hand .pick:enabled",
					0,
					"document.querySelector('#question-window').open",
				);
				assert.equal(
					await page.js("document.activeElement.id"),
					"question-heading",
					"after playing a card",
				);
			} else {
				await open(
					game === "last-card"
						? "?state=played&answers=aloud"
						: "?game=flash&state=question&seats=1",
					360,
				);
			}
			await page.js(
				"window.originalQuestion=document.querySelector('#question-window')",
			);
			for (const control of [".show-ans", "[data-verdict-pick=right]"]) {
				await enter("#question-window " + control);
				assert.ok(
					await page.js(
						"window.originalQuestion===document.querySelector('#question-window')",
					),
					game,
				);
				assert.equal(
					await page.js("document.activeElement.id"),
					"question-heading",
					game + " after " + control,
				);
			}
		}
	});

	test("shows no control that changes the time of an answer at its first warning, before and after a pause", async () => {
		const timeControls =
			"[...document.querySelectorAll('#question-window .timer-bar button, #question-window [data-extend]')].length";
		await open("?state=signal30", 360);
		assert.equal(
			await page.js(
				"document.querySelector('#question-window').dataset.signal",
			),
			"30",
		);
		assert.equal(await page.js(timeControls), 0);
		await enter(
			"#pause",
			0,
			"document.querySelector('#question-window').hidden",
		);
		await enter(
			PLAY_ON,
			0,
			"!document.querySelector('#question-window').hidden",
		);
		assert.equal(await page.js(timeControls), 0);
	});

	for (const width of [360, 1280])
		test("leaves 12 px between stacked choices at " + width, async () => {
			await open("?state=played", width);
			const token = "--space-3";
			const gap = await page.js(`(() => {
      const choices=document.querySelector('#question-window .choices');
      const sample=document.createElement('div');
      sample.style.blockSize='var(${token})';
      choices.after(sample);
      const tokenGap=getComputedStyle(sample).blockSize;
      sample.remove();
      return {gap:getComputedStyle(choices).rowGap,tokenGap};
    })()`);
			assert.ok(parseFloat(gap.gap) > 0);
			assert.equal(gap.gap, gap.tokenGap);
		});
	const actingSeats = {
		// The seat whose question is open keeps the active plate until the answer window closes.
		"last-card": {
			choose: "turn",
			reverse: "turn",
			played: "turn",
			picked: "turn",
			shown: "turn",
			right: "turn",
			wrong: "turn",
			late: "turn",
			paused: null,
		},
		ladder: {
			choose: true,
			question: true,
			shown: true,
			up: true,
			down: true,
			stay: true,
			late: true,
		},
		collect: {
			ready: "turn",
			question: "turn",
			shown: "turn",
			right: "turn",
			"must-take": "turn",
			wrong: "turn",
			late: "turn",
		},
		flash: {
			pick: true,
			question: true,
			shown: true,
			"marked&seats=1": true,
			late: true,
			paused: null,
		},
	};

	const assertActingSeat = async (expected, query) => {
		const rendered = await page.js(`(() => {
      const table=document.querySelector('#table');
      const swatch=document.createElement('i');
      swatch.style.color='var(--gold)';
      table.append(swatch);
      const gold=getComputedStyle(swatch).color;
      swatch.remove();
      const seats=[...table.querySelectorAll('.seat')].flatMap(row=>{
        const portraits=[...row.querySelectorAll('.portrait')].filter(portrait=>portrait.checkVisibility({visibilityProperty:true}));
        if (!portraits.length) return [];
        const plate=getComputedStyle(row.querySelector('.plate'));
        return [{id:row.dataset.seat,current:row.hasAttribute('aria-current'),
          outlined:plate.outlineStyle==='solid' && plate.outlineColor===gold && parseFloat(plate.outlineWidth)>0,
          opacity:Number(getComputedStyle(row.querySelector('.portraits')).opacity),
          portraits:portraits.map(portrait=>getComputedStyle(portrait).outlineStyle)}];
      });
      return {seats,flags:table.querySelectorAll('.flag.turn,.flag.ask').length};
    })()`);
		assert.ok(rendered.seats.length, query + " shows seats");
		assert.deepEqual(
			rendered.seats.filter((row) => row.current).map((row) => row.id),
			expected ? [expected] : [],
			query,
		);
		assert.deepEqual(
			rendered.seats.filter((row) => row.outlined).map((row) => row.id),
			expected ? [expected] : [],
			query,
		);
		for (const row of rendered.seats) {
			assert.equal(row.opacity, 1, query + " seat " + row.id);
			assert.ok(
				row.portraits.every((outline) => outline === "none"),
				query + " portrait " + row.id,
			);
		}
		assert.equal(rendered.flags, 0, query);
	};

	for (const [game, phases] of Object.entries(actingSeats))
		test(
			game +
				" lights the acting plate and keeps portraits alike in every reviewed phase",
			async () => {
				for (const [phase, seat] of Object.entries(phases)) {
					const query =
						"?" +
						(game === "last-card" ? "" : "game=" + game + "&") +
						"state=" +
						phase +
						(phase === "shown" && game !== "flash" ? "&answers=aloud" : "");
					await open(query, 1280, 720);
					const project = { ladder: ladderReview, flash: flashReview }[game];
					const expected =
						seat === true
							? project(new URLSearchParams(query)).turnSeat
							: ["turn", "neighbour"].includes(seat)
								? await page.js(`(() => {
          const table=document.querySelector('#table');
          const seats=[...table.querySelectorAll('.seat')].filter(row=>row.checkVisibility()).map(row=>row.dataset.seat);
          const slot=seats.indexOf(table.querySelector('.seat.is-turn').dataset.seat);
          return seats[(slot+${Number(seat === "neighbour")})%seats.length];
        })()`)
								: seat;
					await assertActingSeat(expected, query);
				}
			},
		);

	test("keeps the Last card plate lit until the answer window closes and announces who goes next", async () => {
		await open("?state=played", 1440);
		// the seat that answers (the seat clockwise from the one that threw) is in turn while its question is open, and throws next
		const { playingSeat, answerer } = await page.js(`(() => {
      const seats=[...document.querySelectorAll('#table .seat')].filter(row=>row.checkVisibility()).map(row=>row.dataset.seat);
      const answerer=document.querySelector('#table .seat.is-turn').dataset.seat;
      return {answerer,playingSeat:seats[(seats.indexOf(answerer)+seats.length-1)%seats.length]};
    })()`);
		assert.notEqual(playingSeat, answerer);
		await assertActingSeat(answerer, "answering");
		await enter(
			"#question-window .choice-item button",
			0,
			"document.querySelector('#question-window .confirm:not(:disabled)')",
		);
		await enter(
			"#question-window .confirm",
			0,
			"document.querySelector('#question-window [data-game-go=next]')",
		);
		await assertActingSeat(answerer, "judged");
		const nextSeat = await page.js(
			"JSON.parse(document.querySelector('#question-window [data-game-go=next]').dataset.move).seat",
		);
		assert.equal(nextSeat, answerer);
		assert.ok(
			await page.js(
				`document.querySelector('.question-turn').textContent.includes(document.querySelector('.seat[data-seat="${answerer}"] .who b').textContent)`,
			),
		);
		await enter(
			"#question-window [data-game-go=next]",
			0,
			"document.querySelector('#question-window').hidden",
		);
		await assertActingSeat("3", "next turn");
	});

	test("keeps words whole within each four-seat result row at 360", async () => {
		await open("?screen=end", 360);
		const names =
			await page.js(`[...document.querySelectorAll('#end .end-seat-name')].map(name=>{
      const cell=name.closest('.end-seat').getBoundingClientRect();
      const text=name.firstChild;
      return {name:name.textContent,whole:[...text.textContent.matchAll(/[^\\s-]+/g)].every(match=>{
        const range=document.createRange();
        range.setStart(text,match.index);range.setEnd(text,match.index+match[0].length);
        const boxes=[...range.getClientRects()];
        return boxes.length===1 && boxes[0].left>=cell.left-1 && boxes[0].right<=cell.right+1;
      })};
    })`);
		assert.equal(names.length, 4);
		assert.ok(
			names.every((row) => row.whole),
			JSON.stringify(names),
		);
		assert.ok(
			await page.js("document.documentElement.scrollWidth<=innerWidth"),
		);
	});

	test("renders missed-card links as named family chips", async () => {
		await open("?screen=end&seats=3", 1440);
		const links =
			await page.js(`[...document.querySelectorAll('.end-miss .source-link')].filter(a=>a.checkVisibility() && a.getBoundingClientRect().width>0).map(a=>({
      label:a.getAttribute('aria-label'),safe:a.target==='_blank' && a.relList.contains('noopener')
    }))`);
		assert.ok(links.length > 1);
		assert.ok(links.every((a) => a.safe && /opens a new tab/.test(a.label)));
	});

	test("gives each unselected setup option a visible edge in forced colours", async () => {
		await page.send("Emulation.setEmulatedMedia", {
			features: [{ name: "forced-colors", value: "active" }],
		});
		try {
			for (const [step, game, name] of [
				[2, "last-card", "seats"],
				[3, "last-card", "timer"],
				[3, "ladder", "length"],
			]) {
				await open("?step=" + step + "&game=" + game, 1440);
				const widths =
					await page.js(`[...document.querySelectorAll('input[name="${name}"]:not(:checked) + span')]
          .filter(el=>el.checkVisibility()).map(el=>parseFloat(getComputedStyle(el).borderTopWidth))`);
				assert.ok(widths.length && widths.every((w) => w > 0), name);
			}
		} finally {
			await page.send("Emulation.setEmulatedMedia", {
				features: [],
			});
		}
	});

	test("paints a styled table placeholder while an address or restore waits for table.css", async () => {
		let checkpoint;
		runInNewContext(
			readFileSync(new URL("parts/review-flash.js", forestBuildIndex), "utf8"),
			{
				window: {
					CTales: {
						parts: {
							register(_name, part) {
								if (typeof part === "string")
									part = JSON.parse(gunzipSync(Buffer.from(part, "base64")));
								const entry = part.positions["game=flash&state=pick"];
								assert.ok(
									entry,
									"the built Flash pick address contains a checkpoint",
								);
								checkpoint = Object.fromEntries(
									Object.entries(entry).map(([key, i]) => [
										key,
										part.fields[key][i],
									]),
								);
							},
						},
					},
				},
			},
		);
		assert.ok(checkpoint?.tableId);
		const injection = await page.send("Page.addScriptToEvaluateOnNewDocument", {
			source: `
      if(location.pathname===${JSON.stringify(forestIndex.pathname)}) {
        if(!location.search) {
          const key=${JSON.stringify(findCheckpointKey(checkpoint.game))};
          localStorage.setItem(key,${JSON.stringify(JSON.stringify({ ...checkpoint, savedAt: Date.now() }))});
          localStorage.setItem('cloudforest.current-table-key',key);
        }
        const before=Element.prototype.before;
        Element.prototype.before=function(...nodes){
          if(nodes[0]?.getAttribute?.('href')==='table.css') window.releaseTableStyle=()=>before.apply(this,nodes);
          else before.apply(this,nodes);
        };
      }`,
		});
		try {
			for (const query of ["?game=collect&state=right", ""]) {
				assert.ok(
					await page.load(forestIndex.href + query, {
						width: 360,
						height: 740,
						wait: 500,
						origin: forestOrigin,
					}),
				);
				assert.ok(
					await page.js(`typeof releaseTableStyle==='function' && document.querySelector('.opening-table .masthead-logo').checkVisibility({visibilityProperty:true}) &&
          document.querySelector('nav.fam').checkVisibility({visibilityProperty:true}) && !document.querySelector('.setup').checkVisibility()`),
				);
				await page.js("releaseTableStyle()");
				for (
					let i = 0;
					i < 100 &&
					!(await page.js("document.querySelector('#table').dataset.engine"));
					i++
				)
					await sleep(30);
				assert.ok(
					await page.js(
						"document.querySelector('#table').checkVisibility() && !document.querySelector('.opening-table').checkVisibility()",
					),
				);
				assert.deepEqual(page.errors(), []);
			}
		} finally {
			await page.send("Page.removeScriptToEvaluateOnNewDocument", {
				identifier: injection.identifier,
			});
		}
	});
});
