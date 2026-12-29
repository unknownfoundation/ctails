import assert from "node:assert/strict";
import { test } from "../../shared/support/register-case.mjs";
import { writeFileSync } from "node:fs";
import { sleep } from "../../shared/support/browser-session.mjs";

export const registerEndConfirmationJourneys = ({ open, liveBindings }) => {
	const createEndGameConfirmsEndingFocusesChooseCase =
		({ width }) =>
		async () => {
			await open({
				query: "?screen=table&game=last-card&state=your-turn",
				width,
			});
			const before = await liveBindings.page.js("location.href");
			assert.ok(
				await liveBindings.page.press("document.querySelector('#over')"),
			);
			await liveBindings.page.settle();
			if (
				process.env.FOREST_CONFIRMATION_FRAMES &&
				[360, 1440].includes(width)
			) {
				writeFileSync(
					`${process.env.FOREST_CONFIRMATION_FRAMES}-${width}.png`,
					await liveBindings.page.captureFrame(),
				);
			}
			assert.equal(
				await liveBindings.page.js(
					"Boolean(document.querySelector('#leave[open]')?.checkVisibility())",
				),
				true,
			);
			assert.equal(await liveBindings.page.js("location.href"), before);
			assert.equal(
				await liveBindings.page.js(
					"document.activeElement.matches('#leave [data-go=resume]')",
				),
				true,
			);
			const actions =
				await liveBindings.page.js(`[...document.querySelectorAll('#leave .dialog-sheet-actions > *')].map(action=>{
        const {left,right,top,bottom}=action.getBoundingClientRect();
        return {text:action.textContent.trim(),visible:action.checkVisibility() &&
          left>=0 && right<=innerWidth && top>=0 && bottom<=innerHeight &&
          action.contains(document.elementFromPoint((left+right)/2,(top+bottom)/2))};
      })`);
			assert.deepEqual(
				actions,
				["Keep playing", "Restart game", "Leave"].map((text) => ({
					text,
					visible: true,
				})),
			);
			assert.ok(
				await liveBindings.page.js(
					"document.querySelector('#leave-owl').textContent.trim().length>0",
				),
			);
			if (width >= 360)
				assert.equal(
					await liveBindings.page.js(
						"new Set([...document.querySelectorAll('#leave .dialog-sheet-actions > *')].map(control=>control.getBoundingClientRect().top)).size",
					),
					1,
				);
			assert.notEqual(
				await liveBindings.page.js(
					"getComputedStyle(document.querySelector('#leave')).boxShadow",
				),
				"none",
			);
			await liveBindings.page.key("Escape");
			await liveBindings.page.settle();
			assert.equal(
				await liveBindings.page.js(
					"document.querySelector('#table').dataset.cover",
				),
				"",
			);
			assert.equal(
				await liveBindings.page.js("document.activeElement.id"),
				"over",
			);
			assert.ok(
				await liveBindings.page.press("document.querySelector('.fam-forest')"),
			);
			await liveBindings.page.settle();
			assert.equal(
				await liveBindings.page.js(
					"document.querySelector('#table').dataset.cover",
				),
				"abandon",
			);
			assert.equal(await liveBindings.page.js("location.href"), before);
			assert.ok(
				await liveBindings.page.press(
					"document.querySelector('#leave .leave-button')",
				),
			);
			for (
				let attempt = 0;
				attempt < 100 &&
				(await liveBindings.page.js("document.activeElement.id", {
					navigating: true,
				})) !== "setup-heading";
				attempt++
			)
				await sleep(30);
			assert.equal(
				await liveBindings.page.js("document.activeElement.id"),
				"setup-heading",
			);
			assert.equal(
				await liveBindings.page.js(
					"document.querySelector('main').dataset.screen",
				),
				"setup",
			);
			assert.deepEqual(liveBindings.page.errors(), []);
		};
	for (const width of [320, 360, 768, 1440]) {
		test(
			`End game confirms before ending and focuses Choose a game at ${width}`,
			createEndGameConfirmsEndingFocusesChooseCase({ width }),
		);
	}
};
