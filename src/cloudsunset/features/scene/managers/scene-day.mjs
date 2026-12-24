import { NIGHT_MARK_SHARE } from "../config/scene-motion.mjs";
import { calculateDayScene, resolveDaySceneFlags } from "../day-scene.mjs";
import { readSceneRoot } from "../scene-page-adapter.mjs";
import { paintSceneDay } from "../views/scene-state.mjs";

export const showSceneDay = (ahead, total, nightShare) => {
	const scene = calculateDayScene(ahead, total, nightShare);
	paintSceneDay(
		readSceneRoot(),
		scene,
		resolveDaySceneFlags(ahead, scene.night, NIGHT_MARK_SHARE),
	);
};
