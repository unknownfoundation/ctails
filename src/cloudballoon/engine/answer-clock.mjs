// Elapsed time advances only while the current question is running.
import { buildQuizSetup } from "./quiz-setup.mjs";

export const MS_PER_SECOND = 1000;

export function durationMs(seconds, rules) {
	if (!rules.time.choices.includes(seconds))
		throw new Error("Unavailable question time " + seconds);
	return seconds * MS_PER_SECOND;
}

// The clock entry supplies its duration check when callers choose a length and time.
export function setup(options) {
	return buildQuizSetup(durationMs).setup(options);
}
export function lengthPreference(rules, requested) {
	return buildQuizSetup(durationMs).lengthPreference(rules, requested);
}

export function crossings({ before, after, rules, signalsSent, signalAt }) {
	const signals = [...rules.signals].sort(
		(first, second) => second.at - first.at,
	);
	return signals.flatMap(({ at, signal, figure }) => {
		const thresholdMs = at * MS_PER_SECOND;
		if (signalsSent.includes(signal) || before <= thresholdMs) return [];
		if (signalAt(after / MS_PER_SECOND, [at]) === undefined) return [];
		return [{ type: "timeSignal", signalId: signal, thresholdMs, figure }];
	});
}

export function clockInstant(at) {
	if (!Number.isFinite(at)) throw new Error("Invalid monotonic instant " + at);
	return at;
}

export function settleClock(state, instant) {
	const at = Math.max(clockInstant(instant), state.lastAt);
	if (at === state.lastAt) return { state, events: [] };
	if (state.runningSince === null)
		return { state: { ...state, lastAt: at }, events: [] };
	const elapsed = at - state.runningSince;
	const before = state.remainingMs;
	const after = Math.max(0, before - elapsed);
	const events = crossings({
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
			runningSince: at,
			signalsSent: [
				...state.signalsSent,
				...events.map((event) => event.signalId),
			],
		},
		events,
	};
}
