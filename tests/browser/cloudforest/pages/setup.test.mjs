// Usage:
// "Set the table": a chosen area and a chosen setting wear one "chosen" ground on both steps, and it is not the main action's ground;
// Start (and Next) alone wear the accent.
import assert from "node:assert/strict";
import { test, usingBrowser } from "../../shared/support/register-case.mjs";
import { openTablePreview } from "../support/table-preview.mjs";
import { sleep } from "../../shared/support/browser-session.mjs";
import { openTable, pressRulesLink } from "../support/table-page.mjs";
import {
	assertPauseActions,
	readPauseActions,
} from "../support/pause-actions.mjs";

const checkLeftRightMeasuredAreas = ({ measured, ladderOverflow, width }) => {
	const [left, right] = measured.areas;
	const middle = (left + right) / 2;
	assert.ok(
		measured.choices.every(
			([, start, end]) => end <= middle || start >= middle,
		),
		JSON.stringify(measured),
	);
	let rowTop = -Infinity;
	for (let index = 0; index < measured.choices.length; index += 2) {
		const [name, start, , top] = measured.choices[index];
		assert.equal(start, left, `${name} starts the next row`);
		assert.ok(top > rowTop, `${name} follows the previous row`);
		rowTop = top;
		const beside = measured.choices[index + 1];
		if (beside) {
			assert.ok(beside[1] >= middle, `${beside[0]} fills the right column`);
			assert.equal(beside[3], top, `${beside[0]} shares the row with ${name}`);
		}
	}
	if (ladderOverflow !== null)
		assert.ok(
			measured.overflow <= ladderOverflow + 1,
			"the setup needs no more inner scroll than Ladder",
		);
	if (width === 1440)
		assert.ok(
			measured.overflow <= 1,
			`the wide setup needs no inner scroll: ${measured.scrollHeight} - ${measured.clientHeight} px`,
		);
};

const prepareCreateAlignsChoicesKeepsAreasFirstRowCase = () => {
	const createAlignsChoicesKeepsAreasFirstRowCase =
		({ width, game, height }) =>
		async (caseContext) => {
			const pane = "document.querySelector('.set-pages')";
			if (width !== 360 && game !== "ladder")
				await openTable({
					page,
					query: "?screen=setup&step=game&game=ladder",
					width,
					height,
				});
			const ladderOverflow =
				width !== 360 && game !== "ladder"
					? await page.js(`${pane}.scrollHeight-${pane}.clientHeight`)
					: null;
			await openTable({
				page,
				query: `?screen=setup&step=game&game=${game}`,
				width,
				height,
			});
			const measured = await page.js(`(() => {
        const panel=document.querySelector('.set-pages');
        const foot=document.querySelector('.set-foot');
        const heading=document.querySelector('#areas-head');
        const chips=[...document.querySelectorAll('.area-chips .chip')];
        const at=element=>element.getBoundingClientRect();
        const limit=at(panel).bottom;
        const start=at(foot).top;
        const first=at(chips[0]);
        const bottom=Math.max(...chips.map(at).filter(box=>box.top===first.top).map(box=>box.bottom));
        const cut=at(heading).top<limit && bottom>limit;
        const firstRowWhole=at(heading).top>=at(panel).top && bottom<=limit;
        const areas=at(heading.closest('.areas'));
        const groups=[...panel.querySelectorAll('[data-page-of="2"] fieldset')].filter(group=>group.checkVisibility());
        const choices=groups.map(group=>{
          const {left,right,top}=at(group);
          return [group.querySelector('input').name,left,right,top];
        });
        const scrollHeight=panel.scrollHeight, clientHeight=panel.clientHeight, overflow=scrollHeight-clientHeight;
        panel.scrollTop=panel.scrollHeight;
        const last=at(chips.at(-1));
        const scrollRounding=1;
        const hit=document.elementFromPoint(last.left+last.width/2,last.top+last.height/2);
        return {cut,firstRowWhole,firstRowBottom:bottom,limit,count:chips.length,areas:[areas.left,areas.right],choices,overflow,scrollHeight,clientHeight,lastVisible:last.top>=at(panel).top && last.bottom<=at(panel).bottom+scrollRounding &&
          chips.at(-1).contains(hit),pinned:Math.abs(at(foot).top-start)<=scrollRounding};
      })()`);
			if (width === 1440 && game === "ladder")
				caseContext.diagnostic(
					JSON.stringify({
						game,
						width,
						height,
						scrollHeight: measured.scrollHeight,
						clientHeight: measured.clientHeight,
					}),
				);
			assert.ok(measured.count > 1);
			assert.equal(
				measured.cut,
				false,
				"the bottom edge cuts off the first row under Areas: " +
					measured.firstRowBottom +
					" > " +
					measured.limit,
			);
			if (width === 360 && ["ladder", "last-card", "collect"].includes(game))
				assert.ok(
					measured.firstRowWhole,
					"the Areas heading and first row are wholly visible",
				);
			assert.ok(measured.lastVisible, "the final area is in reach");
			assert.ok(measured.pinned, "the action row kept its position");
			if (width === 360) {
				assert.ok(
					measured.choices.every(
						([, left, right]) =>
							left === measured.areas[0] && right === measured.areas[1],
					),
				);
			} else {
				checkLeftRightMeasuredAreas({ measured, ladderOverflow, width });
			}
		};
	return { createAlignsChoicesKeepsAreasFirstRowCase };
};

const registerAlignsChoicesKeepsAreasFirstCases = ({
	createAlignsChoicesKeepsAreasFirstRowCase,
}) => {
	for (const [width, height] of [
		[360, 740],
		[768, 900],
		[1280, 800],
		[1440, 900],
	]) {
		for (const game of ["ladder", "collect", "last-card", "flash"])
			test(
				`aligns the choices and keeps Areas with its first row in ${game} at ${width}×${height}`,
				usingBrowser(
					createAlignsChoicesKeepsAreasFirstRowCase({ width, game, height }),
				),
			);
	}
	const createOpensFirstSettingDefaultAnswerModeCase =
		({ game, way, length }) =>
		async () => {
			await openTable({ page, query: "", width: 1440 });
			assert.ok(
				await page.press(
					`document.querySelector('.game-open[data-game="${game}"]')`,
				),
			);
			for (
				let attempt = 0;
				attempt < 100 &&
				!(await page.js('document.querySelector("#set").open'));
				attempt++
			)
				await sleep(30);
			assert.equal(await page.js('document.querySelector("#set").open'), true);
			assert.ok(await page.press('document.querySelector(".set-next")'));
			assert.equal(
				await page.js('document.querySelector("#set").dataset.page'),
				"2",
			);
			const chosen =
				await page.js(`Object.fromEntries(['answers','timer','length'].map(name =>
        [name,document.querySelector('#set input[name="'+name+'"]:checked')?.value]).filter(([, value]) => value !== undefined))`);
			assert.deepEqual(chosen, {
				answers: way,
				timer: "120",
				...(length === undefined ? {} : { length: String(length) }),
			});
			if (game === "flash") {
				assert.ok(await page.press('document.querySelector(".set-back")'));
				assert.ok(
					await page.press(
						"document.querySelector(\"#set label:has(input[name=seats][value='3'])\")",
					),
				);
				assert.ok(await page.press('document.querySelector(".set-next")'));
				assert.equal(
					await page.js("document.querySelector('#set .length').hidden"),
					true,
				);
				assert.equal(
					await page.js(
						"document.querySelector('#set input[name=captions]').checked",
					),
					true,
				);
			}
			assert.deepEqual(page.errors(), []);
		};
	for (const [game, way, length] of [
		["last-card", "pick"],
		["collect", "pick", 4],
		["ladder", "pick", 10],
		["flash", "pick"],
	]) {
		test(
			"opens " +
				game +
				" at its first setting with its default answer mode, timer and any game setting",
			createOpensFirstSettingDefaultAnswerModeCase({ game, way, length }),
		);
	}
	const createWearOneGroundMainActionWearsCase =
		({ query, width, mainAction }) =>
		async () => {
			await openTable({ page, query, width });
			const { chosen, main } = await page.js(
				`(${readGrounds})(${JSON.stringify(mainAction)})`,
			);
			assert.ok(chosen.length > 0, "the step shows a chosen option");
			assert.ok(
				chosen.every((option) => OPAQUE.test(option.ground)),
				JSON.stringify(chosen),
			);
			assert.equal(
				new Set(chosen.map((option) => option.ground)).size,
				1,
				`two grounds among ${JSON.stringify(chosen)}`,
			);
			assert.ok(
				!chosen.some((option) => option.ground === main),
				`a chosen option wears the main action's ground ${main}`,
			);
		};
	return { createWearOneGroundMainActionWearsCase };
};

const registerSetsCollectSListCountCases = () => {
	const createSetsCollectSListCountSameCase =
		({ width }) =>
		async () => {
			await openTable({
				page,
				query: "?screen=setup&step=game&game=collect&services=3",
				width,
			});
			const collect = await page.js(`(() => {
      const field=document.querySelector('#set .length');
      return { label:field.querySelector('legend').textContent,
        options:[...field.querySelectorAll('input')].map(input=>[Number(input.value),input.disabled,input.checked]),
        before:field.previousElementSibling.querySelector('legend').textContent,
        after:field.nextElementSibling.querySelector('legend').textContent };
    })()`);
			assert.deepEqual(collect, {
				label: "Services to collect",
				options: [
					[3, false, true],
					[4, false, false],
					[5, false, false],
				],
				before: "Answers",
				after: "Answer timer",
			});
			for (const [area, expected, start] of [
				[
					"business-applications",
					[
						[3, false, false],
						[4, false, true],
						[5, false, false],
					],
					false,
				],
				[
					"cost",
					[
						[3, false, false],
						[4, false, true],
						[5, false, false],
					],
					false,
				],
			]) {
				await openTable({
					page,
					query: `?screen=setup&step=game&game=collect&areas=${area}`,
					width,
				});
				const supply = await page.js(`(() => ({
        options:[...document.querySelectorAll('#set .length input')].map(input=>[Number(input.value),input.disabled,input.checked]),
        start:!document.querySelector('#start').disabled,
        reason:document.querySelector('.start-reason').textContent.trim(),
        lengthReason:document.querySelector('.length-reason')!==null
      }))()`);
				assert.deepEqual(
					supply,
					{
						options: expected,
						start,
						lengthReason: false,
						reason:
							area === "cost"
								? "Too few services to deal a list. Add an area."
								: "Add an area or choose fewer services.",
					},
					area,
				);
			}
			await openTable({
				page,
				query: "?screen=table&game=collect&state=your-turn&services=5",
				width,
			});
			assert.deepEqual(
				await page.js(
					`[...document.querySelectorAll('.seat:not([hidden]) .collect-aim')].map(list=>list.children.length)`,
				),
				[5, 5, 5, 5],
			);
			await pressRulesLink(page, "#rules-open", "collect");
			assert.equal(await page.js("location.hash"), "#services-5");
			assert.match(
				await page.js("document.querySelector('.rules-page').innerText"),
				LIST_SERVICES_PATTERN,
			);
		};
	for (const width of WIDTHS)
		test(
			`sets Collect's list count on the same row as Ladder at ${width}px`,
			createSetsCollectSListCountSameCase({ width }),
		);
};

const LIST_SERVICES_PATTERN = /list of 5 services/;

const WIDTHS = [360, 1440];

// the first step ("Your table") and the second ("The game"), each with the main action it ends in
const STEPS = [
	["Your table", "?screen=setup&step=players&game=last-card", ".set-next"],
	["The game", "?screen=setup&step=game&game=last-card", ".set-start"],
];

const OPAQUE = /^rgb\(/;

// run in the page: the ground of every chosen option of the visible step, and of the step's main action
const readGrounds = (mainAction) => {
	const visible = (element) => element.checkVisibility();
	const settings = [
		...document.querySelectorAll(".set-choice:has(input:checked) > span"),
	]
		.filter(visible)
		.map((face) => ({
			kind: "setting",
			ground: getComputedStyle(face).backgroundColor,
		}));
	const areas = [
		...document.querySelectorAll('.set .chip[aria-pressed="true"]'),
	]
		.filter(visible)
		.map((chip) => ({
			kind: "area",
			ground: getComputedStyle(chip.querySelector(":scope > span"), "::after")
				.backgroundColor,
		}));
	const action = document.querySelector(mainAction);
	return {
		chosen: [...settings, ...areas],
		main: getComputedStyle(action.querySelector(":scope > span"))
			.backgroundColor,
	};
};

let page;

test.describe("The chosen options of the setup", () => {
	openTablePreview((preview) => {
		page = preview;
	});
	const { createAlignsChoicesKeepsAreasFirstRowCase } =
		prepareCreateAlignsChoicesKeepsAreasFirstRowCase();
	const { createWearOneGroundMainActionWearsCase } =
		registerAlignsChoicesKeepsAreasFirstCases({
			createAlignsChoicesKeepsAreasFirstRowCase,
		});
	for (const width of WIDTHS)
		for (const [step, query, mainAction] of STEPS) {
			test(
				'wear one ground on "' +
					step +
					'", and the main action wears another, at ' +
					width,
				createWearOneGroundMainActionWearsCase({ query, width, mainAction }),
			);
		}
	const createCentresPauseActionOneRowCase =
		({ game, width }) =>
		async () => {
			const query =
				game === "last-card"
					? "?screen=table&game=last-card&state=question&pause=pressed"
					: `?screen=table&game=${game}&state=question&pause=pressed`;
			await openTable({ page, query, width });
			assertPauseActions(await page.js(`(${readPauseActions})()`), width);
		};
	for (const width of WIDTHS)
		for (const game of ["last-card", "collect", "ladder", "flash"]) {
			test(
				`centres each pause action on one row for ${game} at ${width}`,
				createCentresPauseActionOneRowCase({ game, width }),
			);
		}
	registerSetsCollectSListCountCases();

	test("has chosen areas as well as chosen settings on the second step, so the one ground is read on both", async () => {
		await openTable({ page, query: STEPS[1][1], width: WIDTHS[1] });
		const { chosen } = await page.js(
			`(${readGrounds})(${JSON.stringify(STEPS[1][2])})`,
		);
		assert.ok(
			chosen.some((option) => option.kind === "area") &&
				chosen.some((option) => option.kind === "setting"),
		);
	});
});
