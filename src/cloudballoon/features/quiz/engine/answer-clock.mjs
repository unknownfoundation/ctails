// Elapsed time advances only while the current question is running.
import { buildQuizSetup } from "./quiz-setup.mjs";
import { MILLISECONDS_PER_SECOND } from "../../../../shared/consts/time.mjs";

export function calculateDurationMilliseconds(seconds, rules) {
	if (!rules.time.choices.includes(seconds))
		throw new Error(`Unavailable question time ${seconds}`);
	return seconds * MILLISECONDS_PER_SECOND;
}

// The clock entry supplies its duration check when callers choose a length and time.
export function buildClockSetup(options) {
	return buildQuizSetup(calculateDurationMilliseconds)(options);
}

export function selectQuizTime(preference, seconds, rules) {
	calculateDurationMilliseconds(seconds, rules);
	return { ...preference, seconds };
}

export function listClockSignals({
	before,
	after,
	rules,
	signalsSent,
	signalAt,
}) {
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
}

export function requireClockInstant(at) {
	if (!Number.isFinite(at)) throw new Error(`Invalid monotonic instant ${at}`);
	return at;
}

export function applyClockInstant(state, instant) {
	const at = Math.max(requireClockInstant(instant), state.lastAt);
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
}
