// A burn lifts the aerostat temporarily so the score position remains independent of presses.

import { readReducedMotion } from "../../../../shared/adapters/screen.mjs";
import { readDurationMilliseconds } from "../../../adapters/token-reads.mjs";
import { buildBurnerMotion } from "../adapters/burner-adapter.mjs";
import {
	calculateBurnLift,
	calculateFallShare,
	isAboveVisibleEdge,
} from "../burner-lift.mjs";
import {
	PUFF_FALL_MAX_RATIO,
	PUFF_GROW_SHARE,
	PUFF_STEP_SHARE,
} from "../config/burner.mjs";

export const buildBurner = (aerostat, { sound }) => {
	const motion = buildBurnerMotion(aerostat);
	let streak = 0,
		hold = 0;
	const showScorePosition = () => {
		motion.clearHold(hold);
		streak = 0;
		motion.writeFlameHidden();
		const fall = motion.readLiftHeight() / motion.readHeight();
		const share = calculateFallShare(fall, PUFF_FALL_MAX_RATIO);
		motion.writeLiftHeight(0, share);
		if (readReducedMotion()) motion.writeLiftEnded();
	};
	motion.bindLiftEnd(() => {
		if (streak) {
			const { bottom, edge } = motion.readEdges();
			if (readReducedMotion() || isAboveVisibleEdge(bottom, edge))
				showScorePosition();
		} else if (motion.readLiftHeight() === 0) motion.writeLiftEnded();
	});
	const startBurn = (height) => {
		if (readReducedMotion()) {
			if (streak) showScorePosition();
			sound.play("puff");
			return;
		}
		const from = motion.readLiftHeight();
		motion.writeLiftStarted();
		motion.writeLiftHeight(
			calculateBurnLift({
				from,
				height,
				step: PUFF_STEP_SHARE,
				streak,
				growth: PUFF_GROW_SHARE,
			}),
		);
		streak += 1;
		motion.writeFlameShown();
		sound.play("puff");
		motion.clearHold(hold);
		hold = motion.scheduleHold(
			showScorePosition,
			readDurationMilliseconds("--duration-6"),
		);
	};
	return startBurn;
};
