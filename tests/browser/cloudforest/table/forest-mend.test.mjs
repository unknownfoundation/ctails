// The review's question, setup, rules and table cases at the two approved widths.
import { initializePageInputs } from "../../../../src/cloudforest/pages/page-inputs.mjs";
import assert from "node:assert/strict";
import { assertPauseActions, readPauseActions } from "./pause-actions.mjs";
import { test } from "../../shared/register-case.mjs";
import { buildScene as sceneOf } from "../../../../src/cloudforest/features/table/managers/table-scene.mjs";
import { lastCardGame } from "../../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import {
	lastCardTable,
	shared,
} from "../../../unit/cloudforest/sheet-table.mjs";
import { boardView } from "../../../../src/cloudforest/features/table/views/board-view.mjs";
import { siteWord } from "../../../../src/cloudforest/pages/locales.mjs";
import { formatHtmlText } from "../../../../src/shared/markup/escape.mjs";
import {
	changeCover,
	initialTime,
	settleTime,
} from "../../../../src/cloudforest/engine/table-time.mjs";
import { openTablePreview } from "./table-preview.mjs";
import { forestIndex, forestOrigin, openTable } from "./table-page.mjs";
import { examplePositions } from "./read-example-positions.mjs";

initializePageInputs();

const WIDTHS = [360, 1440];
const TOLERANCE = 1;
const near = (actual, expected, tolerance = TOLERANCE) =>
	Math.abs(actual - expected) <= tolerance;
const verdict = "?state=wrong";
const RULES_PAGES = ["last-card", "ladder", "collect", "flash"];
const table = "?state=choose";
const collect = "?game=collect&state=ready";
const PHONE = WIDTHS[0];
const DESKTOP = WIDTHS[1];

const CONTENT_GAP = 16;
const CHOICE_GAP = 12;
// The footer starts one content gap after the reading, and the action sits one window row gap below the rule.
const ACTION_GAP = 2 * CONTENT_GAP;
const PLAYER_TWO = ".players li:nth-child(2) .draw-animal";

let page;
const read = async (measure, ...args) => {
	return page.js("(" + measure + ")(..." + JSON.stringify(args) + ")");
};
const open = async (query, width) => {
	await openTable(page, query, width);
	await page.settle();
};
const openRules = async (game, width, fragment = "") => {
	assert.ok(
		await page.load(
			new URL("rules-" + game + ".html" + fragment, forestIndex).href,
			{
				width,
				height: width === PHONE ? 740 : 900,
				wait: 300,
				origin: forestOrigin,
			},
		),
		game,
	);
	assert.deepEqual(page.errors(), [], game);
};
const pairedVerdict = () => {
	const picks = ["ebs", "efs"];
	const right = ["s3", "efs"];
	const card = {
		id: "pair",
		suit: "which",
		kind: "which",
		print: "low",
		right,
		choiceLabels: {
			ebs: "Amazon Elastic Block Store",
			efs: "Amazon Elastic File System",
			s3: "Amazon S3",
		},
		page: {
			prompt: {
				ask: "Which two services fit?",
				clue: "The workload needs shared file and object storage.",
			},
			soup: [
				"../cloudsoup/storage/amazon-s3/index.html",
				"../cloudsoup/storage/amazon-efs/index.html",
			],
			soupNames: ["Amazon S3", "Amazon EFS"],
			sources: [
				"https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html",
			],
			explanation: "The storage interfaces differ.",
		},
		stripHidden: true,
	};
	const question = {
		id: card.id,
		mode: "pick",
		picks,
		required: 2,
		choices: ["s3", ...picks],
		revealed: true,
		judged: true,
	};
	return boardView({
		table: { game: "collect", question, results: [{ outcome: "wrong" }] },
		actions: [],
		cards: new Map([[card.id, card]]),
		names: {},
		word: siteWord,
		knowsWord: () => false,
		escape: formatHtmlText,
		render: (parts) => parts,
	}).question();
};
const showPairedVerdict = async () => {
	const { body } = pairedVerdict();
	await page.js(
		`document.querySelector('.question-content').innerHTML=${JSON.stringify(body)}`,
	);
};
const rows = (selector) => {
	return [...document.querySelectorAll(selector)].map((element) =>
		element.getBoundingClientRect().toJSON(),
	);
};
const questionOrder = () => {
	const box = (selector) =>
		document
			.querySelector("#question-window " + selector)
			?.getBoundingClientRect()
			.toJSON();
	const clock = box(".t-bar"),
		ask = box(".ask"),
		clue = box(".question-statement") ?? box(".clue"),
		choices = box(".choices"),
		action = box(".question-actions button");
	const gaps = [ask.top - clock.bottom];
	if (clue) gaps.push(clue.top - ask.bottom);
	if (clue && choices) gaps.push(choices.top - clue.bottom);
	const items = [
		...document.querySelectorAll("#question-window .choice-item"),
	].map((element) => element.getBoundingClientRect());
	return {
		clock: clock.height,
		offset: clock.top - box(".question-panel").top,
		gaps,
		actionGap: action.top - box(".question-body").bottom,
		choices: items
			.slice(1)
			.map((item, index) => item.top - items[index].bottom),
	};
};
const recordedAnswer = () => {
	const said = document.querySelector("#question-window .said");
	const range = document.createRange();
	range.selectNodeContents(said);
	const lines = [...range.getClientRects()].filter((rect) => rect.width);
	const sheet = document
		.querySelector("#question-window")
		.getBoundingClientRect();
	const first = lines[0];
	return {
		height:
			Math.max(...lines.map((rect) => rect.bottom)) -
			Math.min(...lines.map((rect) => rect.top)),
		oneLine: lines.every(
			(rect) => rect.top < first.bottom && rect.bottom > first.top,
		),
		inside:
			said.getBoundingClientRect().right <= sheet.right &&
			getComputedStyle(said).textOverflow === "ellipsis",
		recorded: parseFloat(getComputedStyle(said.querySelector("b")).fontSize),
		correct: parseFloat(
			getComputedStyle(document.querySelector("#question-window .ans b"))
				.fontSize,
		),
	};
};

const clockCueTrace = () => {
	const trace = [];
	const match = lastCardTable();
	const context = {
		actions: match.engine.legalActions(match.table),
		rule: lastCardGame,
		variants: shared.owlVariants,
	};
	const position = {
		...initialTime(0),
		question: { id: "question" },
		answerLeftMs: 120000,
		signalSeconds: [30],
		rules: {
			shared: { timer: { lastTicks: [10, 9, 8, 7, 6, 5, 4, 3, 2, 1] } },
		},
	};
	const step = (now) =>
		trace.push(
			...sceneOf(match.table, settleTime(position, now), context).cues.map(
				(cue) => cue.name,
			),
		);
	step(89000);
	assert.deepEqual(trace, []);
	step(90000);
	step(109000);
	assert.deepEqual(trace, ["sig30"]);
	step(110000);
	assert.deepEqual(trace, ["sig30", "count"]);
	changeCover(position, "pause", 110000);
	step(150000);
	assert.equal(position.answerLeftMs, 10000);
	assert.deepEqual(trace, ["sig30", "count"]);
	changeCover(position, "resume", 150000);
	for (let now = 151000; now <= 160000; now += 1000) step(now);
	assert.deepEqual(trace, ["sig30", ...Array(10).fill("count"), "late"]);
};

test.describe("Cloud Forest review mends", () => {
	openTablePreview((preview) => {
		page = preview;
	});

	const testAtWidths = (title, run) => {
		test(title, async () => {
			for (const width of WIDTHS) {
				await run(width);
				assert.deepEqual(page.errors(), []);
			}
		});
	};

	testAtWidths(
		"FM.01 clears the thirty-second warning in the final ten seconds",
		async (width) => {
			await open("?state=signal10", width);
			const final = await page.js(
				"document.querySelector('.t-word').textContent",
			);
			assert.equal(final, "10 s left");
			assert.equal(
				await page.js(
					"document.querySelector('#question-window').dataset.signal",
				),
				"10",
			);
			assert.match(
				await page.js("document.querySelector('.t-fig').textContent"),
				/0:(10|0[1-9])/,
			);
			await open("?state=signal30", width);
			assert.match(
				await page.js("document.querySelector('.t-word').textContent"),
				/30 s left/i,
			);
			if (width === DESKTOP) clockCueTrace();
		},
	);

	testAtWidths(
		"FM.02 puts the 44 px clock above the ask with measured spacing",
		async (width) => {
			let offset;
			for (const query of [
				"?state=played",
				"?state=played&face=long",
				"?state=played&face=ask",
				"?state=played&answers=aloud",
				"?game=ladder&state=question",
				"?game=collect&state=question",
				"?game=flash&state=question",
			]) {
				await open(query, width);
				const geometry = await read(questionOrder);
				assert.ok(
					near(geometry.clock, 44) &&
						geometry.gaps.every((gap) => near(gap, CONTENT_GAP)) &&
						near(geometry.actionGap, ACTION_GAP) &&
						geometry.choices.every((gap) => near(gap, CHOICE_GAP)),
					JSON.stringify(geometry),
				);
				if (query.startsWith("?state=played")) {
					offset ??= geometry.offset;
					assert.ok(
						near(geometry.offset, offset),
						query + " " + JSON.stringify(geometry),
					);
				}
			}
		},
	);

	testAtWidths(
		"AR.03 FM.03 keeps the actions in view while the question reading scrolls",
		async (width) => {
			for (const query of [
				"?state=played",
				"?state=picked&face=long",
				"?state=shown&answers=aloud",
				"?state=wrong&face=explanation",
				"?state=late",
			]) {
				await open(query, width);
				const positions = await read(() => {
					const body = document.querySelector(".question-body"),
						button = document.querySelector(
							".question-actions button:last-child",
						);
					const footer = button.closest("footer");
					const before = button.getBoundingClientRect().toJSON();
					const content = document.querySelector(".question-content");
					const contentTop = content.getBoundingClientRect().top;
					const overflow = body.scrollHeight - body.clientHeight;
					body.scrollTop = body.scrollHeight;
					if (!button.disabled) button.focus();
					const clip = body.getBoundingClientRect(),
						face = button.getBoundingClientRect();
					return {
						separate: !body.contains(footer),
						before,
						after: face.toJSON(),
						overflow,
						distance: body.scrollTop,
						moved: contentTop - content.getBoundingClientRect().top,
						fits:
							body.scrollWidth <= body.clientWidth &&
							face.top >= clip.bottom - 1 &&
							face.bottom <= innerHeight + 1,
					};
				});
				assert.ok(
					positions.separate &&
						positions.fits &&
						near(positions.before.top, positions.after.top) &&
						near(positions.distance, positions.overflow) &&
						near(positions.moved, positions.distance),
					query + " " + JSON.stringify(positions),
				);
			}
		},
	);

	testAtWidths(
		"FM.04 leaves the pile and owl instruction on the table",
		async (width) => {
			for (const query of ["?state=played", "?state=wrong&face=back"]) {
				await open(query, width);
				const counts =
					await page.js(`['#question-window .pile','#question-window .question-owl','#table .pile .card',
        '#table .owl-words svg[aria-label]','#question-window .question-portraits img'].map(selector=>document.querySelectorAll(selector).length)`);
				assert.deepEqual(
					counts,
					[0, 0, 1, query === "?state=played" ? 0 : 1, 1],
					query,
				);
				const hasInstruction =
					await page.js(`[...document.querySelectorAll('#table .owl-words')].some(words=>
        words.checkVisibility() && words.textContent.trim().length>0)`);
				assert.ok(
					hasInstruction,
					query + " has a painted owl instruction on the table",
				);
				assert.equal(
					await page.js("document.activeElement.id"),
					"question-heading",
				);
			}
		},
	);

	testAtWidths(
		"FM.05 gives the ordinary miss to the explanation",
		async (width) => {
			for (const query of [verdict, "?state=late"]) {
				await open(query, width);
				assert.equal(
					await page.js(
						"document.querySelectorAll('.question-content .effect').length",
					),
					0,
					query,
				);
				assert.equal(
					await page.js(
						"!!document.querySelector('.question-content .why .from')",
					),
					true,
					query,
				);
			}
			await open("?state=shown&answers=aloud", width);
			assert.equal(
				await page.js(
					"document.querySelectorAll('#question-window [data-web-search]').length",
				),
				0,
			);
			await open("?state=special-miss", width);
			assert.equal(
				await page.js(
					`!!document.querySelector('[data-label="verdict.specialMiss"]')`,
				),
				true,
			);
		},
	);

	testAtWidths(
		"FM.06 paints the recorded answer whole and smaller",
		async (width) => {
			await open(verdict, width);
			const answer = await read(recordedAnswer);
			assert.ok(
				answer.oneLine && answer.inside && answer.correct > answer.recorded,
				JSON.stringify(answer),
			);
			await open("?state=wrong&face=back", width);
			assert.equal((await read(recordedAnswer)).inside, true);
			await open("?state=picked&face=long", width);
			await page.js(
				"document.querySelector('#question-window .confirm').click()",
			);
			const longest = await page.js(`new Promise(resolve=>{
      function check(remaining) {
        if (document.querySelector('#question-window .said')) resolve(true);
        else if (remaining) requestAnimationFrame(()=>check(remaining-1));
        else resolve(false);
      }
      check(120);
    })`);
			assert.equal(
				longest,
				true,
				"the selected long answer reaches its verdict",
			);
			assert.equal((await read(recordedAnswer)).inside, true);
			await showPairedVerdict();
			assert.equal((await read(recordedAnswer)).inside, true);
			const choices =
				await page.js(`[...document.querySelectorAll('.recorded-choice')].map(choice=>{
      const content=document.createRange();
      content.selectNodeContents(choice);
      return [choice.textContent,new Set([...content.getClientRects()].map(box=>box.top)).size];
    })`);
			assert.deepEqual(choices, [
				["Amazon Elastic Block Store", 1],
				["Amazon Elastic File System", 1],
			]);
		},
	);

	testAtWidths(
		"FM.07 gives the 44 px source chips their approved rows",
		async (width) => {
			for (const query of [verdict, "?state=wrong&face=explanation"]) {
				await open(query, width);
				const [soup, aws, ai] = await read(
					rows,
					"#question-window .source-links a",
				);
				assert.ok(
					soup &&
						aws &&
						ai &&
						near(aws.top, ai.top) &&
						(width === 360
							? soup.top < aws.top - 1
							: near(soup.top, aws.top)) &&
						[soup, aws, ai].every((chip) => near(chip.height, 44)) &&
						near(ai.left - aws.right, 8),
					JSON.stringify([soup, aws, ai]),
				);
			}
			await showPairedVerdict();
			const links =
				await page.js(`[...document.querySelectorAll('#question-window .source-links a')].map(link=>
      [link.textContent.trim(),link.target])`);
			assert.deepEqual(
				links,
				["Amazon S3", "Amazon EFS", "AWS page", "Search the web"].map(
					(label) => [label, "_blank"],
				),
			);
		},
	);

	testAtWidths(
		"FM.09 leaves The deck out of every rules page: no deck link and no deck button",
		async (width) => {
			for (const game of RULES_PAGES) {
				await openRules(game, width);
				const found =
					await page.js(`({links:document.querySelectorAll('a[href^="deck"]').length,button:document.querySelectorAll('.r-deck').length,
        rules:document.querySelectorAll('.rules-page').length})`);
				assert.deepEqual(found, { links: 0, button: 0, rules: 1 }, game);
			}
		},
	);

	testAtWidths(
		"FM.10 places examples at the approved rule inset",
		async (width) => {
			await openRules("last-card", width);
			const examples = await read(examplePositions);
			assert.ok(
				examples.length > 3 &&
					examples.every(
						(row) => row.imageStarts && row.left === examples[0].left,
					),
				JSON.stringify(examples),
			);
		},
	);

	testAtWidths(
		"FM.11 gives Collect opening and end semantic bullets",
		async (width) => {
			for (const [count, fragment] of [
				[4, ""],
				[3, "#services-3"],
				[5, "#services-5"],
			]) {
				await openRules("collect", width, fragment);
				const lists =
					await page.js(`[...document.querySelectorAll('.rules-page .r-sections section')].filter(section=>
        section.checkVisibility() && /heading\\.(game|end)$/.test(section.querySelector('h3').dataset.label)).map(section=>
        [...section.querySelectorAll(':scope > ul > li')].map(li=>({words:li.textContent.trim(),box:li.getBoundingClientRect().toJSON()})))`);
				assert.ok(
					lists.length === 2 && lists.every((list) => list.length >= 2),
					JSON.stringify(lists),
				);
				assert.ok(
					lists.every(
						(list) =>
							list.every((item) => item.words && item.box.height > 0) &&
							list
								.slice(1)
								.every((item, i) => near(item.box.top - list[i].box.bottom, 8)),
					),
				);
				assert.match(
					await page.js(
						"document.querySelector('.r-body:not([hidden]) .r-lead') && [...document.querySelectorAll('.r-lead')].find(lead=>lead.checkVisibility()).textContent",
					),
					new RegExp("Fill the " + count + " places"),
				);
			}
		},
	);

	testAtWidths("FM.12 holds the 71 px setup foot", async (width) => {
		for (const query of [
			"?step=2",
			"?step=3",
			"?step=3&game=ladder",
			"?step=3&game=collect",
			"?step=3&game=flash",
		]) {
			await open(query, width);
			const { height } = (await read(rows, ".set-foot"))[0];
			assert.ok(near(height, 71), query + " " + height);
			const setup = await page.js(`(() => {
        const body=document.querySelector('.set-pages'),foot=document.querySelector('.set-foot');
        const overflow=body.scrollHeight-body.clientHeight,top=foot.getBoundingClientRect().top;
        const groups=[...body.querySelectorAll('.grp')].filter(group=>group.checkVisibility());
        const options=groups.map(group=>{
          const heading=group.querySelector(':scope > :is(legend,h4)');
          const choices=[...group.querySelectorAll(':scope > :is(.set-choices,.area-chips,.len-one,.players)')].find(row=>row.checkVisibility());
          if (!heading || !choices) return null;
          return [choices.getBoundingClientRect().top-heading.getBoundingClientRect().bottom,choices.matches('.area-chips')];
        }).filter(Boolean);
        body.scrollTop=body.scrollHeight;
        return {overflow,move:foot.getBoundingClientRect().top-top,options};
      })()`);
			assert.ok(
				near(setup.move, 0) &&
					(width !== 1440 || query !== "?step=2" || setup.overflow <= 1),
				JSON.stringify(setup),
			);
			assert.ok(
				setup.options.length && setup.options.every(([gap]) => near(gap, 8)),
				query + " " + JSON.stringify(setup.options),
			);
		}
	});

	testAtWidths(
		"FM.13 opens nine labelled choices for just player two",
		async (width) => {
			await open("?step=2&state=small&seats=4", width);
			await page.js(`document.querySelector('${PLAYER_TWO}').focus()`);
			await page.key("Enter");
			const options = await read(
				rows,
				".portrait-choices:not([hidden]) button",
			);
			assert.equal(options.length, 9);
			assert.ok(
				options.every(
					(option) => near(option.width, 56) && near(option.height, 56),
				),
			);
			const openedFoot = (await read(rows, ".set-foot"))[0];
			const scroll = await page.js(`(() => {
      const reading=document.querySelector('.set-pages');
      const before=reading.scrollTop;
      reading.scrollTop=reading.scrollHeight;
      return reading.scrollTop-before;
    })()`);
			const scrolledFoot = (await read(rows, ".set-foot"))[0];
			assert.ok(
				(width === DESKTOP || scroll > 0) &&
					near(openedFoot.top, scrolledFoot.top) &&
					near(openedFoot.bottom, scrolledFoot.bottom),
			);
			const rowTops = new Set(options.map((option) => option.top));
			assert.equal(rowTops.size > 1, width === PHONE);
			for (const [index, option] of options.entries()) {
				const previous = options[index - 1];
				if (previous && near(option.top, previous.top))
					assert.ok(near(option.left - previous.right, 8));
				assert.ok(option.left >= 0 && option.right <= width);
			}
			const ring = await page.js(
				"getComputedStyle(document.querySelector('.portrait-choices [aria-pressed=true]')).boxShadow",
			);
			assert.match(ring, /0px 0px 0px 3px inset/);
			await page.key("Escape");
			assert.equal(
				await page.js("document.querySelector('.portrait-choices').hidden"),
				true,
			);
			assert.ok(await page.press(`document.querySelector('${PLAYER_TWO}')`));
			assert.equal(
				await page.js("document.querySelector('.portrait-choices').hidden"),
				false,
			);
			const selection = await page.js(`(() => {
      const animals=()=>[...document.querySelectorAll('.draw-animal img')].map(img=>img.dataset.animal);
      const before=animals();
      const choices=document.querySelector('.portrait-choices:not([hidden])');
      const blocked=[...choices.querySelectorAll('button:disabled')].map(button=>button.querySelector('.portrait-owner').textContent);
      const labels=[...choices.querySelectorAll('button')].map(button=>button.getAttribute('aria-label'));
      const current=choices.querySelector('[aria-pressed="true"]');
      const focused=current===document.activeElement;
      choices.querySelector('button:not(:disabled,[aria-pressed="true"])').click();
      return {changed:animals().flatMap((animal,i)=>animal===before[i]?[]:[i]),blocked,
        named:labels.every(Boolean) && new Set(labels).size===labels.length,focused,selected:animals()};
    })()`);
			assert.deepEqual(
				{
					changed: selection.changed,
					blocked: selection.blocked,
					named: selection.named,
					focused: selection.focused,
				},
				{ changed: [1], blocked: ["3", "1", "4"], named: true, focused: true },
			);
			await page.js(
				"document.querySelector('.set-next').click(); document.querySelector('.set-back').click()",
			);
			assert.deepEqual(
				await page.js(
					"[...document.querySelectorAll('.draw-animal img')].map(img=>img.dataset.animal)",
				),
				selection.selected,
			);
			assert.equal(new Set(selection.selected).size, 4);
		},
	);

	testAtWidths(
		"FM.14 opens a centred End game, Rules and Play on row from the table",
		async (width) => {
			for (const query of [
				table + "&turn=2",
				"?state=played",
				"?game=ladder&state=choose",
				collect,
				"?game=flash&state=pick",
			]) {
				await open(query, width);
				assert.ok(await page.press("document.querySelector('#pause')"), query);
				assertPauseActions(await page.js(`(${readPauseActions})()`), width);
				assert.ok(
					await page.press("document.querySelector('#cover [data-go=resume]')"),
					query,
				);
				assert.equal(
					await page.js("document.querySelector('#cover').checkVisibility()"),
					false,
					query,
				);
			}
		},
	);

	testAtWidths("FM.17 aligns the axis plates and hands", async (width) => {
		for (const query of [
			table,
			"?state=choose&turn=2",
			"?state=choose&seats=2",
			"?state=choose&seats=3",
		]) {
			await open(query, width);
			const seats =
				await page.js(`[...document.querySelectorAll('.seat:not([hidden])')].map(seat=>{
        const plate=seat.querySelector('.plate').getBoundingClientRect(),hand=seat.querySelector('.hand').getBoundingClientRect();
        const first=seat.querySelector('.hand .card').getBoundingClientRect();
        return {at:seat.dataset.place,top:plate.top,first:first.top,last:first.bottom,hand:hand.top,bottom:plate.bottom,left:[plate.left,hand.left],right:[plate.right,hand.right]};
      })`);
			assert.ok(
				seats.every((seat) =>
					width === 360
						? !seat.hand || seat.hand >= seat.bottom - 1
						: seat.at === "foot"
							? near(seat.bottom, seat.last)
							: seat.at !== "top" || near(seat.top, seat.first),
				),
				JSON.stringify(seats),
			);
			if (width === DESKTOP && seats.length === 4) {
				assert.ok(near(...seats.find((seat) => seat.at === "left").left));
				assert.ok(near(...seats.find((seat) => seat.at === "right").right));
			}
		}
	});

	testAtWidths(
		"FM.19 lifts a reachable Collect and Flash card on desktop hover",
		async (width) => {
			for (const query of [collect, "?game=flash&state=pick&seats=3"]) {
				await open(query, width);
				const selector =
					query === collect
						? ".seat .hand li .pick:enabled > .card"
						: ".flash-board .pick:enabled > .card";
				const [box] = await read(rows, selector);
				if (width === 360) {
					const state = () =>
						page.js(`(() => {
          const table=document.querySelector('#table');
          return [table.dataset.gstate,table.dataset.questionFace,Boolean(table.querySelector('li.picked'))];
        })()`);
					const tapFace = async () => {
						const point = await page.js(`(() => {
            const face=document.querySelector(${JSON.stringify(selector)});
            face.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
            const {left,top}=face.getBoundingClientRect();
            const x=left+12,y=top+16;
            return face.parentElement.contains(document.elementFromPoint(x,y)) ? {x,y} : null;
          })()`);
						assert.ok(point, query + " has a reachable touch target");
						await page.send("Input.dispatchTouchEvent", {
							type: "touchStart",
							touchPoints: [point],
						});
						await page.send("Input.dispatchTouchEvent", {
							type: "touchEnd",
							touchPoints: [],
						});
					};
					const before = await state();
					await tapFace();
					await page.settle();
					assert.deepEqual(
						await state(),
						[...before.slice(0, 2), true],
						query + " reveals the card on the first tap",
					);
					await tapFace();
					for (let frame = 0; frame < 3; frame++) await page.settle();
					const played = await state();
					assert.ok(
						!played[2] && (played[0] !== before[0] || played[1] !== before[1]),
						query + " plays the revealed card on the second tap",
					);
					continue;
				}
				assert.ok(box?.width > 0, query + " offers an enabled card");
				const neighbours = selector.replace(
					" .pick:enabled > .card",
					" .pick > .card",
				);
				const before = await read(rows, neighbours);
				await page.send("Input.dispatchMouseEvent", {
					type: "mouseMoved",
					x: box.left + 12,
					y: box.top + 16,
				});
				await page.settle();
				const [hovered] = await read(rows, selector);
				assert.ok(
					near(box.top - hovered.top, 10, 2) &&
						near(box.left - hovered.left, 0),
					JSON.stringify({ box, hovered }),
				);
				const resting = await read(rows, neighbours);
				assert.equal(
					resting.filter(
						(face, index) =>
							!near(face.top, before[index].top) ||
							!near(face.left, before[index].left),
					).length,
					1,
				);
				const style = await page.js(`(() => {
        const face=document.querySelector(${JSON.stringify(selector)}),style=getComputedStyle(face);
        const edge=document.createElement('span');
        edge.style.outline='var(--edge-play) solid var(--gold)';
        face.append(edge);
        const playableEdge=getComputedStyle(edge).outlineWidth;
        edge.remove();
        return [style.outlineWidth,style.boxShadow,style.outlineStyle,playableEdge];
      })()`);
				// a Collect card keeps the playable edge while it rises; Flash's board carries none
				if (query === collect)
					assert.deepEqual([style[2], style[0]], ["solid", style[3]]);
				else assert.equal(style[2], "none");
				assert.match(style[1], /7px 7px 0px 0px$/);
				await page.send("Input.dispatchMouseEvent", {
					type: "mouseMoved",
					x: 1,
					y: 1,
				});
				await page.settle();
				const [returned] = await read(rows, selector);
				assert.ok(
					near(returned.top, box.top) && near(returned.left, box.left),
					query,
				);
				const disabled = selector.replace(".pick:enabled", ".pick:disabled");
				const [unavailable] = await read(rows, disabled);
				if (unavailable?.width) {
					await page.send("Input.dispatchMouseEvent", {
						type: "mouseMoved",
						x: unavailable.left + 12,
						y: unavailable.top + 16,
					});
					await page.settle();
					const [after] = await read(rows, disabled);
					assert.ok(
						near(after.top, unavailable.top) &&
							near(after.left, unavailable.left),
					);
				}
				await page.key("Tab");
				const reached = await page.js(`(() => {
        const button=document.querySelector(${JSON.stringify(selector)}).parentElement;
        button.focus();
        return button===document.activeElement;
      })()`);
				assert.ok(
					reached,
					query + " has the same card available to the keyboard",
				);
			}
		},
	);
});
