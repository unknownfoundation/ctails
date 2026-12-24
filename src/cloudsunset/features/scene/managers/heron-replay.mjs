// The first two hits peck; the third starts the heron's flight.
import {
	onDrawingEnd,
	onDrawingPress,
	readBounds,
	readFootHeron,
	readHeroHeron,
} from "../scene-page-adapter.mjs";
import {
	fly,
	flyAway,
	isFlying,
	playPeck,
	stopPeck,
} from "../views/scene-state.mjs";

const MANUAL_PECK_LIMIT = 2;

export function bindHeronReplay(browser) {
	const bird = readHeroHeron(browser);
	onDrawingEnd(bird, ({ animationName }) => {
		if (animationName === "fly-up") flyAway(bird);
	});
	const foot = readFootHeron(browser);
	onDrawingPress(foot, () => fly(foot));
	onDrawingEnd(foot, ({ animationName }) => {
		if (animationName === "fly-off") flyAway(foot);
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
		if (manualPecks < MANUAL_PECK_LIMIT) {
			manualPecks += 1;
			playPeck(bird);
		} else {
			stopPeck(bird);
			fly(bird);
		}
		return true;
	};
}
