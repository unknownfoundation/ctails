import assert from "node:assert/strict";
import { test } from "../../shared/support/register-case.mjs";
import { sleep } from "../../shared/support/browser-session.mjs";

const registerScrollsLongestExplanationUnderStationaryCases = ({
	open,
	liveBindings,
	enter,
	casePlayOn,
}) => {
	test("scrolls the longest explanation under a stationary Continue action", async () => {
		await open({
			query:
				"?screen=table&game=last-card&state=wrong&example=longest-explanation",
			width: 360,
			height: 460,
		});
		const scroll = await liveBindings.page.js(`(() => {
      const body=document.querySelector('#question-window .question-body');
      const button=document.querySelector('#question-window [data-game-go=next]');
      const before=button.getBoundingClientRect();
      const top=scrollY;
      const explanation=document.querySelector('#question-window .why');
      const readingTop=explanation.getBoundingClientRect().top;
      body.scrollTop=body.scrollHeight;
      const after=button.getBoundingClientRect();
      return {scrolled:body.scrollTop>0 && Math.abs(readingTop-explanation.getBoundingClientRect().top-body.scrollTop)<=1,
        stayed:Math.abs(before.top-after.top)<=1 && scrollY===top,
        hit:button.contains(document.elementFromPoint(after.x+after.width/2,after.y+after.height/2))};
    })()`);
		assert.deepEqual(scroll, { scrolled: true, stayed: true, hit: true });
		const readVerdict = () =>
			liveBindings.page.js(`({
      scroll:document.querySelector('#question-window .question-body').scrollTop,
      explanation:document.querySelector('#question-window .why').textContent,
      verdict:document.querySelector('#question-window .verdict-wrong').textContent,
      focus:document.activeElement.dataset.gameGo
    })`);
		await liveBindings.page.js(
			"document.querySelector('#question-window [data-game-go=next]').focus({preventScroll:true})",
		);
		const verdict = await readVerdict();
		assert.ok(verdict.scroll > 0 && verdict.focus === "next");
		await enter("#over");
		await enter(
			"#leave [data-go=resume]",
			0,
			"document.querySelector('#question-window').open",
		);
		assert.deepEqual(await readVerdict(), verdict);
	});
	test("restores the held question, its choice and focus after Pause and End game", async () => {
		await open({
			query: "?screen=table&game=last-card&state=question",
			width: 360,
		});
		await enter("#question-window .choice-item button");
		const createRestoresHeldQuestionChoiceFocusPauseCase = () => () =>
			liveBindings.page.js(
				`['#cover .game-elapsed','#question-window .timer-figure .timer-chosen'].map(selector=>document.querySelector(selector).textContent)`,
			);
		for (const opener of ["#pause", "#over"]) {
			await enter(opener);
			assert.equal(
				await liveBindings.page.js(
					"document.querySelector('#question-window').hidden",
				),
				true,
			);
			const readings = createRestoresHeldQuestionChoiceFocusPauseCase();
			const held = await readings();
			assert.ok(held.every(Boolean));
			await sleep(1_100);
			assert.deepEqual(await readings(), held);
			await enter(
				opener === "#pause" ? casePlayOn : "#leave [data-go=resume]",
				0,
				"document.querySelector('#question-window').open",
			);
			assert.equal(
				await liveBindings.page.js(
					"document.activeElement.getAttribute('aria-labelledby')",
				),
				"board-choice-0",
			);
			assert.equal(
				await liveBindings.page.js(
					"document.activeElement.getAttribute('aria-checked')",
				),
				"true",
			);
		}
	});
};

const registerMovesFocusHeadingSpokenFlashCases = ({
	startFromSetup,
	liveBindings,
	enter,
	open,
	casePlayOn,
}) => {
	test("moves focus to the heading at each spoken and Flash answer transition", async () => {
		for (const game of ["last-card", "collect", "flash"]) {
			if (game === "collect") {
				await startFromSetup(game, 360, { aloud: true });
				// a card pressed while the opening deal is still laid is not played
				for (
					let wait = 0;
					wait < 100 &&
					(await liveBindings.page.js(
						"document.querySelector('#table').hasAttribute('data-opening-deal')",
					));
					wait++
				)
					await liveBindings.page.settle();
				await enter(
					"#table .seat.is-turn .hand .pick:enabled",
					0,
					"document.querySelector('#question-window').open",
				);
				assert.equal(
					await liveBindings.page.js("document.activeElement.id"),
					"question-heading",
					"after playing a card",
				);
			} else {
				await open({
					query:
						game === "last-card"
							? "?screen=table&game=last-card&state=question&answers=aloud"
							: "?screen=table&game=flash&state=question&seats=1",
					width: 360,
				});
			}
			await liveBindings.page.js(
				"window.originalQuestion=document.querySelector('#question-window')",
			);
			for (const control of [".show-ans", "[data-verdict-pick=right]"]) {
				await enter(`#question-window ${control}`);
				assert.ok(
					await liveBindings.page.js(
						"window.originalQuestion===document.querySelector('#question-window')",
					),
					game,
				);
				assert.equal(
					await liveBindings.page.js("document.activeElement.id"),
					"question-heading",
					`${game} after ${control}`,
				);
			}
		}
	});

	test("shows no control that changes the time of an answer at its first warning, before and after a pause", async () => {
		const timeControls =
			"[...document.querySelectorAll('#question-window .timer-bar button, #question-window [data-extend]')].length";
		await open({
			query: "?screen=table&game=last-card&state=question&seconds-left=30",
			width: 360,
		});
		assert.equal(
			await liveBindings.page.js(
				"document.querySelector('#question-window').dataset.signal",
			),
			"30",
		);
		assert.equal(await liveBindings.page.js(timeControls), 0);
		await enter(
			"#pause",
			0,
			"document.querySelector('#question-window').hidden",
		);
		await enter(
			casePlayOn,
			0,
			"!document.querySelector('#question-window').hidden",
		);
		assert.equal(await liveBindings.page.js(timeControls), 0);
	});

	const createLeavesPxBetweenStackedChoicesCase =
		({ width }) =>
		async () => {
			await open({
				query: "?screen=table&game=last-card&state=question",
				width,
			});
			const token = "--space-3";
			const gap = await liveBindings.page.js(`(() => {
      const choices=document.querySelector('#question-window .choices');
      const sample=document.createElement('div');
      sample.style.blockSize='var(${token})';
      choices.after(sample);
      const tokenGap=getComputedStyle(sample).blockSize;
      sample.remove();
      return {gap:getComputedStyle(choices).rowGap,tokenGap};
    })()`);
			assert.ok(parseFloat(gap.gap) > 0);
			assert.equal(gap.gap, gap.tokenGap);
		};
	for (const width of [360, 1280])
		test(
			`leaves 12 px between stacked choices at ${width}`,
			createLeavesPxBetweenStackedChoicesCase({ width }),
		);
};

export const registerAnswerFocusJourneys = ({
	open,
	enter,
	playOn: casePlayOn,
	startFromSetup,
	liveBindings,
}) => {
	registerScrollsLongestExplanationUnderStationaryCases({
		open,
		liveBindings,
		enter,
		casePlayOn,
	});
	registerMovesFocusHeadingSpokenFlashCases({
		startFromSetup,
		liveBindings,
		enter,
		open,
		casePlayOn,
	});
};
