// Every game announces a verdict after its own question controls are pressed.
import { startPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import assert from "node:assert/strict";
import { test } from "../../shared/support/register-case.mjs";
import { browser, sleep } from "../../shared/support/browser-session.mjs";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { forest } from "../../../../src/cloudforest/build/content/page-data.mjs";
import { openTable } from "../support/table-page.mjs";
import { startGame, waitForReadyTable } from "../support/live-table.mjs";

const prepareSlot = async ({ worth, outcome, frame }) => {
	const slot = await page.js(
		`[...document.querySelectorAll('.flash-board button:enabled')].find(button=>button.querySelector('.worth').textContent==='${worth}').closest('li').dataset.card`,
	);
	await press(`.flash-board li[data-card="${slot}"] button:enabled`);
	await waitFor(`${QUESTION} .choice-item button`);
	const questionId = await page.js(
		"document.querySelector('#question-window .question-panel').dataset.card",
	);
	const record = forest.cards.find((card) => card.id === questionId);
	assert.ok(record);
	const labels = await page.js(
		`[...document.querySelectorAll('#question-window .choice-item button')].map(button=>JSON.parse(button.dataset.move).choice)`,
	);
	assert.equal(labels.length, record.right.length + 2);
	assert.ok(record.right.every((id) => labels.includes(id)));
	assert.equal(
		await page.js("document.querySelector('#question-window .show-ans')"),
		null,
	);
	assert.equal(
		await page.js(
			"document.querySelector('#question-window .question-actions button').disabled",
		),
		true,
	);
	assert.equal(
		await page.js(
			"document.querySelectorAll('#question-window a[href]').length",
		),
		0,
	);
	assert.ok(
		await page.js(`([...document.querySelectorAll('#question-window .choice-item')].every(control=>{
        control.scrollIntoView({block:'nearest'});
        const box=control.getBoundingClientRect();
        return control.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2));
      }))`),
		"all choices can be reached",
	);
	if (outcome !== "late") await frame(`${outcome}-question`);
	return { record, labels };
};

const checkPicks = async ({ outcome, record, labels, frame, points }) => {
	const picks =
		outcome === "right"
			? record.right
			: [
					labels.find((id) => !record.right.includes(id)),
					...record.right.slice(1),
				];
	for (const choice of picks) {
		const selected = await page.js(`(() => {
          const button=[...document.querySelectorAll('#question-window .choice-item button')].find(button=>JSON.parse(button.dataset.move).choice===${JSON.stringify(choice)});
          button.focus(); return document.activeElement===button;
        })()`);
		assert.ok(selected);
		await page.key("Enter");
	}
	await waitFor(`${QUESTION} [data-game-go=confirm]:enabled`);
	assert.equal(
		await page.js(
			"document.querySelectorAll('#question-window button[aria-checked=true]').length",
		),
		record.right.length,
	);
	if (outcome === "right") await frame("right-selected");
	if (outcome === "late") {
		await page.js(`(() => {
          const now=performance.now.bind(performance);
          Object.defineProperty(performance,'now',{configurable:true,value:()=>now()+${TIMES.clockJump}});
        })()`);
	} else await press(`${QUESTION} [data-game-go=confirm]:enabled`);
	await waitFor(`${QUESTION} .verdict-${outcome}`);
	assert.equal(
		await page.js(
			"parseInt(document.querySelector('#question-window .effect').textContent,10)",
		),
		points,
	);
	const links = await page.js(
		`[...document.querySelectorAll('#question-window a[href]')].map(link=>link.textContent.trim())`,
	);
	assert.ok(
		links.includes("Cloud Soup") &&
			links.includes("AWS page") &&
			links.includes("Search the web"),
		JSON.stringify(links),
	);
};

const checkOutcomeLateFrameOutcomeVerdict = async ({
	outcome,
	frame,
	width,
}) => {
	if (outcome !== "late") await frame(`${outcome}-verdict`);
	assert.ok(
		await page.js(`([...document.querySelectorAll('#question-window a[href],#question-window [data-game-go=next]')].every(control=>{
        control.scrollIntoView({block:'nearest'});
        const box=control.getBoundingClientRect();
        return control.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2));
      }))`),
		"sources and Continue can be reached",
	);
	if (width === 360 && outcome === "right") await frame("right-sources");
	await press(`${QUESTION} [data-game-go=next]:enabled`);
	await waitForReadyTable(page);
};

const registerFlashOffersChooseSayScoresCases = ({
	createFlashOffersChooseSayScoresPickedCase,
}) => {
	for (const width of [360, 1440])
		test(
			`Flash offers Choose and Say and scores the picked answers at ${width}`,
			createFlashOffersChooseSayScoresPickedCase({ width }),
		);

	const createKeepsLiveQuestionAboveFooterPxCase =
		({ game, width }) =>
		async () => {
			await startGame(page, {
				game,
				seats: 2,
				width,
				seed: SEED,
				answers: "pick",
			});
			await waitForReadyTable(page);
			await press(HAND);
			await waitFor(`${QUESTION} .choice-item button`);
			const reading = await page.js(`(() => {
        window.scrollTo(0,document.documentElement.scrollHeight);
        const hit=control=>{
          control.scrollIntoView({block:'nearest'});
          const box=control.getBoundingClientRect();
          return control.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2));
        };
        const choices=[...document.querySelectorAll('#question-window .choice-item button')];
        const choose = document.querySelector('#question-window .question-actions button');
        return {scrolled:window.scrollY>0,choices:choices.map(hit),choose:hit(choose),
          background:[...document.querySelectorAll('.foot button,.fam a,.title a')].map(control=>{
            control.focus({preventScroll:true});
            return document.activeElement===control;
          }),tools:[...document.querySelectorAll('#table .tools :is(button,a)')]
            .map(control=>!control.disabled && !control.closest('[inert]'))};
      })()`);
			assert.ok(reading.scrolled);
			assert.ok(reading.choices.length >= 2);
			assert.ok(reading.choices.every(Boolean), "a choice is covered");
			assert.ok(reading.choose, "Choose is covered");
			assert.ok(
				reading.background.length > 0 &&
					reading.background.every((focused) => !focused),
			);
			assert.deepEqual(reading.tools, [true, true, true]);
			const required = await page.js(
				"document.querySelector('#question-window .pick-count') ? 2 : 1",
			);
			for (let pick = 0; pick < required; pick++)
				await press(
					`${QUESTION} .choice-item button[aria-checked="false"]:enabled`,
				);
			await press(`${QUESTION} [data-game-go="confirm"]:enabled`);
			await waitFor(`${QUESTION} :is(.verdict-right,.verdict-wrong)`);
			await press(`${QUESTION} [data-game-go="next"]:enabled`);
			await waitFor(".foot:not([inert])");
		};
	for (const width of [360, 768])
		for (const game of ["ladder", "collect"]) {
			test(
				`keeps the live ${game} question above the footer at ${width}px`,
				createKeepsLiveQuestionAboveFooterPxCase({ game, width }),
			);
		}
};

const registerAnnouncesVerdictThroughQuestionWindowCases = () => {
	const createAnnouncesVerdictThroughQuestionWindowCase =
		({ game, card, outcome }) =>
		async () => {
			await startGame(page, {
				game,
				seats: 2,
				width: WIDTH,
				seed: SEED,
				answers: "aloud",
			});
			await waitForReadyTable(page);
			assert.equal(
				await page.js("document.querySelector('#table').dataset.answers"),
				"aloud",
			);
			await press(card);
			await waitFor(QUESTION);
			assert.equal(
				await page.js(
					`document.querySelector('${ANNOUNCER}').getAttribute('role')`,
				),
				"status",
			);
			await waitFor(`${QUESTION} .show-ans:enabled`);
			if (outcome === "late") {
				const reading = () =>
					page.js(
						"document.querySelector('#question-window .timer-figure').textContent.trim()",
					);
				const initial = await reading();
				for (
					let attempt = 0;
					attempt < TIMES.attempts && (await reading()) === initial;
					attempt++
				)
					await sleep(TIMES.poll);
				assert.notEqual(
					await reading(),
					initial,
					"the live countdown began before the clock was advanced",
				);
				// The real table interval still presses the clock and paints its verdict.
				await page.js(`(() => {
          const now=performance.now.bind(performance);
          Object.defineProperty(performance,'now',{configurable:true,value:()=>now()+${TIMES.clockJump}});
        })()`);
			} else {
				await press(`${QUESTION} .show-ans`);
				await press(`${QUESTION} [data-verdict-pick="${outcome}"]`);
			}
			await waitFor(`${QUESTION} .verdict-${outcome}`);
			await waitFor(ANNOUNCER, ANNOUNCEMENTS[outcome]);
			await press(`${QUESTION} [data-game-go="next"]:enabled`);
			for (
				let attempt = 0;
				attempt < TIMES.attempts &&
				(await page.js(`Boolean(document.querySelector('${QUESTION}'))`));
				attempt++
			)
				await sleep(TIMES.poll);
			assert.equal(
				await page.js(`Boolean(document.querySelector('${QUESTION}'))`),
				false,
			);
			await assertClean();
		};
	for (const [game, card] of GAMES)
		for (const outcome of Object.keys(ANNOUNCEMENTS)) {
			test(
				game +
					" announces a " +
					outcome +
					" verdict through the question window",
				createAnnouncesVerdictThroughQuestionWindowCase({
					game,
					card,
					outcome,
				}),
			);
		}
};

startPageInputs();

const WIDTH = 1440;
const SEED = 11;
const PORT = Number(process.env.FOREST_BROWSER_PORT ?? 9720);
const TIMES = { clockJump: 180_000, attempts: 100, poll: 50 };
const QUESTION = "#question-window[open]";
const ANNOUNCER = "#say";
const HAND = ".seat.is-turn .hand .pick:enabled";
const GAMES = [
	["last-card", `${HAND}:has([data-playable])`],
	["collect", HAND],
	["ladder", HAND],
	["flash", ".flash-board .pick:enabled"],
];
const ANNOUNCEMENTS = {
	right: "Right",
	wrong: "Missed",
	late: "Time is up: no answer",
};

let page;
const assertClean = async () => {
	assert.equal(
		await page.js(
			"!document.querySelector('.page-notice[data-kind=error]:popover-open')",
		),
		true,
		"a part failed to load",
	);
	assert.deepEqual(page.errors(), []);
};
const waitFor = async (selector, text) => {
	const match = `(() => {
    const element=document.querySelector(${JSON.stringify(selector)});
    return ${text === undefined ? 'element?.checkVisibility({visibilityProperty:true}) && !element.disabled && !element.closest("[inert]")' : `element?.textContent===${JSON.stringify(text)}`};
  })()`;
	for (let attempt = 0; attempt < TIMES.attempts; attempt++) {
		await assertClean();
		if (await page.js(match)) return;
		await sleep(TIMES.poll);
	}
	assert.fail(`The table did not show ${text ?? selector}`);
};

const press = async (selector) => {
	await waitFor(selector);
	assert.ok(
		await page.js(`(() => {
    const control=document.querySelector(${JSON.stringify(selector)});
    control.focus();
    return document.activeElement===control;
  })()`),
		selector,
	);
	await page.key("Enter");
};

test.describe("Live Forest answer verdicts", () => {
	test.beforeAll(async () => {
		page = await browser(PORT, { steady: true, watchConsole: true });
	});
	test.afterAll(async () => {
		await page?.close();
	});
	const createFlashOffersChooseSayScoresPickedCase =
		({ width }) =>
		async () => {
			const frame = async (state) => {
				if (process.env.FLASH_FRAMES) {
					await page.settle();
					writeFileSync(
						join(process.env.FLASH_FRAMES, `${width}-${state}.png`),
						await page.captureFrame(),
					);
				}
			};
			await openTable({ page, query: "?step=3&game=flash&seats=1", width });
			await frame("setup");
			const modes = await page.js(
				`[...document.querySelectorAll('#set input[name=answers]')].filter(input=>input.closest('label').checkVisibility()).map(input=>[input.value,input.checked,input.closest('label').textContent.trim()])`,
			);
			assert.deepEqual(modes, [
				["pick", true, "Choose"],
				["aloud", false, "Say"],
			]);
			await startGame(page, {
				game: "flash",
				seats: 1,
				width,
				seed: SEED,
				answers: "pick",
			});
			await waitForReadyTable(page);
			const board = () =>
				page.js(
					`[...document.querySelectorAll('.flash-board li')].map(place=>place.dataset.card)`,
				);
			const places = await board();
			// points only go up: a miss costs nothing, whatever the card is worth
			for (const [outcome, worth, points] of [
				["right", "300", 300],
				["wrong", "100", 0],
				["late", "200", 0],
			]) {
				const { record, labels } = await prepareSlot({ worth, outcome, frame });
				await checkPicks({ outcome, record, labels, frame, points });
				await checkOutcomeLateFrameOutcomeVerdict({ outcome, frame, width });
			}
			assert.deepEqual(await board(), places);
			assert.equal(places.length, 20);
			assert.equal(
				await page.js(
					"document.querySelectorAll('.flash-board li[data-answered]').length",
				),
				3,
			);
			// the right answer's 300 stays: the misses after it take nothing away
			assert.equal(
				await page.js(
					"Number(document.querySelector('.seat .score .figure').textContent)",
				),
				300,
			);
			await assertClean();
		};
	registerFlashOffersChooseSayScoresCases({
		createFlashOffersChooseSayScoresPickedCase,
	});
	registerAnnouncesVerdictThroughQuestionWindowCases();
});
