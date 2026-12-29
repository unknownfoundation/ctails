import assert from "node:assert/strict";
import { findCheckpointKey } from "../../../../src/cloudforest/adapters/checkpoint-keys.mjs";
import { forest } from "../../../../src/cloudforest/build/content/page-data.mjs";
import {
	CRITTER_ANIMATION_MS,
	CRITTER_REPEAT_PRESS_MS,
	DESKTOP_VIEWPORT,
	HEADING,
	PAUSED_PATTERN,
	SETTINGS_KEY,
	TABLE_VIEWPORTS,
} from "./forest-case-values.mjs";
import {
	GAME_KEY,
	readSaved,
	startPublicGame,
} from "./forest-checkpoint-actions.mjs";
import { PAUSED_END } from "./forest-page-actions.mjs";
import { exists, move, QUESTION, shown } from "./forest-page-observations.mjs";

const checkCritterViewsHedgehogTableViewports = ({ testAtViews, page }) => {
	for (const [critterName, views] of [
		["hedgehog", TABLE_VIEWPORTS],
		["mushroom", [DESKTOP_VIEWPORT]],
		["owl", TABLE_VIEWPORTS],
	]) {
		testAtViews({
			name:
				String(critterName) +
				" ignores a press while moving and replays after finishing",
			views,
			run: async () => {
				await page.open("?screen=table&game=last-card&state=your-turn");
				const observed = await page.read(
					async (name, { duration, repeatPressAt }) => {
						const critter = document.querySelector(`.critter-${name}`);
						if (!critter?.checkVisibility())
							throw new Error(`${name} is outside this table`);
						// The mushroom is hidden on phones, so give the longer hedgehog curl the same test interval.
						if (name === "hedgehog")
							critter.style.setProperty("--dur-curl", `${duration}ms`);
						const animations = (drawing) =>
							drawing
								.getAnimations({ subtree: true })
								.filter((animation) => animation instanceof CSSAnimation);
						const otherMoving = () =>
							[...document.querySelectorAll(".critter")].filter(
								(other) => other !== critter && animations(other).length > 0,
							).length;
						critter.click();
						const first = animations(critter);
						if (!first.length)
							throw new Error(`${name} did not begin its animation`);
						const lengths = [
							...new Set(
								first.map(
									(animation) => animation.effect.getComputedTiming().endTime,
								),
							),
						];
						const finish = Promise.all(
							first.map((animation) =>
								animation.finished.then(
									() => true,
									() => false,
								),
							),
						);
						await Promise.all(first.map((animation) => animation.ready));
						for (const animation of first)
							animation.currentTime = repeatPressAt;
						critter.click();
						const afterRepeat = animations(critter);
						const stillRunning =
							afterRepeat.length === first.length &&
							first.every(
								(animation) =>
									afterRepeat.includes(animation) &&
									animation.playState === "running" &&
									animation.currentTime === repeatPressAt,
							);
						const otherDuring = otherMoving();
						const finished = (await finish).every(Boolean);
						await new Promise(requestAnimationFrame);
						const idle = animations(critter).length === 0;
						critter.click();
						const afterEnd = animations(critter);
						const replayed =
							afterEnd.length === first.length &&
							afterEnd.every(
								(animation) =>
									!first.includes(animation) && animation.currentTime === 0,
							);
						return {
							lengths,
							stillRunning,
							otherDuring,
							finished,
							idle,
							replayed,
							otherAfter: otherMoving(),
						};
					},
					critterName,
					{
						duration: CRITTER_ANIMATION_MS,
						repeatPressAt: CRITTER_REPEAT_PRESS_MS,
					},
				);
				assert.deepEqual(observed, {
					lengths: [CRITTER_ANIMATION_MS],
					stillRunning: true,
					otherDuring: 0,
					finished: true,
					idle: true,
					replayed: true,
					otherAfter: 0,
				});
			},
		});
	}
};

const prepareTestAtViews = ({ testAtViews, page }) => {
	testAtViews({
		name: "an unreadable save starts a new game before acknowledgment",
		views: TABLE_VIEWPORTS,
		run: async () => {
			const key = findCheckpointKey("ladder");
			await page.open("", { storage: { [GAME_KEY]: key, [key]: "{" } });
			await page.active(".page-notice:popover-open .notice-words");
			await page.until(
				() => document.querySelector("main").dataset.screen === "play",
				"The replacement table did not open",
			);
			const before = await readSaved(page);
			assert.equal(before.game, "ladder");
			await page.click("[data-notice-acknowledge]");
			assert.equal((await readSaved(page)).tableId, before.tableId);
		},
	});

	testAtViews({
		name: "an adjacent unregistered Flash seat combination remains at game choice",
		views: TABLE_VIEWPORTS,
		run: async () => {
			await page.open("?screen=table&game=flash&state=question&seats=3");
			assert.equal(
				await page.read(() => document.querySelector("main").dataset.screen),
				"setup",
			);
			await page.open("?screen=table&game=flash&state=question");
			await page.active(HEADING);
		},
	});

	testAtViews({
		name: "an unknown parameter cannot open a prepared table",
		views: TABLE_VIEWPORTS,
		run: async () => {
			await page.open("?screen=home&unknown=timeout");
			await page.active("#setup .game-open");
		},
	});

	const visibleStoreNotices = () =>
		[
			...document.querySelectorAll(".page-notice:popover-open .notice-words"),
		].map((notice) => notice.textContent);
	const blockStoreWrites = async (prefix) => {
		await page.read((storagePrefix) => {
			const storage = window.localStorage;
			const limitedStorage = {
				key: storage.key.bind(storage),
				getItem: storage.getItem.bind(storage),
				removeItem: storage.removeItem.bind(storage),
				setItem(key, value) {
					if ([storagePrefix].flat().some((part) => key.startsWith(part)))
						throw new DOMException(
							"This store refused the write",
							"QuotaExceededError",
						);
					storage.setItem(key, value);
				},
			};
			Object.defineProperty(limitedStorage, "length", {
				get: () => storage.length,
				configurable: true,
				enumerable: true,
			});
			Object.defineProperty(window, "localStorage", {
				configurable: true,
				value: limitedStorage,
			});
		}, prefix);
	};

	testAtViews({
		name: "a refused game write names only the game store",
		views: TABLE_VIEWPORTS,
		run: async () => {
			await page.open();
			await blockStoreWrites([
				"cloudforest.table-checkpoint.",
				"cloudforest.current-table-key",
			]);
			await startPublicGame({
				page,
				game: "last-card",
				seats: 2,
				options: { expectSaved: false },
			});
			assert.deepEqual(await page.read(visibleStoreNotices), [
				"This browser won’t keep your game if you leave the page.",
			]);
			assert.ok(
				await page.read((key) => localStorage.getItem(key), SETTINGS_KEY),
			);
		},
	});
	return { visibleStoreNotices, blockStoreWrites };
};

const checkTestAtViews = ({
	testAtViews,
	page,
	blockStoreWrites,
	visibleStoreNotices,
}) => {
	testAtViews({
		name: "a refused settings write names only the settings store",
		views: TABLE_VIEWPORTS,
		run: async () => {
			await page.open();
			await blockStoreWrites(SETTINGS_KEY);
			await startPublicGame({ page, game: "last-card", seats: 2 });
			assert.deepEqual(await page.read(visibleStoreNotices), []);
		},
	});

	testAtViews({
		name: "a refused answer write names only the history store",
		views: TABLE_VIEWPORTS,
		run: async () => {
			await page.open();
			await blockStoreWrites("cloudforest.answered.");
			const opening = await startPublicGame({
				page,
				game: "last-card",
				seats: 2,
			});
			await page.press(
				"#table .seat.is-turn .hand button[data-move]",
				shown,
				QUESTION,
			);
			const saved = await readSaved(page);
			const question = forest.cards.find(
				(card) => card.id === saved.question.id,
			);
			const correct = saved.question.choices.indexOf(question.right[0]);
			await page.click(
				"#board-choice-" +
					correct +
					' ~ button, [aria-labelledby="board-choice-' +
					correct +
					'"]',
			);
			await page.press(move("confirm"), exists, ".verdict-right");
			assert.deepEqual(await page.read(visibleStoreNotices), [
				"This browser won’t keep the cards you answered right, so each visit starts over.",
			]);
			assert.equal((await readSaved(page)).tableId, opening.tableId);
		},
	});

	testAtViews({
		name: "clearing a live game from another tab explains the change",
		views: TABLE_VIEWPORTS,
		run: async () => {
			await page.open();
			await startPublicGame({ page, game: "last-card", seats: 2 });
			await page.read((key) => {
				const previous = localStorage.getItem(key);
				localStorage.removeItem(key);
				window.dispatchEvent(
					new StorageEvent("storage", {
						key,
						oldValue: previous,
						storageArea: localStorage,
					}),
				);
			}, GAME_KEY);
			assert.equal(
				(await page.active(".page-notice:popover-open .notice-words")).text,
				"This game went on in another tab. Play on to catch up.",
			);
			assert.equal(
				await page.read(
					(selector) => document.querySelector(selector).disabled,
					PAUSED_END,
				),
				true,
			);
		},
	});

	testAtViews({
		name: "tab return and screen sleep explain the same Paused heading",
		views: TABLE_VIEWPORTS,
		run: async () => {
			await page.open(
				"?screen=table&game=last-card&state=question&pause=tab-returned",
			);
			assert.match((await page.active("#cover-heading")).text, PAUSED_PATTERN);
			assert.equal(
				(await page.active(".pause-reason")).text,
				"You switched away from this tab.",
			);
			await page.open(
				"?screen=table&game=last-card&state=question&pause=device-slept",
			);
			assert.equal(
				(await page.active(".pause-reason")).text,
				"The screen went to sleep.",
			);
		},
	});
};

export const registerCritterAndStoreCases = ({ testAtViews, page }) => {
	checkCritterViewsHedgehogTableViewports({ testAtViews, page });

	const { visibleStoreNotices, blockStoreWrites } = prepareTestAtViews({
		testAtViews,
		page,
	});

	checkTestAtViews({
		testAtViews,
		page,
		blockStoreWrites,
		visibleStoreNotices,
	});
};
