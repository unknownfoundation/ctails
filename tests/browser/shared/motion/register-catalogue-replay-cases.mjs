import assert from "node:assert/strict";
import { test } from "../support/register-case.mjs";
import { VIEWS } from "../support/look/catalogue-page.mjs";

const registerReplaysCatalogueStarWithoutLeavingCases = ({
	open,
	reduce,
	measure,
	waitFor,
	stepState,
}) => {
	const createReplaysCatalogueStarWithoutLeavingPageCase =
		({ view }) =>
		async () => {
			await open(FOREST, "", view);
			await stepState.tab.restartAnimations();
			await reduce("no-preference");
			await measure(async () => {
				const star = document.querySelector(
					".masthead-large .masthead-twinkle",
				);
				for (const animation of star.getAnimations())
					if (animation.playState === "paused") animation.play();
				await Promise.all(
					star.getAnimations().map((animation) => animation.finished),
				);
			});
			const logo = ".masthead-large .masthead-logo";
			const original = await stepState.tab.js("location.href");
			assert.equal(
				await measure(
					() =>
						getComputedStyle(
							document.querySelector(".masthead-large .masthead-logo"),
						).cursor,
				),
				"pointer",
			);
			for (let replay = 0; replay < 2; replay++) {
				await waitFor(`${logo}:not(.motion-twinkle)`);
				assert.ok(
					await stepState.tab.press(
						`document.querySelector(${JSON.stringify(logo)})`,
					),
				);
				await waitFor(`${logo}.motion-twinkle`);
				assert.ok(
					await measure(() =>
						document
							.querySelector(".masthead-large .masthead-twinkle")
							.getAnimations()
							.some((animation) => animation.playState === "running"),
					),
				);
				// as on the other three sites, a press while the star still plays starts nothing: it plays on to its end
				// the star is set partway through its play, so a restart would show as a time back at the start
				const before = await stepState.tab.js(`(() => {
        const star=document.querySelector('.masthead-large .masthead-twinkle').getAnimations()[0];
        star.currentTime=${STAR_PRESS_PAUSE};
        return star.currentTime;
      })()`);
				assert.ok(
					await stepState.tab.press(
						`document.querySelector(${JSON.stringify(logo)})`,
					),
				);
				const after = await measure(
					() =>
						document
							.querySelector(".masthead-large .masthead-twinkle")
							.getAnimations()[0]?.currentTime ?? Infinity,
				);
				assert.ok(after >= before, JSON.stringify({ before, after }));
				assert.equal(await stepState.tab.js("location.href"), original);
				assert.equal(
					await measure(() =>
						document
							.querySelector(".masthead-large .masthead-logo")
							.closest("a,[tabindex]"),
					),
					null,
				);
				assert.equal(
					await measure(
						() => document.querySelectorAll(".game-choice .motion-grow").length,
					),
					0,
				);
				await measure(async () => {
					const star = document.querySelector(
						".masthead-large .masthead-twinkle",
					);
					await Promise.all(
						star.getAnimations().map((animation) => animation.finished),
					);
				});
			}
		};
	for (const view of VIEWS)
		test(
			`replays the catalogue star without leaving the page at ${view.width}px`,
			createReplaysCatalogueStarWithoutLeavingPageCase({ view }),
		);
};

const FOREST = "cloudforest";

// the time into the star's play (ms) at which a second press comes, well before its end
const STAR_PRESS_PAUSE = 150;

export { registerReplaysCatalogueStarWithoutLeavingCases, FOREST };
