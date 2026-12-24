import { renderEndingScreen } from "./views/ending-screen.mjs";
import {
	bindEnding,
	readEndingAction,
	applyReducedEndingMotion,
	showPlayReport,
} from "./managers/ending.mjs";
import { readReplayControl } from "./adapters/end-part.mjs";

export {
	renderEndingScreen,
	bindEnding,
	readEndingAction,
	applyReducedEndingMotion,
	readReplayControl,
	showPlayReport,
};
