// Settles active play and answer durations against supplied monotonic instants.

import {
	COVER_REASON_PAUSE,
	ACTION_HIDE,
	ACTION_PAUSE,
	ACTION_SLEEP,
	COVER_REASON_AWAY,
	COVER_REASON_SLEEP,
	ACTION_VISIBLE,
	ACTION_WAKE,
	ACTION_RESUME,
} from "../../../consts/game-vocabulary.mjs";
import { MILLISECONDS_PER_SECOND } from "../../../../shared/consts/time.mjs";
export const CHECKPOINT_MS = 5000;

const openCovers = {
	[ACTION_PAUSE]: COVER_REASON_PAUSE,
	[ACTION_HIDE]: COVER_REASON_AWAY,
	[ACTION_SLEEP]: COVER_REASON_SLEEP,
};
const closeCovers = {
	[ACTION_VISIBLE]: COVER_REASON_AWAY,
	[ACTION_WAKE]: COVER_REASON_SLEEP,
};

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
		const signals = buildCrossedSignals(table, { before, ticks, thresholds });
		table.signalsSent.push(...signals.sent);
		events.push(...signals.events);
	}
	return events;
}

export function applyCoverChange(table, type, now) {
	const wasStopped = table.runningSince === null;
	if (Object.hasOwn(openCovers, type)) {
		const reason = openCovers[type];
		if (table.covers.includes(reason)) return false;
		table.covers.push(reason);
		if (type === ACTION_HIDE) table.visible = false;
		table.runningSince = null;
		// biome-ignore lint/performance/noDelete: the own property must be absent in the persisted and fingerprinted record; undefined leaves the key
		delete table.answerDeadline;
	} else if (Object.hasOwn(closeCovers, type)) {
		const reason = closeCovers[type];
		if (!table.covers.includes(reason)) return false;
		table.covers = table.covers.filter((coverReason) => coverReason !== reason);
		if (!table.covers.includes(COVER_REASON_PAUSE))
			table.covers.push(COVER_REASON_PAUSE);
		if (type === ACTION_VISIBLE) table.visible = true;
	} else if (type === ACTION_RESUME) {
		if (
			!table.visible ||
			table.covers.length !== 1 ||
			table.covers[0] !== COVER_REASON_PAUSE
		)
			return false;
		table.covers = [];
		table.runningSince = now;
	} else return false;
	// biome-ignore lint/performance/noDelete: the own property must be absent in the persisted and fingerprinted record; undefined leaves the key
	if (wasStopped && table.runningSince !== null) delete table.answerDeadline;
	return true;
}

function buildCrossedSignals(
	{ answerLeftMs, signalsSent, signalSeconds, question },
	{ before, ticks, thresholds },
) {
	const sent = [];
	const events = [];
	for (const seconds of thresholds) {
		const threshold = seconds * MILLISECONDS_PER_SECOND;
		if (
			before <= threshold ||
			answerLeftMs > threshold ||
			signalsSent.includes(seconds)
		)
			continue;
		sent.push(seconds);
		if (signalSeconds.includes(seconds))
			events.push({ type: "signal", seconds });
		if (ticks.includes(seconds)) events.push({ type: "tick", seconds });
		if (seconds === 0) events.push({ type: "timeUp", id: question.id });
	}
	return { sent, events };
}
