import {
	bindViewportResize,
	readViewportHeight,
} from "../../../shared/adapters/screen.mjs";
import { readBoardViews } from "../../adapters/board-script.mjs";
import { gameData, readScreenClass } from "../../adapters/game-tables.mjs";
import { ARRANGEMENT_STACKED } from "../../consts/game-vocabulary.mjs";
import {
	readViewportClass,
	renderScreenClassScript,
} from "./layout-adapter.mjs";

export {
	bindViewportResize,
	readViewportClass,
	readViewportHeight,
	renderScreenClassScript,
};

export const resolveTableArrangement = (tablePosition) => {
	const screenClass = readScreenClass();
	const settings = readBoardViews().layout.resolveLayoutSettings(
		gameData.layout,
		screenClass,
		tablePosition.game,
	);
	const arrangement = settings.arrangement;
	return {
		screenClass,
		settings,
		arrangement,
		isStacked: arrangement === ARRANGEMENT_STACKED,
	};
};
