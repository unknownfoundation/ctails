// The first two hits peck; the third starts the heron's flight.
import { MANUAL_PECK_COUNT } from "../config/scene-motion.mjs";
import {
	bindDrawingEnd,
	bindDrawingPress,
	readBounds,
	readHeroHeron,
} from "../scene-page-adapter.mjs";
import {
	paintBirdFlying,
	paintBirdGone,
	isFlying,
	paintPeckMotion,
	paintPeckRest,
} from "../views/scene-state.mjs";

export function bindHeronReplay(readFootHeron, browser) {
	const bird = readHeroHeron(browser);
	bindDrawingEnd(bird, ({ animationName }) => {
		if (animationName === "fly-up") paintBirdGone(bird);
	});
	const foot = readFootHeron(browser);
	bindDrawingPress(foot, () => paintBirdFlying(foot));
	bindDrawingEnd(foot, ({ animationName }) => {
		if (animationName === "fly-off") paintBirdGone(foot);
	});
	let manualPecks = 0;
	return ({ clientX, clientY }) => {
		const bounds = readBounds(bird);
		if (
			!(
				!isFlying(bird) &&
				clientX >= bounds.left &&
				clientX <= bounds.right &&
				clientY >= bounds.top &&
				clientY <= bounds.bottom
			)
		)
			return false;
		if (manualPecks < MANUAL_PECK_COUNT) {
			manualPecks += 1;
			paintPeckMotion(bird);
		} else {
			paintPeckRest(bird);
			paintBirdFlying(bird);
		}
		return true;
	};
}
