import { MILLISECONDS_PER_SECOND } from "../../../../../src/shared/consts/time.mjs";
import quizRules from "../../../../../src/cloudballoon/features/quiz/config/quiz-rules.mjs";
import { reachedState } from "../addresses/registered.mjs";

export const BALLOON_SETTLE_LIMIT = 4000;

// One Chromium layout unit, as in the family appearance checks.
const LAYOUT_UNIT = 1 / 64;

export const balloonFrameSignal = (site, target, mode) =>
	site === "cloudballoon" &&
	mode === "review" &&
	target.searchParams.get("screen") === "question"
		? target.searchParams.get("seconds-left")
		: null;

// A signal frame is still: its bar either has no run, or its run is held at the start by the pinned clock and the stopped animation timeline.
export const holdBalloonSignal = async (tab, target, signal) => {
	const answer = await tab.send("Animation.setPlaybackRate", {
		playbackRate: 0,
	});
	if (answer?.code || answer?.message)
		throw Error(`Animation.setPlaybackRate: ${JSON.stringify(answer)}`);
	await tab.settle({ holdLoops: true });
	const duration = Number(
		target.searchParams.get("question-time") ?? quizRules.time.chosen,
	);
	const fraction = Number(signal) / duration;
	const held = await tab.js(`(() => {
		const timer = document.querySelector(".question.is-current .timer");
		const fill = timer?.querySelector(".bar-fill");
		const barWidth = timer?.querySelector(".bar")?.getBoundingClientRect().width;
		const fillWidth = fill?.getBoundingClientRect().width;
		const transition = fill?.getAnimations().find(
			(animation) => ["width", "inline-size"].includes(animation.transitionProperty)
		);
		const run = Number(timer?.style.getPropertyValue("--run"));
		const isStill = transition
			? run === ${Number(signal) * MILLISECONDS_PER_SECOND} && transition.effect.getComputedTiming().progress === 0
			: run === 0;
		return timer?.dataset.signal === ${JSON.stringify(signal)} &&
			isStill &&
			barWidth > 0 && fillWidth > 0 &&
			Math.abs(fillWidth - barWidth * ${fraction}) <= ${LAYOUT_UNIT};
	})()`);
	if (!held) throw Error("Balloon signal bar did not reach its held reading");
};

// The cloud's end starts the sun's reply, so a first animation finish is not the final still scene.
const settleBalloonFrame = async (
	limit,
	{ script, mode },
	checkReachedState,
) => {
	const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
	const started = await frame();
	let timestamp = started;
	let stable = 0;
	const noScript = mode === "review" && script === "off";
	while (stable < 2 && timestamp - started < limit) {
		const world = document.querySelector(".world");
		const ready = noScript
			? checkReachedState({
					product: "cloudballoon",
					address: "cloudballoon/index.html?screen=home&script=off",
				})
			: world?.classList.contains("settled") &&
				!world.matches(".entering, .parted, .sun-right, .sun-wrong");
		stable = ready ? stable + 1 : 0;
		if (stable < 2) timestamp = await frame();
	}
	return stable === 2;
};

// Serialize the same registered-state predicate used by the address checks.
export const balloonArrivalExpression = (limit, script, mode) =>
	`(${settleBalloonFrame})(${limit}, ${JSON.stringify({ script, mode })}, (${reachedState}))`;
