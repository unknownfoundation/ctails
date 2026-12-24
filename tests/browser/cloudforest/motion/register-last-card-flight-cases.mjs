import assert from "node:assert/strict";
import { test } from "../../shared/support/register-case.mjs";
import { sleep } from "../../shared/support/browser-session.mjs";
import { startGame } from "../support/live-table.mjs";
import { pileFlight } from "../support/read-pile-flight.mjs";

const prepareTableIdNextOpeningForRank = async ({
	openingFor,
	rank,
	savedOpening,
	liveBindings,
	resumeSaved,
	focusKeyboard,
	until,
	snapshot,
	pressKeyboard,
	outcome,
	drawButton,
}) => {
	const { table, id, next } = openingFor(rank);
	await savedOpening({ activePage: liveBindings.page, table });
	await resumeSaved(liveBindings.page);
	const handCard = `.hand li[data-card=${JSON.stringify(id)}]`;
	const centre = (selector) => `(() => {
      const box=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
      return [box.x+box.width/2,box.y+box.height/2];
    })()`;
	// Keyboard focus raises the card with a transition. Measure the take-off from its settled raised position.
	await focusKeyboard(liveBindings.page, `${handCard} button.pick`);
	const raisedCard = `document.querySelector(${JSON.stringify(handCard)})`;
	assert.equal(
		await liveBindings.page.js(
			`Promise.all(${raisedCard}.getAnimations().map(animation=>animation.finished)).then(()=>true)`,
		),
		true,
	);
	const origin = await liveBindings.page.js(centre(`${handCard} .card`));
	const pile = await liveBindings.page.js(centre(".pile-stack"));
	await liveBindings.page.key("Enter");
	const flight = pileFlight(id);
	await until(liveBindings.page, `${flight}?.playState==='running'`);
	assert.equal(
		await liveBindings.page.js(`${flight}.effect.getTiming().duration`),
		900,
	);
	const start = await liveBindings.page.js(`(() => {
      const matrix=new DOMMatrix((${flight}).effect.getKeyframes()[0].transform);
      return [matrix.e,matrix.f];
    })()`);
	assert.ok(
		pile.every(
			(value, axis) => Math.abs(value + start[axis] - origin[axis]) < 2,
		),
	);
	assert.equal(
		await liveBindings.page.js(
			"document.querySelector('#question-window').hidden",
		),
		true,
	);
	assert.equal(
		await liveBindings.page.js(`${snapshot}.answerLeftMs`),
		table.answerMs,
	);
	await until(
		liveBindings.page,
		"!document.querySelector('#question-window').hidden && !document.querySelector('#table').hasAttribute('data-moving')",
	);
	const landed = await liveBindings.page.js(centre(".pile-stack .top-card"));
	assert.ok(pile.every((value, axis) => Math.abs(value - landed[axis]) < 2));
	const figure =
		"document.querySelector('#question-window .timer-figure .timer-chosen').textContent";
	const full = await liveBindings.page.js(figure);
	assert.ok(full);
	await until(liveBindings.page, `${figure}!==${JSON.stringify(full)}`);
	const press = (selector) => pressKeyboard(liveBindings.page, selector);
	await press("#question-window .show-ans");
	await until(
		liveBindings.page,
		"document.querySelector('[data-verdict-pick]')?.checkVisibility()",
	);
	await press(`[data-verdict-pick=${outcome}]`);
	await press(
		'#question-window [data-game-go=next], #question-window button[data-move*="next"]',
	);
	await until(
		liveBindings.page,
		"document.querySelector('.deck-arrow:not([hidden])')?.checkVisibility({visibilityProperty:true})",
	);
	const receiver = rank === "K" ? next : table.turnSeat;
	assert.equal(await liveBindings.page.js(`${snapshot}.turnSeat`), receiver);
	assert.equal(
		await liveBindings.page.js(
			"document.querySelectorAll('.deck-arrow:not([hidden])').length",
		),
		1,
	);
	const hand = `${snapshot}.zones["hand:${receiver}"]`;
	if (rank === "K")
		await liveBindings.page.js(`(()=>{
      const sound=window.CTales.forestSound, original=sound.play.bind(sound);
      if(!sound.isOn()) document.querySelector('.fam-sound').click();
      window.shuffleCues=[];
      sound.play=(name,after)=>{
        const layer=document.querySelector('.shuffle-card');
        if(layer) window.shuffleCues.push({name,at:layer.getAnimations()[0].currentTime});
        return original(name,after);
      };
    })()`);
	const before = await liveBindings.page.js(`${hand}.length`);
	assert.ok(await liveBindings.page.press(drawButton));
	return { next, receiver, hand, before };
};

const checkCues = async ({
	liveBindings,
	snapshot,
	next,
	until,
	resumeButton,
	drawButton,
}) => {
	const cues = await liveBindings.page.js(
		"window.shuffleCues.filter(({name})=>['flip','riffle','knock','deal','count'].includes(name))",
	);
	assert.deepEqual(
		cues.map((cue) => cue.name),
		["flip", "riffle", "riffle", "knock", "deal", "count"],
	);
	const beats = [900, 1220, 2140, 3060, 4160, 4360];
	assert.ok(
		cues.every((cue, index) => Math.abs(cue.at - beats[index]) < 90),
		JSON.stringify(cues),
	);
	assert.equal(
		await liveBindings.page.js(
			`${snapshot}.owed[${JSON.stringify(next)}][0].count`,
		),
		1,
	);
	const deck = await liveBindings.page.js(`${snapshot}.zones.deck`);
	const documentBeforeReload = await liveBindings.page.js(
		"performance.timeOrigin",
	);
	const reload = await liveBindings.page.send("Page.reload");
	assert.equal(reload.message, undefined, reload.message);
	await until(
		liveBindings.page,
		`performance.timeOrigin !== ${documentBeforeReload} && document.querySelector('#table')?.dataset.cover==='paused'`,
		{ navigating: true },
	);
	assert.deepEqual(await liveBindings.page.js(`${snapshot}.zones.deck`), deck);
	assert.ok(await liveBindings.page.press(resumeButton));
	await until(
		liveBindings.page,
		"document.querySelectorAll('.deck-arrow:not([hidden])').length===1",
	);
	assert.ok(await liveBindings.page.press(drawButton));
	await until(
		liveBindings.page,
		`${snapshot}.owed[${JSON.stringify(next)}].length===0`,
	);
	assert.equal(
		await liveBindings.page.js(
			"document.querySelector('.deck-arrow').checkVisibility({visibilityProperty:true})",
		),
		false,
	);
};

const registerPlaysLeafThroughLastDeckCases = ({
	createPlaysLeafThroughLastDeckPressCase,
	liveBindings,
	until,
}) => {
	for (const [rank, outcome] of [
		["7", "wrong"],
		["K", "right"],
	])
		test(
			`plays the ${rank} of leaf through its last deck press`,
			createPlaysLeafThroughLastDeckPressCase({ rank, outcome }),
		);
	const createDealsCardRelocatedDeckPxSeatsCase =
		({ seats, width }) =>
		async () => {
			await startGame(liveBindings.page, {
				game: "last-card",
				seats,
				width,
				seed: 11,
			});
			await until(
				liveBindings.page,
				"document.querySelector('.dealing-card')?.getAnimations().length>0",
			);
			const flights = await liveBindings.page.js(`(() => {
        const centre=box=>({x:box.x+box.width/2,y:box.y+box.height/2});
        const contains=(box,point)=>point.x>=box.left && point.x<=box.right && point.y>=box.top && point.y<=box.bottom;
        const stock=document.querySelector('.deck .stack').getBoundingClientRect();
        return [...document.querySelectorAll('.dealing-card')].map(card=>{
          const motion=card.getAnimations()[0];
          const target=document.querySelector('.hand li[data-card="'+CSS.escape(card.dataset.card)+'"]');
          const hand=target.closest('.hand');
          const bounds=hand.getBoundingClientRect();
          const landing=bounds.width ? bounds : target.closest('.seat').querySelector('.hand-toggle').getBoundingClientRect();
          const now=motion.currentTime, {delay,duration,easing}=motion.effect.getTiming();
          const sample=progress=>{
            motion.currentTime=delay+duration*progress;
            return centre(card.getBoundingClientRect());
          };
          const first=sample(0),middle=sample(.5),last=sample(.999);
          motion.currentTime=now;
          return {id:card.dataset.card,fromStock:contains(stock,first),toHand:contains(landing,last),
            moved:Math.hypot(first.x-middle.x,first.y-middle.y)>1,duration,easing};
        });
      })()`);
			assert.equal(flights.length, seats * 6);
			for (const flight of flights) {
				assert.ok(
					flight.fromStock && flight.toHand && flight.moved,
					JSON.stringify(flight),
				);
				assert.equal(flight.duration, 900);
			}
		};
	for (const width of [360, 1440])
		for (const seats of [2, 4]) {
			test(
				`deals every card from the relocated deck at ${width}px with ${seats} seats`,
				createDealsCardRelocatedDeckPxSeatsCase({ seats, width }),
			);
		}
};

export const registerLastCardFlightCases = ({
	openingFor,
	savedOpening,
	resumeSaved,
	focusKeyboard,
	until,
	snapshot,
	pressKeyboard,
	drawButton,
	resumeButton,
	liveBindings,
}) => {
	const createPlaysLeafThroughLastDeckPressCase =
		({ rank, outcome }) =>
		async () => {
			const { next, receiver, hand, before } =
				await prepareTableIdNextOpeningForRank({
					openingFor,
					rank,
					savedOpening,
					liveBindings,
					resumeSaved,
					focusKeyboard,
					until,
					snapshot,
					pressKeyboard,
					outcome,
					drawButton,
				});
			await until(
				liveBindings.page,
				"document.querySelector('.dealing-card')?.getAnimations().length>0",
			);
			assert.equal(
				await liveBindings.page.js(
					"document.querySelector('.seat.is-turn').dataset.seat",
				),
				receiver,
			);
			await liveBindings.page.js(`${drawButton}.click()`);
			assert.equal(await liveBindings.page.js(`${hand}.length`), before + 1);
			if (rank === "7") {
				await until(
					liveBindings.page,
					"document.activeElement?.hasAttribute('data-quiet-focus')",
				);
				assert.equal(
					await liveBindings.page.js(
						"document.activeElement.closest('.seat').dataset.seat",
					),
					next,
				);
				assert.equal(
					await liveBindings.page.js(
						"document.querySelectorAll('.picked').length",
					),
					0,
				);
				assert.equal(
					await liveBindings.page.js(
						"document.querySelector('.deck-arrow').checkVisibility({visibilityProperty:true})",
					),
					false,
				);
				assert.equal(
					await liveBindings.page.js(
						"document.querySelector('#draw-card').checkVisibility()",
					),
					false,
				);
				return;
			}
			await until(
				liveBindings.page,
				"document.querySelector('.shuffle-card')?.getAnimations()[0]?.currentTime>=500",
			);
			const phases = await liveBindings.page.js(`(()=>{
      const motion=document.querySelector('.shuffle-card').getAnimations()[0].effect;
      const duration=motion.getTiming().duration;
      return motion.getKeyframes().map(frame=>Math.round(frame.computedOffset*duration));
    })()`);
			const settledAtDeck = await liveBindings.page.js(`(()=>{
      const layer=document.querySelector('.shuffle-card'),deck=document.querySelector('.deck .stack');
      const frame=layer.getAnimations()[0].effect.getKeyframes().find(f=>Math.round(f.computedOffset*4360)===2140);
      const dx=new DOMMatrix(frame.transform).e;
      return Math.abs(layer.offsetParent.getBoundingClientRect().x+dx-deck.getBoundingClientRect().x)<1 &&
        document.querySelectorAll('.pile-stack .card').length===1;
    })()`);
			assert.ok(
				settledAtDeck,
				"the packets meet at the deck and only the king remains on the pile",
			);
			const beatsOfShuffle = [
				0, 900, 1220, 1540, 2140, 2460, 3060, 3260, 4160, 4360,
			];
			assert.deepEqual(
				phases.filter((beat) => beatsOfShuffle.includes(beat)),
				beatsOfShuffle,
			);
			assert.ok(
				phases.some((beat) => beat > 1540 && beat < 2140) &&
					phases.some((beat) => beat > 2460 && beat < 3060),
			);
			assert.ok(
				await liveBindings.page.press("document.querySelector('#pause')"),
			);
			const animation =
				"document.querySelector('.shuffle-card').getAnimations()[0]";
			// A requested pause reports "paused" before the browser holds its final frame.
			await until(
				liveBindings.page,
				`${animation}.playState==='paused' && !${animation}.pending`,
			);
			const held = await liveBindings.page.js(`${animation}.currentTime`);
			const cueCount = await liveBindings.page.js("window.shuffleCues.length");
			await sleep(120);
			assert.equal(
				await liveBindings.page.js(`${animation}.currentTime`),
				held,
			);
			assert.equal(
				await liveBindings.page.js("window.shuffleCues.length"),
				cueCount,
			);
			assert.ok(await liveBindings.page.press(resumeButton));
			await until(
				liveBindings.page,
				"!document.querySelector('.shuffle-card') && document.querySelectorAll('.deck-arrow:not([hidden])').length===1",
			);
			await checkCues({
				liveBindings,
				snapshot,
				next,
				until,
				resumeButton,
				drawButton,
			});
		};
	registerPlaysLeafThroughLastDeckCases({
		createPlaysLeafThroughLastDeckPressCase,
		liveBindings,
		until,
	});
};
