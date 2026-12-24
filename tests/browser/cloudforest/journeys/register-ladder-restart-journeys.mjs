import assert from "node:assert/strict";
import { sleep } from "../../shared/support/browser-session.mjs";
import { test } from "../../shared/support/register-case.mjs";

const waitForClearedTable = async (page) => {
	const arrived = "document.querySelector('main')?.dataset.screen==='setup'";
	for (
		let i = 0;
		i < 100 && !(await page.js(arrived, { navigating: true }));
		i++
	)
		await sleep(30);
	assert.ok(await page.js(arrived), "the catalogue reopened");
	assert.equal(
		await page.js("localStorage.getItem('cloudforest.current-table-key')"),
		null,
	);
};

const prepareOpenQueryWidth = async ({ open, width, liveBindings, enter }) => {
	await open({ query: "", width });
	const startLadder = async () => {
		for (const selector of [
			".game-open[data-game=ladder]",
			'#set label:has(input[name=seats][value="2"])',
			'#set[data-page="1"] .set-next',
			"#start",
		]) {
			const control = `document.querySelector(${JSON.stringify(selector)})`;
			for (
				let i = 0;
				i < 100 &&
				!(await liveBindings.page.js(
					`Boolean(${control}?.checkVisibility() && !${control}.disabled)`,
				));
				i++
			)
				await sleep(30);
			assert.ok(await liveBindings.page.press(control), selector);
		}
	};
	await startLadder();
	const playing =
		"document.querySelector('main[data-screen=play] #table:not([data-opening-deal],[data-moving])')?.dataset.game==='ladder'";
	for (let i = 0; i < 160 && !(await liveBindings.page.js(playing)); i++)
		await sleep(30);
	assert.ok(await liveBindings.page.js(playing));
	const saved = () =>
		liveBindings.page.js(
			"JSON.parse(localStorage.getItem(localStorage.getItem('cloudforest.current-table-key')))",
		);
	const first = await saved();
	assert.equal(first.game, "ladder");
	await enter("#over", 0, "document.querySelector('#leave')?.open");
	assert.equal(
		await liveBindings.page.js(
			"document.querySelector('#leave-heading').textContent.trim()",
		),
		"End the game?",
	);
	assert.equal(
		await liveBindings.page.js(
			"getComputedStyle(document.querySelector('#leave .leave-button')).getPropertyValue('--button-face').trim()",
		),
		await liveBindings.page.js(
			"getComputedStyle(document.querySelector('#leave')).getPropertyValue('--verdict-wrong').trim()",
		),
	);
	await enter("#leave [data-go=resume]");
	assert.equal(await liveBindings.page.js("document.activeElement.id"), "over");
	assert.equal((await saved()).tableId, first.tableId);
	await enter("#over", 0, "document.querySelector('#leave')?.open");
	await enter(
		"#leave [data-go=replay]",
		0,
		"!document.querySelector('#leave').open",
	);
	for (let i = 0; i < 400 && !(await liveBindings.page.js(playing)); i++)
		await sleep(30);
	assert.ok(
		await liveBindings.page.js(playing),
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
		await liveBindings.page.press(
			"document.querySelector('#leave .leave-button')",
		),
	);
	await waitForClearedTable(liveBindings.page);
	return { startLadder, playing };
};

const checkEqual = async ({ liveBindings, startLadder, playing, enter }) => {
	assert.equal(
		await liveBindings.page.js("document.querySelector('main').dataset.screen"),
		"setup",
	);
	await startLadder();
	for (let i = 0; i < 400 && !(await liveBindings.page.js(playing)); i++)
		await sleep(30);
	await enter(
		"#pause",
		0,
		"document.querySelector('#cover').checkVisibility()",
	);
	assert.ok(
		await liveBindings.page.press(
			"document.querySelector('#cover [data-paused-tool=end]')",
		),
	);
	await waitForClearedTable(liveBindings.page);
	assert.equal(
		await liveBindings.page.js("document.querySelector('main').dataset.screen"),
		"setup",
	);
	assert.deepEqual(liveBindings.page.errors(), []);
};

export const registerLadderRestartJourneys = ({
	open,
	enter,
	liveBindings,
}) => {
	const createLiveLadderCanCancelRestartSameCase =
		({ width }) =>
		async () => {
			const { startLadder, playing } = await prepareOpenQueryWidth({
				open,
				width,
				liveBindings,
				enter,
			});
			await checkEqual({ liveBindings, startLadder, playing, enter });
		};
	for (const width of [360, 1440]) {
		test(
			"a live Ladder can cancel, restart the same game, Leave, and end straight from Pause at " +
				width,
			createLiveLadderCanCancelRestartSameCase({ width }),
		);
	}
};
