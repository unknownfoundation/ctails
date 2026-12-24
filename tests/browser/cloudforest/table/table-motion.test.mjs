// Exercise the table as it is presented to a player.
import { startPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import assert from "node:assert/strict";
import { test } from "../../shared/register-case.mjs";
import { openTablePreview } from "./table-preview.mjs";
import { sleep } from "../../shared/browser-session.mjs";
import { startGame } from "./live-table.mjs";
import { forestIndex, openTable } from "./table-page.mjs";

import {
	forest,
	ruleBook,
} from "../../../../src/cloudforest/build/content/page-data.mjs";
import { buildTableEngine as tableEngine } from "../../../../src/cloudforest/features/table/engine/table.mjs";
import { buildReviewPosition as reviewPosition } from "../../../../src/cloudforest/build/review-states/review-position.mjs";
import { collectGame as collect } from "../../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { lastCardGame } from "../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import {
	findCheckpointKey,
	CURRENT_GAME_KEY,
} from "../../../../src/cloudforest/engine/checkpoint-keys.mjs";
import { buildSeatsForTable } from "../../../../src/cloudforest/engine/table-seats.mjs";
import { buildSeededRandom } from "../../../../src/shared/adapters/build-seeded-random.mjs";
import { pileFlight } from "./read-pile-flight.mjs";

startPageInputs();

const openingFor = (rank) => {
	const area = "storage";
	const engine = tableEngine({
		game: lastCardGame,
		rule: ruleBook.games["last-card"],
		shared: ruleBook.shared,
		seeded: buildSeededRandom,
		areaOrder: [area],
		cards: forest.cards.filter((card) => card.area === area),
		fingerprint: forest.fingerprint,
	});
	const seats = buildSeatsForTable(3, ["fox", "owl", "hare"]);
	const draft = {
		game: "last-card",
		way: "aloud",
		seats,
		areas: [area],
		answerSeconds: 120,
	};
	for (let seed = 0; seed < 256; seed++) {
		const { table } = engine.start(draft, {
			now: 0,
			seed,
			tableId: "landing-test",
		});
		const play = engine
			.listLegalActions(table)
			.find(
				({ id }) =>
					table.cardPlaces[id]?.rank === rank &&
					table.cardPlaces[id].suit === "leaf",
			);
		if (!play) continue;
		const next =
			seats[
				(seats.findIndex((seat) => seat.id === table.turnSeat) + 1) %
					seats.length
			].id;
		if (
			!table.zones["hand:" + next].some(
				(id) => table.cardPlaces[id].suit === "leaf",
			)
		)
			continue;
		if (rank === "K") {
			const recyclable = table.zones.deck.splice(1);
			const follow = recyclable.find(
				(id) => table.cardPlaces[id].suit === "leaf",
			);
			if (!follow) continue;
			table.zones.pile.push(
				...recyclable.filter((id) => id !== follow),
				follow,
			);
			table.lastCard.followSuit = "leaf";
			table.lastCard.followCard = follow;
		}
		assert.ok(engine.isCheckpointValid(table));
		return { table, id: play.id, next };
	}
	assert.fail("Expected a legal opening with the " + rank + " of leaf");
};

// Keep the two printed suits distinct so taking the top card's suit fails on a miss.
const judgedFollowCard = (kind) => {
	const cards = forest.cards.filter((card) => card.area === "storage");
	const params = new URLSearchParams({ seats: "2", answers: "aloud" });
	for (let seed = 0; seed < 256; seed++) {
		const position = reviewPosition(lastCardGame, params, { cards, seed });
		const { table } = position;
		const play = position
			.actions("play")
			.find(
				({ id }) =>
					table.cardPlaces[id].kind === kind &&
					(kind === "joker" || table.cardPlaces[id].suit === "leaf"),
			);
		const pile = table.zones.deck.find(
			(id) =>
				table.cardPlaces[id].kind === "king" &&
				table.cardPlaces[id].suit === "cone",
		);
		if (!play || !pile) continue;
		table.zones.deck.splice(table.zones.deck.indexOf(pile), 1);
		table.zones.pile.push(pile);
		table.lastCard.followCard = pile;
		table.lastCard.followSuit = "cone";
		if (kind === "joker") {
			const hand = table.zones["hand:" + table.turnSeat];
			for (const id of hand.filter((id) => id !== play.id)) {
				hand.splice(hand.indexOf(id), 1);
				table.zones.deck.push(id);
				delete table.cardQuestions[id];
			}
		}
		assert.ok(position.canRestore());
		position.move("play", play);
		position.answer(kind === "king" ? "wrong" : "right");
		assert.ok(position.canRestore());
		return position.table;
	}
	assert.fail("Expected a " + kind + " playable over a king of Cone");
};

const until = async (page, expression) => {
	for (let poll = 0; poll < 200; poll++) {
		if (await page.js(expression)) return;
		await sleep(30);
	}
	assert.fail(expression);
};
const savedOpening = async (page, table, width = 1440, height) => {
	const key = findCheckpointKey(table.game);
	const injection = await page.send("Page.addScriptToEvaluateOnNewDocument", {
		source:
			"if(location.pathname===" +
			JSON.stringify(forestIndex.pathname) +
			"){localStorage.setItem(" +
			JSON.stringify(key) +
			"," +
			JSON.stringify(JSON.stringify({ ...table, savedAt: Date.now() })) +
			");" +
			"localStorage.setItem(" +
			JSON.stringify(CURRENT_GAME_KEY) +
			"," +
			JSON.stringify(key) +
			");}",
	});
	try {
		await openTable(page, "", width, height);
	} finally {
		await page.send("Page.removeScriptToEvaluateOnNewDocument", injection);
	}
};
const focusKeyboard = async (page, selector) => {
	const button = "document.querySelector(" + JSON.stringify(selector) + ")";
	await until(
		page,
		button +
			"?.checkVisibility({visibilityProperty:true}) && !" +
			button +
			".disabled && !" +
			button +
			'.closest("[inert]")',
	);
	await page.key("Shift");
	assert.ok(
		await page.js(
			"(" + button + ".focus(), document.activeElement===" + button + ")",
		),
		selector,
	);
};

const pressKeyboard = async (page, selector) => {
	await focusKeyboard(page, selector);
	await page.key("Enter");
};

const resumeSaved = async (page) => {
	await pressKeyboard(page, "#cover [data-go=resume]");
	await until(
		page,
		"document.querySelector('#table').dataset.cover==='' && !document.querySelector('#cover').checkVisibility()",
	);
};

const resumeButton = "document.querySelector('#cover [data-go=resume]')";
const drawButton = "document.querySelector('#draw-card')";
const snapshot =
	"JSON.parse(localStorage.getItem(localStorage.getItem('cloudforest.current-table-key')))";

test.describe("The Forest table in motion", () => {
	let page;
	openTablePreview((preview) => {
		page = preview;
	});
	for (const [game, duration] of [
		["last-card", 900],
		["flash", 600],
	])
		test(game + " deals every face through its flight and mask", async () => {
			await startGame(page, {
				game,
				seats: 2,
				width: 1440,
				height: 900,
				seed: 11,
			});
			await until(
				page,
				"document.querySelector('.dealing-card')?.getAnimations().length>0",
			);
			const flights =
				await page.js(`[...document.querySelectorAll('.dealing-card')].map(flight=>{
      const slot=[...document.querySelectorAll('[data-card]')].find(el=>el!==flight && el.dataset.card===flight.dataset.card && el.querySelector('.card'));
      const animation=flight.getAnimations()[0].effect.getTiming();
      let opacity=1;
      for(let node=slot.querySelector('.card');node && node!==slot;node=node.parentElement) opacity*=Number(getComputedStyle(node).opacity);
      return {duration:animation.duration,delay:animation.delay,opacity};
    })`);
			const token = game === "flash" ? "--dur-board-card" : "--dur-card-move";
			const value = await page.js(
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
				await page.js(
					"getComputedStyle(document.querySelector('.pile-stack')).visibility",
				),
				"hidden",
			);
			assert.ok(
				flights.every((row) => row.duration === duration && row.opacity === 0),
			);
			assert.equal(flights[0].delay, 0);
			assert.ok(flights.at(-1).delay > flights[0].delay);
			await page.send("Emulation.setDeviceMetricsOverride", {
				width: 840,
				height: 900,
				deviceScaleFactor: 1,
				mobile: false,
			});
			await until(
				page,
				"!document.querySelector('.dealing-card') && !document.querySelector('#table').hasAttribute('data-moving')",
			);
			assert.deepEqual(page.errors(), []);
		});
	for (const width of [1440, 360])
		test(
			width + " points down to the outlined deck and hides the arriving face",
			async () => {
				await openTable(
					page,
					"?state=must-take",
					width,
					width === 360 ? 780 : 847,
				);
				const cue = await page.js(`(()=>{
      const arrow=document.querySelector('.deck-arrow');
      const deck=document.querySelector('#draw-card');
      const box=arrow?.getBoundingClientRect();
      return [Boolean(box && box.width && box.bottom<deck.getBoundingClientRect().top),
        getComputedStyle(deck).outlineStyle,arrow?.getAnimations().length>0];
    })()`);
				assert.deepEqual(cue, [true, "solid", true]);
				assert.ok(await page.press("document.querySelector('#draw-card')"));
				await until(
					page,
					"document.querySelector('.dealing-card')?.getAnimations().length>0",
				);
				const flight = await page.js(`(()=>{
      const face=document.querySelector('.dealing-card');
      const arrival=document.querySelector('.hand li[data-card="'+face.dataset.card+'"] .card');
      const timing=face.getAnimations()[0].effect.getTiming();
      return [timing.duration,getComputedStyle(arrival).opacity];
    })()`);
				assert.deepEqual(flight, [900, "0"]);
				await sleep(1100);
				assert.equal(
					await page.js("document.querySelectorAll('.dealing-card').length"),
					0,
				);
				assert.equal(
					await page.js("document.querySelector('.hand .picked')===null"),
					true,
				);
			},
		);
	for (const width of [1440, 360])
		test(
			width +
				" keeps the deck and lantern at the same distance in the two pile games",
			async () => {
				const centres = async (query) => {
					await openTable(page, query, width);
					return page.js(`['.deck .stack','.pile-stack','.heap .lantern'].map(selector=>{
        const box=document.querySelector(selector).getBoundingClientRect();
        return [box.x+box.width/2,box.y+box.height/2,box.width];
      })`);
				};
				const last = await centres("?state=must-take"),
					collect = await centres("?game=collect&state=must-take");
				for (const [deck, pile, lantern] of [last, collect]) {
					assert.ok(pile[2] > 0 && deck[0] < pile[0] && pile[0] < lantern[0]);
				}
				assert.ok(
					Math.abs(last[2][0] - last[0][0] - (collect[2][0] - collect[0][0])) <=
						1,
				);
			},
		);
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
				async () => {
					await savedOpening(page, judgedFollowCard(kind), width, height);
					await resumeSaved(page);
					await pressKeyboard(
						page,
						'#question-window [data-game-go=next], #question-window button[data-move*="next"]',
					);
					await until(
						page,
						"document.querySelector('#question-window').hidden && !document.querySelector('#table').hasAttribute('data-moving')",
					);
					const face = await page.js(`(()=>{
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
					assert.match(face.label, /Follow Cone$/);
				},
			);
		}
	for (const [rank, outcome] of [
		["7", "wrong"],
		["K", "right"],
	])
		test(
			"plays the " + rank + " of leaf through its last deck press",
			async () => {
				const { table, id, next } = openingFor(rank);
				await savedOpening(page, table);
				await resumeSaved(page);
				const handCard = ".hand li[data-card=" + JSON.stringify(id) + "]";
				const centre = (selector) => `(() => {
      const box=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
      return [box.x+box.width/2,box.y+box.height/2];
    })()`;
				// Keyboard focus raises the card with a transition. Measure the take-off from its settled raised position.
				await focusKeyboard(page, handCard + " button.pick");
				const raisedCard =
					"document.querySelector(" + JSON.stringify(handCard) + ")";
				assert.equal(
					await page.js(
						`Promise.all(${raisedCard}.getAnimations().map(animation=>animation.finished)).then(()=>true)`,
					),
					true,
				);
				const origin = await page.js(centre(handCard + " .card"));
				const pile = await page.js(centre(".pile-stack"));
				await page.key("Enter");
				const flight = pileFlight(id);
				await until(page, flight + "?.playState==='running'");
				assert.equal(
					await page.js(flight + ".effect.getTiming().duration"),
					900,
				);
				const start = await page.js(`(() => {
      const matrix=new DOMMatrix((${flight}).effect.getKeyframes()[0].transform);
      return [matrix.e,matrix.f];
    })()`);
				assert.ok(
					pile.every(
						(value, axis) => Math.abs(value + start[axis] - origin[axis]) < 2,
					),
				);
				assert.equal(
					await page.js("document.querySelector('#question-window').hidden"),
					true,
				);
				assert.equal(await page.js(snapshot + ".answerLeftMs"), table.answerMs);
				await until(
					page,
					"!document.querySelector('#question-window').hidden && !document.querySelector('#table').hasAttribute('data-moving')",
				);
				const landed = await page.js(centre(".pile-stack .top-card"));
				assert.ok(
					pile.every((value, axis) => Math.abs(value - landed[axis]) < 2),
				);
				const figure =
					"document.querySelector('#question-window .timer-figure .timer-chosen').textContent";
				const full = await page.js(figure);
				assert.ok(full);
				await until(page, figure + "!==" + JSON.stringify(full));
				const press = (selector) => pressKeyboard(page, selector);
				await press("#question-window .show-ans");
				await until(
					page,
					"document.querySelector('[data-verdict-pick]')?.checkVisibility()",
				);
				await press("[data-verdict-pick=" + outcome + "]");
				await press(
					'#question-window [data-game-go=next], #question-window button[data-move*="next"]',
				);
				await until(
					page,
					"document.querySelector('.deck-arrow:not([hidden])')?.checkVisibility({visibilityProperty:true})",
				);
				const receiver = rank === "K" ? next : table.turnSeat;
				assert.equal(await page.js(snapshot + ".turnSeat"), receiver);
				assert.equal(
					await page.js(
						"document.querySelectorAll('.deck-arrow:not([hidden])').length",
					),
					1,
				);
				const hand = snapshot + '.zones["hand:' + receiver + '"]';
				if (rank === "K")
					await page.js(`(()=>{
      const sound=window.CTales.forestSound, original=sound.play.bind(sound);
      if(!sound.isOn()) document.querySelector('.fam-sound').click();
      window.shuffleCues=[];
      sound.play=(name,after)=>{
        const layer=document.querySelector('.shuffle-card');
        if(layer) window.shuffleCues.push({name,at:layer.getAnimations()[0].currentTime});
        return original(name,after);
      };
    })()`);
				const before = await page.js(hand + ".length");
				assert.ok(await page.press(drawButton));
				await until(
					page,
					"document.querySelector('.dealing-card')?.getAnimations().length>0",
				);
				assert.equal(
					await page.js("document.querySelector('.seat.is-turn').dataset.seat"),
					receiver,
				);
				await page.js(drawButton + ".click()");
				assert.equal(await page.js(hand + ".length"), before + 1);
				if (rank === "7") {
					await until(
						page,
						"document.activeElement?.hasAttribute('data-quiet-focus')",
					);
					assert.equal(
						await page.js(
							"document.activeElement.closest('.seat').dataset.seat",
						),
						next,
					);
					assert.equal(
						await page.js("document.querySelectorAll('.picked').length"),
						0,
					);
					assert.equal(
						await page.js(
							"document.querySelector('.deck-arrow').checkVisibility({visibilityProperty:true})",
						),
						false,
					);
					assert.equal(
						await page.js(
							"document.querySelector('#draw-card').checkVisibility()",
						),
						false,
					);
					return;
				}
				await until(
					page,
					"document.querySelector('.shuffle-card')?.getAnimations()[0]?.currentTime>=500",
				);
				const phases = await page.js(`(()=>{
      const motion=document.querySelector('.shuffle-card').getAnimations()[0].effect;
      const duration=motion.getTiming().duration;
      return motion.getKeyframes().map(frame=>Math.round(frame.computedOffset*duration));
    })()`);
				const settledAtDeck = await page.js(`(()=>{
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
				assert.ok(await page.press("document.querySelector('#pause')"));
				const animation =
					"document.querySelector('.shuffle-card').getAnimations()[0]";
				// A requested pause reports "paused" before the browser holds its final frame.
				await until(
					page,
					animation + ".playState==='paused' && !" + animation + ".pending",
				);
				const held = await page.js(animation + ".currentTime");
				const cueCount = await page.js("window.shuffleCues.length");
				await sleep(120);
				assert.equal(await page.js(animation + ".currentTime"), held);
				assert.equal(await page.js("window.shuffleCues.length"), cueCount);
				assert.ok(await page.press(resumeButton));
				await until(
					page,
					"!document.querySelector('.shuffle-card') && document.querySelectorAll('.deck-arrow:not([hidden])').length===1",
				);
				const cues = await page.js(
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
					await page.js(
						snapshot + ".owed[" + JSON.stringify(next) + "][0].count",
					),
					1,
				);
				const deck = await page.js(snapshot + ".zones.deck");
				await page.send("Page.reload");
				await until(
					page,
					"document.querySelector('#table')?.dataset.cover==='paused'",
				);
				assert.deepEqual(await page.js(snapshot + ".zones.deck"), deck);
				assert.ok(await page.press(resumeButton));
				await until(
					page,
					"document.querySelectorAll('.deck-arrow:not([hidden])').length===1",
				);
				assert.ok(await page.press(drawButton));
				await until(
					page,
					snapshot + ".owed[" + JSON.stringify(next) + "].length===0",
				);
				assert.equal(
					await page.js(
						"document.querySelector('.deck-arrow').checkVisibility({visibilityProperty:true})",
					),
					false,
				);
			},
		);
	for (const width of [360, 1440])
		for (const seats of [2, 4]) {
			test(`deals every card from the relocated deck at ${width}px with ${seats} seats`, async () => {
				await startGame(page, { game: "last-card", seats, width, seed: 11 });
				await until(
					page,
					"document.querySelector('.dealing-card')?.getAnimations().length>0",
				);
				const flights = await page.js(`(() => {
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
			});
		}

	test("lights the lantern before the opening hand starts to fly", async () => {
		await openTable(page, "?step=3&game=last-card&seats=2", 1440);
		await pressKeyboard(page, "#start");
		const dark = "document.querySelector('#table .dark')";
		const glass =
			"getComputedStyle(document.querySelector('#table .heap .lantern')).getPropertyValue('--glass').trim()";
		await until(
			page,
			dark +
				".checkVisibility() && getComputedStyle(" +
				dark +
				").opacity==='1'",
		);
		const unlit = await page.js(glass);
		const lit =
			glass +
			"!==" +
			JSON.stringify(unlit) +
			" && Number(getComputedStyle(" +
			dark +
			").opacity)<1";
		await until(page, lit + " && " + dark + ".checkVisibility()");
		assert.equal(
			await page.js("document.querySelectorAll('.dealing-card').length"),
			0,
		);
		await until(
			page,
			"document.querySelector('.dealing-card')?.getAnimations().length>0",
		);
		assert.equal(await page.js(dark + ".checkVisibility()"), false);
		const flight =
			"document.querySelector('.dealing-card')?.getAnimations()[0]";
		await pressKeyboard(page, "#over");
		await until(
			page,
			flight + "?.playState==='paused' && !" + flight + ".pending",
		);
		assert.ok(
			await page.js(
				"document.activeElement.matches('#leave [data-go=resume]')",
			),
		);
		const at = await page.js(flight + ".currentTime");
		await sleep(120);
		assert.equal(await page.js(flight + ".currentTime"), at);
		await pressKeyboard(page, "#leave [data-go=resume]");
		await until(
			page,
			"document.querySelector('#table').dataset.cover==='' && !document.querySelector('#leave').open",
		);
		const focus = await page.js(`(() => {
      const button=document.querySelector('#over'),style=getComputedStyle(button);
      return button===document.activeElement && button.checkVisibility({visibilityProperty:true}) &&
        button.matches(':focus-visible') && style.outlineStyle!=='none' && parseFloat(style.outlineWidth)>0;
    })()`);
		assert.ok(
			focus,
			"Keep playing restores visible keyboard focus to End game during the opening deal",
		);
		await until(page, flight + "?.currentTime>" + at);
		await pressKeyboard(page, "#over");
		await until(
			page,
			flight + "?.playState==='paused' && !" + flight + ".pending",
		);
		await pressKeyboard(page, "#leave .leave-button");
		await until(page, "document.activeElement.id==='setup-heading'");
		assert.equal(
			await page.js("document.querySelectorAll('.dealing-card').length"),
			0,
		);
	});
	test("keeps the deck keyboard ring during a take and accepts the next take after a paused resize", async () => {
		await openTable(page, "?state=king-take", 1440);
		const count =
			"Number(document.querySelector('.seat.is-turn .hand').children.length)";
		const before = await page.js(count);
		await focusKeyboard(page, "#draw-card");
		const ring = `(() => {
      const button=document.querySelector('#draw-card'),style=getComputedStyle(button);
      return [button===document.activeElement && button.matches(':focus-visible'),style.outlineStyle,
        parseFloat(style.outlineWidth),style.outlineColor,style.outlineOffset];
    })()`;
		const beforeRing = await page.js(ring);
		assert.ok(beforeRing[0] && beforeRing[1] === "solid" && beforeRing[2] > 0);
		await page.key("Enter");
		const flight =
			"document.querySelector('.dealing-card')?.getAnimations()[0]";
		await until(page, flight + "?.playState==='running'");
		assert.deepEqual(await page.js(ring), beforeRing);
		assert.ok(await page.press("document.querySelector('#lamp')"));
		await until(page, flight + "?.playState==='paused'");
		await page.send("Emulation.setDeviceMetricsOverride", {
			width: 840,
			height: 900,
			deviceScaleFactor: 1,
			mobile: false,
		});
		await until(
			page,
			"!document.querySelector('#table').hasAttribute('data-moving')",
		);
		await resumeSaved(page);
		await pressKeyboard(page, "#draw-card");
		await until(page, flight + "?.playState==='running'");
		await until(
			page,
			"!document.querySelector('#table').hasAttribute('data-moving')",
		);
		assert.equal(await page.js(count), before + 2);
		await pressKeyboard(page, "#pause");
		await until(page, "document.querySelector('#cover').checkVisibility()");
	});
	test("keeps the played card and discards the deck top over 900 ms when its question is missed", async () => {
		const match = reviewPosition(
			collect,
			new URLSearchParams("answers=aloud&seats=2"),
		);
		const { table } = match;
		const play = match.actions("play")[0];
		assert.ok(play);
		const player = table.turnSeat;
		const next = table.seats.find((seat) => seat.id !== player).id;
		const hand = '.seat[data-seat="' + player + '"] .hand > li';
		const ids =
			"[...document.querySelectorAll(" +
			JSON.stringify(hand) +
			")].map(row=>row.dataset.card)";
		const top = table.zones.deck[0];
		await savedOpening(page, table);
		await resumeSaved(page);
		await pressKeyboard(page, hand + '[data-card="' + play.id + '"] button');
		await pressKeyboard(page, "#question-window .show-ans");
		await pressKeyboard(page, "[data-verdict-pick=wrong]");
		assert.deepEqual(await page.js(ids), table.zones["hand:" + player]);
		assert.equal(await page.js(snapshot + ".zones.deck[0]"), top);
		const centre = (selector) => {
			const box = document.querySelector(selector).getBoundingClientRect();
			return [box.x + box.width / 2, box.y + box.height / 2];
		};
		const deck = await page.js("(" + centre + ')(".deck .stack")');
		await pressKeyboard(page, "#question-window [data-game-go=next]");
		const flight = pileFlight(top);
		await until(page, flight + "?.playState==='running'");
		assert.equal(await page.js(flight + ".effect.getTiming().duration"), 900);
		const offset = await page.js(`(() => {
      const first=(${flight}).effect.getKeyframes()[0].transform;
      const matrix=new DOMMatrix(first);
      return [matrix.e,matrix.f];
    })()`);
		const pile = await page.js("(" + centre + ')(".pile-stack")');
		assert.ok(
			deck.every(
				(coordinate, axis) =>
					Math.abs(pile[axis] + offset[axis] - coordinate) < 2,
			),
			JSON.stringify({ deck, pile, offset }),
		);
		await until(
			page,
			"!document.querySelector('#table').hasAttribute('data-moving')",
		);
		assert.deepEqual(
			await page.js(ids),
			table.zones["hand:" + player],
			"the missed card stays in its hand",
		);
		assert.equal(
			await page.js(
				"document.querySelector('.pile-stack .top-card').dataset.card",
			),
			top,
		);
		assert.equal(await page.js(snapshot + ".turnSeat"), next);
		assert.deepEqual(
			await page.js(snapshot + ".zones.deck"),
			table.zones.deck.slice(1),
		);
	});
	test("holds the shuffle at half a second and continues through lay before the count", async () => {
		await openTable(page, "?state=shuffle&at=500", 1440);
		const clock = "document.querySelector('.shuffle-card').getAnimations()[0]";
		assert.ok(
			ruleBook.shared.owlVariants.rebuilt.includes(
				await page.js("document.querySelector('.owl-prompt').textContent"),
			),
		);
		const held = await page.js(clock + ".currentTime");
		assert.equal(Math.round(held), 500);
		await sleep(150);
		assert.equal(await page.js(clock + ".currentTime"), held);
		assert.equal(
			await page.js(
				"document.querySelector('.deck-left').checkVisibility({visibilityProperty:true,opacityProperty:true})",
			),
			false,
		);
		assert.ok(await page.press("document.querySelector('#lamp')"));
		await sleep(120);
		assert.equal(await page.js(clock + ".currentTime"), held);
		assert.ok(
			await page.press("document.querySelector('#cover [data-go=resume]')"),
		);
		await sleep(200);
		assert.ok((await page.js(clock + ".currentTime")) > held);
		await sleep(4100);
		assert.ok(
			await page.js(
				"document.querySelector('.deck-left').checkVisibility({visibilityProperty:true,opacityProperty:true})",
			),
		);
	});
	test("the reduced shuffle crossfades at fixed places with the deck row visible and the card count hidden until the receipt", async () => {
		await page.send("Emulation.setEmulatedMedia", {
			features: [{ name: "prefers-reduced-motion", value: "reduce" }],
		});
		try {
			await openTable(page, "?state=must-take", 360, 780);
			assert.equal(
				await page.js(
					"document.querySelector('.deck-arrow').getAnimations().length",
				),
				0,
			);
			await openTable(page, "?state=shuffle&at=160", 360);
			const frame = await page.js(`(()=>{
        const layer=document.querySelector('.shuffle-card'),motion=layer.getAnimations()[0];
        return [motion.effect.getTiming().duration,Math.round(motion.currentTime),Math.abs(layer.getBoundingClientRect().x+layer.offsetWidth/2-document.querySelector('.pile-stack').getBoundingClientRect().x-document.querySelector('.pile-stack').offsetWidth/2)<1,
          ...['.deck-left','.title .decks-left'].map(selector=>document.querySelector(selector).checkVisibility({visibilityProperty:true,opacityProperty:true}))];
      })()`);
			assert.deepEqual(frame, [320, 160, true, false, true]);
			assert.ok(await page.press("document.querySelector('#lamp')"));
			assert.ok(await page.press(resumeButton));
			await until(
				page,
				"!document.querySelector('.shuffle-card') && document.querySelector('.deck-left').checkVisibility({visibilityProperty:true,opacityProperty:true})",
			);
		} finally {
			await page.send("Emulation.setEmulatedMedia", { features: [] });
		}
	});
	test("a stale saved game gives a single acknowledgement at the next opening", async () => {
		await openTable(page, "?state=must-take", 1440);
		const { table } = reviewPosition(collect, new URLSearchParams("seats=2"));
		table.fingerprint = "another-build";
		await savedOpening(page, table);
		await until(
			page,
			"document.querySelector('.page-notice:popover-open [data-label=\"notice.lost\"]')",
		);
		await until(
			page,
			"document.querySelector('#main').dataset.screen==='play'",
		);
		const fresh = await page.js(snapshot);
		assert.deepEqual(
			await page.js(
				"Array.from(document.querySelectorAll('.page-notice:popover-open button:not([hidden])'), button => button.textContent.trim())",
			),
			["Got it"],
		);
		assert.ok(
			await page.press("document.querySelector('[data-notice-acknowledge]')"),
		);
		await until(page, "!document.querySelector('.page-notice:popover-open')");
		assert.equal((await page.js(snapshot)).tableId, fresh.tableId);
		assert.equal(fresh.game, table.game);
		assert.notEqual(fresh.tableId, table.tableId);
		assert.equal(fresh.fingerprint, forest.fingerprint);
	});
});
