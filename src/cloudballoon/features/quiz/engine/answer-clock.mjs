// Elapsed time advances only while the current question is running.
import { MILLISECONDS_PER_SECOND } from "../../../../shared/consts/time.mjs";
import { formatClockFigure } from "../../../../shared/controls/clock-figure.mjs";
import { calculateDurationMilliseconds } from "./quiz-setup.mjs";

const listClockSignals = ({ before, after, rules, signalsSent, signalAt }) => {
	const signals = [...rules.signals].sort(
		(first, second) => second.at - first.at,
	);
	return signals.flatMap(({ at, signal, figure }) => {
		const thresholdMilliseconds = at * MILLISECONDS_PER_SECOND;
		if (signalsSent.includes(signal) || before <= thresholdMilliseconds)
			return [];
		if (signalAt(after / MILLISECONDS_PER_SECOND, [at]) === undefined)
			return [];
		return [
			{
				type: "timeSignal",
				signalId: signal,
				thresholdMs: thresholdMilliseconds,
				figure,
			},
		];
	});
};

export const selectQuizTime = (preference, seconds, rules) => {
	calculateDurationMilliseconds(seconds, rules);
	return { ...preference, seconds };
};

export const applyClockInstant = (state, instant) => {
	const at = Math.max(instant, state.lastAt);
	if (at === state.lastAt) return { state, events: [] };
	if (!state.isRunning) return { state: { ...state, lastAt: at }, events: [] };
	const elapsed = at - state.lastAt;
	const before = state.remainingMs;
	const after = Math.max(0, before - elapsed);
	const events = listClockSignals({
		before,
		after,
		rules: state.rules,
		signalsSent: state.signalsSent,
		signalAt: state.signalAt,
	});
	return {
		state: {
			...state,
			remainingMs: after,
			lastAt: at,
			signalsSent: [
				...state.signalsSent,
				...events.map((event) => event.signalId),
			],
		},
		events,
	};
};

export const formatTimerClock = (seconds, formatWord) => {
	return formatClockFigure(seconds, (fields) =>
		formatWord("timer.clock", fields),
	);
};
