// Each game's rules are a page of their own, reached by a "Rules" link from the catalogue, the table's tools and the pause.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { openPage } from "../../scripts/look/page.mjs";
import { sleep } from "../lib/browser.mjs";
import {
	forestIndex,
	forestOrigin,
	openTable,
	pressRulesLink,
} from "./table-page.mjs";

const GAMES = [
	{
		game: "last-card",
		title: "Last card",
		table: "?state=choose",
		paused: "?state=paused",
		goal: "Empty your hand to win.",
		cardRows: ["2 to 10", "Jack", "Queen", "King", "Ace", "Jokers"],
		dealsSix: true,
	},
	{
		game: "ladder",
		title: "Ladder",
		table: "?game=ladder&state=choose",
		paused: "?game=ladder&state=paused",
		goal: "Reach the top to win.",
		cardRows: ["2 to 10", "Jack", "Queen", "King", "Ace"],
		dealsSix: true,
	},
	{
		game: "collect",
		title: "Collect",
		table: "?game=collect&state=ready",
		paused: "?game=collect&state=paused",
		goal: "Fill the 4 places on your list.",
		cardRows: ["2 to 10", "Jack", "Queen", "King", "Ace", "Jokers"],
		dealsSix: true,
	},
	{
		game: "flash",
		title: "Flash cards",
		table: "?game=flash&state=pick&seats=4",
		paused: "?game=flash&state=paused",
		goal: "Finish with the most points.",
		cardRows: ["100 points", "200 points", "300 points", "300 points"],
		dealsSix: false,
	},
];
const SECTION_HEADINGS = ["The game", "A turn", "The end"];
const SIX_CARDS = /\b6 cards\b/;
const COLLECT_RIGHT = "right swaps it for the deck's top card";
const COLLECT_MISS =
	"Wrong or late keeps your card and burns the deck's top card";
const REMOVED_COLLECT_WORDS =
	/\b(take|taking|pay|paying|exchange|neighbour)\b/i;
const LADDER_FALLBACK =
	"No simple question free? A number card takes a harder question. It still moves you 1 rung.";
const WIDTHS = [360, 1440];
const TYPE_SIZE = { 360: "16px", 1440: "18px" };
const height = (width) => (width === 360 ? 740 : 900);

async function waitForRulesReturn(page, expression, expected) {
	for (let attempt = 0; attempt < 160; attempt++) {
		if (await page.js(expression)) return;
		await sleep(30);
	}
	const found = await page.js(`({
    address:location.href, screen:document.querySelector('main')?.dataset.screen,
    cover:document.querySelector('#table')?.dataset.cover,
    setup:document.querySelector('#set')?.open
  })`);
	assert.fail(expected + ": " + JSON.stringify(found));
}

async function pressVisible(page, selector) {
	const control = `document.querySelector(${JSON.stringify(selector)})`;
	await waitForRulesReturn(
		page,
		`Boolean((${control})?.checkVisibility() && !(${control}).disabled)`,
		selector,
	);
	assert.ok(await page.press(control), selector);
}

function readHands() {
	return [...document.querySelectorAll(".seat:not([hidden])")].map((seat) => ({
		seat: seat.dataset.p,
		inTurn: seat.classList.contains("is-turn"),
		cards: [...seat.querySelectorAll(".hand li[data-card]")].map((slot) => {
			const card = slot.querySelector(".card");
			return {
				id: slot.dataset.card,
				suit: card.dataset.suit,
				face: card.textContent.trim(),
			};
		}),
	}));
}

function observeRulesPage() {
	const sheet = [...document.querySelectorAll(".rules-page .r-body")].find(
		(body) => body.checkVisibility(),
	);
	const head = document.querySelector(".sheet-head");
	const rect = (element) => element.getBoundingClientRect();
	const sections = [...sheet.querySelectorAll(".r-sections > section")];
	const rows = [...sheet.querySelectorAll(".r-sections li")];
	const cards = document.querySelector(".game-cards");
	const cardRows = [
		...cards.querySelectorAll(":scope > .card-rows > .card-row"),
	];
	const marginFirst = (row) => {
		const picture = row.querySelector(".rule-picture");
		const text = row.querySelector(".rule-copy");
		return picture
			? picture.matches("[aria-hidden=true]") &&
					Boolean(text) &&
					rect(picture).right <= rect(text).left &&
					rect(picture).top < rect(text).bottom
			: Boolean(text) &&
					rect(text).left === rect(row).left &&
					getComputedStyle(row).display.includes("list-item");
	};
	const paint = document.createElement("span");
	paint.style.color = "var(--green-d)";
	sheet.append(paint);
	const leafGreen = getComputedStyle(paint).color;
	paint.remove();
	const titleWords = document.createRange();
	const title = head.querySelector("h1");
	titleWords.selectNodeContents(title);
	paint.style.color = "var(--tool)";
	head.append(paint);
	const green = getComputedStyle(paint).color;
	paint.remove();
	const links = [...head.querySelectorAll("a")].map((link) => {
		return {
			text: link.textContent.trim(),
			href: link.getAttribute("href"),
			beside:
				rect(link).left >= rect(title).right &&
				rect(link).top < rect(title).bottom &&
				rect(link).bottom > rect(title).top,
			green: getComputedStyle(link.firstElementChild).backgroundColor === green,
		};
	});
	return {
		title: title.textContent.trim(),
		titleLines: titleWords.getClientRects().length,
		mastheads: document.querySelectorAll("main .mh").length,
		links,
		windows: document.querySelectorAll(
			"dialog, #rules, [data-rules], .r-play, .r-close",
		).length,
		headings: sections.map((section) =>
			section.querySelector("h3").textContent.trim(),
		),
		lead: sheet.querySelector(".r-lead")?.textContent,
		columns: new Set(sections.map((section) => rect(section).left)).size,
		lists: sections.every(
			(section) =>
				section.querySelector(":scope > ul") && !section.querySelector("ol"),
		),
		rows: rows.length,
		picturesFirst: rows.every(marginFirst),
		picturesBare: [
			...sheet.querySelectorAll(
				".rule-picture, .rule-deck-example, .rule-rank-marks, .rule-corner-example",
			),
		].every(
			(picture) =>
				getComputedStyle(picture).backgroundColor === "rgba(0, 0, 0, 0)" &&
				getComputedStyle(picture).boxShadow === "none",
		),
		type: [...new Set(rows.map((row) => getComputedStyle(row).fontSize))],
		words: rows.map((row) =>
			(row.querySelector(".rule-copy") ?? row).textContent.trim(),
		),
		drawings: [...sheet.querySelectorAll(".rule-picture svg > use")].map(
			(use) => [
				use.getAttribute("href"),
				Boolean(document.querySelector(use.getAttribute("href"))),
			],
		),
		markers: [
			...new Set(
				rows
					.filter((row) => !row.querySelector(".rule-picture"))
					.map((row) => getComputedStyle(row, "::marker").color),
			),
		],
		leafGreen,
		cardsHeading: cards.querySelector("h2").textContent.trim(),
		cardRows: cardRows.map((row) =>
			row.querySelector(".row-label").textContent.trim(),
		),
		cardLines: cardRows.map((row) =>
			row.querySelector(".row-line").textContent.trim(),
		),
		cardRowTops: cardRows.map((row) => rect(row).top),
		cardFaces: cardRows.map(
			(row) => row.querySelectorAll(".row-faces .card").length,
		),
	};
}

describe("Cloud Forest rules pages", () => {
	let page;
	before(async () => {
		page = await openPage(process.env.FOREST_BROWSER_PORT);
	});
	after(async () => {
		await page?.close();
	});

	for (const width of WIDTHS) {
		describe(width + " px", () => {
			const readings = new Map();
			before(async () => {
				for (const { game } of GAMES) {
					assert.ok(
						await page.load(
							new URL("rules-" + game + ".html", forestIndex).href,
							{ width, height: height(width), wait: 300, origin: forestOrigin },
						),
						game,
					);
					readings.set(game, await page.js("(" + observeRulesPage + ")()"));
					assert.deepEqual(page.errors(), [], game);
				}
			});

			for (const { game, title } of GAMES) {
				it(
					"RL.01 " +
						game +
						" rules read as The game, A turn and The end in one column of lists, with pictures beside the text",
					() => {
						const reading = readings.get(game);
						assert.deepEqual(reading.headings, SECTION_HEADINGS);
						assert.equal(reading.columns, 1);
						assert.equal(reading.lists, true);
						assert.ok(
							reading.rows >= SECTION_HEADINGS.length,
							game + " has rows to read",
						);
						assert.equal(reading.picturesFirst, true);
						assert.ok(
							reading.words.includes(
								"Opening Rules holds both clocks. Back returns straight to play.",
							),
						);
						assert.ok(
							reading.words.includes(
								"End game on the table asks whether to keep playing, restart or leave. In Pause, End game returns straight to game choice.",
							),
						);
					},
				);

				it(
					"RL.02 " +
						game +
						" rules draw their cards and decks with no plate behind them",
					() => {
						assert.equal(readings.get(game).picturesBare, true);
					},
				);

				it(
					"RL.03 " +
						game +
						" rules read in the requested type size and open with the goal",
					() => {
						const reading = readings.get(game);
						assert.deepEqual(reading.type, [TYPE_SIZE[width]]);
						assert.equal(
							reading.lead,
							GAMES.find((row) => row.game === game).goal,
						);
					},
				);

				it(
					"RL.04 " +
						game +
						" rules head shows the game's name on one line beside one green Back link",
					() => {
						const reading = readings.get(game);
						assert.equal(reading.title, title);
						assert.equal(reading.titleLines, 1);
						assert.equal(reading.mastheads, 0);
						assert.deepEqual(reading.links, [
							{ text: "Back", href: "index.html", beside: true, green: true },
						]);
						assert.equal(reading.windows, 0);
					},
				);

				it("RL.05 " + game + " rules end with its cards, row by row", () => {
					const reading = readings.get(game);
					assert.equal(reading.cardsHeading, "The cards");
					assert.deepEqual(
						reading.cardRows,
						GAMES.find((row) => row.game === game).cardRows,
					);
					assert.ok(
						reading.cardFaces.every((count) => count > 0),
						"every row shows its faces " + reading.cardFaces,
					);
					assert.ok(
						reading.cardRowTops.every(
							(top, index) => !index || top > reading.cardRowTops[index - 1],
						),
						"rows stand one under the other",
					);
				});

				it(
					"RL.08 " + game + " rules draw only from drawings the page holds",
					() => {
						const reading = readings.get(game);
						assert.ok(reading.drawings.length > 0, game + " draws something");
						assert.deepEqual(
							reading.drawings.filter(([, held]) => !held),
							[],
						);
					},
				);

				it(
					"RL.09 " + game + " rules paint the bullets Forest leaf green",
					() => {
						const reading = readings.get(game);
						assert.deepEqual(
							reading.markers.filter((colour) => colour !== reading.leafGreen),
							[],
						);
					},
				);
			}

			it("RL.10 every game that deals a hand deals six cards", () => {
				for (const { game, dealsSix: _dealsSix } of GAMES.filter(
					(row) => row.dealsSix,
				)) {
					assert.match(readings.get(game).words.join(" "), SIX_CARDS, game);
				}
				assert.doesNotMatch(readings.get("flash").words.join(" "), SIX_CARDS);
			});

			it("RL.11 Collect answers a card from its own hand: right swaps it for the deck's top card, wrong or late keeps it", () => {
				const words = readings.get("collect").words.join(" ");
				assert.ok(
					words.includes(COLLECT_RIGHT) && words.includes(COLLECT_MISS),
					words,
				);
				assert.doesNotMatch(words, REMOVED_COLLECT_WORDS);
			});

			it("RL.12 Ladder explains the harder fallback and the number card\u2019s unchanged worth", () => {
				const [numbers] = readings.get("ladder").cardLines;
				assert.ok(numbers.includes(LADDER_FALLBACK), numbers);
			});

			it("RL.06 each game of the catalogue offers its own Rules link and opens its rules page, with no rules window left", async () => {
				await openTable(page, "", width, height(width));
				const links =
					await page.js(`[...document.querySelectorAll('.game')].map(game => {
          const rules = game.querySelector('.g-rules');
          return [game.dataset.game, rules?.textContent.trim(), rules?.getAttribute('href')];
        })`);
				assert.deepEqual(
					links,
					GAMES.map(({ game }) => [game, "Rules", "rules-" + game + ".html"]),
				);
				assert.equal(
					await page.js(
						"document.querySelectorAll('#rules, [data-rules], dialog[id=rules]').length",
					),
					0,
				);
				for (const { game, title } of GAMES) {
					await openTable(page, "", width, height(width));
					await pressRulesLink(
						page,
						`.game[data-game="${game}"] .g-rules`,
						game,
					);
					assert.equal(
						await page.js(
							"document.querySelector('.sheet-head h1').textContent.trim()",
						),
						title,
					);
				}
			});

			it("RL.07 opening a game from the catalogue opens its setup, not its rules", async () => {
				for (const { game } of GAMES) {
					await openTable(page, "?screen=setup", width, height(width));
					assert.ok(
						await page.press(
							`document.querySelector('.g-open[data-game="${game}"]')`,
						),
					);
					const ready =
						"document.querySelector('#set:modal')?.dataset.page === '1'";
					for (
						let attempt = 0;
						attempt < 80 && !(await page.js(ready));
						attempt++
					)
						await new Promise((done) => setTimeout(done, 30));
					assert.equal(await page.js(ready), true, game);
					assert.ok(await page.js("location.pathname.endsWith('index.html')"));
				}
			});

			it("RL.13 the table's tools offer Rules as a link to the game's rules page", async () => {
				for (const { game, title, table } of GAMES) {
					await openTable(page, table, width, height(width));
					const expected = new URL("rules-" + game + ".html", forestIndex);
					assert.equal(
						await page.js("document.querySelector('#rules-open').href"),
						expected.href,
					);
					assert.equal(
						await page.js("document.querySelectorAll('#rules').length"),
						0,
					);
					await pressRulesLink(page, "#rules-open", game);
					assert.equal(
						await page.js(
							"document.querySelector('.sheet-head h1').textContent.trim()",
						),
						title,
					);
				}
			});

			it("RL.14 the pause offers End game, Rules and Play on, and its Rules leads to the game's rules page", async () => {
				for (const { game, title, paused } of GAMES) {
					await openTable(page, paused, width, height(width));
					assert.deepEqual(
						await page.js(
							"[...document.querySelectorAll('#cover .pause-actions > .btn')].map(control => control.textContent.trim())",
						),
						["End game", "Rules", "Play on"],
					);
					await pressRulesLink(page, '#cover [data-paused-tool="rules"]', game);
					assert.equal(
						await page.js(
							"document.querySelector('.sheet-head h1').textContent.trim()",
						),
						title,
					);
				}
			});

			for (const [services, link] of [
				[3, "#rules-open"],
				[5, '#cover [data-paused-tool="rules"]'],
			]) {
				it(`returns from the ${services}-service rules to the same saved Collect table`, async () => {
					await openTable(page, "", width, height(width));
					await pressVisible(page, '.g-open[data-game="collect"]');
					await pressVisible(
						page,
						'#set label:has(input[name="seats"][value="2"])',
					);
					await pressVisible(page, '#set[data-page="1"] .set-next');
					await pressVisible(
						page,
						`#set label:has(input[name="length"][value="${services}"])`,
					);
					await page.js("crypto.getRandomValues = values => values.fill(11)");
					await pressVisible(page, "#start");
					await waitForRulesReturn(
						page,
						"Boolean(document.querySelector('main[data-screen=play] #table:not([data-moving],[data-opening-deal]) .seat.is-turn .hand li[data-card]'))",
						"Collect has dealt its hands",
					);
					const table = await page.js(`(${readHands})()`);
					if (services === 5) await pressVisible(page, "#pause");
					await waitForRulesReturn(
						page,
						`Boolean(document.querySelector(${JSON.stringify(link)})?.checkVisibility())`,
						link,
					);
					// A cached page must not expose its old Pause on pageshow; a freshly restored page must not paint it either.
					await page.js(`window.rulesReturnSawPause=false;addEventListener('pageshow',event=>{
            if(event.persisted) window.rulesReturnSawPause=Boolean(document.querySelector('#table[data-pause-window]'));
          })`);
					const { identifier } = await page.send(
						"Page.addScriptToEvaluateOnNewDocument",
						{
							source: `(()=>{
            window.rulesReturnSawPause=false;
            const check=()=>{
              if (history.state?.forestRulesTable && document.querySelector('#table[data-pause-window]')) window.rulesReturnSawPause=true;
            };
            new MutationObserver(check).observe(document,{attributes:true,subtree:true,childList:true});
          })()`,
						},
					);
					await pressRulesLink(page, link, "collect");
					assert.equal(await page.js("location.hash"), "#services-" + services);
					assert.match(
						await page.js("document.querySelector('.rules-page').innerText"),
						new RegExp("list of " + services + " services"),
					);
					if (services === 3) await pressVisible(page, ".rules-back");
					else await page.js("history.back()");
					await waitForRulesReturn(
						page,
						"location.pathname.endsWith('/index.html') && document.querySelector('main[data-screen=play] #table')?.dataset.cover === '' && !document.querySelector('#cover')?.checkVisibility()",
						"the same playing table returned",
					);
					await page.send("Page.removeScriptToEvaluateOnNewDocument", {
						identifier,
					});
					assert.equal(
						await page.js("window.rulesReturnSawPause"),
						false,
						"the return never paints Pause",
					);
					assert.deepEqual(await page.js(`(${readHands})()`), table);
					const lists = await page.js(
						"[...document.querySelectorAll('.seat:not([hidden]) .collect-aim')].map(list=>list.children.length)",
					);
					assert.deepEqual(lists, [services, services]);
					await pressVisible(page, "#pause");
					await pressVisible(page, '#cover [data-paused-tool="end"]');
					await waitForRulesReturn(
						page,
						"Boolean(document.querySelector('.g-open[data-game=collect]')?.checkVisibility())",
						"the abandoned table returned to the catalogue",
					);
				});
			}

			for (const [entry, link] of [
				["table tools", "#rules-open"],
				["pause", '#cover [data-paused-tool="rules"]'],
			]) {
				it(
					"returns from Rules in the " +
						entry +
						" to the same live hands playing",
					async () => {
						await openTable(page, "", width, height(width));
						assert.equal(await page.js("location.search"), "");
						await pressVisible(page, '.g-open[data-game="ladder"]');
						await pressVisible(
							page,
							'#set label:has(input[name="seats"][value="2"])',
						);
						await pressVisible(page, '#set[data-page="1"] .set-next');
						await page.js("crypto.getRandomValues = values => values.fill(11)");
						await pressVisible(page, "#start");
						await waitForRulesReturn(
							page,
							"Boolean(document.querySelector('main[data-screen=play] #table:not([data-opening-deal]) .seat.is-turn .hand li[data-card]'))",
							"Ladder has dealt its hands",
						);
						const before = await page.js(`(${readHands})()`);
						assert.equal(before.length, 2);
						assert.ok(before.every((seat) => seat.cards.length > 0));
						assert.notDeepEqual(before[0].cards, before[1].cards);
						if (entry === "pause") await pressVisible(page, "#pause");
						await waitForRulesReturn(
							page,
							`Boolean(document.querySelector(${JSON.stringify(link)})?.checkVisibility())`,
							link,
						);
						if (entry === "table tools") {
							await pressVisible(page, ".seat.is-turn .hand .pick:enabled");
							await waitForRulesReturn(
								page,
								"Boolean(document.querySelector('#question-window[open]')?.checkVisibility())",
								"an answer is timed",
							);
						}
						await pressRulesLink(page, link, "ladder");
						const save = () =>
							page.js(
								"JSON.parse(localStorage.getItem(localStorage.getItem('cloudforest.current-table-key')))",
							);
						const held = await save();
						assert.ok(held.covers.includes("pause"));
						await sleep(2200);
						const still = await save();
						assert.equal(still.activeMs, held.activeMs);
						assert.equal(still.answerLeftMs, held.answerLeftMs);
						await page.js("history.back()");
						await waitForRulesReturn(
							page,
							"location.pathname.endsWith('/index.html') && document.querySelector('main[data-screen=play] #table')?.dataset.cover === '' && !document.querySelector('#cover')?.checkVisibility()",
							"the playing table returned with browser Back",
						);
						assert.equal(
							await page.js("document.querySelector('#table').dataset.engine"),
							"ladder",
						);
						const resumed = await save();
						assert.equal(resumed.tableId, held.tableId);
						assert.ok(
							resumed.activeMs - held.activeMs < 1000,
							"time on rules is not active time",
						);
						if (held.answerLeftMs !== null) {
							assert.ok(
								held.answerLeftMs - resumed.answerLeftMs < 1000,
								"answer resumes at its held time",
							);
						} else assert.deepEqual(await page.js(`(${readHands})()`), before);
						await sleep(2200);
						// The durable clock checkpoints every five seconds; read the painted clock as well.
						await waitForRulesReturn(
							page,
							`document.querySelector('.title .game-elapsed').textContent !== ${JSON.stringify(new Date(held.activeMs).toISOString().slice(11, 19))}`,
							"elapsed clock resumes",
						);
						if (held.answerLeftMs !== null) {
							assert.ok(
								await page.js(
									`Number(document.querySelector('#question-window .t-fig .s0').textContent.split(':').reduce((n,v)=>n*60+Number(v),0)) < ${Math.ceil(held.answerLeftMs / 1000)}`,
								),
								"answer countdown resumes",
							);
						}
						await waitForRulesReturn(
							page,
							"document.querySelector('#table').dataset.cover === ''",
							"the returned table is playing",
						);
						await page.js(`(() => {
            Object.defineProperty(document,'hidden',{configurable:true,value:true});
            document.dispatchEvent(new Event('visibilitychange'));
          })()`);
						await waitForRulesReturn(
							page,
							"document.querySelector('#table').dataset.cover === 'away'",
							"a tab departure covers the table",
						);
						await page.js(`(() => {
            delete document.hidden;
            document.dispatchEvent(new Event('visibilitychange'));
          })()`);
						await waitForRulesReturn(
							page,
							"document.querySelector('.pause-reason').innerText === 'You switched away from this tab.'",
							"the tab pause has its own reason",
						);
						await pressVisible(page, '#cover [data-go="resume"]');
						await waitForRulesReturn(
							page,
							"document.querySelector('#table').dataset.cover === ''",
							"Play on closes the tab pause",
						);
						await page.js("document.dispatchEvent(new Event('freeze'))");
						await waitForRulesReturn(
							page,
							"document.querySelector('#table').dataset.cover === 'slept'",
							"a later freeze covers the table",
						);
						await page.js("document.dispatchEvent(new Event('resume'))");
						await waitForRulesReturn(
							page,
							"document.querySelector('.pause-reason').innerText === 'The screen went to sleep.'",
							"the sleep pause has its own reason",
						);
						await pressVisible(page, '#cover [data-paused-tool="end"]');
						await waitForRulesReturn(
							page,
							"!document.documentElement.hasAttribute('data-opening-table') && Boolean(document.querySelector('.g-open[data-game=ladder]')?.checkVisibility())",
							"End game returned to the catalogue",
						);
						assert.deepEqual(page.errors(), []);
					},
				);
			}
		});
	}
});
