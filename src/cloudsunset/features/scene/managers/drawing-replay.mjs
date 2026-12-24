// A press replays the sun, masthead logo or visible group drawing.
import {
	hasVisibilityObserver,
	onDrawingEnd,
	onDrawingPress,
	readBounds,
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
	paintLogoReplay,
	paintSunReplay,
	stopSunReplay,
} from "../views/scene-state.mjs";
import { bindHeronReplay } from "./heron-replay.mjs";
import { bindHeronVisibility } from "./heron-visibility.mjs";

export function bindSceneReplay(
	forcedPeck,
	{ readFootHeron, readGroupDrawings },
) {
	bindHeronVisibility(forcedPeck);
	bindDrawingReplay(bindHeronReplay(readFootHeron), readGroupDrawings);
}

export function bindDrawingReplay(tryReplayHeron, readGroupDrawings, browser) {
	const logo = readMastheadLogo(browser);
	const small = readLogoSun(logo);
	const stage = readSceneStage(browser);
	const disc = readSunDisc(browser);
	const root = readSceneRoot(browser);
	onDrawingPress(stage, (event) => {
		if (tryReplayHeron(event)) return;
		const { left, top, width, height } = readBounds(disc);
		const horizontalDisplacement = event.clientX - (left + width / 2);
		const verticalDisplacement = event.clientY - (top + height / 2);
		if (
			horizontalDisplacement * horizontalDisplacement +
				verticalDisplacement * verticalDisplacement >
				(width / 2) ** 2 ||
			!hasEntered(root)
		)
			return;
		paintSunReplay(disc);
	});
	onDrawingEnd(disc, () => stopSunReplay(disc));
	if (small) {
		onDrawingPress(logo, () => {
			// A press while the sun still sinks leaves the entrance in progress.
			if (hasEntered(root) && !isLogoPlaying(logo)) paintLogoReplay(logo);
		});
		onDrawingEnd(small, () => stopSunReplay(logo));
	}
	if (hasVisibilityObserver(browser)) {
		for (const drawing of readGroupDrawings(browser))
			onDrawingPress(drawing, () => playDrawing(drawing));
	}
}
