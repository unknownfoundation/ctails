// Open a built Forest address in the browser and wait until the table is painted, for the rendered cases of the table.
import assert from "node:assert/strict";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { sleep } from "../../shared/support/browser-session.mjs";

export const forestBuildIndex = process.env.FOREST_TEST_BUILD
	? pathToFileURL(join(process.env.FOREST_TEST_BUILD, "cloudforest/index.html"))
	: new URL("../../../../dist/cloudforest/index.html", import.meta.url);

export const forestIndex = process.env.FOREST_TEST_ORIGIN
	? new URL("cloudforest/index.html", process.env.FOREST_TEST_ORIGIN)
	: forestBuildIndex;

export const forestOrigin =
	forestIndex.protocol === "file:" ? "file://" : forestIndex.origin;

const OPENING_TRIES = 100;

const OPENING_STEP = 30;

const LOAD_WAIT = 300;

const PHONE_WIDTH = 360;

const PHONE_HEIGHT = 740;

const DESKTOP_HEIGHT = 900;

// the time the page takes to lay a table out again after its window or a hand changed
const LAYOUT_SETTLE = 60;

// The seat's number as the review address names it for each count of seats (a table of two seats its first and its third)
export const SEAT_NUMBERS = { 2: [1, 3], 3: [1, 2, 3], 4: [1, 2, 3, 4] };

export const tableWithSeats = (query, seats) => {
	// The Last card and Collect review catalogue uses its unqualified address for four seats.
	if (
		seats === 4 &&
		[
			"?screen=table&game=last-card&state=your-turn",
			"?screen=table&game=collect&state=your-turn",
		].includes(query)
	)
		return query;
	return `${query}&seats=${seats}`;
};

// The rules are a page of their own per game: a "Rules" link leads to it, and the page is loaded when its address is the current one.
export const pressRulesLink = async (page, selector, game) => {
	assert.ok(
		await page.press(`document.querySelector(${JSON.stringify(selector)})`),
		`${selector} is pressed`,
	);
	const arrived = `location.pathname.endsWith('/rules-${game}.html') && document.readyState === 'complete'`;
	for (
		let i = 0;
		i < OPENING_TRIES && !(await page.js(arrived, { navigating: true }));
		i++
	)
		await sleep(OPENING_STEP);
	assert.ok(
		await page.js(arrived),
		`${selector} leads to the rules page of ${game}`,
	);
	await page.js("document.fonts.ready.then(() => true)");
	assert.deepEqual(page.errors(), [], selector);
};

const defaultHeight = (width) =>
	width === PHONE_WIDTH ? PHONE_HEIGHT : DESKTOP_HEIGHT;

export const openTable = async ({
	page,
	query,
	width,
	height = defaultHeight(width),
}) => {
	assert.ok(
		await page.load(forestIndex.href + query, {
			width,
			height,
			wait: LOAD_WAIT,
			origin: forestOrigin,
		}),
		query,
	);
	for (
		let i = 0;
		i < OPENING_TRIES &&
		(await page.js(
			"document.documentElement.hasAttribute('data-opening-table')",
		));
		i++
	)
		await sleep(OPENING_STEP);
	assert.equal(
		await page.js(
			"document.documentElement.hasAttribute('data-opening-table')",
		),
		false,
		query,
	);
	// Setup loads its dialog separately from the table. The review step selects its page after the parts arrive.
	const setupPage = { players: "1", game: "2" }[
		new URLSearchParams(query).get("step")
	];
	if (setupPage) {
		const ready = `Boolean(document.querySelector('#set[open][data-page="${setupPage}"]')?.checkVisibility())`;
		for (let i = 0; i < OPENING_TRIES && !(await page.js(ready)); i++)
			await sleep(OPENING_STEP);
		assert.ok(await page.js(ready), `${query} opened its requested setup step`);
	}
	assert.deepEqual(page.errors(), [], query);
};

// Put the turn on one seat as the page does when the engine passes it (its class, its outline, the muting of the others), then let the page
// lay the table out again as it does when the window changes.
export const setSeatInTurn = async (page, seat) => {
	await page.js(`(() => {
    for (const el of document.querySelectorAll('.seat')) {
      const isTurn = el.dataset.seat === '${seat}';
      el.classList.toggle('is-turn',isTurn);
      if (isTurn) el.setAttribute('aria-current','true'); else el.removeAttribute('aria-current');
    }
    window.dispatchEvent(new Event('resize'));
  })()`);
	await sleep(LAYOUT_SETTLE);
};

// Give one seat's hand (the seat in turn, for `seat` 'turn') exactly `count` cards by copying its first card, then let the page lay the table
// out again as it does when the window changes; the other seats keep the hands the address shows.
export const setHandCount = async (page, { seat, count, playable = false }) => {
	const selector =
		seat === "turn" ? ".seat.is-turn" : `.seat[data-seat="${seat}"]`;
	const card = playable
		? "li:not(.gone,.drawn):has(button.pick:enabled)"
		: "li:not(.gone,.drawn):has(.card)";
	const changed = await page.js(`(() => {
    const hand = document.querySelector('${selector} .hand');
    const source = hand.querySelector('${card}') ?? document.querySelector('.seat .hand ${card}');
    if (!source) return false;
    hand.replaceChildren(...Array.from({length:${count}},() => source.cloneNode(true)));
    hand.querySelectorAll(':scope > li').forEach((card,index) => card.style.setProperty('--index',index));
    window.dispatchEvent(new Event('resize'));
    return hand.children.length;
  })()`);
	assert.equal(changed, count, `${selector} has a painted card to copy`);
	await sleep(LAYOUT_SETTLE);
};
