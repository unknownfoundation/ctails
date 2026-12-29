// Usage:

import assert from "node:assert/strict";
import { resolveSourceUrl } from "../../../../scripts/shared/testing/roots.mjs";
import {
	forest,
	ruleBook,
} from "../../../../src/cloudforest/build/content/page-data.mjs";
import { readPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { readPageRegistry } from "../../../../src/shared/build/read-page-registry.mjs";
import { sleep } from "../../shared/support/browser-session.mjs";
import { test } from "../../shared/support/register-case.mjs";
import { forestIndex, forestOrigin } from "../support/table-page.mjs";
import { openTablePreview } from "../support/table-preview.mjs";
import { registerActingSeatAndResultJourneys } from "./register-acting-seat-and-result-journeys.mjs";
import { registerAnswerFocusJourneys } from "./register-answer-focus-journeys.mjs";
import { registerEndConfirmationJourneys } from "./register-end-confirmation-journeys.mjs";
import { registerExitRouteJourneys } from "./register-exit-route-journeys.mjs";
import { registerLadderRestartJourneys } from "./register-ladder-restart-journeys.mjs";
import { registerQuestionAndPodiumJourneys } from "./register-question-and-podium-journeys.mjs";
import { registerSetupAndPlaceholderJourneys } from "./register-setup-and-placeholder-journeys.mjs";

const OPENS_NEW_TAB_PATTERN = /opens a new tab/;

readPageInputs();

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
	"?screen=table&game=last-card&state=picked": ["confirm", longestChoices],
	"?screen=table&game=last-card&state=right": ["next", 0, "right"],
	"?screen=table&game=last-card&state=wrong": ["next", 0, "wrong"],
	"?screen=table&game=last-card&state=time-up": ["next", 0, "late"],
	"?screen=table&game=last-card&state=answer-shown&answers=aloud": ["mark"],
	"?screen=table&game=last-card&state=question&example=long-clue": [
		"confirm",
		longestChoices,
	],
	"?screen=table&game=last-card&state=question&example=long-answers": [
		"confirm",
		longestChoices,
	],
	"?screen=table&game=last-card&state=wrong&example=longest-explanation": [
		"next",
		0,
		"wrong",
	],
	"?screen=table&game=ladder&state=question": ["confirm", longestChoices],
	"?screen=table&game=ladder&state=answer-shown&answers=aloud": ["mark"],
	"?screen=table&game=collect&state=question": ["confirm", longestChoices],
	"?screen=table&game=collect&state=right": ["next", 0, "right"],
	"?screen=table&game=flash&state=question": ["show"],
	"?screen=table&game=flash&state=answer-shown": ["mark"],
};

const previewSession = { page: undefined };

const open = async ({
	query,
	width,
	height = width === 360 ? 740 : 900,
	wait = 300,
}) => {
	assert.ok(
		await previewSession.page.load(forestIndex.href + query, {
			width,
			height,
			wait,
			origin: forestOrigin,
		}),
	);
	for (
		let i = 0;
		i < 100 &&
		(await previewSession.page.js(
			"document.documentElement.hasAttribute('data-opening-table')",
		));
		i++
	)
		await sleep(30);
	assert.equal(
		await previewSession.page.js(
			"document.documentElement.hasAttribute('data-opening-table')",
		),
		false,
		query,
	);
	if (new URLSearchParams(query).has("step")) {
		for (
			let i = 0;
			i < 100 &&
			!(await previewSession.page.js(
				"document.querySelector('#set').checkVisibility()",
			));
			i++
		)
			await sleep(30);
		assert.ok(
			await previewSession.page.js(
				"document.querySelector('#set').checkVisibility()",
			),
			query,
		);
	}
	assert.deepEqual(previewSession.page.errors(), [], query);
	assert.ok(
		await previewSession.page.js(
			"!document.querySelector('.page-notice[data-kind=error]:popover-open')",
		),
		`${query} loader failed`,
	);
};

const enter = async (selector, index = 0, successor) => {
	// A control is closed while a move runs (the deal included); wait for it to open before pressing it.
	const observedOpen = `[...document.querySelectorAll(${JSON.stringify(selector)})].filter(e=>e.checkVisibility({visibilityProperty:true}) && !e.disabled && e.getAttribute('aria-disabled')!=='true' && !e.closest('[inert]'))[${index}]!==undefined`;
	for (
		let i = 0;
		i < 100 && !(await previewSession.page.js(observedOpen));
		i++
	) {
		if (
			await previewSession.page.js(
				"document.querySelector('#table')?.hasAttribute('data-opening-deal')",
			)
		)
			await previewSession.page.settle();
		else await sleep(30);
	}
	const label = await previewSession.page.js(`(() => {
    const control=[...document.querySelectorAll(${JSON.stringify(selector)})].filter(e=>e.checkVisibility({visibilityProperty:true}) && !e.disabled && e.getAttribute('aria-disabled')!=='true' && !e.closest('[inert]'))[${index}];
    if (!control) return null;
    control.focus(); return document.activeElement===control && (control.outerHTML.slice(0,180));
  })()`);
	assert.ok(label, `${selector} [${index}]`);
	await previewSession.page.key("Enter");
	// Finish the painted response before reading focus, including a card's flight and the window that follows it.
	await previewSession.page.settle();
	await previewSession.page.settle();
	if (successor) {
		for (let i = 0; i < 60 && !(await previewSession.page.js(successor)); i++)
			await sleep(30);
		assert.ok(
			await previewSession.page.js(successor),
			`Successor did not open after ${label}`,
		);
	}
	assert.deepEqual(previewSession.page.errors(), [], label);
	assert.ok(
		await previewSession.page.js(
			"!document.querySelector('.page-notice[data-kind=error]:popover-open')",
		),
		`Loader failed after ${label}`,
	);
	await previewSession.page.js(`(async () => {
    const deadline=performance.now()+5000;
    while (performance.now()<deadline) {
      if (document.activeElement.closest('#table,#question-window,#end')) return true;
      await new Promise(resolve=>requestAnimationFrame(resolve));
    }
    return false;
  })()`);
	await previewSession.page.settle();
	const focus = await previewSession.page.js(`(() => {
    const e=document.activeElement,r=e.getBoundingClientRect();
    return {address:location.search,element:e.outerHTML.slice(0,180),table:!!e.closest('#table,#question-window,#end'),
      bounds:r.toJSON(),visible:e.checkVisibility({visibilityProperty:true})&&!e.closest('[inert]') && r.width>0 && r.height>0 &&
      r.top>=-1 && r.bottom<=innerHeight+1 && r.left>=-1 && r.right<=innerWidth+1};
  })()`);
	assert.ok(
		focus?.table,
		`Focus left the game after ${label} ${JSON.stringify(focus)}`,
	);
	assert.ok(
		focus?.visible,
		`Focus outside view after ${label} ${JSON.stringify(focus)}`,
	);
};

const enterPodiumMove = async (selector) => {
	const turn = "document.querySelector('.seat.is-turn')?.dataset.seat";
	const before = await previewSession.page.js(turn);
	await enter(selector);
	if (
		!before ||
		(await previewSession.page.js(turn)) === before ||
		(await previewSession.page.js(
			"document.querySelector('#main').dataset.screen!=='play' || !document.querySelector('#question-window').hidden",
		))
	)
		return;
	const focused = await previewSession.page.js(`(() => {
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
	await open({ query: `?screen=setup&step=game&game=${game}&seats=2`, width });
	await previewSession.page.js(
		"crypto.getRandomValues = values => values.fill(11)",
	);
	if (aloud) {
		assert.ok(
			await previewSession.page.press(
				"document.querySelector('#set label:has(input[name=answers][value=aloud])')",
			),
		);
		assert.equal(
			await previewSession.page.js(
				"document.querySelector('#set input[name=answers]:checked').value",
			),
			"aloud",
		);
	}
	await enter(
		"#start",
		0,
		`document.querySelector('#table').dataset.game===${JSON.stringify(game)} && !document.querySelector('#set').open`,
	);
	assert.equal(
		await previewSession.page.js("document.activeElement.id"),
		"h1",
		"Start focuses the table heading",
	);
};

const interruptPlay = async () => {
	const cover = () =>
		previewSession.page.js("document.querySelector('#table').dataset.cover");
	const focusIs = async (selector, press) =>
		assert.ok(
			await previewSession.page.js(
				`document.activeElement.matches(${JSON.stringify(selector)})`,
			),
			`${press} focuses ${selector}`,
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
		previewSession.page = preview;
	});
	registerEndConfirmationJourneys({
		open,
		liveBindings: previewSession,
	});

	registerExitRouteJourneys({
		liveBindings: previewSession,
	});

	registerLadderRestartJourneys({
		open,
		enter,
		liveBindings: previewSession,
	});

	registerQuestionAndPodiumJourneys({
		open,
		questionAddresses,
		enter,
		states,
		startFromSetup,
		interruptPlay,
		enterPodiumMove,
		liveBindings: previewSession,
	});
	registerAnswerFocusJourneys({
		open,
		enter,
		playOn: PLAY_ON,
		startFromSetup,
		liveBindings: previewSession,
	});
	registerActingSeatAndResultJourneys({
		open,
		enter,
		opensNewTabPattern: OPENS_NEW_TAB_PATTERN,
		liveBindings: previewSession,
	});

	registerSetupAndPlaceholderJourneys({
		open,
		liveBindings: previewSession,
	});
});
