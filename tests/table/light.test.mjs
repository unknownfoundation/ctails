// node --test tests/table/light.test.mjs
// The lantern and the hands share one crisp pool shape.
import { initializePageInputs } from "../../src/cloudforest/pages/page-inputs.mjs";
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { openPage } from "../../scripts/look/page.mjs";
import { sleep } from "../lib/browser.mjs";
import {
	openTable,
	setHandCount,
	setSeatInTurn,
	tableWithSeats,
	SEAT_NUMBERS,
} from "./table-page.mjs";
import { pressNext, startGame, waitForReadyTable } from "./live-table.mjs";
import { TABLE_LAYOUT } from "../../src/cloudforest/pages/page-settings.mjs";

initializePageInputs();

const WINDOWS = [
	{ width: 1440, height: 900 },
	{ width: 1440, height: 780 },
	{ width: 1024, height: 768 },
	{ width: 360, height: 740 },
];
const FLATNESS_TOLERANCE = 0.02;
const NOTHING = 0;
const LIGHT_BOX =
	"document.querySelector('.turn-light').getBoundingClientRect().toJSON()";
// a tilted card's box leans off its middle by the sine of its tilt (at most 1.5 degrees, the laid tilt) times half a card's height
const TILT_LEAN = 6;
const ROUNDING = 1;
const GAMES = [
	{ name: "Last card", query: "?state=choose", most: 9 },
	{ name: "Ladder", query: "?game=ladder&state=choose", most: 3 },
	{ name: "Collect", query: "?game=collect&state=ready", most: 6 },
];
// the table in each of its kinds of state: a live table, a question, the pause, and every game's own table
const EVERY_STATE = [
	"?state=choose",
	"?state=played",
	"?state=paused",
	"?game=collect&state=ready",
	"?game=ladder&state=choose",
	"?game=flash&state=pick",
];
const PRESSES_IN_A_ROUND = 40;
const SEATS_IN_A_ROUND = 4;
const { poolHeightShare } = TABLE_LAYOUT.turnLight;
// run in the page: whose question's window is open, by the portraits it shows (none where no window is open)
const WINDOW_OWNERS = `(() => {
  const sheet = document.querySelector('#question-window');
  if (!sheet || sheet.hidden || !sheet.checkVisibility()) return [];
  return [...sheet.querySelectorAll('.question-portraits img')].map(img => img.getAttribute('src').split('/').pop());
})()`;
// run in the page: while the turn passes, where the pool stands (its middle and how much of it shows) in every frame
const WATCH_THE_POOL = (duration) => `new Promise(done => {
  const frames = [], start = performance.now(), pool = document.querySelector('.turn-light');
  const step = () => {
    const box = pool.getBoundingClientRect();
    frames.push({x:box.left+box.width/2,y:box.top+box.height/2,opacity:Number(getComputedStyle(pool).opacity)});
    if (performance.now()-start < ${duration}) requestAnimationFrame(step); else done(frames);
  };
  step();
})`;

// run in the page: the drawn height and width of each light shape
function measureLights() {
	const shapes = [
		[".turn-light", null],
		[".glow", null],
	].flatMap(([selector, pseudo]) =>
		[...document.querySelectorAll(selector)]
			.filter((element) => element.checkVisibility())
			.map((element) => {
				const style = getComputedStyle(element, pseudo);
				return {
					shape: selector + (pseudo ?? ""),
					width: parseFloat(style.width),
					height: parseFloat(style.height),
					elliptical: style.borderRadius === "50%",
				};
			}),
	);
	return {
		shapes,
		centrePools: document.querySelectorAll('[class*="centre-light"]').length,
	};
}
// run in the page: every element of the page and its two pseudo-elements that paints a gradient, a blur, a backdrop blur or a shadow with a blur radius
function findSoftLight() {
	const blurOf = (shadow) =>
		[
			...shadow.matchAll(
				/(?:rgba?\([^)]*\))\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+([\d.]+)px/g,
			),
		].map((match) => Number(match[3]));
	const soft = [];
	let count = 0;
	for (const element of document.querySelectorAll(
		".turn-light, .glow, .stump, .stump *, .table-shade, .table-shade *, .lantern, .lantern *",
	))
		for (const pseudo of [null, "::before", "::after"]) {
			const style = getComputedStyle(element, pseudo);
			count++;
			const reasons = [];
			if (/gradient/.test(style.backgroundImage)) reasons.push("gradient");
			if (/blur/.test(style.filter)) reasons.push("blur filter");
			if (style.backdropFilter !== "none" && style.backdropFilter !== undefined)
				reasons.push("backdrop filter");
			if (blurOf(style.boxShadow).some((blur) => blur > 0))
				reasons.push("soft box shadow");
			if (blurOf(style.textShadow).some((blur) => blur > 0))
				reasons.push("soft text shadow");
			if (
				/drop-shadow\([^)]*\)/.test(style.filter) &&
				blurOf(style.filter.replace(/drop-shadow\(([^)]*)\)/g, "$1")).some(
					(blur) => blur > 0,
				)
			)
				reasons.push("soft drop shadow");
			if (reasons.length)
				soft.push(
					(element.id ||
						element.className?.baseVal ||
						element.className ||
						element.localName) +
						(pseudo ?? "") +
						": " +
						reasons.join(", "),
				);
		}
	return { count, soft: [...new Set(soft)] };
}
// run in the page: the pool under the hand in turn and that hand's row of cards, as boxes. The hand's own box also holds the room
// for a lifted card above its cards (at the places where a card lifts) and for their shadow below, which no light follows; a card
// tilts about its middle, so the row's height is a card's layout height around the middle of the cards' tilted boxes.
function measurePool() {
	const box = (element) => element.getBoundingClientRect().toJSON();
	const hand = document.querySelector(".seat.is-turn .hand");
	const cards = [...hand.querySelectorAll("li:not(.gone,.drawn) .card")];
	const boxes = cards.map(box);
	const middle =
		(Math.min(...boxes.map((card) => card.top)) +
			Math.max(...boxes.map((card) => card.bottom))) /
		2;
	const { left, width } = box(hand);
	return {
		pool: box(document.querySelector(".turn-light")),
		row: {
			left,
			width,
			top: middle - cards[0].offsetHeight / 2,
			height: cards[0].offsetHeight,
		},
	};
}

function readTurn() {
	const pool = document.querySelector(".turn-light").getBoundingClientRect();
	return [...document.querySelectorAll(".seat")]
		.filter((seat) => seat.checkVisibility())
		.map((seat) => {
			const hand = seat.querySelector(".hand");
			const clip = hand.getBoundingClientRect();
			const cards = [...hand.querySelectorAll("li:not(.gone,.drawn) .card")]
				.map((card) => card.getBoundingClientRect())
				.map((card) =>
					clip
						? {
								left: Math.max(card.left, clip.left),
								right: Math.min(card.right, clip.right),
							}
						: card,
				);
			const middle = cards.length
				? (Math.min(...cards.map((c) => c.left)) +
						Math.max(...cards.map((c) => c.right))) /
					2
				: null;
			return {
				seat: seat.dataset.p,
				outlined: seat.getAttribute("aria-current") === "true",
				open: seat.classList.contains("is-turn"),
				animal: seat
					.querySelector(".portrait img")
					?.getAttribute("src")
					.split("/")
					.pop(),
				offset:
					middle === null
						? null
						: Math.abs(middle - (pool.left + pool.width / 2)),
			};
		});
}

async function waitForSpotlight(page, { follow = false } = {}) {
	const settled = await page.js(`(async () => {
    const pool=document.querySelector('.turn-light');
    const deadline=performance.now()+5000;
    while (performance.now()<deadline) {
      const turn=(${readTurn})().find(row=>row.open);
      const held=document.querySelector('#question-window').open && document.querySelector('#table').dataset.engine==='last-card';
      const aligned = !${follow} || held || turn?.offset===null || turn?.offset<=${TILT_LEAN};
      if (aligned && !pool.hasAttribute('data-out') && !document.querySelector('.in-flight,.dealing-card')) return true;
      await new Promise(resolve=>requestAnimationFrame(resolve));
    }
    return false;
  })()`);
	assert.ok(settled, "the hand spotlight settled after the turn");
}

let page;
describe("The table's light", () => {
	before(async () => {
		page = await openPage(process.env.FOREST_BROWSER_PORT);
	});
	after(async () => {
		await page?.close();
	});
	for (const { width, height } of WINDOWS) {
		it(
			"has only the hand and lantern pools at the shared flat ellipse ratio at " +
				width +
				"x" +
				height,
			async () => {
				await openTable(page, "?state=choose", width, height);
				const lights = await page.js(`(${measureLights})()`);
				assert.equal(
					lights.centrePools,
					NOTHING,
					"a pool at the middle of the table",
				);
				assert.ok(
					lights.shapes.some((shape) => shape.shape === ".turn-light"),
					"the pool under the hand",
				);
				assert.ok(
					lights.shapes.some((shape) => shape.shape === ".glow"),
					"the lantern's glow",
				);
				for (const shape of lights.shapes) {
					const ratio = shape.height / shape.width;
					assert.ok(shape.elliptical, shape.shape);
					assert.ok(
						Math.abs(ratio - poolHeightShare) <=
							poolHeightShare * FLATNESS_TOLERANCE,
						shape.shape +
							" is " +
							ratio.toFixed(3) +
							" high to wide, expected " +
							poolHeightShare,
					);
				}
			},
		);
	}
	it("keeps the light, lantern and stump paint crisp in each kind of state", async () => {
		for (const query of EVERY_STATE) {
			await openTable(page, query, 1440);
			const { count, soft } = await page.js(`(${findSoftLight})()`);
			assert.ok(count > 0, query + ": elements examined");
			assert.deepEqual(soft, [], query);
		}
	});
	it("has the pool under the hand as one flat step: no inner ring of light on the bark's own rings", async () => {
		await openTable(page, "?state=choose", 1440);
		const content = await page.js(
			`['::before','::after'].map(pseudo => getComputedStyle(document.querySelector('.turn-light'),pseudo).content)`,
		);
		assert.deepEqual(content, ["none", "none"]);
	});
	it("paints every pool as one flat ellipse in one colour, the deck's pool wider than the shared shape by deckWidenShare", async () => {
		const look =
			"[...document.querySelectorAll('.turn-light,.action-light,.glow')].filter(pool=>getComputedStyle(pool).backgroundColor!=='rgba(0, 0, 0, 0)').map(pool=>{const box=pool.getBoundingClientRect();return {name:pool.className,colour:getComputedStyle(pool).backgroundColor,radius:getComputedStyle(pool).borderRadius,animation:getComputedStyle(pool).animationName,steps:['::before','::after'].map(pseudo=>getComputedStyle(pool,pseudo).content),ratio:box.height/box.width};})";
		await openTable(page, "?state=choose", 1440);
		const handPools = await page.js(look);
		await openTable(page, "?state=must-take", 1440);
		const deckPools = await page.js(look);
		const pools = [...handPools, ...deckPools];
		assert.deepEqual(pools.map((pool) => pool.name).sort(), [
			"action-light",
			"glow",
			"glow",
			"turn-light",
		]);
		for (const pool of pools) {
			assert.equal(pool.radius, "50%", pool.name + " is an ellipse");
			assert.equal(pool.animation, "none", pool.name + " does not fade");
			assert.deepEqual(
				pool.steps,
				["none", "none"],
				pool.name + " has no second step",
			);
		}
		assert.equal(
			new Set(pools.map((pool) => pool.colour)).size,
			1,
			"one colour for every pool: " +
				JSON.stringify(pools.map((pool) => pool.colour)),
		);
		for (const pool of pools)
			assert.ok(
				Math.abs(pool.ratio - poolHeightShare) <=
					poolHeightShare * FLATNESS_TOLERANCE,
				pool.name + " is " + pool.ratio + " high to wide",
			);
	});
	it("keeps the lantern pool and the hand spotlight still in an idle turn", async () => {
		await openTable(page, "?state=choose", 1440);
		const names = `['.glow','.turn-light'].map(selector => getComputedStyle(document.querySelector(selector)).animationName)`;
		assert.deepEqual(await page.js(names), ["none", "none"]);
	});
	it("does not travel or fade from seat to seat: the old pool goes out as the new one comes on", async () => {
		await openTable(page, "?state=choose", 1440);

		const first = await page.js(`(${readTurn})()`);
		const from = await page.js(
			`(() => { const box = document.querySelector('.turn-light').getBoundingClientRect(); return {x:box.left+box.width/2,y:box.top+box.height/2}; })()`,
		);
		const watching = page.js(WATCH_THE_POOL(1500));
		const next = first.find((row) => !row.open);
		assert.ok(next);
		await setSeatInTurn(page, Number(next.seat));
		const frames = await watching;
		const to = await page.js(
			`(() => { const box = document.querySelector('.turn-light').getBoundingClientRect(); return {x:box.left+box.width/2,y:box.top+box.height/2}; })()`,
		);
		assert.ok(
			Math.hypot(to.x - from.x, to.y - from.y) > 50,
			"the pool moved to the next seat: " + first.map((row) => row.seat),
		);
		const near = (frame, place) =>
			Math.hypot(frame.x - place.x, frame.y - place.y) <= 2;
		assert.ok(frames.length > 10, "frames watched");
		for (const frame of frames) {
			assert.equal(
				frame.opacity,
				1,
				"the pool faded: " + JSON.stringify(frame),
			);
			assert.ok(
				near(frame, from) || near(frame, to),
				"the pool travelled: " + JSON.stringify(frame),
			);
		}
		assert.ok(
			frames.some((frame) => near(frame, from)) &&
				frames.some((frame) => near(frame, to)),
			"the light stood at the old seat, then at the next",
		);
		assert.ok(near(frames.at(-1), to), "the light ends at the next seat");
	});
	it("lights only the hand a taken card flies to: the deck's pool is out while the card is in flight", async () => {
		await openTable(page, "?state=must-take", 1440);
		const lit =
			"[...document.querySelectorAll('.turn-light,.action-light')].filter(pool=>getComputedStyle(pool).backgroundColor!=='rgba(0, 0, 0, 0)').map(pool=>pool.className)";
		assert.deepEqual(
			await page.js(lit),
			["action-light"],
			"before the press only the deck is lit",
		);
		await page.js("document.querySelector('#draw-card').focus()");
		await page.key("Enter");
		for (
			let wait = 0;
			wait < 50 &&
			!(await page.js(
				"document.querySelector('.dealing-card')?.getAnimations().length>0",
			));
			wait++
		)
			await sleep(30);
		assert.equal(
			await page.js(
				"document.querySelector('.dealing-card')?.getAnimations().length>0",
			),
			true,
			"the card is in flight",
		);
		assert.deepEqual(
			await page.js(lit),
			["turn-light"],
			"in flight only the receiving hand is lit",
		);
	});
	for (const { width, height } of WINDOWS.filter((view) =>
		[360, 1440].includes(view.width),
	)) {
		it(`keeps the ordinary lantern pool centred on the drawing's foot at ${width} × ${height}`, async () => {
			const states = {
				"last-card": [
					"choose",
					"played",
					"signal10",
					"right",
					"wrong",
					"late",
					"paused",
					"must-take",
					"last-deck",
				],
				collect: [
					"ready",
					"question",
					"signal30",
					"right",
					"wrong",
					"late",
					"paused",
					"must-take",
					"last-deck",
				],
				ladder: [
					"choose",
					"question",
					"signal30",
					"up",
					"down",
					"late",
					"paused",
					"must-take",
					"last-deck",
				],
				flash: ["pick", "question", "late", "paused"],
			};
			for (const [game, phases] of Object.entries(states))
				for (const phase of phases) {
					const query =
						(game === "last-card" ? "?" : "?game=" + game + "&") +
						"state=" +
						phase;
					await openTable(page, query, width, height);
					const pool = await page.js(`(() => {
          const glow=document.querySelector('.heap .glow');
          const lantern=document.querySelector('.heap .lantern');
          const style=getComputedStyle(glow);
          const sample=document.createElement('span');
          sample.style.backgroundColor='var(--turn-light-color)';
          glow.parentElement.append(sample);
          const colour=getComputedStyle(sample).backgroundColor;
          sample.remove();
          const centre=element=>{
            const {x,y,width,height}=element.getBoundingClientRect();
            return [x+width/2,y+height/2];
          };
          const matrix=lantern.getScreenCTM();
          const foot=matrix && new DOMPoint(30,87).matrixTransform(matrix);
          return {shown:glow.checkVisibility({visibilityProperty:true,opacityProperty:true}),colour:style.backgroundColor,
            ordinary:colour,opacity:style.opacity,animation:style.animationName,pool:centre(glow),foot:foot && [foot.x,foot.y],
            oldClock:!!document.querySelector('.heap .time,.heap .t-set,.heap .t-stop')};
        })()`);
					assert.equal(pool.oldClock, false, query);
					assert.equal(pool.shown, game !== "flash", query);
					if (!pool.shown) continue;
					assert.equal(pool.colour, pool.ordinary, query);
					assert.equal(pool.opacity, "1", query);
					assert.equal(pool.animation, "none", query);
					assert.ok(
						Math.hypot(
							pool.pool[0] - pool.foot[0],
							pool.pool[1] - pool.foot[1],
						) <= 2,
						query + " " + JSON.stringify(pool),
					);
				}
		});
	}

	it("keeps the warning pulse planted on the lantern’s foot and inside its shade cutout", async () => {
		for (const { width, height } of WINDOWS.filter((view) =>
			[360, 1440].includes(view.width),
		)) {
			await openTable(page, "?state=signal10", width, height);
			const samples = await page.js(`(() => {
        const lantern=document.querySelector('.heap .lantern');
        const glow=document.querySelector('.heap .glow').getBoundingClientRect();
        const table=document.querySelector('#table').getBoundingClientRect();
        const shade=document.querySelector('.shade-lantern');
        const pulse=lantern.getAnimations().find(animation=>animation.animationName==='pulse');
        pulse.pause();
        const {duration,endTime}=pulse.effect.getComputedTiming();
        return Array.from({length:Math.round(endTime/duration)+1},(_,index)=>{
          pulse.currentTime=index*duration;
          const foot=new DOMPoint(30,87).matrixTransform(lantern.getScreenCTM());
          return {
            distance:Math.hypot(foot.x-glow.x-glow.width/2,foot.y-glow.y-glow.height/2),
            shadeDistance:Math.hypot(foot.x-table.x-shade.cx.baseVal.value,foot.y-table.y-shade.cy.baseVal.value),
            width:lantern.getBoundingClientRect().width
          };
        });
      })()`);
			assert.equal(samples.length, 7, "all six swings of the warning");
			assert.ok(samples[1].width > samples[0].width, "the pulse grows");
			assert.ok(
				samples.every(
					(sample) => sample.distance <= 2 && sample.shadeDistance <= 2,
				),
				width + " " + JSON.stringify(samples),
			);
		}
	});

	it("keeps elapsed time in the title and pause and runs the countdown in the question", async () => {
		await startGame(page, {
			game: "collect",
			seats: 2,
			width: 360,
			answers: "aloud",
		});
		await waitForReadyTable(page);
		const card = ".seat.is-turn .hand .pick:enabled";
		assert.ok(
			await page.js(`(() => {
      const button=document.querySelector(${JSON.stringify(card)});
      button.focus();
      return document.activeElement===button;
    })()`),
		);
		await page.key("Enter");
		const reading = () =>
			page.js(
				"document.querySelector('#question-window[open] .t-fig .s0')?.textContent",
			);
		for (let attempt = 0; attempt < 20 && !(await reading()); attempt++)
			await sleep(50);
		const initial = await reading();
		assert.match(initial, /^\d+:\d\d$/);
		const waitForTick = 1200;
		for (
			let attempt = 0;
			attempt < 60 && (await reading()) === initial;
			attempt++
		)
			await sleep(50);
		assert.notEqual(await reading(), initial, "the real countdown ticked");
		await page.key("Escape");
		for (
			let attempt = 0;
			attempt < 20 &&
			!(await page.js(
				"document.querySelector('#table').hasAttribute('data-pause-window')",
			));
			attempt++
		)
			await sleep(50);
		const elapsed = await page.js(
			`[...document.querySelectorAll('.title .game-elapsed,.pause-clock .game-elapsed')].map(el=>el.textContent)`,
		);
		assert.equal(elapsed.length, 2);
		assert.ok(elapsed.every((value) => /\d+:\d\d$/.test(value)));
		await sleep(waitForTick);
		assert.deepEqual(
			await page.js(
				`[...document.querySelectorAll('.title .game-elapsed,.pause-clock .game-elapsed')].map(el=>el.textContent)`,
			),
			elapsed,
		);
	});

	for (const width of [360, 840, 1440])
		it(`keeps equal air in the centre at ${width}px`, async () => {
			const tolerance = 2;
			for (const game of GAMES)
				for (const seats of [2, 3, 4]) {
					const query =
						game.name === "Ladder" && seats === 3
							? game.query + "&seats=3"
							: tableWithSeats(game.query, seats);
					await openTable(page, query, width);
					const measured = await page.js(`(() => {
        const boxes=['.heap .stack','.heap .pile-stack','.heap .lantern'].map(selector=>document.querySelector(selector).getBoundingClientRect());
        const plates=[...document.querySelectorAll('.seat:not([hidden]) .plate')].map(element=>element.getBoundingClientRect());
        const [deck,,lantern]=boxes;
        const ymax=Math.max(...boxes.map(box=>box.bottom));
        const pool=document.querySelector('.glow').getBoundingClientRect();
        const middle=plate=>plate.top+plate.height/2;
        return { first:boxes[1].left-boxes[0].right, second:boxes[2].left-boxes[1].right,
          poolLevel:pool.top+pool.height/2, deckLevel:middle(deck), lanternTop:lantern.top, deckTop:deck.top,
          beforeHands:ymax<Math.min(...plates.map(plate=>plate.top)), stockClear:pool.left>deck.right };
      })()`);
					assert.ok(
						Math.abs(measured.first - measured.second) <= tolerance,
						query + " " + JSON.stringify(measured),
					);
					const minimum =
						width < 1000
							? TABLE_LAYOUT.centre.stackedGap
							: Math.round(
									TABLE_LAYOUT.leastCardWidth * TABLE_LAYOUT.centre.gapShare,
								);
					assert.ok(
						measured.first >= minimum - tolerance && measured.stockClear,
						query + " " + JSON.stringify(measured),
					);
					if (width === 1440) {
						assert.ok(
							Math.abs(measured.poolLevel - measured.deckLevel) <= tolerance,
							query + " " + JSON.stringify(measured),
						);
						assert.ok(
							measured.lanternTop < measured.deckTop,
							query + " " + JSON.stringify(measured),
						);
					} else
						assert.ok(
							measured.beforeHands,
							query + " " + JSON.stringify(measured),
						);
					if (game.name === "Ladder") {
						const bars =
							await page.js(`[...document.querySelectorAll('.seat:not([hidden]) .rung-bar')].map(bar=>{
          const plate=bar.closest('.plate'), hand=bar.closest('.seat').querySelector('.hand');
          const line=bar.getBoundingClientRect(), box=plate.getBoundingClientRect();
          const cards=hand.getBoundingClientRect();
          return {width:line.width,plate:box.width,gap:line.top-box.bottom,
            clears:!hand.checkVisibility() || line.bottom<=cards.top || line.right<=cards.left || line.top>=cards.bottom };
        })`);
						assert.equal(bars.length, seats);
						for (const bar of bars) {
							assert.ok(
								Math.abs(bar.width - bar.plate) <= tolerance && bar.clears,
								JSON.stringify(bar),
							);
							if (width === 1440)
								assert.ok(
									Math.abs(bar.gap - TABLE_LAYOUT.plateBar.rungOffset) <=
										tolerance,
									JSON.stringify(bar),
								);
						}
					}
				}
		});

	for (const seats of [2, 3, 4])
		it(
			"keeps the lantern pool fixed as the hand spotlight follows the turn among " +
				seats +
				" seats",
			async () => {
				await openTable(
					page,
					tableWithSeats("?state=choose", seats),
					1440,
					900,
				);
				const lantern = () =>
					page.js(
						"document.querySelector('.glow').getBoundingClientRect().toJSON()",
					);
				const before = await lantern();
				assert.ok(before.width && before.height);
				for (const seat of SEAT_NUMBERS[seats]) {
					await setSeatInTurn(page, seat);
					await waitForSpotlight(page, { follow: true });
					const glow = await lantern();
					assert.deepEqual(glow, before);
				}
			},
		);
});

describe("The pool of light under the hand in turn", () => {
	before(async () => {
		page = await openPage(process.env.FOREST_BROWSER_PORT);
	});
	after(async () => {
		await page?.close();
	});
	for (const game of GAMES)
		for (const seatCount of [2, 3, 4])
			for (const { width, height } of WINDOWS.slice(0, 2)) {
				it(
					"follows the active hand across hand sizes: " +
						game.name +
						" with " +
						seatCount +
						" seats at " +
						width +
						"x" +
						height +
						", each seat in turn with one card and with " +
						game.most,
					async () => {
						await openTable(
							page,
							tableWithSeats(game.query, seatCount),
							width,
							height,
						);
						for (const seat of SEAT_NUMBERS[seatCount])
							for (const count of [1, game.most]) {
								await setSeatInTurn(page, seat);
								await setHandCount(page, { seat, count });
								await page.settle();
								await page.js("window.dispatchEvent(new Event('resize'))");
								await waitForSpotlight(page);
								const { pool, row } = await page.js(`(${measurePool})()`);
								const label = "seat " + seat + " with " + count + " cards";
								assert.ok(
									Math.abs(pool.height / pool.width - poolHeightShare) <=
										poolHeightShare * FLATNESS_TOLERANCE,
									label + " has the shared shape",
								);
								assert.ok(
									pool.left <= row.left + ROUNDING &&
										pool.right >= row.left + row.width - ROUNDING,
									label + " covers the row across",
								);
								assert.ok(
									pool.top <= row.top + ROUNDING &&
										pool.bottom >= row.top + row.height - ROUNDING,
									label + " covers the row down",
								);
								assert.ok(
									Math.abs(
										row.left + row.width / 2 - pool.left - pool.width / 2,
									) <= ROUNDING,
									label + " centred across the row",
								);
								assert.ok(
									Math.abs(
										row.top + row.height / 2 - pool.top - pool.height / 2,
									) <= TILT_LEAN,
									label + " centred down the row",
								);
							}
					},
				);
			}
	for (const { name, game } of [
		{ name: "Last card", game: "last-card" },
		{ name: "Ladder", game: "ladder" },
		{ name: "Collect", game: "collect" },
	]) {
		it(
			"follows the one seat that must act, through a round of " +
				name +
				": outline, open hand and pool agree after every press",
			async () => {
				await startGame(page, {
					game,
					seats: SEATS_IN_A_ROUND,
					width: 1440,
					height: 900,
					seed: 11,
				});
				await waitForReadyTable(page);
				await waitForSpotlight(page, { follow: true });
				const seen = new Set();
				let previousLight,
					heldLight,
					heldQuestions = 0;
				for (let presses = 0; presses < PRESSES_IN_A_ROUND; presses++) {
					if (
						await page.js(
							"document.querySelector('#main').dataset.screen === 'end'",
						)
					)
						break;
					const rows = await page.js(`(${readTurn})()`);
					assert.equal(
						rows.filter((row) => row.open).length,
						1,
						"one open hand: " + JSON.stringify(rows),
					);
					const [open] = rows.filter((row) => row.open);
					for (const row of rows.filter((each) => each.outlined))
						assert.equal(
							row.seat,
							open.seat,
							"the outline is on the seat with the open hand",
						);
					// the signals stand on the seat whose question's window is open, never on another seat while that window is open
					const owners = await page.js(WINDOW_OWNERS);
					if (owners.length === 1) {
						assert.equal(
							open.animal,
							owners[0],
							"the open hand is not the seat whose window is open: " +
								JSON.stringify(rows),
						);
						for (const row of rows.filter((each) => each.outlined))
							assert.equal(
								row.animal,
								owners[0],
								"the outline is on another seat while a window is open",
							);
					}
					const light = await page.js(LIGHT_BOX);
					if (game === "last-card" && owners.length) {
						if (!heldLight) {
							assert.equal(
								previousLight?.seat,
								open.seat,
								"the throwing seat owned the pre-throw spotlight",
							);
							heldLight = previousLight.box;
							heldQuestions++;
						}
						for (const side of ["x", "y", "width", "height"])
							assert.ok(
								Math.abs(light[side] - heldLight[side]) <= ROUNDING,
								"the held spotlight moved at " +
									side +
									" while seat " +
									open.seat +
									" answered",
							);
					} else {
						heldLight = undefined;
						previousLight = { seat: open.seat, box: light };
						if (open.offset !== null)
							assert.ok(
								open.offset <= TILT_LEAN,
								"the pool is " +
									open.offset +
									" px from the middle of seat " +
									open.seat +
									"'s cards",
							);
					}
					seen.add(open.seat);
					if (!(await pressNext(page, { settled: true }))) break;
					if (
						!(await page.js(
							"document.querySelector('#main').dataset.screen==='end'",
						))
					)
						await waitForSpotlight(page, { follow: true });
				}
				assert.ok(
					seen.size >= 2,
					"the turn passed through at least two seats: " + [...seen],
				);
				if (game === "last-card")
					assert.ok(heldQuestions > 0, "a thrown card opened a held question");
			},
		);
	}
});
