import { readReplayControl } from "./adapters/ending-controls.mjs";
import {
	applyReducedEndingMotion,
	bindEnding,
	readEndingAction,
	showPlayReport,
} from "./managers/ending.mjs";
import { renderEndingScreen } from "./views/ending-screen.mjs";

export {
	applyReducedEndingMotion,
	bindEnding,
	readEndingAction,
	readReplayControl,
	renderEndingScreen,
	showPlayReport,
};
