import assert from "node:assert/strict";
import { test } from "../../shared/support/register-case.mjs";
import { sleep } from "../../shared/support/browser-session.mjs";
import { forest } from "../../../../src/cloudforest/build/content/page-data.mjs";
import { openTable } from "../support/table-page.mjs";
import { pressNext, startGame } from "../support/live-table.mjs";

const registerShowsHoursMinutesSecondsFreezesCases = ({
	liveBindings,
	caseReadingPattern,
	caseBoard,
	readBoard,
	casePlaces,
	caseFlashPoints,
	casePointsPattern,
	casePhone,
	caseDesktop,
}) => {
	const createShowsHoursMinutesSecondsFreezesPauseCase =
		({ width }) =>
		async () => {
			await startGame(liveBindings.page, { game: "flash", seats: 2, width });
			const readClock = (selector) =>
				liveBindings.page.js(`(() => {
        const time=document.querySelector('${selector}');
        return {visible:time.checkVisibility({visibilityProperty:true}),reading:time.textContent,
          seconds:time.dateTime,animations:time.getAnimations({subtree:true}).length};
      })()`);
			const running = await readClock(".title .game-elapsed");
			// The heading clock includes seconds.
			assert.match(running.reading, caseReadingPattern);
			assert.ok(running.visible, JSON.stringify(running));
			assert.equal(running.animations, 0);
			await liveBindings.page.js('document.querySelector("#pause").focus()');
			await liveBindings.page.key("Enter");
			for (
				let attempt = 0;
				attempt < 20 &&
				!(await liveBindings.page.js(
					'document.querySelector("#table").dataset.cover==="paused"',
				));
				attempt++
			)
				await sleep(50);
			assert.equal(
				await liveBindings.page.js(
					'document.querySelector("#table").dataset.cover',
				),
				"paused",
			);
			// The reading stays steady in one window.
			const paused = await readClock(".pause-clock .game-elapsed");
			assert.ok(paused.visible);
			assert.equal(paused.animations, 0);
			await sleep(1100);
			assert.deepEqual(await readClock(".pause-clock .game-elapsed"), paused);
		};
	const createMakesPlaceBoardCardOtherGamesCase =
		({ width }) =>
		async () => {
			await openTable({ page: liveBindings.page, query: caseBoard, width });
			const { places } = await liveBindings.page.js(`(${readBoard})()`);
			assert.equal(places.length, casePlaces);
			for (const place of places) {
				const record = forest.cards.find((card) => card.id === place.recordId);
				assert.ok(record, `${place.id} has an exported question`);
				const worth = String(caseFlashPoints[record.band]);
				assert.ok(
					place.card && place.button,
					`${place.id} is a card on a button`,
				);
				assert.equal(place.corner, worth, place.id);
				assert.ok(place.sign, `${place.id} keeps its sign beside the worth`);
				assert.ok(
					!place.seal,
					`${place.id} wears the seal of Last card's effects`,
				);
				assert.equal(place.area, forest.areaNames[record.area], place.id);
				assert.ok(
					place.name.startsWith(`${worth} points`),
					`${place.id} is named "${place.name}"`,
				);
				assert.notEqual(place.tilt, "", `${place.id} lies at its own tilt`);
			}
			assert.ok(
				new Set(places.map((place) => place.tilt)).size > 1,
				"the cards do not all lie at one tilt",
			);
			const text = await liveBindings.page.js(
				'document.querySelector(".centre").textContent',
			);
			assert.doesNotMatch(
				text,
				casePointsPattern,
				'no loose word "points" stands over the board',
			);
		};
	for (const width of [casePhone, caseDesktop]) {
		test(
			`shows hours, minutes and seconds and freezes at Pause at ${width}`,
			createShowsHoursMinutesSecondsFreezesPauseCase({ width }),
		);

		test(
			"makes every place of the board the card of the other games, worth the engine's figure, at " +
				width,
			createMakesPlaceBoardCardOtherGamesCase({ width }),
		);
	}
};

const prepareCreateCentresPartialLastRowCase = ({
	liveBindings,
	casePhone,
	caseBoard,
	caseDesktop,
	readBoard,
	caseRounding,
	overlap,
	casePlaces,
	caseFlashPoints,
}) => {
	const createCentresPartialLastRowCase =
		({ width }) =>
		async () => {
			await openTable({
				page: liveBindings.page,
				query: width === casePhone ? `${caseBoard}&seats=3` : caseBoard,
				width,
			});
			if (width === caseDesktop) {
				// Standard desktop boards fill their rows. Exercise the partial-row layout without changing a rule.
				await liveBindings.page.js(
					"document.querySelector('.flash-board').lastElementChild.remove()",
				);
			}
			const { places, plates, board } = await liveBindings.page.js(
				`(${readBoard})()`,
			);
			const centre = (row) => (row[0].x + row.at(-1).x + row.at(-1).width) / 2;
			const first = places.filter((place) => place.y === places[0].y);
			const last = places.filter((place) => place.y === places.at(-1).y);
			assert.ok(last.length < first.length);
			if (width === casePhone) assert.equal(last.length, 2);
			assert.ok(
				Math.abs(centre(first) - centre(last)) <= caseRounding,
				"last row centre",
			);
			assert.ok(
				plates.every((plate) => !overlap(plate, board)),
				"board clears the plates",
			);
		};
	const createOffersPointsOnlyLabelCaptionsOffCase =
		({ width }) =>
		async () => {
			await startGame(liveBindings.page, {
				game: "flash",
				seats: 2,
				width,
				captions: false,
			});
			const found = await liveBindings.page.js(`(${readBoard})()`);
			assert.equal(found.captions, 0);
			assert.ok(found.flights > 0, "the deal is still in flight");
			assert.equal(
				found.flightLabels,
				0,
				"caption and kind labels stay hidden in flight",
			);
			assert.equal(found.places.length, casePlaces);
			for (const place of found.places) {
				const record = forest.cards.find((card) => card.id === place.recordId);
				assert.ok(record, `${place.id} has an exported question`);
				const worth = String(caseFlashPoints[record.band]);
				assert.equal(place.corner, worth);
				assert.equal(place.name, `${worth} points`);
			}
		};
	return {
		createCentresPartialLastRowCase,
		createOffersPointsOnlyLabelCaptionsOffCase,
	};
};

const registerCentresPartialLastRowCases = ({
	liveBindings,
	casePhone,
	caseDesktop,
	createCentresPartialLastRowCase,
	createOffersPointsOnlyLabelCaptionsOffCase,
}) => {
	const createNamesActorSignedChangeContinueRightCase =
		({ width }) =>
		async () => {
			await startGame(liveBindings.page, {
				game: "flash",
				seats: 1,
				width,
				answers: "aloud",
			});
			await liveBindings.page.settle();
			const readVerdict = () =>
				liveBindings.page.js(`(() => {
        const owl=document.querySelector('.table-owl .owl-prompt');
        const actor=document.querySelector('.seat.is-turn .who b');
        const effect=document.querySelector('.question-window .effect');
        return {line:owl.textContent,actor:actor?.textContent.trim(),
          delta:parseInt(effect.textContent,10),action:document.querySelector('[data-game-go=next]').textContent.trim()};
      })()`);
			const pick = async (worth, outcome) => {
				await liveBindings.page.js(
					`[...document.querySelectorAll('.flash-board button')].find(button=>button.querySelector('.worth').textContent==='${worth}').focus()`,
				);
				await liveBindings.page.key("Enter");
				await sleep(250);
				await liveBindings.page.js(
					"document.querySelector('.show-ans').focus()",
				);
				await liveBindings.page.key("Enter");
				await sleep(250);
				await liveBindings.page.js(
					`document.querySelector('[data-verdict-pick=${outcome}]').focus()`,
				);
				await liveBindings.page.key("Enter");
				await sleep(250);
				const found = await readVerdict();
				assert.ok(found, "the table owl and the scored verdict are present");
				assert.equal(found.action, "Continue");
				assert.ok(found.actor && found.line.includes(found.actor), found.line);
				assert.ok(
					found.line.includes(
						`${(found.delta > 0 ? "+" : "") + String(found.delta)} points`,
					),
					found.line,
				);
				return found.delta;
			};
			assert.equal(await pick(300, "right"), 300);
			assert.ok(await pressNext(liveBindings.page));
			assert.equal(await pick(100, "wrong"), -100);
		};
	for (const width of [casePhone, caseDesktop]) {
		test(
			`centres a partial last row at ${width}`,
			createCentresPartialLastRowCase({ width }),
		);

		test(
			`offers points as the only label with captions off at ${width}`,
			createOffersPointsOnlyLabelCaptionsOffCase({ width }),
		);

		test(
			"names the actor, signed change and Continue after a right answer and a miss at " +
				width,
			createNamesActorSignedChangeContinueRightCase({ width }),
		);
	}
};

export const registerFlashClockAndCardCases = ({
	readingPattern: caseReadingPattern,
	board: caseBoard,
	readBoard,
	places: casePlaces,
	flashPoints: caseFlashPoints,
	pointsPattern: casePointsPattern,
	phone: casePhone,
	desktop: caseDesktop,
	rounding: caseRounding,
	overlap,
	liveBindings,
}) => {
	registerShowsHoursMinutesSecondsFreezesCases({
		liveBindings,
		caseReadingPattern,
		caseBoard,
		readBoard,
		casePlaces,
		caseFlashPoints,
		casePointsPattern,
		casePhone,
		caseDesktop,
	});
	const {
		createCentresPartialLastRowCase,
		createOffersPointsOnlyLabelCaptionsOffCase,
	} = prepareCreateCentresPartialLastRowCase({
		liveBindings,
		casePhone,
		caseBoard,
		caseDesktop,
		readBoard,
		caseRounding,
		overlap,
		casePlaces,
		caseFlashPoints,
	});
	registerCentresPartialLastRowCases({
		liveBindings,
		casePhone,
		caseDesktop,
		createCentresPartialLastRowCase,
		createOffersPointsOnlyLabelCaptionsOffCase,
	});
};
