import assert from "node:assert/strict";
import { test } from "../../shared/support/register-case.mjs";
import { sleep } from "../../shared/support/browser-session.mjs";
import { openTable } from "../support/table-page.mjs";
import {
	forest,
	ruleBook,
} from "../../../../src/cloudforest/build/content/page-data.mjs";
import { buildReviewPosition as reviewPosition } from "../../../../src/cloudforest/build/review-states/review-position.mjs";
import { collectGame as collect } from "../../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { pileFlight } from "../support/read-pile-flight.mjs";

const registerLightsLanternOpeningHandStartsCases = ({
	liveBindings,
	pressKeyboard,
	until,
}) => {
	test("lights the lantern before the opening hand starts to fly", async () => {
		await openTable({
			page: liveBindings.page,
			query: "?screen=setup&step=game&game=last-card&seats=2",
			width: 1440,
		});
		await pressKeyboard(liveBindings.page, "#start");
		const dark = "document.querySelector('#table .dark')";
		const glass =
			"getComputedStyle(document.querySelector('#table .heap .lantern')).getPropertyValue('--glass').trim()";
		await until(
			liveBindings.page,
			dark +
				"?.checkVisibility() && getComputedStyle(" +
				dark +
				").opacity==='1'",
		);
		const unlit = await liveBindings.page.js(glass);
		const lit =
			glass +
			"!==" +
			JSON.stringify(unlit) +
			" && Number(getComputedStyle(" +
			dark +
			").opacity)<1";
		await until(liveBindings.page, `${lit} && ${dark}.checkVisibility()`);
		assert.equal(
			await liveBindings.page.js(
				"document.querySelectorAll('.dealing-card').length",
			),
			0,
		);
		await until(
			liveBindings.page,
			"document.querySelector('.dealing-card')?.getAnimations().length>0",
		);
		assert.equal(
			await liveBindings.page.js(`${dark}.checkVisibility()`),
			false,
		);
		const flight =
			"document.querySelector('.dealing-card')?.getAnimations()[0]";
		await pressKeyboard(liveBindings.page, "#over");
		await until(
			liveBindings.page,
			`${flight}?.playState==='paused' && !${flight}.pending`,
		);
		assert.ok(
			await liveBindings.page.js(
				"document.activeElement.matches('#leave [data-go=resume]')",
			),
		);
		const at = await liveBindings.page.js(`${flight}.currentTime`);
		await sleep(120);
		assert.equal(await liveBindings.page.js(`${flight}.currentTime`), at);
		await pressKeyboard(liveBindings.page, "#leave [data-go=resume]");
		await until(
			liveBindings.page,
			"document.querySelector('#table').dataset.cover==='' && !document.querySelector('#leave').open",
		);
		const focus = await liveBindings.page.js(`(() => {
      const button=document.querySelector('#over'),style=getComputedStyle(button);
      return button===document.activeElement && button.checkVisibility({visibilityProperty:true}) &&
        button.matches(':focus-visible') && style.outlineStyle!=='none' && parseFloat(style.outlineWidth)>0;
    })()`);
		assert.ok(
			focus,
			"Keep playing restores visible keyboard focus to End game during the opening deal",
		);
		await until(liveBindings.page, `${flight}?.currentTime>${at}`);
		await pressKeyboard(liveBindings.page, "#over");
		await until(
			liveBindings.page,
			`${flight}?.playState==='paused' && !${flight}.pending`,
		);
		const documentBeforeEnd = await liveBindings.page.js(
			"performance.timeOrigin",
		);
		await pressKeyboard(liveBindings.page, "#leave .leave-button");
		await until(
			liveBindings.page,
			`performance.timeOrigin !== ${documentBeforeEnd} && document.activeElement.id==='setup-heading'`,
			{ navigating: true },
		);
		assert.equal(
			await liveBindings.page.js(
				"document.querySelectorAll('.dealing-card').length",
			),
			0,
		);
	});
};

const registerKeepsDeckKeyboardRingDuringCases = ({
	liveBindings,
	focusKeyboard,
	until,
	resumeSaved,
	pressKeyboard,
}) => {
	test("keeps the deck keyboard ring during a take and accepts the next take after a paused resize", async () => {
		await openTable({
			page: liveBindings.page,
			query: "?screen=table&game=last-card&state=king-debt",
			width: 1440,
		});
		const count =
			"Number(document.querySelector('.seat.is-turn .hand').children.length)";
		const before = await liveBindings.page.js(count);
		await focusKeyboard(liveBindings.page, "#draw-card");
		const ring = `(() => {
      const button=document.querySelector('#draw-card'),style=getComputedStyle(button);
      return [button===document.activeElement && button.matches(':focus-visible'),style.outlineStyle,
        parseFloat(style.outlineWidth),style.outlineColor,style.outlineOffset];
    })()`;
		const beforeRing = await liveBindings.page.js(ring);
		assert.ok(beforeRing[0] && beforeRing[1] === "solid" && beforeRing[2] > 0);
		await liveBindings.page.key("Enter");
		const flight =
			"document.querySelector('.dealing-card')?.getAnimations()[0]";
		await until(liveBindings.page, `${flight}?.playState==='running'`);
		assert.deepEqual(await liveBindings.page.js(ring), beforeRing);
		assert.ok(await liveBindings.page.press("document.querySelector('#lamp')"));
		await until(liveBindings.page, `${flight}?.playState==='paused'`);
		await liveBindings.page.send("Emulation.setDeviceMetricsOverride", {
			width: 840,
			height: 900,
			deviceScaleFactor: 1,
			mobile: false,
		});
		await until(
			liveBindings.page,
			"!document.querySelector('#table').hasAttribute('data-moving')",
		);
		await resumeSaved(liveBindings.page);
		await pressKeyboard(liveBindings.page, "#draw-card");
		await until(liveBindings.page, `${flight}?.playState==='running'`);
		await until(
			liveBindings.page,
			"!document.querySelector('#table').hasAttribute('data-moving')",
		);
		assert.equal(await liveBindings.page.js(count), before + 2);
		await pressKeyboard(liveBindings.page, "#pause");
		await until(
			liveBindings.page,
			"document.querySelector('#cover').checkVisibility()",
		);
	});
};

const registerKeepsPlayedCardDiscardsDeckCases = ({
	savedOpening,
	liveBindings,
	resumeSaved,
	pressKeyboard,
	snapshot,
	until,
}) => {
	test("keeps the played card and discards the deck top over 900 ms when its question is missed", async () => {
		const match = reviewPosition(
			collect,
			new URLSearchParams(
				"screen=table&game=last-card&state=your-turn&answers=aloud&seats=2",
			),
			{},
		);
		const { table } = match;
		const play = match.actions("play")[0];
		assert.ok(play);
		const player = table.turnSeat;
		const next = table.seats.find((seat) => seat.id !== player).id;
		const hand = `.seat[data-seat="${player}"] .hand > li`;
		const ids =
			"[...document.querySelectorAll(" +
			JSON.stringify(hand) +
			")].map(row=>row.dataset.card)";
		const top = table.zones.deck[0];
		await savedOpening({ activePage: liveBindings.page, table });
		await resumeSaved(liveBindings.page);
		await pressKeyboard(
			liveBindings.page,
			`${hand}[data-card="${play.id}"] button`,
		);
		await pressKeyboard(liveBindings.page, "#question-window .show-ans");
		await pressKeyboard(liveBindings.page, "[data-verdict-pick=wrong]");
		assert.deepEqual(
			await liveBindings.page.js(ids),
			table.zones[`hand:${player}`],
		);
		assert.equal(await liveBindings.page.js(`${snapshot}.zones.deck[0]`), top);
		const centre = (selector) => {
			const box = document.querySelector(selector).getBoundingClientRect();
			return [box.x + box.width / 2, box.y + box.height / 2];
		};
		const deck = await liveBindings.page.js(`(${centre})(".deck .stack")`);
		await pressKeyboard(
			liveBindings.page,
			"#question-window [data-game-go=next]",
		);
		const flight = pileFlight(top);
		await until(liveBindings.page, `${flight}?.playState==='running'`);
		assert.equal(
			await liveBindings.page.js(`${flight}.effect.getTiming().duration`),
			900,
		);
		const offset = await liveBindings.page.js(`(() => {
      const first=(${flight}).effect.getKeyframes()[0].transform;
      const matrix=new DOMMatrix(first);
      return [matrix.e,matrix.f];
    })()`);
		const pile = await liveBindings.page.js(`(${centre})(".pile-stack")`);
		assert.ok(
			deck.every(
				(coordinate, axis) =>
					Math.abs(pile[axis] + offset[axis] - coordinate) < 2,
			),
			JSON.stringify({ deck, pile, offset }),
		);
		await until(
			liveBindings.page,
			"!document.querySelector('#table').hasAttribute('data-moving')",
		);
		assert.deepEqual(
			await liveBindings.page.js(ids),
			table.zones[`hand:${player}`],
			"the missed card stays in its hand",
		);
		assert.equal(
			await liveBindings.page.js(
				"document.querySelector('.pile-stack .top-card').dataset.card",
			),
			top,
		);
		assert.equal(await liveBindings.page.js(`${snapshot}.turnSeat`), next);
		assert.deepEqual(
			await liveBindings.page.js(`${snapshot}.zones.deck`),
			table.zones.deck.slice(1),
		);
	});
};

const registerHoldsShuffleHalfSecondContinuesCases = ({
	liveBindings,
	resumeButton,
	until,
}) => {
	test("holds the shuffle at half a second and continues through lay before the count", async () => {
		await openTable({
			page: liveBindings.page,
			query:
				"?screen=table&game=last-card&state=deck-shuffled&shuffle-time=500",
			width: 1440,
		});
		const clock = "document.querySelector('.shuffle-card').getAnimations()[0]";
		assert.ok(
			ruleBook.shared.owlVariants.rebuilt.includes(
				await liveBindings.page.js(
					"document.querySelector('.owl-prompt').textContent",
				),
			),
		);
		const held = await liveBindings.page.js(`${clock}.currentTime`);
		assert.equal(Math.round(held), 500);
		await sleep(150);
		assert.equal(await liveBindings.page.js(`${clock}.currentTime`), held);
		assert.equal(
			await liveBindings.page.js(
				"document.querySelector('.deck-left').checkVisibility({visibilityProperty:true,opacityProperty:true})",
			),
			false,
		);
		assert.ok(await liveBindings.page.press("document.querySelector('#lamp')"));
		await sleep(120);
		assert.equal(await liveBindings.page.js(`${clock}.currentTime`), held);
		assert.ok(
			await liveBindings.page.press(
				"document.querySelector('#cover [data-go=resume]')",
			),
		);
		await sleep(200);
		assert.ok((await liveBindings.page.js(`${clock}.currentTime`)) > held);
		await sleep(4100);
		assert.ok(
			await liveBindings.page.js(
				"document.querySelector('.deck-left').checkVisibility({visibilityProperty:true,opacityProperty:true})",
			),
		);
	});
	test("the reduced shuffle crossfades at fixed places with the deck row visible and the card count hidden until the receipt", async () => {
		await liveBindings.page.send("Emulation.setEmulatedMedia", {
			features: [{ name: "prefers-reduced-motion", value: "reduce" }],
		});
		try {
			await openTable({
				page: liveBindings.page,
				query: "?screen=table&game=last-card&state=must-draw",
				width: 360,
				height: 780,
			});
			assert.equal(
				await liveBindings.page.js(
					"document.querySelector('.deck-arrow').getAnimations().length",
				),
				0,
			);
			await openTable({
				page: liveBindings.page,
				query:
					"?screen=table&game=last-card&state=deck-shuffled&shuffle-time=160",
				width: 360,
			});
			const frame = await liveBindings.page.js(`(()=>{
        const layer=document.querySelector('.shuffle-card'),motion=layer.getAnimations()[0];
        return [motion.effect.getTiming().duration,Math.round(motion.currentTime),Math.abs(layer.getBoundingClientRect().x+layer.offsetWidth/2-document.querySelector('.pile-stack').getBoundingClientRect().x-document.querySelector('.pile-stack').offsetWidth/2)<1,
          ...['.deck-left','.title .decks-left'].map(selector=>document.querySelector(selector).checkVisibility({visibilityProperty:true,opacityProperty:true}))];
      })()`);
			assert.deepEqual(frame, [320, 160, true, false, true]);
			assert.ok(
				await liveBindings.page.press("document.querySelector('#lamp')"),
			);
			assert.ok(await liveBindings.page.press(resumeButton));
			await until(
				liveBindings.page,
				"!document.querySelector('.shuffle-card') && document.querySelector('.deck-left').checkVisibility({visibilityProperty:true,opacityProperty:true})",
			);
		} finally {
			await liveBindings.page.send("Emulation.setEmulatedMedia", {
				features: [],
			});
		}
	});
};

const registerStaleSavedGameGivesSingleCases = ({
	liveBindings,
	savedOpening,
	until,
	snapshot,
}) => {
	test("a stale saved game gives a single acknowledgement at the next opening", async () => {
		await openTable({
			page: liveBindings.page,
			query: "?screen=table&game=last-card&state=must-draw",
			width: 1440,
		});
		const { table } = reviewPosition(
			collect,
			new URLSearchParams(
				"screen=table&game=last-card&state=your-turn&seats=2",
			),
			{},
		);
		table.fingerprint = "another-build";
		await savedOpening({ activePage: liveBindings.page, table });
		await until(
			liveBindings.page,
			"document.querySelector('.page-notice:popover-open [data-label=\"notice.lost\"]')",
		);
		await until(
			liveBindings.page,
			"document.querySelector('#main').dataset.screen==='play'",
		);
		const fresh = await liveBindings.page.js(snapshot);
		assert.deepEqual(
			await liveBindings.page.js(
				"Array.from(document.querySelectorAll('.page-notice:popover-open button:not([hidden])'), button => button.textContent.trim())",
			),
			["Got it"],
		);
		assert.ok(
			await liveBindings.page.press(
				"document.querySelector('[data-notice-acknowledge]')",
			),
		);
		await until(
			liveBindings.page,
			"!document.querySelector('.page-notice:popover-open')",
		);
		assert.equal((await liveBindings.page.js(snapshot)).tableId, fresh.tableId);
		assert.equal(fresh.game, table.game);
		assert.notEqual(fresh.tableId, table.tableId);
		assert.equal(fresh.fingerprint, forest.fingerprint);
	});
};

export const registerLanternShuffleAndSavedMotionCases = ({
	pressKeyboard,
	until,
	focusKeyboard,
	resumeSaved,
	savedOpening,
	snapshot,
	resumeButton,
	liveBindings,
}) => {
	registerLightsLanternOpeningHandStartsCases({
		liveBindings,
		pressKeyboard,
		until,
	});
	registerKeepsDeckKeyboardRingDuringCases({
		liveBindings,
		focusKeyboard,
		until,
		resumeSaved,
		pressKeyboard,
	});
	registerKeepsPlayedCardDiscardsDeckCases({
		savedOpening,
		liveBindings,
		resumeSaved,
		pressKeyboard,
		snapshot,
		until,
	});
	registerHoldsShuffleHalfSecondContinuesCases({
		liveBindings,
		resumeButton,
		until,
	});
	registerStaleSavedGameGivesSingleCases({
		liveBindings,
		savedOpening,
		until,
		snapshot,
	});
};
