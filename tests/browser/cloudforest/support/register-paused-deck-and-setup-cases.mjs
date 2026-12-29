import assert from "node:assert/strict";
import {
	TABLE_VIEWPORTS,
	PEEK_WAIT,
	PEEK_HOLD,
	PEEK_OPEN,
	OWL_BOARD_WORDS,
	OWL_PLATE_WIDTH,
	TREE_GROWTH,
	WINNER_SAMPLES,
	WINNER_MOMENT,
	GAME_TILE_COUNT,
	SWIPE,
	WIDER_SCREEN_PATTERN,
} from "./forest-case-values.mjs";

const checkTestAtViews = ({ testAtViews, browserTab, page }) => {
	testAtViews({
		name: "paused holds two seeded peeks fully open before closing",
		views: TABLE_VIEWPORTS,
		run: async () => {
			const { identifier } = await browserTab.send(
				"Page.addScriptToEvaluateOnNewDocument",
				{
					source: `
      (() => {
      window.pausePeeks=[];
      window.pauseHolds=[];
      const timer=window.setTimeout;
      window.setTimeout=function (callback, delay, ...args) {
        if (document.querySelector('#table[data-pause-window]') &&
            delay>=${PEEK_WAIT.min} && delay<=${PEEK_WAIT.max}) {
          pausePeeks.push({delay,run:()=>callback(...args)});
          return timer(()=>{},delay);
        }
        if (document.querySelector('.pause-art')?.dataset.owlMood==='peek' && delay>=${PEEK_HOLD} && delay<=${PEEK_OPEN + PEEK_HOLD})
          pauseHolds.push(delay);
        return timer(callback,delay,...args);
      };
      })();
    `,
				},
			);
			assert.ok(identifier);
			try {
				await page.open(
					"?screen=table&game=last-card&state=question&pause=pressed",
				);
				await page.until(
					() => window.pausePeeks.length === 1,
					"The first seeded peek was not scheduled",
				);
				const lines = [];
				const eyes = [];
				for (let index = 0; index < 2; index++) {
					const delay = await page.read((targetIndex) => {
						const peek = window.pausePeeks[targetIndex];
						peek.run();
						return peek.delay;
					}, index);
					assert.ok(delay >= PEEK_WAIT.min && delay <= PEEK_WAIT.max);
					const hold = await page.read(() => window.pauseHolds.at(-1));
					assert.equal(
						hold,
						PEEK_OPEN + PEEK_HOLD,
						"The peek needs 120 ms to open and 1600 ms fully open",
					);
					const open = await page.until(() => {
						const eye = document.querySelector(".pause-owl .pause-open-eye");
						return (
							eye &&
							Number(getComputedStyle(eye).opacity) === 1 && {
								words: document.querySelector(".pause-bubble").textContent,
								side:
									eye.getBoundingClientRect().left <
									document.querySelector(".pause-owl").getBoundingClientRect()
										.left +
										document.querySelector(".pause-owl").getBoundingClientRect()
											.width /
											2,
							}
						);
					}, "The peek eye never opened");
					lines.push(open.words);
					eyes.push(open.side);
					await page.until(
						() =>
							Number(
								getComputedStyle(
									document.querySelector(".pause-owl .pause-open-eye"),
								).opacity,
							) === 0 && !document.querySelector(".pause-bubble").textContent,
						"The peek eye never closed",
					);
				}
				assert.notEqual(lines[0], lines[1]);
				assert.notEqual(eyes[0], eyes[1]);
			} finally {
				const removed = await browserTab.send(
					"Page.removeScriptToEvaluateOnNewDocument",
					{ identifier },
				);
				assert.equal(removed.message, undefined);
			}
		},
	});
};

const checkTestAtViews2 = ({ testAtViews, page }) => {
	testAtViews({
		name: "the suited debt fits both long draw lines with a portrait and suit",
		views: TABLE_VIEWPORTS,
		run: async () => {
			await page.open("?screen=table&game=last-card&state=king-debt");
			const measurements = await page.read((variants) => {
				const plate = document.querySelector(".owl-line");
				const words = plate.querySelector(".owl-words");
				const cue = document.querySelector(
					".top-card .corner .sign, .top-card .follow-mark .sign",
				);
				const suit = cue?.cloneNode(true);
				const portrait = plate.querySelector(".owl-actor");
				if (!(portrait && suit)) return [];
				return variants.map((variant) => {
					const [before, after] = variant.split("{mark}");
					words.replaceChildren(before, suit, after);
					const outer = plate.getBoundingClientRect();
					const inner = words.getBoundingClientRect();
					const text = document.createRange();
					text.selectNodeContents(words.firstChild);
					const lines = [...text.getClientRects()].length;
					return {
						width: outer.width,
						inside: inner.left >= outer.left && inner.right <= outer.right,
						lines,
					};
				});
			}, OWL_BOARD_WORDS.draw);
			assert.equal(
				measurements.length,
				OWL_BOARD_WORDS.draw.length,
				"Both long lines need the rendered portrait and suit",
			);
			assert.ok(
				measurements.every(
					({ width, inside, lines }) =>
						width > 0 && width <= OWL_PLATE_WIDTH && inside && lines === 1,
				),
				JSON.stringify(measurements),
			);
		},
	});

	testAtViews({
		name: "index.html grows at least three fir groups at 80 ms intervals",
		views: TABLE_VIEWPORTS,
		run: async () => {
			await page.open();
			const growth = await page.until(
				(minimum) => {
					const effects = document
						.getAnimations()
						.filter(
							(animation) =>
								animation.animationName === "fir-grow" &&
								animation.effect.target.checkVisibility(),
						)
						.map((animation) => animation.effect.getTiming());
					const delays = [
						...new Set(effects.map((timing) => timing.delay)),
					].sort((a, b) => a - b);
					return delays.length >= minimum
						? {
								delays,
								durations: [
									...new Set(effects.map((timing) => timing.duration)),
								],
							}
						: null;
				},
				"Three distinct fir growth starts must render on index.html",
				TREE_GROWTH.groups,
			);
			assert.deepEqual(growth.durations, [TREE_GROWTH.duration]);
			assert.ok(
				growth.delays.every((delay) => delay % TREE_GROWTH.step === 0),
				JSON.stringify(growth),
			);
			assert.ok(
				growth.delays
					.slice(1)
					.some(
						(delay, index) => delay - growth.delays[index] === TREE_GROWTH.step,
					),
				JSON.stringify(growth),
			);
		},
	});
};

const registerScreenEndCeremonyDrawsMsCases = ({ test, page, testAtViews }) => {
	test("?screen=end&awards=given draws a 900 ms winner’s moment above the phone standings", async () => {
		await page.open("?screen=end&game=last-card&awards=given");
		const result = await page.read(
			(times) => {
				const stage = document.querySelector(
					'.end-seat[data-place="1"] .end-figure',
				);
				const who = stage.querySelector(".podium-animal");
				const hop = who
					.getAnimations()
					.find((animation) => animation.animationName === "winner-hop");
				hop.pause();
				return {
					duration: hop.effect.getTiming().duration,
					iterations: hop.effect.getTiming().iterations,
					stump: stage.querySelector(".podium-stump").getBoundingClientRect()
						.width,
					ring: Boolean(stage.querySelector(".end-winner-ring")),
					samples: times.map((time) => {
						hop.currentTime = time;
						const transform = new DOMMatrix(getComputedStyle(who).transform);
						return [transform.f, transform.a];
					}),
					still: [
						...document.querySelectorAll('.end-seat:not([data-place="1"])'),
					].every((seat) => seat.getAnimations({ subtree: true }).length === 0),
				};
			},
			WINNER_SAMPLES.map(([time]) => time),
		);
		assert.ok(result.stump > 0);
		assert.equal(result.samples.length, WINNER_SAMPLES.length);
		assert.equal(result.duration, WINNER_MOMENT);
		assert.equal(result.iterations, 1);
		assert.equal(result.ring, false);
		assert.equal(result.still, true);
		for (const [index, [rise, grow]] of result.samples.entries()) {
			const [, expectedRise, expectedGrow] = WINNER_SAMPLES[index];
			assert.ok(
				Math.abs(rise - expectedRise) < 0.1 &&
					Math.abs(grow - expectedGrow) < 0.001,
				JSON.stringify(result),
			);
		}
	});

	testAtViews({
		name: "the game tile offers a Rules link to its rules page and a setup route",
		views: TABLE_VIEWPORTS,
		run: async () => {
			await page.open();
			assert.deepEqual(
				await page.read(() =>
					[...document.querySelectorAll(".game")].map((tile) =>
						[...tile.querySelectorAll(".game-open, .game-rules")].map(
							(control) => `${control.localName}.${control.className}`,
						),
					),
				),
				Array(GAME_TILE_COUNT).fill(["button.game-open", "a.game-rules"]),
			);
			assert.equal(
				await page.read(() =>
					document
						.querySelector(".game[data-game=last-card] .game-rules")
						.getAttribute("href"),
				),
				"rules-last-card.html",
			);
			assert.equal(
				await page.read(
					() => document.querySelectorAll("#rules, [data-rules]").length,
				),
				0,
			);
			await page.click(".game-open[data-game=last-card]");
			await page.until(
				() => document.querySelector('#set[data-page="1"]')?.open === true,
				"The setup did not open on its first setting",
			);
		},
	});
};

const checkTestAtViews3 = ({ testAtViews, page }) => {
	testAtViews({
		name: "setup ignores swipes and turns by its buttons",
		views: TABLE_VIEWPORTS,
		run: async () => {
			await page.open("?screen=setup&step=players&game=last-card");
			await page.read(({ start, end }) => {
				const setup = document.querySelector("#set");
				const touch = (clientX) =>
					new Touch({ identifier: 1, target: setup, clientX });
				setup.dispatchEvent(
					new TouchEvent("touchstart", { touches: [touch(start)] }),
				);
				setup.dispatchEvent(
					new TouchEvent("touchend", { changedTouches: [touch(end)] }),
				);
			}, SWIPE);
			assert.equal((await page.active("#set")).dataset.page, "1");
			await page.click("#set .set-next");
			assert.equal((await page.active("#set")).dataset.page, "2");
			await page.click("#set .set-back");
			await page.active('#set[data-page="1"]');
		},
	});

	testAtViews({
		name: "four-seat setup omits wider-screen advice",
		views: TABLE_VIEWPORTS,
		run: async () => {
			await page.open("?screen=setup&step=players&game=last-card&seats=4");
			assert.doesNotMatch(
				await page.words("#set", { step: "1" }),
				WIDER_SCREEN_PATTERN,
			);
			assert.equal(
				await page.read(
					() => document.querySelector("#set input[name=seats]:checked").value,
				),
				"4",
			);
		},
	});

	testAtViews({
		name: "Back retains the four-seat setting before closing setup",
		views: TABLE_VIEWPORTS,
		run: async () => {
			await page.open();
			await page.click(".game-open[data-game=last-card]");
			await page.click('#set input[name=seats][value="4"]');
			await page.click("#set .set-next");
			await page.click("#set .set-back");
			assert.equal(
				await page.read(
					() => document.querySelector("#set input[name=seats]:checked").value,
				),
				"4",
			);
			await page.click("#set .set-back");
			await page.until(
				() => !document.querySelector("#set").open,
				"Back did not close the first setting",
			);
		},
	});
};

const checkTestAtViews4 = ({ testAtViews, page }) => {
	testAtViews({
		name: "a rules page head is the game's name and one green Back, with no masthead",
		views: TABLE_VIEWPORTS,
		run: async () => {
			for (const [game, name] of [
				["last-card", "Last card"],
				["ladder", "Ladder"],
				["collect", "Collect"],
				["flash", "Flash cards"],
			]) {
				await page.open("", { file: `rules-${game}.html` });
				assert.deepEqual(
					await page.read(() => ({
						head: document.querySelector(".sheet-head h1").textContent.trim(),
						headings: document.querySelectorAll(".sheet-head h1").length,
						masthead: document.querySelectorAll(
							".sheet-head .masthead-block, #main .masthead-block",
						).length,
						links: [...document.querySelectorAll(".sheet-head a")].map(
							(link) => [
								link.getAttribute("href"),
								link.classList.contains("wood"),
							],
						),
						deckBack: document.querySelectorAll('[data-label="deck.back"]')
							.length,
						stockedRanks: document.querySelectorAll("[data-part=kind]").length,
					})),
					{
						head: name,
						headings: 1,
						masthead: 0,
						links: [["index.html", true]],
						deckBack: 0,
						stockedRanks: 0,
					},
					game,
				);
			}
		},
	});
};

export const registerPausedDeckAndSetupCases = ({
	testAtViews,
	browserTab,
	page,
	test,
}) => {
	checkTestAtViews({ testAtViews, browserTab, page });

	checkTestAtViews2({ testAtViews, page });

	registerScreenEndCeremonyDrawsMsCases({ test, page, testAtViews });

	checkTestAtViews3({ testAtViews, page });

	checkTestAtViews4({ testAtViews, page });
};
