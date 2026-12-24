// Settles active play and answer durations against supplied monotonic instants.

import { MILLISECONDS_PER_SECOND } from "../../../../shared/consts/time.mjs";
export const CHECKPOINT_MS = 5000;

const openCovers = { pause: "pause", hide: "away", sleep: "sleep" };
const closeCovers = { visible: "away", wake: "sleep" };

export function buildInitialTime(now, seats = []) {
	if (!Number.isFinite(now)) throw new Error("Invalid monotonic instant");
	return {
		activeMs: 0,
		seatTimes: Object.fromEntries(seats.map(({ id }) => [id, 0])),
		answerLeftMs: null,
		signalsSent: [],
		covers: [],
		visible: true,
		runningSince: now,
		checkpointMs: 0,
	};
}

export function applyElapsedTime(
	table,
	now,
	answerStartsAt = table.runningSince,
) {
	if (
		!Number.isFinite(now) ||
		(table.runningSince !== null && now < table.runningSince)
	)
		throw new Error("Invalid monotonic instant");
	if (table.runningSince === null) return [];
	if (!Number.isFinite(answerStartsAt)) throw new Error("Invalid answer start");
	const elapsed = now - table.runningSince;
	const answerStart = Math.max(table.runningSince, answerStartsAt);
	table.runningSince = now;
	if (Object.hasOwn(table.seatTimes, table.turnSeat)) {
		table.seatTimes[table.turnSeat] += elapsed;
		table.activeMs = Object.values(table.seatTimes).reduce(
			(total, milliseconds) => total + milliseconds,
			0,
		);
	} else table.activeMs += elapsed;
	const events = [];
	if (table.answerLeftMs > 0) {
		const before = table.answerLeftMs;
		// Keep one deadline per running interval so intermediate ticks cannot shift it.
		table.answerDeadline ??= answerStart + before;
		table.answerLeftMs = Math.min(
			before,
			Math.max(0, table.answerDeadline - now),
		);
		const ticks = table.rules.shared.timer.lastTicks;
		const thresholds = [...new Set([...table.signalSeconds, ...ticks, 0])].sort(
			(first, second) => second - first,
		);
		for (const seconds of thresholds) {
			const threshold = seconds * MILLISECONDS_PER_SECOND;
			if (
				before <= threshold ||
				table.answerLeftMs > threshold ||
				table.signalsSent.includes(seconds)
			)
				continue;
			table.signalsSent.push(seconds);
			if (table.signalSeconds.includes(seconds))
				events.push({ type: "signal", seconds });
			if (ticks.includes(seconds)) events.push({ type: "tick", seconds });
			if (seconds === 0) events.push({ type: "timeUp", id: table.question.id });
		}
	}
	return events;
}

export function applyCoverChange(table, type, now) {
	const wasStopped = table.runningSince === null;
	if (Object.hasOwn(openCovers, type)) {
		const reason = openCovers[type];
		if (table.covers.includes(reason)) return false;
		table.covers.push(reason);
		if (type === "hide") table.visible = false;
		table.runningSince = null;
		delete table.answerDeadline;
	} else if (Object.hasOwn(closeCovers, type)) {
		const reason = closeCovers[type];
		if (!table.covers.includes(reason)) return false;
		table.covers = table.covers.filter((coverReason) => coverReason !== reason);
		if (!table.covers.includes("pause")) table.covers.push("pause");
		if (type === "visible") table.visible = true;
	} else if (type === "resume") {
		if (
			!table.visible ||
			table.covers.length !== 1 ||
			table.covers[0] !== "pause"
		)
			return false;
		table.covers = [];
		table.runningSince = now;
	} else return false;
	if (wasStopped && table.runningSince !== null) delete table.answerDeadline;
	return true;
}
