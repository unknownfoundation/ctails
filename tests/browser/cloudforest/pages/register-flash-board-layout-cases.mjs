import assert from "node:assert/strict";
import { test } from "../../shared/support/register-case.mjs";
import { calculateTableLayout } from "../../../fixtures/cloudforest/desktop-layout-fixture.mjs";
import { openTable } from "../support/table-page.mjs";
import { pressNext, startGame } from "../support/live-table.mjs";

const checkEqual = ({ frame, casePlaces, before, caseRounding, index }) => {
	assert.equal(frame.slots.length, casePlaces);
	for (const [slotIndex, slot] of frame.slots.entries()) {
		const was = before[slotIndex];
		assert.equal(slot.id, was.id);
		for (const side of ["x", "y", "width", "height"])
			assert.ok(
				Math.abs(slot[side] - was[side]) <= caseRounding,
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
};

const registerLaysThirtyFullWidthCaptionCases = ({
	liveBindings,
	caseBoard,
	caseDesktop,
	readBoard,
	caseRounding,
	caseFormerWideCard,
	overlap,
}) => {
	test("lays thirty full-width caption bands in the column count of wideColumnChoices that gives the largest card, clear of all three plates", async () => {
		await openTable({
			page: liveBindings.page,
			query: `${caseBoard}&seats=3`,
			width: caseDesktop,
		});
		const { places, plates, board } = await liveBindings.page.js(
			`(${readBoard})()`,
		);
		const config = await liveBindings.page.js(
			"JSON.parse(document.querySelector('#game-data').textContent).layout",
		);
		const { wideColumnChoices } = config.games.flash.board.large;
		const box = await liveBindings.page.js(
			"(()=>{const {width,height}=document.querySelector('#table').getBoundingClientRect();return {width,height};})()",
		);
		const modelled = calculateTableLayout(config, {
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
			`${columns} columns is not among ${wideColumnChoices}`,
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
			) <= caseRounding,
			"the cards fill the board",
		);
		assert.ok(
			places[0].width > caseFormerWideCard,
			"a card larger than the former ten columns at " +
				caseFormerWideCard +
				" px",
		);
		assert.equal(plates.length, 3);
		for (const plate of plates)
			assert.ok(
				Math.hypot(
					Math.max(0, board.left - plate.right, plate.left - board.right),
					Math.max(0, board.top - plate.bottom, plate.top - board.bottom),
				) >=
					16 - caseRounding,
			);
	});

	const createFitsSeatsBoardWindowFootBelowCase =
		({ seats, width, height }) =>
		async () => {
			await startGame(liveBindings.page, {
				game: "flash",
				seats,
				width,
				height,
			});
			const found = await liveBindings.page.js(`(${readBoard})()`);
			assert.equal(found.plates.length, seats);
			assert.equal(found.places.length, seats === 3 ? 30 : 20);
			assert.ok(
				found.places.every((place) => place.inWindow),
				"a card lies outside the window",
			);
			assert.ok(
				found.places.every(
					(place) => Math.abs(place.width - found.cardWidth) <= caseRounding,
				),
				"a card misses the layout size",
			);
			assert.ok(
				found.tableOverflow <= caseRounding && found.sideways <= 0,
				"the table runs past the window by " +
					found.tableOverflow +
					", the page sideways by " +
					found.sideways,
			);
			assert.deepEqual(found.scrollsInside, []);
			for (const plate of found.plates)
				assert.ok(!overlap(plate, found.board), "a plate lies over the board");
		};
	return { createFitsSeatsBoardWindowFootBelowCase };
};

const registerFitsSeatsBoardWindowFootCases = ({
	createFitsSeatsBoardWindowFootBelowCase,
	liveBindings,
	caseBoard,
	casePhone,
	readBoard,
	caseTargetAtLeast,
	casePlaces,
}) => {
	for (const [width, height] of [
		[1440, 900],
		[1440, 780],
		[1024, 768],
	])
		for (const seats of [1, 2, 3, 4]) {
			test(
				"fits " +
					seats +
					" seats and the board in the window at " +
					width +
					" by " +
					height +
					", the foot below it",
				createFitsSeatsBoardWindowFootBelowCase({ seats, width, height }),
			);
		}
	test("scrolls the board as the page at 360: no sideways scroll, no box that scrolls inside, every card a target of its own", async () => {
		await openTable({
			page: liveBindings.page,
			query: caseBoard,
			width: casePhone,
		});
		const found = await liveBindings.page.js(`(${readBoard})()`);
		assert.ok(
			found.sideways <= 0,
			`the page scrolls sideways by ${found.sideways}`,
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
		assert.ok(found.places.every((place) => place.target >= caseTargetAtLeast));
		const reached =
			await liveBindings.page.js(`(() => [...document.querySelectorAll('.flash-board > li button')].map(button => {
      button.scrollIntoView({block:'center'});
      const box = button.getBoundingClientRect();
      return button.contains(document.elementFromPoint(box.left+box.width/2,box.top+box.height/2));
    }))()`);
		assert.equal(reached.length, casePlaces);
		assert.ok(
			reached.every(Boolean),
			"a card cannot be reached by scrolling the page",
		);
	});
};

const registerKeepsPlaceBoxCardAskedCases = ({
	liveBindings,
	caseBoard,
	readBoard,
	casePlaces,
	caseRounding,
	casePhone,
	caseDesktop,
}) => {
	const createKeepsPlaceBoxCardAskedTurningCase =
		({ width }) =>
		async () => {
			await openTable({ page: liveBindings.page, query: caseBoard, width });
			const before = (await liveBindings.page.js(`(${readBoard})()`)).places;
			await liveBindings.page.js(`(() => {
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
				assert.ok(await pressNext(liveBindings.page));
			const frames = await liveBindings.page.js(
				"cancelAnimationFrame(window.boardFrame); window.boardFrames",
			);
			assert.ok(
				frames.length > 5 &&
					frames.some((frame) => frame.open && frame.face === "question") &&
					frames.some((frame) => frame.open && frame.face === "answer") &&
					!frames.at(-1).open,
				"watched the question and answer through closing",
			);
			const after = (await liveBindings.page.js(`(${readBoard})()`)).places;
			for (const [index, frame] of frames.entries()) {
				checkEqual({ frame, casePlaces, before, caseRounding, index });
			}
			process.stdout.write(
				`${
					width +
					" px: " +
					frames.length +
					" frames, " +
					frames.length * casePlaces +
					" slot boxes compared"
				}\n`,
			);
			assert.equal(after.length, casePlaces);
			for (const [index, place] of after.entries()) {
				const was = before[index];
				assert.equal(place.id, was.id);
				for (const side of ["x", "y", "width", "height"])
					assert.ok(
						Math.abs(place[side] - was[side]) <= caseRounding,
						`${place.id} moved: ${side}`,
					);
			}
			const turned = after.filter((place) => place.turned);
			assert.equal(turned.length, 1);
			assert.ok(
				!(turned[0].card || turned[0].button),
				"the asked card shows no face and takes no press",
			);
		};
	for (const width of [casePhone, caseDesktop]) {
		test(
			"keeps every place in its box when a card is asked, turning the asked card, at " +
				width,
			createKeepsPlaceBoxCardAskedTurningCase({ width }),
		);
	}
};

export const registerFlashBoardLayoutCases = ({
	board: caseBoard,
	desktop: caseDesktop,
	readBoard,
	rounding: caseRounding,
	formerWideCard: caseFormerWideCard,
	overlap,
	phone: casePhone,
	targetAtLeast: caseTargetAtLeast,
	places: casePlaces,
	liveBindings,
}) => {
	const { createFitsSeatsBoardWindowFootBelowCase } =
		registerLaysThirtyFullWidthCaptionCases({
			liveBindings,
			caseBoard,
			caseDesktop,
			readBoard,
			caseRounding,
			caseFormerWideCard,
			overlap,
		});
	registerFitsSeatsBoardWindowFootCases({
		createFitsSeatsBoardWindowFootBelowCase,
		liveBindings,
		caseBoard,
		casePhone,
		readBoard,
		caseTargetAtLeast,
		casePlaces,
	});
	registerKeepsPlaceBoxCardAskedCases({
		liveBindings,
		caseBoard,
		readBoard,
		casePlaces,
		caseRounding,
		casePhone,
		caseDesktop,
	});
};
