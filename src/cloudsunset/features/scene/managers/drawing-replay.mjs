// A press replays the sun, masthead logo or visible group drawing.
import {
	canObserveVisibility,
	onDrawingEnd,
	onDrawingPress,
	readBounds,
	readGroupDrawings,
	readMastheadLogo,
	readSceneRoot,
	readSceneStage,
	readSunDisc,
} from "../scene-page-adapter.mjs";
import {
	hasEntered,
	isLogoPlaying,
	playDrawing,
	readLogoSun,
	replayLogo,
	replaySun,
	stopSunReplay,
} from "../views/scene-state.mjs";
import { bindHeronReplay } from "./heron-replay.mjs";
import { bindHeronVisibility } from "./heron-visibility.mjs";

export function bindSceneReplay(forcedPeck) {
	bindHeronVisibility(forcedPeck);
	bindDrawingReplay(bindHeronReplay());
}

export function bindDrawingReplay(tryReplayHeron, browser) {
	const logo = readMastheadLogo(browser);
	const small = readLogoSun(logo);
	const stage = readSceneStage(browser);
	const disc = readSunDisc(browser);
	const root = readSceneRoot(browser);
	onDrawingPress(stage, (event) => {
		if (tryReplayHeron(event)) return;
		const { left, top, width, height } = readBounds(disc);
		const dx = event.clientX - (left + width / 2);
		const dy = event.clientY - (top + height / 2);
		if (dx * dx + dy * dy > (width / 2) ** 2 || !hasEntered(root)) return;
		replaySun(disc);
	});
	onDrawingEnd(disc, () => stopSunReplay(disc));
	if (small) {
		onDrawingPress(logo, () => {
			// A press while the sun still sinks leaves the entrance in progress.
			if (hasEntered(root) && !isLogoPlaying(logo)) replayLogo(logo);
		});
		onDrawingEnd(small, () => stopSunReplay(logo));
	}
	if (canObserveVisibility(browser)) {
		for (const drawing of readGroupDrawings(browser))
			onDrawingPress(drawing, () => playDrawing(drawing));
	}
}
