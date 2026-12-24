// ---------- a press on the aerostat lights its burner: the flame puffs, with its sound, and the aerostat rises a little ----------
// Each press of one burn carries it a step higher than the last (the step and the tempos are the --puff-* tokens);
// the flame goes out --puff-hold after the last press, or when the aerostat is out of sight, and it sinks back to its
// score position. A press on the way down lifts it again.
import { connectBurnerMotion } from "../burner-adapter.mjs";

function calculateFallShare(height, maximumShare) {
	return Math.min(Math.max(height, 1), maximumShare);
}
function calculateBurnLift(from, height, step, streak, growth) {
	return from + height * step * (1 + streak * growth);
}
function isAboveVisibleEdge(bottom, edge) {
	return bottom < Math.max(0, edge);
}
export function prepareBurner(aerostat, { css, readDurationMs, sound }) {
	const motion = connectBurnerMotion(aerostat, css);
	let streak = 0,
		hold = 0;
	const returnToScore = () => {
		motion.cancelHold(hold);
		streak = 0;
		motion.hideFlame();
		const fall = motion.readLiftHeight() / motion.readHeight();
		const share = calculateFallShare(
			fall,
			motion.readTokenNumber("--puff-fall-most"),
		);
		motion.move(0, share);
	};
	motion.onLiftEnd(() => {
		if (streak) {
			const { bottom, edge } = motion.readEdges();
			if (isAboveVisibleEdge(bottom, edge)) returnToScore();
		} else if (motion.readLiftHeight() === 0) motion.endLift();
	});
	return function burn(height) {
		const from = motion.readLiftHeight();
		motion.startLift();
		motion.move(
			calculateBurnLift(
				from,
				height,
				motion.readTokenNumber("--puff-step"),
				streak,
				motion.readTokenNumber("--puff-grow"),
			),
		);
		streak += 1;
		motion.showFlame();
		sound.play("puff");
		motion.cancelHold(hold);
		hold = motion.scheduleHold(returnToScore, readDurationMs("--puff-hold"));
	};
}
