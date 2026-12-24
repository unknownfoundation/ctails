// The owl prompt manager on doubles: each line it paints and each speech it starts is recorded in one log.
import * as vocabulary from "../../../src/cloudforest/consts/game-vocabulary.mjs";
import { runForestModules } from "../../support/cloudforest/module-probe.mjs";

export const SPEECH_MS = 2000;
export const LIGHT_MS = 200;

export const probeOwlSpeech = () => {
	const log = [];
	const speech = { name: "speech" };
	const name = { current: "Fern" };
	const sandbox = {
		...vocabulary,
		table: { name: "table" },
		findElement: () => undefined,
		selectElements: () => [],
		soundOn: false,
		play: (sound) => log.push(["played", sound]),
		readMilliseconds: (token) =>
			({ "--table-speech-time": SPEECH_MS, "--dur-light": LIGHT_MS })[token],
		stopOwlSpeech: () => speech,
		paintOwlSpeech: ({ speech: shown, duration, hold }) =>
			log.push(["speech", shown.name, duration, hold]),
		paintLongOwl: (_table, _find, line) => {
			log.push(["line", line]);
			return false;
		},
		paintFullOwlLine: () => undefined,
		paintShortOwlLine: () => undefined,
		buildBoardNames: () => ({ p1: name.current }),
		tableScene: {
			owl: {
				key: "choose",
				index: 0,
				fields: { seat: "p1", shortKey: undefined },
			},
			plates: { p1: { keys: [1] } },
		},
		gameData: {
			shared: { owlVariants: { choose: ["{name} may play."] } },
			owlBoardLines: {},
		},
	};
	const { paintTableOwl, showTableSpeech } = runForestModules({
		paths: ["features/table/managers/owl-prompt.mjs"],
		source: "({ paintTableOwl, showTableSpeech })",
		sandbox,
	});
	const position = (covers = []) => ({
		covers,
		game: "collect",
		phase: "play",
	});
	return { paintTableOwl, showTableSpeech, log, name, position };
};
