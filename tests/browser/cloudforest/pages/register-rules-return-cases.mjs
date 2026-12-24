import assert from "node:assert/strict";
import { test } from "../../shared/support/register-case.mjs";
import { sleep } from "../../shared/support/browser-session.mjs";
import { openTable, pressRulesLink } from "../support/table-page.mjs";
import { readHands } from "../support/read-hands.mjs";

const checkOpenTablePageLiveBindingsPageQuery = async ({
	liveBindings,
	width,
	height,
	pressVisible,
	waitForRulesReturn,
	entry,
	link,
}) => {
	await openTable({
		page: liveBindings.page,
		query: "",
		width,
		height: height(width),
	});
	assert.equal(await liveBindings.page.js("location.search"), "");
	await pressVisible(liveBindings.page, '.game-open[data-game="ladder"]');
	await pressVisible(
		liveBindings.page,
		'#set label:has(input[name="seats"][value="2"])',
	);
	await pressVisible(liveBindings.page, '#set[data-page="1"] .set-next');
	await liveBindings.page.js(
		"crypto.getRandomValues = values => values.fill(11)",
	);
	await pressVisible(liveBindings.page, "#start");
	await waitForRulesReturn(
		liveBindings.page,
		"Boolean(document.querySelector('main[data-screen=play] #table:not([data-opening-deal]) .seat.is-turn .hand li[data-card]'))",
		"Ladder has dealt its hands",
	);
	const before = await liveBindings.page.js(`(${readHands})()`);
	assert.equal(before.length, 2);
	assert.ok(before.every((seat) => seat.cards.length > 0));
	assert.notDeepEqual(before[0].cards, before[1].cards);
	if (entry === "pause") await pressVisible(liveBindings.page, "#pause");
	await waitForRulesReturn(
		liveBindings.page,
		`Boolean(document.querySelector(${JSON.stringify(link)})?.checkVisibility())`,
		link,
	);
	if (entry === "table tools") {
		await pressVisible(liveBindings.page, ".seat.is-turn .hand .pick:enabled");
		await waitForRulesReturn(
			liveBindings.page,
			"Boolean(document.querySelector('#question-window[open]')?.checkVisibility())",
			"an answer is timed",
		);
	}
	await pressRulesLink(liveBindings.page, link, "ladder");
	const save = () =>
		liveBindings.page.js(
			"JSON.parse(localStorage.getItem(localStorage.getItem('cloudforest.current-table-key')))",
		);
	const held = await save();
	assert.ok(held.covers.includes("pause"));
	await sleep(2200);
	const still = await save();
	assert.equal(still.activeMs, held.activeMs);
	assert.equal(still.answerLeftMs, held.answerLeftMs);
	await liveBindings.page.js("history.back()");
	await waitForRulesReturn(
		liveBindings.page,
		"location.pathname.endsWith('/index.html') && document.querySelector('main[data-screen=play] #table')?.dataset.cover === '' && !document.querySelector('#cover')?.checkVisibility()",
		"the playing table returned with browser Back",
	);
	assert.equal(
		await liveBindings.page.js(
			"document.querySelector('#table').dataset.engine",
		),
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
	} else
		assert.deepEqual(await liveBindings.page.js(`(${readHands})()`), before);
	await sleep(2200);
	// The durable clock checkpoints every five seconds; read the painted clock as well.
	await waitForRulesReturn(
		liveBindings.page,
		`document.querySelector('.title .game-elapsed').textContent !== ${JSON.stringify(new Date(held.activeMs).toISOString().slice(11, 19))}`,
		"elapsed clock resumes",
	);
	if (held.answerLeftMs !== null) {
		assert.ok(
			await liveBindings.page.js(
				`Number(document.querySelector('#question-window .timer-figure .timer-chosen').textContent.split(':').reduce((n,v)=>n*60+Number(v),0)) < ${Math.ceil(held.answerLeftMs / 1000)}`,
			),
			"answer countdown resumes",
		);
	}
};

const checkWaitForRulesReturnLiveBindingsPageDocumentQuerySelector = async ({
	waitForRulesReturn,
	liveBindings,
	pressVisible,
}) => {
	await waitForRulesReturn(
		liveBindings.page,
		"document.querySelector('#table').dataset.cover === ''",
		"the returned table is playing",
	);
	await liveBindings.page.js(`(() => {
            Object.defineProperty(document,'hidden',{configurable:true,value:true});
            document.dispatchEvent(new Event('visibilitychange'));
          })()`);
	await waitForRulesReturn(
		liveBindings.page,
		"document.querySelector('#table').dataset.cover === 'away'",
		"a tab departure covers the table",
	);
	await liveBindings.page.js(`(() => {
            delete document.hidden;
            document.dispatchEvent(new Event('visibilitychange'));
          })()`);
	await waitForRulesReturn(
		liveBindings.page,
		"document.querySelector('.pause-reason').innerText === 'You switched away from this tab.'",
		"the tab pause has its own reason",
	);
	await pressVisible(liveBindings.page, '#cover [data-go="resume"]');
	await waitForRulesReturn(
		liveBindings.page,
		"document.querySelector('#table').dataset.cover === ''",
		"Play on closes the tab pause",
	);
	await liveBindings.page.js("document.dispatchEvent(new Event('freeze'))");
	await waitForRulesReturn(
		liveBindings.page,
		"document.querySelector('#table').dataset.cover === 'slept'",
		"a later freeze covers the table",
	);
	await liveBindings.page.js("document.dispatchEvent(new Event('resume'))");
	await waitForRulesReturn(
		liveBindings.page,
		"document.querySelector('.pause-reason').innerText === 'The screen went to sleep.'",
		"the sleep pause has its own reason",
	);
	await pressVisible(liveBindings.page, '#cover [data-paused-tool="end"]');
	await waitForRulesReturn(
		liveBindings.page,
		"!document.documentElement.hasAttribute('data-opening-table') && Boolean(document.querySelector('.game-open[data-game=ladder]')?.checkVisibility())",
		"End game returned to the catalogue",
	);
	assert.deepEqual(liveBindings.page.errors(), []);
};

const registerReturnsServiceRulesSameSavedCases = ({
	liveBindings,
	width,
	height,
	pressVisible,
	waitForRulesReturn,
}) => {
	const createReturnsServiceRulesSameSavedCollectCase =
		({ services, link }) =>
		async () => {
			await openTable({
				page: liveBindings.page,
				query: "",
				width,
				height: height(width),
			});
			await pressVisible(liveBindings.page, '.game-open[data-game="collect"]');
			await pressVisible(
				liveBindings.page,
				'#set label:has(input[name="seats"][value="2"])',
			);
			await pressVisible(liveBindings.page, '#set[data-page="1"] .set-next');
			await pressVisible(
				liveBindings.page,
				`#set label:has(input[name="length"][value="${services}"])`,
			);
			await liveBindings.page.js(
				"crypto.getRandomValues = values => values.fill(11)",
			);
			await pressVisible(liveBindings.page, "#start");
			await waitForRulesReturn(
				liveBindings.page,
				"Boolean(document.querySelector('main[data-screen=play] #table:not([data-moving],[data-opening-deal]) .seat.is-turn .hand li[data-card]'))",
				"Collect has dealt its hands",
			);
			const table = await liveBindings.page.js(`(${readHands})()`);
			if (services === 5) await pressVisible(liveBindings.page, "#pause");
			await waitForRulesReturn(
				liveBindings.page,
				`Boolean(document.querySelector(${JSON.stringify(link)})?.checkVisibility())`,
				link,
			);
			// A cached page must not expose its old Pause on pageshow; a freshly restored page must not paint it either.
			await liveBindings.page.js(`window.rulesReturnSawPause=false;addEventListener('pageshow',event=>{
            if(event.persisted) window.rulesReturnSawPause=Boolean(document.querySelector('#table[data-pause-window]'));
          })`);
			const { identifier } = await liveBindings.page.send(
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
			await pressRulesLink(liveBindings.page, link, "collect");
			assert.equal(
				await liveBindings.page.js("location.hash"),
				`#services-${services}`,
			);
			assert.match(
				await liveBindings.page.js(
					"document.querySelector('.rules-page').innerText",
				),
				new RegExp(`list of ${services} services`),
			);
			if (services === 3) await pressVisible(liveBindings.page, ".rules-back");
			else await liveBindings.page.js("history.back()");
			await waitForRulesReturn(
				liveBindings.page,
				"location.pathname.endsWith('/index.html') && document.querySelector('main[data-screen=play] #table')?.dataset.cover === '' && !document.querySelector('#cover')?.checkVisibility()",
				"the same playing table returned",
			);
			await liveBindings.page.send("Page.removeScriptToEvaluateOnNewDocument", {
				identifier,
			});
			assert.equal(
				await liveBindings.page.js("window.rulesReturnSawPause"),
				false,
				"the return never paints Pause",
			);
			assert.deepEqual(await liveBindings.page.js(`(${readHands})()`), table);
			const lists = await liveBindings.page.js(
				"[...document.querySelectorAll('.seat:not([hidden]) .collect-aim')].map(list=>list.children.length)",
			);
			assert.deepEqual(lists, [services, services]);
			await pressVisible(liveBindings.page, "#pause");
			await pressVisible(liveBindings.page, '#cover [data-paused-tool="end"]');
			await waitForRulesReturn(
				liveBindings.page,
				"Boolean(document.querySelector('.game-open[data-game=collect]')?.checkVisibility())",
				"the abandoned table returned to the catalogue",
			);
		};
	for (const [services, link] of [
		[3, "#rules-open"],
		[5, '#cover [data-paused-tool="rules"]'],
	]) {
		test(
			`returns from the ${services}-service rules to the same saved Collect table`,
			createReturnsServiceRulesSameSavedCollectCase({ services, link }),
		);
	}
};

export const registerRulesReturnCases = ({
	width,
	height,
	pressVisible,
	waitForRulesReturn,
	liveBindings,
}) => {
	registerReturnsServiceRulesSameSavedCases({
		liveBindings,
		width,
		height,
		pressVisible,
		waitForRulesReturn,
	});

	const createReturnsRulesSameLiveHandsPlayingCase =
		({ entry, link }) =>
		async () => {
			await checkOpenTablePageLiveBindingsPageQuery({
				liveBindings,
				width,
				height,
				pressVisible,
				waitForRulesReturn,
				entry,
				link,
			});
			await checkWaitForRulesReturnLiveBindingsPageDocumentQuerySelector({
				waitForRulesReturn,
				liveBindings,
				pressVisible,
			});
		};
	for (const [entry, link] of [
		["table tools", "#rules-open"],
		["pause", '#cover [data-paused-tool="rules"]'],
	]) {
		test(
			`returns from Rules in the ${entry} to the same live hands playing`,
			createReturnsRulesSameLiveHandsPlayingCase({ entry, link }),
		);
	}
};
