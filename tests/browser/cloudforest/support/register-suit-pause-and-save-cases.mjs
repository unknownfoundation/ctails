import assert from "node:assert/strict";
import { findCheckpointKey } from "../../../../src/cloudforest/engine/checkpoint-keys.mjs";
import {
	TABLE_VIEWPORTS,
	SETTINGS_KEY,
	LEGACY_WARNING,
} from "./forest-case-values.mjs";
import {
	startPublicGame,
	readSaved,
	GAME_KEY,
	waitForRestoredQuestion,
	PLAY_ON,
} from "./forest-checkpoint-actions.mjs";
import { shown, QUESTION } from "./forest-page-observations.mjs";

const checkTestAtViews = ({ testAtViews, page }) => {
	testAtViews({
		name: "a pointer or Enter on a focused suit key immediately closes the picker",
		views: TABLE_VIEWPORTS,
		run: async () => {
			const chosen = '.suits button[data-suit="acorn"]';
			const finished = () => {
				const table = document.querySelector("#table");
				const sign = table.querySelector(
					'.top-card :is(.follow-mark .suit-sign,.corner .sign)[data-suit="acorn"]',
				);
				const canMove = table.querySelector(
					".seat.is-turn .hand .pick:enabled,#draw-card:not([hidden]):enabled",
				);
				return (
					!table.querySelector(".name-suit").checkVisibility() &&
					Boolean(sign && canMove) &&
					["choose", "owing"].includes(table.dataset.state)
				);
			};
			await page.open("?state=suit");
			await page.pointer(chosen);
			await page.until(finished, "the pointer did not commit the suit");
			await page.open("?state=suit");
			await page.focus(chosen);
			await page.key("Enter");
			await page.until(finished, "Enter did not commit the suit");
		},
	});

	testAtViews({
		name: "the owl wakes, keeps its place and yields to Space or a table tap",
		views: TABLE_VIEWPORTS,
		run: async () => {
			const isPaused = () =>
				document.querySelector("#table").dataset.cover === "paused";
			const isPlaying = () => !document.querySelector("#table").dataset.cover;
			const line = () =>
				document.querySelector('.pause-art[data-owl-mood="wake"] .pause-bubble')
					?.textContent;
			await page.open("?state=paused");
			const heading = await page.read(() =>
				document
					.querySelector("#cover-heading")
					.getBoundingClientRect()
					.toJSON(),
			);
			await page.pointer(".pause-owl");
			const first = await page.until(line, "the owl did not wake when pressed");
			const bubble = await page.read(() => {
				const box = (selector) =>
					document.querySelector(selector).getBoundingClientRect();
				return {
					left: box(".pause-bubble").left,
					owlRight: box(".pause-owl").right,
					heading: box("#cover-heading").toJSON(),
				};
			});
			assert.ok(
				bubble.left > bubble.owlRight,
				"the bubble must be on the owl’s right",
			);
			assert.deepEqual(
				bubble.heading,
				heading,
				"showing the bubble must leave the heading in place",
			);
			await page.focus(".pause-owl");
			await page.key("Enter");
			await page.until(
				(before) =>
					document.querySelector(".pause-bubble").textContent !== before,
				"Enter must choose a different line",
				first,
			);
			assert.ok(await page.read(isPaused));
			await page.key(" ");
			await page.until(isPlaying, "Space on the owl must play on");
			await page.open("?state=paused");
			await page.read(() => document.querySelector(".pause-art").click());
			assert.ok(
				await page.read(isPaused),
				"a tap in the clear ground must keep the pause",
			);
			await page.read(() => document.querySelector("#cover").click());
			await page.until(isPlaying, "a tap on the cover must play on");
		},
	});
};

const checkTestAtViews2 = ({ testAtViews, page }) => {
	testAtViews({
		name: "End game preserves the table on the first press and keeps the typed name after ending",
		views: TABLE_VIEWPORTS,
		run: async () => {
			await page.open();
			const name = "Night Tester";
			const before = await startPublicGame({
				page,
				game: "last-card",
				seats: 2,
				options: {
					firstSeatName: name,
					hideCaptions: true,
				},
			});
			const settings = () =>
				page.read((key) => JSON.parse(localStorage.getItem(key)), SETTINGS_KEY);
			const original = await settings();
			await page.press("#over", () => document.querySelector("#leave").open);
			assert.equal((await readSaved(page)).tableId, before.tableId);
			assert.deepEqual((await settings()).table, original.table);
			await page.leaveFromConfirmation();
			assert.equal(await readSaved(page), null);
			assert.equal(
				await page.read(
					(key) => localStorage.getItem(key),
					findCheckpointKey(before.game),
				),
				null,
			);
			assert.equal((await settings()).table, null);
			assert.equal((await settings()).names[0], name);
			await page.reload();
			await page.press(".game-open[data-game=ladder]", () =>
				Boolean(
					document.querySelector('#set[open][data-game=ladder][data-page="1"]'),
				),
			);
			assert.equal(
				await page.read(() => document.querySelector("#player-name-1").value),
				name,
			);
			assert.equal(
				await page.read(() => document.querySelector("#set").dataset.game),
				"ladder",
			);
		},
	});

	testAtViews({
		name: "an old abandon address opens its game paused without writing the live checkpoint",
		views: TABLE_VIEWPORTS,
		run: async () => {
			await page.open();
			const saved = await startPublicGame({
				page,
				game: "last-card",
				seats: 2,
			});
			const key = findCheckpointKey(saved.game);
			for (const game of ["last-card", "collect", "ladder", "flash"]) {
				const prefix = game === "last-card" ? "" : `game=${game}&`;
				await page.open(`?${prefix}state=abandon`, {
					storage:
						game === "last-card" ? { [GAME_KEY]: key, [key]: saved } : null,
				});
				assert.deepEqual(
					await page.read(() => [
						location.search,
						document.querySelector("#table").dataset.engine,
						document.querySelector("#table").dataset.cover,
						document.activeElement.id,
						Boolean(document.querySelector("#leave[open],dialog:modal")),
					]),
					[`?${prefix}state=paused`, game, "paused", "cover-heading", false],
				);
				assert.deepEqual(await readSaved(page), saved);
			}
			await page.endFromPause();
			assert.equal(await page.read(() => location.search), "?screen=setup");
			assert.deepEqual(await readSaved(page), saved);
		},
	});
};

const checkTestAtViews3 = ({ testAtViews, page }) => {
	testAtViews({
		name: "a legacy v18 checkpoint keeps its picked question and answer balance through one Play on",
		views: TABLE_VIEWPORTS,
		run: async () => {
			await page.open();
			await startPublicGame({ page, game: "ladder", seats: 2 });
			await page.press(".hand button[data-move]", shown, QUESTION);
			const firstChoice = "#question-window .choice-item button";
			await page.press(firstChoice, () =>
				Boolean(
					document.querySelector(
						"#question-window .choice-item button[aria-checked=true]",
					),
				),
			);
			const picked = await readSaved(page);
			assert.equal(picked.question.picks.length, 1);
			const key = findCheckpointKey(picked.game);
			const checkpoint = {
				...picked,
				covers: ["leave"],
				answerLeftMs: 29_000,
				signalsSent: [LEGACY_WARNING],
			};
			await page.open("", { storage: { [GAME_KEY]: key, [key]: checkpoint } });
			await waitForRestoredQuestion(page, checkpoint);
			assert.deepEqual(await readSaved(page), checkpoint);
			await page.press(
				PLAY_ON,
				() => document.querySelector("#question-window").open,
			);
			const resumed = await readSaved(page);
			assert.deepEqual(resumed.question, picked.question);
			assert.deepEqual(resumed.zones, picked.zones);
			assert.equal(resumed.answerLeftMs, 29_000);
			assert.deepEqual(resumed.signalsSent, [LEGACY_WARNING]);
			assert.deepEqual(resumed.covers, []);
		},
	});

	testAtViews({
		name: "a refused pointer removal opens Choose a game with its store notice and keeps the durable save",
		views: TABLE_VIEWPORTS,
		run: async () => {
			await page.open();
			const first = await startPublicGame({ page, game: "flash", seats: 2 });
			await page.press(
				"#pause",
				() => document.querySelector("#table").dataset.cover === "paused",
			);
			await page.read((key) => {
				const removeItem = Storage.prototype.removeItem;
				Storage.prototype.removeItem = {
					removeItem(name) {
						if (name === key)
							throw new DOMException(
								"Pointer removal refused",
								"SecurityError",
							);
						return removeItem.call(this, name);
					},
				}.removeItem;
			}, GAME_KEY);
			await page.endFromPause();
			const notice = await page.active(
				".page-notice:popover-open .notice-words",
			);
			assert.equal(
				notice.text,
				"This browser won’t keep your game if you leave the page.",
			);
			assert.equal((await readSaved(page)).tableId, first.tableId);
			assert.equal(
				await page.read(() => document.querySelector("main").dataset.screen),
				"setup",
			);
		},
	});
};

export const registerSuitPauseAndSaveCases = ({ testAtViews, page }) => {
	checkTestAtViews({ testAtViews, page });

	checkTestAtViews2({ testAtViews, page });

	checkTestAtViews3({ testAtViews, page });
};
