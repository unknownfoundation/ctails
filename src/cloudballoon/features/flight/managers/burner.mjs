// A burn lifts the aerostat temporarily so the score position remains independent of presses.
import { buildBurnerMotion } from "../adapters/burner-adapter.mjs";
import { readReducedMotion } from "../../../../shared/motion/motion.mjs";
import {
	calculateFallShare,
	calculateBurnLift,
	isAboveVisibleEdge,
} from "../burner-lift.mjs";
export function buildBurner(
	aerostat,
	{ css, readDurationMilliseconds, sound },
) {
	const motion = buildBurnerMotion(aerostat, css);
	let streak = 0,
		hold = 0;
	const showScorePosition = () => {
		motion.stopHold(hold);
		streak = 0;
		motion.hideFlame();
		const fall = motion.readLiftHeight() / motion.readHeight();
		const share = calculateFallShare(
			fall,
			motion.readTokenNumber("--puff-fall-most"),
		);
		motion.paintLiftHeight(0, share);
		if (readReducedMotion()) motion.endLift();
	};
	motion.bindLiftEnd(() => {
		if (streak) {
			const { bottom, edge } = motion.readEdges();
			if (readReducedMotion() || isAboveVisibleEdge(bottom, edge))
				showScorePosition();
		} else if (motion.readLiftHeight() === 0) motion.endLift();
	});
	return function startBurn(height) {
		if (readReducedMotion()) {
			if (streak) showScorePosition();
			sound.play("puff");
			return;
		}
		const from = motion.readLiftHeight();
		motion.startLift();
		motion.paintLiftHeight(
			calculateBurnLift({
				from,
				height,
				step: motion.readTokenNumber("--puff-step"),
				streak,
				growth: motion.readTokenNumber("--puff-grow"),
			}),
		);
		streak += 1;
		motion.showFlame();
		sound.play("puff");
		motion.stopHold(hold);
		hold = motion.scheduleHold(
			showScorePosition,
			readDurationMilliseconds("--puff-hold"),
		);
	};
}
