// node --test tests/table/flash-board.test.mjs
// Flash's board is a board of cards: each place is the card every game plays with, laid by hand at its own steady tilt, with what the card is
// worth, as the engine reckons it, in its corner. The whole board stands in the window at 1440 and scrolls as the page at 360; a place keeps
// its box as cards are asked.
import { initializePageInputs } from "../../src/cloudforest/pages/page-inputs.mjs";
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { sleep } from "../lib/browser.mjs";
import { openPage } from "../../scripts/look/page.mjs";
import { forest } from "../../src/cloudforest/pages/page-data.mjs";
import { layoutTable } from "../../src/cloudforest/features/table/managers/table-layout.mjs";
import { openTable } from "./table-page.mjs";
import { pressNext, startGame } from "./live-table.mjs";

initializePageInputs();

const BOARD = "?game=flash&state=pick";
const PHONE = 360;
const DESKTOP = 1440;
const PLACES = 20;
const ROUNDING = 1;
const TARGET_AT_LEAST = 24;
// the ten columns at 76 px the large board used to lay
const FORMER_WIDE_CARD = 76;
const FLASH_POINTS = { low: 100, middle: 200, court: 300, ace: 300 };

// run in the page: each place of the board as laid out (its box without the tilt), what it holds, and where the page can scroll
function readBoard() {
	const places = [...document.querySelectorAll(".flash-board > li")];
	const root = document.documentElement;
	const scrollsInside = [];
	for (
		let node = document.querySelector(".flash-board").parentElement;
		node && node !== root;
		node = node.parentElement
	) {
		if (
			/(auto|scroll)/.test(
				getComputedStyle(node).overflowY + getComputedStyle(node).overflowX,
			) &&
			(node.scrollHeight > node.clientHeight + 1 ||
				node.scrollWidth > node.clientWidth + 1)
		) {
			scrollsInside.push(node.className || node.tagName);
		}
	}
	return {
		places: places.map((place) => {
			const card = place.querySelector(".card");
			const box = place.getBoundingClientRect();
			return {
				id: place.dataset.card,
				recordId: place.dataset.recordId,
				x: place.offsetLeft,
				y: place.offsetTop,
				width: place.offsetWidth,
				height: place.offsetHeight,
				card: Boolean(card),
				seal: Boolean(card?.querySelector(".sp")),
				corner: card?.querySelector(".corner .rk")?.textContent.trim() ?? null,
				sign: Boolean(card?.querySelector(".corner .sign")),
				area: card?.querySelector(".caption")?.textContent.trim() ?? null,
				captionWidth: card?.querySelector(".caption")?.offsetWidth ?? 0,
				turned: Boolean(place.querySelector(".cb")),
				button: Boolean(place.querySelector("button")),
				name: place.querySelector("button")?.getAttribute("aria-label") ?? null,
				tilt: place.style.getPropertyValue("--laid-share"),
				inWindow:
					box.left >= 0 &&
					box.right <= innerWidth &&
					box.top >= 0 &&
					box.bottom <= innerHeight,
				target: Math.min(place.offsetWidth, place.offsetHeight),
			};
		}),
		// the family foot stands under the table, below the first screenful; only the table itself must fit the window
		sideways: root.scrollWidth - innerWidth,
		vertical: root.scrollHeight - innerHeight,
		scrollsInside,
		tableOverflow:
			document.querySelector("#table").getBoundingClientRect().bottom +
			scrollY -
			innerHeight,
		plates: [...document.querySelectorAll(".seat .plate")]
			.filter((plate) => plate.checkVisibility())
			.map((plate) => plate.getBoundingClientRect().toJSON()),
		board: document
			.querySelector(".flash-board")
			.getBoundingClientRect()
			.toJSON(),
		captions: [...document.querySelectorAll(".flash-board .caption")].filter(
			(caption) => caption.checkVisibility(),
		).length,
		flights: document.querySelectorAll(".dealing-card").length,
		flightLabels: [
			...document.querySelectorAll(
				".dealing-card :is(.caption,.field [data-label])",
			),
		].filter((label) => label.checkVisibility()).length,
		cardWidth: parseFloat(
			getComputedStyle(document.querySelector("#table")).getPropertyValue(
				"--table-hand-width",
			),
		),
	};
}
const overlap = (a, b) =>
	a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

let page;
describe("Flash's board of cards", () => {
	before(async () => {
		page = await openPage(process.env.FOREST_BROWSER_PORT);
	});
	after(async () => {
		await page?.close();
	});
	for (const width of [PHONE, DESKTOP]) {
		it(
			"F03 shows hours, minutes and seconds and freezes at Pause at " + width,
			async () => {
				await startGame(page, { game: "flash", seats: 2, width });
				const readClock = (selector) =>
					page.js(`(() => {
        const time=document.querySelector('${selector}');
        return {visible:time.checkVisibility({visibilityProperty:true}),reading:time.textContent,
          seconds:time.dateTime,animations:time.getAnimations({subtree:true}).length};
      })()`);
				const running = await readClock(".title .game-elapsed");
				// FW.09 includes seconds in the heading clock.
				assert.match(running.reading, /^\d{2,}:\d{2}:\d{2}$/);
				assert.ok(running.visible, JSON.stringify(running));
				assert.equal(running.animations, 0);
				await page.js('document.querySelector("#pause").focus()');
				await page.key("Enter");
				for (
					let attempt = 0;
					attempt < 20 &&
					!(await page.js(
						'document.querySelector("#table").dataset.cover==="paused"',
					));
					attempt++
				)
					await sleep(50);
				assert.equal(
					await page.js('document.querySelector("#table").dataset.cover'),
					"paused",
				);
				// OX.21 puts the reading in the one window, where OX.22 keeps it steady.
				const paused = await readClock(".pause-clock .game-elapsed");
				assert.ok(paused.visible);
				assert.equal(paused.animations, 0);
				await sleep(1100);
				assert.deepEqual(await readClock(".pause-clock .game-elapsed"), paused);
			},
		);

		it(
			"5.06 makes every place of the board the card of the other games, worth the engine's figure, at " +
				width,
			async () => {
				await openTable(page, BOARD, width);
				const { places } = await page.js(`(${readBoard})()`);
				assert.equal(places.length, PLACES);
				for (const place of places) {
					const record = forest.cards.find(
						(card) => card.id === place.recordId,
					);
					assert.ok(record, place.id + " has an exported question");
					const worth = String(FLASH_POINTS[record.band]);
					assert.ok(
						place.card && place.button,
						place.id + " is a card on a button",
					);
					assert.equal(place.corner, worth, place.id);
					assert.ok(place.sign, place.id + " keeps its sign beside the worth");
					assert.ok(
						!place.seal,
						place.id + " wears the seal of Last card's effects",
					);
					assert.equal(place.area, forest.areaNames[record.area], place.id);
					assert.ok(
						place.name.startsWith(worth + " points"),
						place.id + ' is named "' + place.name + '"',
					);
					assert.notEqual(place.tilt, "", place.id + " lies at its own tilt");
				}
				assert.ok(
					new Set(places.map((place) => place.tilt)).size > 1,
					"the cards do not all lie at one tilt",
				);
				const text = await page.js(
					'document.querySelector(".centre").textContent',
				);
				assert.doesNotMatch(
					text,
					/points/i,
					'no loose word "points" stands over the board',
				);
			},
		);
	}
	for (const width of [PHONE, DESKTOP]) {
		it("5.05 centres a partial last row at " + width, async () => {
			await openTable(
				page,
				width === PHONE ? BOARD + "&seats=3" : BOARD,
				width,
			);
			if (width === DESKTOP) {
				// Standard desktop boards fill their rows. Exercise the partial-row layout without changing a rule.
				await page.js(
					"document.querySelector('.flash-board').lastElementChild.remove()",
				);
			}
			const { places, plates, board } = await page.js(`(${readBoard})()`);
			const centre = (row) => (row[0].x + row.at(-1).x + row.at(-1).width) / 2;
			const first = places.filter((place) => place.y === places[0].y);
			const last = places.filter((place) => place.y === places.at(-1).y);
			assert.ok(last.length < first.length);
			if (width === PHONE) assert.equal(last.length, 2);
			assert.ok(
				Math.abs(centre(first) - centre(last)) <= ROUNDING,
				"last row centre",
			);
			assert.ok(
				plates.every((plate) => !overlap(plate, board)),
				"board clears the plates",
			);
		});

		it(
			"5.06 F.A1 offers points as the only label with captions off at " + width,
			async () => {
				await startGame(page, {
					game: "flash",
					seats: 2,
					width,
					captions: false,
				});
				const found = await page.js(`(${readBoard})()`);
				assert.equal(found.captions, 0);
				assert.ok(found.flights > 0, "the deal is still in flight");
				assert.equal(
					found.flightLabels,
					0,
					"caption and kind labels stay hidden in flight",
				);
				assert.equal(found.places.length, PLACES);
				for (const place of found.places) {
					const record = forest.cards.find(
						(card) => card.id === place.recordId,
					);
					assert.ok(record, place.id + " has an exported question");
					const worth = String(FLASH_POINTS[record.band]);
					assert.equal(place.corner, worth);
					assert.equal(place.name, worth + " points");
				}
			},
		);

		it(
			"5.17 names the actor, signed change and Continue after a right answer and a miss at " +
				width,
			async () => {
				await startGame(page, {
					game: "flash",
					seats: 1,
					width,
					answers: "aloud",
				});
				await page.settle();
				const readVerdict = () =>
					page.js(`(() => {
        const owl=document.querySelector('.table-owl .owl-prompt');
        const actor=document.querySelector('.seat.is-turn .who b');
        const effect=document.querySelector('.question-window .effect');
        return {line:owl.textContent,actor:actor?.textContent.trim(),
          delta:parseInt(effect.textContent,10),action:document.querySelector('[data-g-go=next]').textContent.trim()};
      })()`);
				const pick = async (worth, outcome) => {
					await page.js(
						`[...document.querySelectorAll('.flash-board button')].find(button=>button.querySelector('.worth').textContent==='${worth}').focus()`,
					);
					await page.key("Enter");
					await sleep(250);
					await page.js("document.querySelector('.show-ans').focus()");
					await page.key("Enter");
					await sleep(250);
					await page.js(
						`document.querySelector('[data-verdict-pick=${outcome}]').focus()`,
					);
					await page.key("Enter");
					await sleep(250);
					const found = await readVerdict();
					assert.ok(found, "the table owl and the scored verdict are present");
					assert.equal(found.action, "Continue");
					assert.ok(
						found.actor && found.line.includes(found.actor),
						found.line,
					);
					assert.ok(
						found.line.includes(
							(found.delta > 0 ? "+" : "") + String(found.delta) + " points",
						),
						found.line,
					);
					return found.delta;
				};
				assert.equal(await pick(300, "right"), 300);
				assert.ok(await pressNext(page));
				assert.equal(await pick(100, "wrong"), 0);
			},
		);
	}

	it("F.A2 lays thirty full-width caption bands in the column count of wideColumnChoices that gives the largest card, clear of all three plates", async () => {
		await openTable(page, BOARD + "&seats=3", DESKTOP);
		const { places, plates, board } = await page.js(`(${readBoard})()`);
		const config = await page.js(
			"JSON.parse(document.querySelector('#game-data').textContent).layout",
		);
		const { wideColumnChoices } = config.games.flash.board.large;
		const box = await page.js(
			"(()=>{const {width,height}=document.querySelector('#table').getBoundingClientRect();return {width,height};})()",
		);
		const modelled = layoutTable(config, {
			game: "flash",
			seatCount: 3,
			box,
			turn: 0,
			counts: [0, 0, 0],
			boardPlaces: 30,
		}).board;
		const columns = places.filter((place) => place.y === places[0].y).length;
		assert.equal(places.length, 30);
		assert.ok(
			wideColumnChoices.includes(columns),
			columns + " columns is not among " + wideColumnChoices,
		);
		assert.equal(
			columns,
			modelled.columns,
			"the column count the layout chose for the largest card",
		);
		assert.ok(
			places.every(
				(place) =>
					place.width === places[0].width && place.captionWidth === place.width,
			),
			"one card size, caption bands full width",
		);
		assert.ok(
			Math.abs(
				places[0].width -
					Math.round((board.width - (columns - 1) * modelled.gap) / columns),
			) <= ROUNDING,
			"the cards fill the board",
		);
		assert.ok(
			places[0].width > FORMER_WIDE_CARD,
			"a card larger than the former ten columns at " +
				FORMER_WIDE_CARD +
				" px",
		);
		assert.equal(plates.length, 3);
		for (const plate of plates)
			assert.ok(
				Math.hypot(
					Math.max(0, board.left - plate.right, plate.left - board.right),
					Math.max(0, board.top - plate.bottom, plate.top - board.bottom),
				) >=
					16 - ROUNDING,
			);
	});

	for (const [width, height] of [
		[1440, 900],
		[1440, 780],
		[1024, 768],
	])
		for (const seats of [1, 2, 3, 4]) {
			it(
				"fits " +
					seats +
					" seats and the board in the window at " +
					width +
					" by " +
					height +
					", the foot below it",
				async () => {
					await startGame(page, { game: "flash", seats, width, height });
					const found = await page.js(`(${readBoard})()`);
					assert.equal(found.plates.length, seats);
					assert.equal(found.places.length, seats === 3 ? 30 : 20);
					assert.ok(
						found.places.every((place) => place.inWindow),
						"a card lies outside the window",
					);
					assert.ok(
						found.places.every(
							(place) => Math.abs(place.width - found.cardWidth) <= ROUNDING,
						),
						"a card misses the layout size",
					);
					assert.ok(
						found.tableOverflow <= ROUNDING && found.sideways <= 0,
						"the table runs past the window by " +
							found.tableOverflow +
							", the page sideways by " +
							found.sideways,
					);
					assert.deepEqual(found.scrollsInside, []);
					for (const plate of found.plates)
						assert.ok(
							!overlap(plate, found.board),
							"a plate lies over the board",
						);
				},
			);
		}
	it("scrolls the board as the page at 360: no sideways scroll, no box that scrolls inside, every card a target of its own", async () => {
		await openTable(page, BOARD, PHONE);
		const found = await page.js(`(${readBoard})()`);
		assert.ok(
			found.sideways <= 0,
			"the page scrolls sideways by " + found.sideways,
		);
		assert.deepEqual(found.scrollsInside, []);
		assert.ok(
			found.vertical > 0,
			"a board of twenty cards at 360 is longer than the window",
		);
		const firstRow = found.places[0].y;
		assert.equal(
			found.places.filter((place) => place.y === firstRow).length,
			4,
		);
		assert.ok(found.places.every((place) => place.target >= TARGET_AT_LEAST));
		const reached =
			await page.js(`(() => [...document.querySelectorAll('.flash-board > li button')].map(button => {
      button.scrollIntoView({block:'center'});
      const box = button.getBoundingClientRect();
      return button.contains(document.elementFromPoint(box.left+box.width/2,box.top+box.height/2));
    }))()`);
		assert.equal(reached.length, PLACES);
		assert.ok(
			reached.every(Boolean),
			"a card cannot be reached by scrolling the page",
		);
	});
	for (const width of [PHONE, DESKTOP]) {
		it(
			"keeps every place in its box when a card is asked, turning the asked card, at " +
				width,
			async () => {
				await openTable(page, BOARD, width);
				const before = (await page.js(`(${readBoard})()`)).places;
				await page.js(`(() => {
        window.boardFrames=[];
        window.boardFrame=requestAnimationFrame(function tick(){
          window.boardFrames.push({open:document.querySelector('#question-window').open,
            face:document.querySelector('#table').dataset.questionFace,
            slots:[...document.querySelectorAll('.flash-board > li')].map(place=>({
              id:place.dataset.card,x:place.offsetLeft,y:place.offsetTop,width:place.offsetWidth,height:place.offsetHeight
            }))});
          window.boardFrame=requestAnimationFrame(tick);
        });
      })()`);
				for (let press = 0; press < 4; press++)
					assert.ok(await pressNext(page));
				const frames = await page.js(
					"cancelAnimationFrame(window.boardFrame); window.boardFrames",
				);
				assert.ok(
					frames.length > 5 &&
						frames.some((frame) => frame.open && frame.face === "question") &&
						frames.some((frame) => frame.open && frame.face === "answer") &&
						!frames.at(-1).open,
					"watched the question and answer through closing",
				);
				const after = (await page.js(`(${readBoard})()`)).places;
				for (const [index, frame] of frames.entries()) {
					assert.equal(frame.slots.length, PLACES);
					for (const [slotIndex, slot] of frame.slots.entries()) {
						const was = before[slotIndex];
						assert.equal(slot.id, was.id);
						for (const side of ["x", "y", "width", "height"])
							assert.ok(
								Math.abs(slot[side] - was[side]) <= ROUNDING,
								"frame " +
									index +
									" (question " +
									frame.open +
									") " +
									slot.id +
									" " +
									side +
									" moved: " +
									was[side] +
									" → " +
									slot[side],
							);
					}
				}
				console.log(
					width +
						" px: " +
						frames.length +
						" frames, " +
						frames.length * PLACES +
						" slot boxes compared",
				);
				assert.equal(after.length, PLACES);
				for (const [index, place] of after.entries()) {
					const was = before[index];
					assert.equal(place.id, was.id);
					for (const side of ["x", "y", "width", "height"])
						assert.ok(
							Math.abs(place[side] - was[side]) <= ROUNDING,
							place.id + " moved: " + side,
						);
				}
				const turned = after.filter((place) => place.turned);
				assert.equal(turned.length, 1);
				assert.ok(
					!turned[0].card && !turned[0].button,
					"the asked card shows no face and takes no press",
				);
			},
		);
	}
});
