import assert from "node:assert/strict";
import { openTable } from "../support/table-page.mjs";
import { buildTableClockFixture } from "../support/table-clock.mjs";

const registerElapsedClockCases = ({
	registerCase,
	table,
	read,
	liveBindings,
	clockAnimations,
}) => {
	registerCase({
		id: "elapsed-clock-deck-count",
		title:
			"shows the elapsed clock and counts decks in Last card, Ladder and Collect",
		query: table,
		check: async (width) => {
			assert.equal(
				await read(
					() => document.querySelector(".title .game-elapsed").textContent,
				),
				"00:00:00",
			);
			assert.ok(
				await read(
					() =>
						parseFloat(
							getComputedStyle(document.querySelector(".title .game-elapsed"))
								.fontSize,
						) >
						parseFloat(
							getComputedStyle(document.querySelector(".title .clock"))
								.fontSize,
						),
				),
			);
			const decks = () =>
				read(() => {
					const reading = document.querySelector(".title .decks-left");
					const clock = document
						.querySelector(".title .game-clock")
						.getBoundingClientRect();
					return {
						visible: reading.checkVisibility(),
						count: reading.querySelector(".decks-count").textContent.trim(),
						below: reading.getBoundingClientRect().top >= clock.bottom,
					};
				});
			assert.deepEqual(await decks(), {
				visible: true,
				count: "2 of 2",
				below: true,
			});
			await openTable({
				page: liveBindings.page,
				query: "?screen=table&game=ladder&state=your-turn",
				width,
			});
			assert.deepEqual(await decks(), {
				visible: true,
				count: "2 of 2",
				below: true,
			});
			await openTable({
				page: liveBindings.page,
				query: "?screen=table&game=collect&state=your-turn",
				width,
			});
			assert.deepEqual(await decks(), {
				visible: true,
				count: "2 of 2",
				below: true,
			});
			await openTable({
				page: liveBindings.page,
				query: "?screen=table&game=flash&state=your-turn",
				width,
			});
			assert.equal((await decks()).visible, false);
			const { paint, title, pause } = buildTableClockFixture();
			for (const [activeMs, label, dateTime] of [
				[1859999, "00:30:59", "PT0H30M59S"],
				[1860000, "00:31:00", "PT0H31M0S"],
				[1919999, "00:31:59", "PT0H31M59S"],
				[3600000, "01:00:00", "PT1H0M0S"],
				[360000000, "100:00:00", "PT100H0M0S"],
			]) {
				paint({ activeMs });
				assert.deepEqual(
					[title.textContent, title.dateTime],
					[label, dateTime],
				);
				assert.deepEqual(
					[pause.textContent, pause.dateTime],
					[label, dateTime],
				);
			}
			assert.equal(await read(clockAnimations), 0);
		},
	});
};

const registerPauseRowAndLadderSpeechCases = ({
	registerCase,
	read,
	liveBindings,
}) => {
	registerCase({
		id: "paused-action-row",
		title: "puts the three named actions in one row on the paused table",
		query: "?screen=table&game=last-card&state=question&pause=pressed",
		check: async () => {
			const info = await read(() => {
				const actions = [...document.querySelectorAll(".pause-actions > *")];
				const boxes = actions.map((action) => action.getBoundingClientRect());
				return {
					labels: actions.map((action) => action.textContent.trim()),
					rows: new Set(boxes.map((box) => box.top)).size,
					inside: boxes.every(
						(box) =>
							box.left >= 0 &&
							box.right <= innerWidth &&
							box.bottom <= innerHeight,
					),
					focused: document.activeElement.id,
				};
			});
			assert.deepEqual(info, {
				labels: ["End game", "Rules", "Play on"],
				rows: 1,
				inside: true,
				focused: "cover-heading",
			});
		},
	});
	registerCase({
		id: "ladder-speech-fade",
		title: "places Ladder speech by the owl and replays its eight-second fade",
		query: "?screen=table&game=ladder&state=your-turn",
		check: async (_width) => {
			const timing = () =>
				read(() => {
					const speech = document.querySelector(".table-speech");
					const owl = document
						.querySelector(".critter-owl")
						.getBoundingClientRect();
					const bubble = speech.getBoundingClientRect();
					const animation = speech
						.getAnimations()
						.find(
							(activeAnimation) =>
								activeAnimation.effect.getComputedTiming().endTime === 8000,
						);
					return {
						above:
							bubble.bottom <= owl.top &&
							bubble.right > owl.left &&
							bubble.left < owl.right,
						beside:
							bubble.right <= owl.left &&
							bubble.top < owl.bottom &&
							bubble.bottom > owl.top,
						timed: Boolean(animation),
					};
				});
			const expected = { above: false, beside: true, timed: true };
			assert.deepEqual(await timing(), expected);
			await read(() => {
				for (const animation of document
					.querySelector(".table-speech")
					.getAnimations()) {
					animation.finish();
				}
			});
			assert.equal(
				await read(
					() =>
						getComputedStyle(document.querySelector(".table-speech")).opacity,
				),
				"0",
			);
			const target = await read(() => {
				const owl = document.querySelector(".critter-owl"),
					box = owl.getBoundingClientRect();
				return owl.contains(
					document.elementFromPoint(
						box.x + box.width / 2,
						box.y + box.height / 2,
					),
				);
			});
			assert.equal(target, true);
			await liveBindings.page.press("document.querySelector('.critter-owl')");
			assert.deepEqual(await timing(), expected);
		},
	});
};

const registerQuestionVerdictAndClockCases = ({
	registerCase,
	read,
	games,
	liveBindings,
	address,
	question,
	verdict,
}) => {
	registerCase({
		id: "question-window-form",
		title: "uses one question window form without a coloured strip",
		query: "?screen=table&game=ladder&state=question",
		check: async (width) => {
			const heading = () =>
				read(
					() =>
						document
							.querySelector("#question-window .question-band .band")
							?.checkVisibility() ?? false,
				);
			assert.equal(await heading(), false);
			for (const [index, game] of games.entries()) {
				await openTable({
					page: liveBindings.page,
					query: address(game, question[index]),
					width,
				});
				assert.equal(await heading(), false, game);
			}
		},
	});
	registerCase({
		id: "verdict-space",
		title: "gives the answer and explanation the verdict space",
		query: "?screen=table&game=ladder&state=rung-up",
		check: async (width) => {
			const form = () =>
				read(() => {
					const panel = document.querySelector(".question-content");
					const ask = panel.querySelector(".ask"),
						answer = panel.querySelector(".answer b"),
						why = panel.querySelector(".why");
					const style = getComputedStyle(ask),
						said = panel.querySelector(".said");
					// the question stands on a ground of its own
					// The answer keeps the question's size in a heavier weight.
					const shown = getComputedStyle(answer ?? ask);
					return (
						Boolean(answer) &&
						parseFloat(shown.fontSize) >= parseFloat(style.fontSize) &&
						Number(shown.fontWeight) > Number(style.fontWeight) &&
						style.backgroundColor !== "rgba(0, 0, 0, 0)" &&
						(!said || getComputedStyle(said).whiteSpace === "nowrap") &&
						!/\btakes \d+ cards?\b/i.test(panel.textContent) &&
						why &&
						getComputedStyle(why).rowGap ===
							getComputedStyle(why.querySelector(".source-links")).columnGap &&
						!document.querySelector('.question-band [data-label^="kind."]')
					);
				});
			assert.equal(await form(), true);
			for (const [index, game] of games.entries()) {
				await openTable({
					page: liveBindings.page,
					query: address(game, verdict[index]),
					width,
				});
				assert.equal(await form(), true, game);
			}
		},
	});
	registerCase({
		id: "spoken-selected-actions",
		title: "labels the spoken and selected actions",
		query: "?screen=table&game=last-card&state=question&answers=aloud",
		check: async (width) => {
			assert.equal(
				await read(() =>
					document.querySelector(".show-ans")?.textContent.trim(),
				),
				"Say",
			);
			await openTable({
				page: liveBindings.page,
				query: "?screen=table&game=last-card&state=picked",
				width,
			});
			assert.equal(
				await read(() =>
					document.querySelector(".confirm")?.textContent.trim(),
				),
				"Choose",
			);
		},
	});
};

export const registerClockPauseAndAnswerCases = ({
	registerCase,
	table,
	read,
	clockAnimations,
	games,
	address,
	question,
	verdict,
	liveBindings,
}) => {
	registerCase({
		id: "steady-clock-colons",
		title: "keeps colons steady",
		query: table,
		check: async (width) => {
			assert.equal(await read(clockAnimations), 0);
			for (const query of [
				"?screen=table&game=last-card&state=question&pause=pressed",
				"?screen=table&game=last-card&state=question&seconds-left=30",
				"?screen=end&game=last-card",
			]) {
				await openTable({ page: liveBindings.page, query, width });
				assert.equal(await read(clockAnimations), 0, query);
			}
		},
	});
	registerElapsedClockCases({
		registerCase,
		table,
		read,
		liveBindings,
		clockAnimations,
	});
	registerPauseRowAndLadderSpeechCases({ registerCase, read, liveBindings });
	registerQuestionVerdictAndClockCases({
		registerCase,
		read,
		games,
		liveBindings,
		address,
		question,
		verdict,
	});
};
