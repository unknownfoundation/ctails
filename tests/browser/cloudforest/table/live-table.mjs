// Start a real game of Forest from its setup and press its way on, for the rendered cases that follow a table through play.
import assert from "node:assert/strict";
import { sleep } from "../../shared/browser-session.mjs";
import { openTable } from "./table-page.mjs";

const ENTER_SETTLE = 250;
const START_TRIES = 100;
const START_STEP = 30;
const TABLE_TRIES = 100;
const TABLE_STEP = 50;

// the controls a table offers next, in the order a player would take them: the game's own advance first, then a card, a choice, a verdict
const FIND_NEXT_CONTROL = `(() => {
  const available = [...document.querySelectorAll('#table button,#question-window .question-panel button')].filter(button => button.checkVisibility({visibilityProperty:true}) &&
    !button.disabled && button.getAttribute('aria-disabled') !== 'true' && !button.closest('[inert]'));
  const move = button => JSON.parse(button.dataset.intent || button.dataset.move || '{}');
  const ordered = ['next','confirm','show','ask','choose','pay','take','remove'];
  let control = ordered.map(type => available.find(button => move(button).type === type)).find(Boolean);
  // The deck is an offered action only while the acting hand has no play.
  control ??= available.find(button => button.matches('#draw-card,[data-game-go=next],.suits button,.hand .pick:has([data-playable]),[data-verdict-pick=right]'));
  control ??= available.find(button => move(button).type === 'pick' && move(button).choice === 'answer' && button.getAttribute('aria-checked') !== 'true');
  control ??= available.find(button => move(button).type === 'pick' && button.getAttribute('aria-checked') !== 'true');
  control ??= available.find(button => move(button).type === 'mark' && move(button).outcome === 'right');
  if (!control) return null;
  control.focus();
  return { focused:document.activeElement===control, control:control.outerHTML.slice(0,200) };
})()`;

export const waitForReadyTable = async (page) => {
	const selector =
		'#main[data-screen="play"] #table:is([data-game-state="ready"],[data-game-state="choose"],[data-engine="flash"][data-game-state="pick"]):not([data-moving],[data-opening-deal])';
	for (let attempt = 0; attempt < TABLE_TRIES; attempt++) {
		if (
			await page.js(
				`Boolean(document.querySelector(${JSON.stringify(selector)}))`,
			)
		)
			return;
		await sleep(TABLE_STEP);
	}
	assert.fail("The opening deal or the previous turn did not finish");
};

const settlePress = async (page, settled) => {
	if (settled) {
		await page.settle();
		await page.settle();
	} else await sleep(ENTER_SETTLE);
};
const pressSelector = async (page, selector, settled = false) => {
	const focus = await page.js(`(() => {
    const control = [...document.querySelectorAll(${JSON.stringify(selector)})].find(element => element.checkVisibility({visibilityProperty:true}) && !element.disabled);
    if (!control) return null;
    control.focus();
    return {focused:document.activeElement===control,control:control.outerHTML.slice(0,200),
      phase:document.querySelector('#table').dataset.gameState,cover:document.querySelector('#table').dataset.cover};
  })()`);
	assert.ok(focus?.focused, selector + " " + JSON.stringify(focus));
	await page.key("Enter");
	await settlePress(page, settled);
};
export const startGame = async (
	page,
	{ game, seats, width, height, length, captions, seed, answers },
) => {
	await openTable(
		page,
		"?step=3&game=" + game + "&seats=" + seats,
		width,
		height,
	);
	for (
		let i = 0;
		i < START_TRIES &&
		!(await page.js("document.querySelector('#set').checkVisibility()"));
		i++
	)
		await sleep(START_STEP);
	assert.ok(
		await page.js("document.querySelector('#set').checkVisibility()"),
		"the setup of " + game,
	);
	if (seed !== undefined)
		await page.js(`crypto.getRandomValues = values => values.fill(${seed})`);
	if (answers !== undefined) {
		const selector =
			'#set label:has(input[name="answers"][value="' + answers + '"])';
		assert.ok(
			await page.press(
				"document.querySelector(" + JSON.stringify(selector) + ")",
			),
			game + " answer mode " + answers,
		);
		assert.equal(
			await page.js(
				'document.querySelector("#set input[name=answers]:checked").value',
			),
			answers,
		);
	}
	if (length !== undefined) {
		const selector =
			'#set label:has(input[name="length"][value="' + length + '"])';
		assert.ok(
			await page.press(
				"document.querySelector(" + JSON.stringify(selector) + ")",
			),
			game + " length " + length,
		);
		assert.equal(
			await page.js(
				'document.querySelector("#set input[name=length]:checked").value',
			),
			String(length),
		);
	}
	if (captions !== undefined) {
		const control =
			"#set input[name=captions][value=" + (captions ? "on" : "off") + "]";
		assert.ok(
			await page.press(
				"document.querySelector(" + JSON.stringify(control) + ").parentElement",
			),
			game + " captions option",
		);
		assert.equal(
			await page.js(`document.querySelector('${control}').checked`),
			true,
		);
	}
	await pressSelector(page, "#start");
	for (
		let i = 0;
		i < TABLE_TRIES &&
		!(await page.js(
			"document.querySelector('.seat.is-turn')?.checkVisibility() ?? false",
		));
		i++
	)
		await sleep(TABLE_STEP);
	assert.ok(
		await page.js(
			"document.querySelector('.seat.is-turn')?.checkVisibility() ?? false",
		),
		"the table of " + game + " shows the seat in turn",
	);
	assert.equal(
		await page.js("document.querySelector('#table').dataset.engine"),
		game,
	);
};

// press the next control the table offers; false where the game has ended or offers none
export const pressNext = async (page, { settled = false } = {}) => {
	const busy =
		"document.querySelector('#table[data-moving], #question-window[open][inert]') !== null";
	for (
		let attempt = 0;
		attempt < TABLE_TRIES && (await page.js(busy));
		attempt++
	)
		await sleep(TABLE_STEP);
	assert.equal(
		await page.js(busy),
		false,
		"The next control stayed behind the moving table or question",
	);
	if (await page.js("document.querySelector('#main').dataset.screen === 'end'"))
		return false;
	const next = await page.js(FIND_NEXT_CONTROL);
	if (!next) return false;
	assert.ok(next.focused, "Could not focus the next control: " + next.control);
	await page.key("Enter");
	await settlePress(page, settled);
	return true;
};
