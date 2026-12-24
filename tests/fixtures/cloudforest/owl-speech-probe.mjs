// Observe the visible owl line and the native speech animation of a real table page.

import {
	bindTableSeats,
	startGameTables,
} from "../../../src/cloudforest/adapters/game-tables.mjs";
import { bindSoundCues } from "../../../src/cloudforest/adapters/sound-cues.mjs";
import { bindBoardViews } from "../../../src/cloudforest/features/table/managers/deferred-board-views.mjs";
import {
	applyTableOwl,
	showTableSpeech,
} from "../../../src/cloudforest/features/table/managers/owl-prompt.mjs";
import { applyStoredTableScene } from "../../../src/cloudforest/features/table/managers/table-painting.mjs";
import { applyScriptWords } from "../../../src/cloudforest/shared/script-word-book.mjs";
import { active } from "./browser-stores-fixture.mjs";

export const SPEECH_MS = 2000;

export const LIGHT_MS = 200;

export const probeOwlSpeech = async (
	testContext,
	{
		variants = { choose: ["{name} may play."] },
		boardLines = {},
		words = {},
		scene = {
			owl: { key: "choose", index: 0, fields: { seat: "p1" } },
			plates: { p1: { keys: [1] } },
		},
		soundSwitch = { on: false },
		speechMs = SPEECH_MS,
		lightMs = LIGHT_MS,
	} = {},
) => {
	const log = [];
	const { page, gameData } = await active({
		test: testContext,
		gameId: "last-card",
	});
	const table = page.getElementById("table"),
		line = table.querySelector(".owl-line"),
		prompt = table.querySelector(".owl-prompt"),
		speech = table.querySelector(".table-speech");
	const name = { current: "Fern" };
	const names = ["Fox", "Owl", "Hare", "Ibis"];
	const gameRecord = {
		...gameData,
		shared: { ...gameData.shared, owlVariants: variants },
		owlBoardLines: boardLines,
	};
	page.getElementById("game-data").textContent = JSON.stringify(gameRecord);
	startGameTables(() => "wide");
	bindTableSeats(table.querySelectorAll(".seat"));
	bindBoardViews({ readSetupNameSuggestions: () => [name.current, ...names] });
	applyScriptWords(words);
	globalThis.window.CTales.forestSound = {
		isOn: () => soundSwitch.on,
		play: (sound) => log.push(["played", sound]),
	};
	bindSoundCues();
	testContext.after(() =>
		Reflect.deleteProperty(globalThis, "getComputedStyle"),
	);
	globalThis.getComputedStyle = () => ({
		getPropertyValue: (token) =>
			({
				"--table-speech-time": `${speechMs}ms`,
				"--dur-light": `${lightMs}ms`,
				"--motion-preference": "full",
			})[token],
	});
	page.defaultView = globalThis;
	const animations = [];
	speech.getAnimations = () => animations;
	speech.animate = (frames, timing) => {
		log.push(["speech", "speech", timing.duration, frames[1].offset]);
		const animation = { cancel: () => undefined };
		animations.push(animation);
		return animation;
	};
	let spoken = "";
	Object.defineProperty(prompt, "textContent", {
		get: () => spoken,
		set: (value) => {
			spoken = value;
			log.push(["line", value]);
		},
	});
	applyStoredTableScene(scene);
	const position = (covers = []) => ({
		covers,
		game: "collect",
		phase: "play",
		seats: [{ id: "p1", slots: [0], animals: ["fox"] }],
		playerNames: {},
	});
	return {
		applyTableOwl,
		showTableSpeech,
		log,
		name,
		position,
		page,
		table,
		line,
		prompt,
	};
};
