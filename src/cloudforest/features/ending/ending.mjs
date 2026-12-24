import { renderEndingScreen } from "./views/ending-screen.mjs";
import {
	connectEnding,
	readEndingAction,
	showPlayReport,
} from "./managers/ending.mjs";
import { readReplayControl } from "./adapters/end-part.mjs";

export {
	renderEndingScreen,
	connectEnding,
	readEndingAction,
	readReplayControl,
	showPlayReport,
};
