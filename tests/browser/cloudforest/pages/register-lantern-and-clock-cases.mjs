import assert from "node:assert/strict";
import { test } from "../../shared/support/register-case.mjs";
import { sleep } from "../../shared/support/browser-session.mjs";
import { openTable } from "../support/table-page.mjs";
import { startGame, waitForReadyTable } from "../support/live-table.mjs";

export const registerLanternAndClockCases = ({
	windows: caseWindows,
	clockTextPattern: caseClockTextPattern,
	clockTextExpression: caseClockTextExpression,
	liveBindings,
}) => {
	const createKeepsOrdinaryLanternPoolCentredDrawingCase =
		({ width, height }) =>
		async () => {
			const states = {
				"last-card": [
					"your-turn",
					"question",
					"question&seconds-left=10",
					"right",
					"wrong",
					"time-up",
					"question&pause=pressed",
					"must-draw",
					"last-deck",
				],
				collect: [
					"your-turn",
					"question",
					"question&seconds-left=30",
					"right",
					"wrong",
					"time-up",
					"question&pause=pressed",
					"must-draw",
					"last-deck",
				],
				ladder: [
					"your-turn",
					"question",
					"question&seconds-left=30",
					"rung-up",
					"rung-down&seats=4",
					"time-up",
					"question&pause=pressed",
					"must-draw",
					"last-deck",
				],
				flash: ["your-turn", "question", "time-up", "question&pause=pressed"],
			};
			for (const [game, phases] of Object.entries(states))
				for (const phase of phases) {
					const query = `?screen=table&game=${game}&state=${phase}`;
					await openTable({ page: liveBindings.page, query, width, height });
					const pool = await liveBindings.page.js(`(() => {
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
						`${query} ${JSON.stringify(pool)}`,
					);
				}
		};
	for (const { width, height } of caseWindows.filter((view) =>
		[360, 1440].includes(view.width),
	)) {
		test(
			`keeps the ordinary lantern pool centred on the drawing's foot at ${width} × ${height}`,
			createKeepsOrdinaryLanternPoolCentredDrawingCase({ width, height }),
		);
	}

	test("keeps the warning pulse planted on the lantern’s foot and inside its shade cutout", async () => {
		for (const { width, height } of caseWindows.filter((view) =>
			[360, 1440].includes(view.width),
		)) {
			await openTable({
				page: liveBindings.page,
				query: "?screen=table&game=last-card&state=question&seconds-left=10",
				width,
				height,
			});
			const samples = await liveBindings.page.js(`(() => {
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
				`${width} ${JSON.stringify(samples)}`,
			);
		}
	});

	test("keeps elapsed time in the title and pause and runs the countdown in the question", async () => {
		await startGame(liveBindings.page, {
			game: "collect",
			seats: 2,
			width: 360,
			answers: "aloud",
		});
		await waitForReadyTable(liveBindings.page);
		const card = ".seat.is-turn .hand .pick:enabled";
		assert.ok(
			await liveBindings.page.js(`(() => {
      const button=document.querySelector(${JSON.stringify(card)});
      button.focus();
      return document.activeElement===button;
    })()`),
		);
		await liveBindings.page.key("Enter");
		const reading = () =>
			liveBindings.page.js(
				"document.querySelector('#question-window[open] .timer-figure .timer-chosen')?.textContent",
			);
		for (let attempt = 0; attempt < 20 && !(await reading()); attempt++)
			await sleep(50);
		const initial = await reading();
		assert.match(initial, caseClockTextPattern);
		const waitForTick = 1200;
		for (
			let attempt = 0;
			attempt < 60 && (await reading()) === initial;
			attempt++
		)
			await sleep(50);
		assert.notEqual(await reading(), initial, "the real countdown ticked");
		await liveBindings.page.key("Escape");
		for (
			let attempt = 0;
			attempt < 20 &&
			!(await liveBindings.page.js(
				"document.querySelector('#table').hasAttribute('data-pause-window')",
			));
			attempt++
		)
			await sleep(50);
		const elapsed = await liveBindings.page.js(
			`[...document.querySelectorAll('.title .game-elapsed,.pause-clock .game-elapsed')].map(el=>el.textContent)`,
		);
		assert.equal(elapsed.length, 2);
		assert.ok(elapsed.every((value) => caseClockTextExpression.test(value)));
		await sleep(waitForTick);
		assert.deepEqual(
			await liveBindings.page.js(
				`[...document.querySelectorAll('.title .game-elapsed,.pause-clock .game-elapsed')].map(el=>el.textContent)`,
			),
			elapsed,
		);
	});
};
