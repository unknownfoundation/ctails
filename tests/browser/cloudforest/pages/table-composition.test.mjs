import assert from "node:assert/strict";
import { readPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { test } from "../../shared/support/register-case.mjs";
import { pressNext, startGame } from "../support/live-table.mjs";
import { openTable, pressRulesLink } from "../support/table-page.mjs";
import { openTablePreview } from "../support/table-preview.mjs";
import { registerFlashGridAndCatalogueCases } from "./register-flash-grid-and-catalogue-cases.mjs";
import { registerHandAndLadderCompositionCases } from "./register-hand-and-ladder-composition-cases.mjs";
import { registerStumpAndHandCompositionCases } from "./register-stump-and-hand-composition-cases.mjs";
import { registerStumpObservations } from "./register-stump-observations.mjs";
import { registerTableFooterAndOwlCases } from "./register-table-footer-and-owl-cases.mjs";

const checkQuestionThrowsQuestionFalseAssertSame = async ({
	first,
	stepState,
}) => {
	if (stepState.question) {
		stepState.throws++;
		stepState.question = false;
		assertSame(first, await page.js(BOXES), `after throw ${stepState.throws}`);
	}
};

const SUIT_MARKED_CORNER_PATTERN = /suit marked in its corner/;

readPageInputs();

test.describe("The playing table composition", () => {
	const previewSession = { page: undefined };
	openTablePreview((preview) => {
		previewSession.page = preview;
	});
	const read = (fn) => previewSession.page.js(`(${fn.toString()})()`);
	registerTableFooterAndOwlCases({
		read,
		liveBindings: previewSession,
	});
	registerStumpAndHandCompositionCases({
		read,
		liveBindings: previewSession,
	});
	registerFlashGridAndCatalogueCases({
		read,
		liveBindings: previewSession,
	});
	registerHandAndLadderCompositionCases({
		read,
		liveBindings: previewSession,
	});
});

// Usage:
// The deck, the pile's place and the lantern each keep one fixed place for the whole game.
// The pile's empty place and a pile with cards have the same box; nothing in the middle is laid out again
// when a card arrives, when the deck runs low or empties, or when the pile's rule label appears or changes (the label has its own place).
const WIDTHS = [
	{ width: 1440, height: 900 },
	{ width: 360, height: 740 },
];

const ROUNDING = 1;

const THROWS_TO_WATCH = 5;

const PRESSES_AT_MOST = 400;

const OBJECTS = [
	".heap",
	".heap .deck",
	".heap .pile",
	".heap .pile-stack",
	".heap .timer",
];

const BOXES = `(() => {
  const table = document.querySelector('#table').getBoundingClientRect();
  const heap = document.querySelector('.heap').getBoundingClientRect();
  return Object.fromEntries(${JSON.stringify(OBJECTS)}.map(selector => {
    const box = document.querySelector(selector).getBoundingClientRect();
    const origin = selector === '.heap' ? table : heap;
    return [selector,{x:box.left-origin.left,y:box.top-origin.top,width:box.width,height:box.height}];
  }));
})()`;

const assertSame = (before, after, label) => {
	assert.ok(
		after,
		`${label}: the heap and all of its measured objects are back on the table`,
	);
	for (const selector of OBJECTS)
		for (const side of ["x", "y", "width", "height"]) {
			assert.ok(
				Math.abs(before[selector][side] - after[selector][side]) <= ROUNDING,
				label +
					": " +
					selector +
					" " +
					side +
					" moved from " +
					before[selector][side] +
					" to " +
					after[selector][side],
			);
		}
};

let page;

test.describe("The middle of the table", () => {
	openTablePreview((preview) => {
		page = preview;
	});
	const createReservesDeckLanternPileFollowMarkerCase =
		({ width, height }) =>
		async () => {
			await openTable({
				page,
				query: "?screen=table&game=last-card&state=must-draw",
				width,
				height,
			});
			const shown = await page.js(BOXES);
			assert.ok(
				shown && Object.values(shown).every((box) => box.width && box.height),
			);
			assert.equal(
				await page.js("document.querySelector('.pile-stack .sp-suit')"),
				null,
			);
			await page.js(
				"document.querySelector('.heap .top-card').replaceChildren()",
			);
			assert.equal(
				await page.js(
					"document.querySelector('.heap .top-card').childElementCount",
				),
				0,
			);
			assertSame(shown, await page.js(BOXES), "the pile empty");
			await page.js("document.querySelector('.heap .deck').hidden = true");
			assert.equal(
				await page.js(
					"getComputedStyle(document.querySelector('.heap .deck')).visibility",
				),
				"hidden",
			);
			assertSame(shown, await page.js(BOXES), "the deck gone");
			await page.js("document.querySelector('.heap .timer').hidden = true");
			assertSame(shown, await page.js(BOXES), "the lantern gone");
			await page.js(`(() => {
        document.querySelector('.heap .timer').hidden=false;
        document.querySelector('#table').dataset.questionFace='answer';
      })()`);
			assertSame(shown, await page.js(BOXES), "the lantern reads Stopped");
		};
	const createKeepsPileFollowMarkerPlaceThroughCase =
		({ width, height }) =>
		async () => {
			await startGame(page, {
				game: "last-card",
				seats: 2,
				width,
				height,
				seed: 11,
			});
			const first = await page.js(BOXES);
			assert.ok(
				first && Object.values(first).every((box) => box.width && box.height),
			);
			let throws = 0;
			let question = false;
			const writeQuestion = (value) => {
				question = value;
			};
			const readThrows = () => {
				return throws;
			};
			const writeThrows = (value) => {
				throws = value;
			};
			const readQuestion = () => {
				return question;
			};
			for (
				let presses = 0;
				presses < PRESSES_AT_MOST && throws < THROWS_TO_WATCH;
				presses++
			) {
				if (!(await pressNext(page, { settled: true }))) break;
				await page.js(`(async () => {
          for (let frame=0;frame<120 && document.activeElement===document.body;frame++) {
            await new Promise(resolve=>requestAnimationFrame(resolve));
          }
        })()`);
				if (await page.js("document.querySelector('#question-window').open")) {
					question = true;
					assert.equal(
						await page.js(
							"document.querySelectorAll('#question-window .pile').length",
						),
						0,
						"the question leaves the pile on the table",
					);
					assertSame(first, await page.js(BOXES), "during a question");
					continue;
				}
				if (
					await page.js(
						"document.querySelector('#main').dataset.screen==='end'",
					)
				)
					break;
				await checkQuestionThrowsQuestionFalseAssertSame({
					first,
					stepState: Object.defineProperties(
						{},
						{
							question: {
								get: readQuestion,
								set: writeQuestion,
								enumerable: true,
								configurable: true,
							},
							throws: {
								get: readThrows,
								set: writeThrows,
								enumerable: true,
								configurable: true,
							},
						},
					),
				});
			}
			assert.equal(
				throws,
				THROWS_TO_WATCH,
				"throws followed through a question and back to the table",
			);
		};
	for (const { width, height } of WIDTHS) {
		test(
			"reserves the deck, lantern, pile and follow marker places with full and empty stacks at " +
				width,
			createReservesDeckLanternPileFollowMarkerCase({ width, height }),
		);
		test(
			"keeps the pile and follow marker in place through five throws in a real game at " +
				width,
			createKeepsPileFollowMarkerPlaceThroughCase({ width, height }),
		);
	}
});

// An ordinary discard has no second suit marker.
const WIDTHS_PILE_RULE = [360, 840, 1440];

// The deck is a button only while a refill is owed; before that it is shown as no action at all.
const NO_DECK_ACTION = null;

const STATES = [
	"your-turn",
	"picked",
	"king-missed",
	"suit-choice",
	"must-draw",
	"king-debt",
];

const readMarker = () => {
	const count = document.querySelector(".deck .deck-left");
	const countBox = count.getBoundingClientRect();
	const _pile = document.querySelector(".pile-stack").getBoundingClientRect();
	const front = count.parentElement
		.querySelector(".card-back:nth-child(3)")
		.getBoundingClientRect();
	const stockSize =
		Math.abs(countBox.width - Math.min(24, front.width * 0.34)) <= 1;
	const stockInside =
		countBox.left >= front.left &&
		countBox.top >= front.top &&
		countBox.right <= front.right &&
		countBox.bottom <= front.bottom;
	return {
		stockInside,
		stockSize,
		marks: document.querySelectorAll(".follow-mark,.sp-suit").length,
	};
};

test.describe("The pile follow marker", () => {
	openTablePreview((preview) => {
		page = preview;
	});
	const createStockCountStaysDeckPileHasCase =
		({ state, width }) =>
		async () => {
			await openTable({
				page,
				query: `?screen=table&game=last-card&state=${state}`,
				width,
			});
			const marker = await page.js(`(${readMarker})()`);
			assert.ok(marker.stockInside && marker.stockSize, JSON.stringify(marker));
			assert.equal(marker.marks, 0);
		};
	for (const width of WIDTHS_PILE_RULE)
		for (const state of STATES) {
			test(
				"the stock count stays on the deck and the pile has no extra suit mark during " +
					state +
					" at " +
					width,
				createStockCountStaysDeckPileHasCase({ state, width }),
			);
		}
});

const readDeckCue = () => {
	const button = [...document.querySelectorAll(".stack button")].find((el) =>
		el.checkVisibility(),
	);
	return [
		document
			.querySelector(".deck-arrow")
			.checkVisibility({ visibilityProperty: true }),
		button ? getComputedStyle(button).outlineStyle : null,
	];
};

test.describe("The deck and pile in play", () => {
	let activePage;
	openTablePreview((preview) => {
		activePage = preview;
	});
	const createDrawCueCase =
		({ state, width, height, owed }) =>
		async () => {
			await openTable({ page: activePage, query: state, width, height });
			const cue = await activePage.js(`(${readDeckCue})()`);
			assert.deepEqual(cue, [owed, owed ? "solid" : NO_DECK_ACTION]);
		};
	const createLastCardRulesShowSuitMarkCase =
		({ width, height }) =>
		async () => {
			await openTable({
				page: activePage,
				query: "?screen=table&game=last-card&state=your-turn",
				width,
				height,
			});
			await pressRulesLink(activePage, "#rules-open", "last-card");
			await activePage.settle();
			const example = await activePage.js(`(()=>{
        const row=document.querySelector('[data-label="rules.last-card.follow"]').closest('li');
        row.scrollIntoView({block:'center'});
        const mark=row.querySelector('.card .corner .sign'),card=row.querySelector('.card');
        const box=mark.getBoundingClientRect(),face=card.getBoundingClientRect();
        return [row.innerText,Boolean(mark.checkVisibility({visibilityProperty:true}) && box.width>0 &&
          box.left>=face.left && box.right<=face.left+face.width/2 && box.top>=face.top && box.bottom<=face.top+face.height/2)];
      })()`);
			assert.match(example[0], SUIT_MARKED_CORNER_PATTERN);
			assert.equal(example[1], true);
		};
	for (const [width, height] of [
		[360, 780],
		[1440, 847],
	]) {
		for (const [state, owed] of [
			["?screen=table&game=collect&state=your-turn", false],
			["?screen=table&game=collect&state=must-draw", true],
			["?screen=table&game=ladder&state=must-draw", true],
			["?screen=table&game=last-card&state=must-draw", true],
			["?screen=table&game=last-card&state=king-debt", true],
		])
			test(
				`draw cue for ${state} at ${width}`,
				createDrawCueCase({ state, width, height, owed }),
			);

		test(
			"Last card rules show the suit mark inside the illustrated card at " +
				width,
			createLastCardRulesShowSuitMarkCase({ width, height }),
		);
	}
});

// Usage:
// On the wide table the game's name is the page's title under the logo, with its deal or round line under the name, from the table's
// top left, as the earlier build had it; not beside the logo.
const LAST_CARD_TABLE = "?screen=table&game=last-card&state=your-turn";

const DESKTOP = [1440, 900];

// the earlier build's head at 1440 x 900, measured from the table's top left corner: the logo, the game's name and its line
const EARLIER = {
	logo: { x: 24, y: 16 },
	name: { x: 24, y: 56 },
	line: { x: 24, y: 97.4 },
};

const BOXES_TITLE_PLACE = `(() => {
  const table = document.querySelector('#table').getBoundingClientRect();
  const box = element => {
    const rect = element.getBoundingClientRect();
    return {x:rect.x-table.x,y:rect.y-table.y,bottom:rect.bottom-table.y};
  };
  const title = document.querySelector('.title');
  return {logo:box(title.querySelector('.masthead-block')),name:box(title.querySelector('h1')),line:box(title.querySelector('.clock'))};
})()`;

test.describe("The head of the wide table", () => {
	openTablePreview((preview) => {
		page = preview;
	});
	test("stands the game's name under the logo and its line under the name, not beside the logo", async () => {
		await openTable({
			page,
			query: LAST_CARD_TABLE,
			width: DESKTOP[0],
			height: DESKTOP[1],
		});
		const { logo, name, line } = await page.js(BOXES_TITLE_PLACE);
		assert.ok(
			Math.abs(name.x - logo.x) <= ROUNDING,
			`the name starts at ${name.x}, the logo at ${logo.x}`,
		);
		assert.ok(
			Math.abs(line.x - logo.x) <= ROUNDING,
			`the line starts at ${line.x}, the logo at ${logo.x}`,
		);
		assert.ok(
			name.y >= logo.bottom - ROUNDING,
			"the name starts at " +
				name.y +
				" above the logo's foot at " +
				logo.bottom,
		);
		assert.ok(
			line.y >= name.bottom - ROUNDING,
			"the line starts at " +
				line.y +
				" above the name's foot at " +
				name.bottom,
		);
	});
	test("puts the logo, name and clock at the approved desktop inset within one pixel", async () => {
		await openTable({
			page,
			query: LAST_CARD_TABLE,
			width: DESKTOP[0],
			height: DESKTOP[1],
		});
		const found = await page.js(BOXES_TITLE_PLACE);
		for (const part of Object.keys(EARLIER))
			for (const side of ["x", "y"]) {
				assert.ok(
					Math.abs(found[part][side] - EARLIER[part][side]) <= ROUNDING,
					part +
						" " +
						side +
						" is " +
						found[part][side] +
						", the earlier build's is " +
						EARLIER[part][side],
				);
			}
	});
});

registerStumpObservations();
