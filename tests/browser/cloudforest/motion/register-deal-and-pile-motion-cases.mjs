import assert from "node:assert/strict";
import { test } from "../../shared/support/register-case.mjs";
import { sleep } from "../../shared/support/browser-session.mjs";
import { startGame } from "../support/live-table.mjs";
import { openTable } from "../support/table-page.mjs";

const registerDealsFaceThroughFlightMaskCases = ({ liveBindings, until }) => {
	const createDealsFaceThroughFlightMaskCase =
		({ game, duration }) =>
		async () => {
			await startGame(liveBindings.page, {
				game,
				seats: 2,
				width: 1440,
				height: 900,
				seed: 11,
			});
			await until(
				liveBindings.page,
				"document.querySelector('.dealing-card')?.getAnimations().length>0",
			);
			const flights =
				await liveBindings.page.js(`[...document.querySelectorAll('.dealing-card')].map(flight=>{
      const slot=[...document.querySelectorAll('[data-card]')].find(el=>el!==flight && el.dataset.card===flight.dataset.card && el.querySelector('.card'));
      const animation=flight.getAnimations()[0].effect.getTiming();
      let opacity=1;
      for(let node=slot.querySelector('.card');node && node!==slot;node=node.parentElement) opacity*=Number(getComputedStyle(node).opacity);
      return {duration:animation.duration,delay:animation.delay,opacity};
    })`);
			const token = game === "flash" ? "--dur-board-card" : "--dur-card-move";
			const value = await liveBindings.page.js(
				'getComputedStyle(document.querySelector("#table")).getPropertyValue(' +
					JSON.stringify(token) +
					").trim()",
			);
			assert.equal(
				parseFloat(value) * (value.endsWith("ms") ? 1 : 1000),
				duration,
			);
			assert.ok(flights.length > 1);
			assert.equal(
				await liveBindings.page.js(
					"getComputedStyle(document.querySelector('.pile-stack')).visibility",
				),
				"hidden",
			);
			assert.ok(
				flights.every((row) => row.duration === duration && row.opacity === 0),
			);
			assert.equal(flights[0].delay, 0);
			assert.ok(flights.at(-1).delay > flights[0].delay);
			await liveBindings.page.send("Emulation.setDeviceMetricsOverride", {
				width: 840,
				height: 900,
				deviceScaleFactor: 1,
				mobile: false,
			});
			await until(
				liveBindings.page,
				"!document.querySelector('.dealing-card') && !document.querySelector('#table').hasAttribute('data-moving')",
			);
			assert.deepEqual(liveBindings.page.errors(), []);
		};
	for (const [game, duration] of [
		["last-card", 900],
		["flash", 600],
	])
		test(
			`${game} deals every face through its flight and mask`,
			createDealsFaceThroughFlightMaskCase({ game, duration }),
		);
};

const registerPointsDownOutlinedDeckHidesCases = ({ liveBindings, until }) => {
	const createPointsDownOutlinedDeckHidesArrivingCase =
		({ width }) =>
		async () => {
			await openTable({
				page: liveBindings.page,
				query: "?screen=table&game=last-card&state=must-draw",
				width,
				height: width === 360 ? 780 : 847,
			});
			const cue = await liveBindings.page.js(`(()=>{
      const arrow=document.querySelector('.deck-arrow');
      const deck=document.querySelector('#draw-card');
      const box=arrow?.getBoundingClientRect();
      return [Boolean(box && box.width && box.bottom<deck.getBoundingClientRect().top),
        getComputedStyle(deck).outlineStyle,arrow?.getAnimations().length>0];
    })()`);
			assert.deepEqual(cue, [true, "solid", true]);
			assert.ok(
				await liveBindings.page.press("document.querySelector('#draw-card')"),
			);
			await until(
				liveBindings.page,
				"document.querySelector('.dealing-card')?.getAnimations().length>0",
			);
			const flight = await liveBindings.page.js(`(()=>{
      const face=document.querySelector('.dealing-card');
      const arrival=document.querySelector('.hand li[data-card="'+face.dataset.card+'"] .card');
      const timing=face.getAnimations()[0].effect.getTiming();
      return [timing.duration,getComputedStyle(arrival).opacity];
    })()`);
			assert.deepEqual(flight, [900, "0"]);
			await sleep(1100);
			assert.equal(
				await liveBindings.page.js(
					"document.querySelectorAll('.dealing-card').length",
				),
				0,
			);
			assert.equal(
				await liveBindings.page.js(
					"document.querySelector('.hand .picked')===null",
				),
				true,
			);
		};
	for (const width of [1440, 360])
		test(
			`${width} points down to the outlined deck and hides the arriving face`,
			createPointsDownOutlinedDeckHidesArrivingCase({ width }),
		);
	const createKeepsDeckLanternSameDistanceTwoCase =
		({ width }) =>
		async () => {
			const centres = async (query) => {
				await openTable({ page: liveBindings.page, query, width });
				return liveBindings.page.js(`['.deck .stack','.pile-stack','.heap .lantern'].map(selector=>{
        const box=document.querySelector(selector).getBoundingClientRect();
        return [box.x+box.width/2,box.y+box.height/2,box.width];
      })`);
			};
			const last = await centres(
					"?screen=table&game=last-card&state=must-draw",
				),
				collectCentres = await centres(
					"?screen=table&game=collect&state=must-draw",
				);
			for (const [deck, pile, lantern] of [last, collectCentres]) {
				assert.ok(pile[2] > 0 && deck[0] < pile[0] && pile[0] < lantern[0]);
			}
			assert.ok(
				Math.abs(
					last[2][0] -
						last[0][0] -
						(collectCentres[2][0] - collectCentres[0][0]),
				) <= 1,
			);
		};
	for (const width of [1440, 360])
		test(
			width +
				" keeps the deck and lantern at the same distance in the two pile games",
			createKeepsDeckLanternSameDistanceTwoCase({ width }),
		);
};

const registerKeepsConePlayerPressesContinueCases = ({
	savedOpening,
	liveBindings,
	judgedFollowCard,
	resumeSaved,
	pressKeyboard,
	until,
	caseFollowConePattern,
}) => {
	const createKeepsConePlayerPressesContinueCase =
		({ kind, width, height }) =>
		async () => {
			await savedOpening({
				activePage: liveBindings.page,
				table: judgedFollowCard(kind),
				width,
				height,
			});
			await resumeSaved(liveBindings.page);
			await pressKeyboard(
				liveBindings.page,
				'#question-window [data-game-go=next], #question-window button[data-move*="next"]',
			);
			await until(
				liveBindings.page,
				"document.querySelector('#question-window').hidden && !document.querySelector('#table').hasAttribute('data-moving')",
			);
			const face = await liveBindings.page.js(`(()=>{
        const card=document.querySelector('.pile .top-card .card');
        // a joker wears the suit it was named in its own corner; a king's followed suit stands in a mark beside its face
        const sign=card.querySelector(card.dataset.kind==='joker' ? '.corner .sign' : '.follow-mark .suit-sign');
        const label=card.closest('.pile').getAttribute('aria-label');
        const box=sign?.getBoundingClientRect(),top=card.getBoundingClientRect();
        return {kind:card.dataset.kind,suit:card.dataset.suit,mark:sign?.dataset.suit ?? null,label,
          inside:Boolean(box && box.width>0 && box.right<=top.right && box.top>=top.top && box.bottom<=top.bottom &&
            (card.dataset.kind==='joker' ? box.left>=top.left : box.left>top.left+top.width/2))};
      })()`);
			assert.deepEqual(
				[face.kind, face.suit, face.mark, face.inside],
				[kind, kind === "king" ? "leaf" : "joker", "cone", true],
			);
			assert.match(face.label, caseFollowConePattern);
		};
	for (const [width, height] of [
		[360, 780],
		[1440, 847],
	])
		for (const kind of ["king", "joker"]) {
			test(
				width +
					" keeps Cone on the " +
					kind +
					" when the player presses Continue",
				createKeepsConePlayerPressesContinueCase({ kind, width, height }),
			);
		}
};

export const registerDealAndPileMotionCases = ({
	until,
	savedOpening,
	judgedFollowCard,
	resumeSaved,
	pressKeyboard,
	followConePattern: caseFollowConePattern,
	liveBindings,
}) => {
	registerDealsFaceThroughFlightMaskCases({ liveBindings, until });
	registerPointsDownOutlinedDeckHidesCases({ liveBindings, until });
	registerKeepsConePlayerPressesContinueCases({
		savedOpening,
		liveBindings,
		judgedFollowCard,
		resumeSaved,
		pressKeyboard,
		until,
		caseFollowConePattern,
	});
};
