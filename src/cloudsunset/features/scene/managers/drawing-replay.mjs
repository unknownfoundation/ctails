// A press replays the sun, masthead logo or visible group drawing.
import {
	hasVisibilityObserver,
	bindDrawingEnd,
	bindDrawingPress,
	readBounds,
	readMastheadLogo,
	readSceneRoot,
	readSceneStage,
	readSunDisc,
} from "../scene-page-adapter.mjs";
import {
	hasEntered,
	isLogoPlaying,
	paintRestartedDrawing,
	readLogoSun,
	paintLogoReplay,
	paintSunReplay,
	paintSunRest,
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
	bindDrawingPress(stage, (event) => {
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
	bindDrawingEnd(disc, () => paintSunRest(disc));
	if (small) {
		bindDrawingPress(logo, () => {
			// A press while the sun still sinks leaves the entrance in progress.
			if (hasEntered(root) && !isLogoPlaying(logo)) paintLogoReplay(logo);
		});
		bindDrawingEnd(small, () => paintSunRest(logo));
	}
	if (hasVisibilityObserver(browser)) {
		for (const drawing of readGroupDrawings(browser))
			bindDrawingPress(drawing, () => paintRestartedDrawing(drawing));
	}
}
