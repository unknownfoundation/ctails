// Observe the pause cover through its mounted browser controls.

import {
	bindTableSeats,
	startGameTables,
} from "../../../src/cloudforest/adapters/game-tables.mjs";
import { bindSoundCues } from "../../../src/cloudforest/adapters/sound-cues.mjs";
import {
	applyBackCover,
	applyGameCover,
	applyPlayCover,
	bindPause,
	bindPauseCover,
	startPause,
} from "../../../src/cloudforest/features/table/managers/pause.mjs";
import { startFocus } from "../../../src/cloudforest/features/table/managers/table-focus.mjs";
import { active } from "./browser-stores-fixture.mjs";

export const OWL_WAKE_LINES = ["wake one", "wake two", "wake three"];

const PEEK_LINES = ["peek one", "peek two"];

export const OWL_LOOK_MS = 900;

export const WAKES = 12;

export const probePauseCover = async (
	testContext,
	{
		isSoundOn = false,
		gameId = "ladder",
		query,
		way,
		drawReady,
		paint = (position, _events, action) =>
			action ? applyPlayCover(position, action) : undefined,
	} = {},
) => {
	const log = [],
		tasks = [];
	const { page, play, gameData, notices } = await active({
		test: testContext,
		gameId,
		query,
		way,
		drawReady,
		paint,
	});
	const table = page.getElementById("table"),
		cover = page.getElementById("cover"),
		art = cover.querySelector(".pause-art"),
		bubble = art.querySelector(".pause-bubble"),
		reason = cover.querySelector(".pause-reason"),
		heading = page.getElementById("cover-heading");
	page.getElementById("game-data").textContent = JSON.stringify({
		...gameData,
		owlBoardLines: {
			...gameData.owlBoardLines,
			"pause.wake": OWL_WAKE_LINES,
			"pause.peek": PEEK_LINES,
		},
		pauseOwlLookMilliseconds: OWL_LOOK_MS,
	});
	startGameTables(() => "wide");
	bindTableSeats(table.querySelectorAll(".seat"));
	globalThis.window = Object.assign(new EventTarget(), globalThis.window, {
		history: { state: null },
		setTimeout(callback, milliseconds) {
			tasks.push({ callback, milliseconds });
			return tasks.length;
		},
		clearTimeout: () => undefined,
	});
	globalThis.window.CTales.forestSound = {
		isOn: () => isSoundOn,
		play: (name) => log.push(["played", name]),
	};
	bindSoundCues();
	testContext.after(() =>
		Reflect.deleteProperty(globalThis, "getComputedStyle"),
	);
	globalThis.getComputedStyle = () => ({
		getPropertyValue: (name) =>
			({ "--pause-peek-first": "1000ms", "--pause-peek-last": "3000ms" })[
				name
			] ?? "100ms",
	});
	bindPause({
		applyPlayWake: () => undefined,
		isSetupReview: () => false,
		isGameStorageUnavailable: () => false,
	});
	startPause();
	bindPauseCover();
	startFocus();
	applyBackCover(null);
	const set = cover.setAttribute.bind(cover),
		remove = cover.removeAttribute.bind(cover);
	cover.setAttribute = (name, value) => {
		if (name === "data-window-open") log.push(["window", true]);
		return set(name, value);
	};
	cover.removeAttribute = (name) => {
		if (name === "data-window-open") log.push(["window", false]);
		return remove(name);
	};
	const focus = heading.focus.bind(heading);
	heading.focus = (options) => {
		log.push(["focus", "heading"]);
		return focus(options);
	};
	return {
		pause: { applyPlayCover, applyGameCover, applyBackCover },
		log,
		tasks,
		page,
		play,
		table,
		cover,
		art,
		bubble,
		reason,
		notices,
	};
};
