import { calculateDayScene } from "../day-scene.mjs";
import { readSceneRoot } from "../scene-page-adapter.mjs";
import { paintSceneDay } from "../views/scene-state.mjs";

// From this much night on, the page is dressed for the night (data-night).
const NIGHT_MARK = 0.5;

export function showSceneDay(ahead, total, nightShare) {
	const scene = calculateDayScene(ahead, total, nightShare);
	paintSceneDay(readSceneRoot(), scene, {
		dark: ahead === 0,
		atNight: scene.night >= NIGHT_MARK,
	});
}
