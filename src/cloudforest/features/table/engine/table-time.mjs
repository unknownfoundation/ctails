// Settles active play and answer durations against supplied monotonic instants.

import { MILLISECONDS_PER_SECOND } from "../../../../shared/consts/time.mjs";
import {
	ACTION_HIDE,
	ACTION_PAUSE,
	ACTION_RESUME,
	ACTION_SLEEP,
	ACTION_VISIBLE,
	ACTION_WAKE,
	COVER_REASON_AWAY,
	COVER_REASON_PAUSE,
	COVER_REASON_SLEEP,
	EVENT_LATE,
	EVENT_SIGNAL,
	EVENT_TICK,
} from "../../../consts/game-vocabulary.mjs";

const openCovers = {
	[ACTION_PAUSE]: COVER_REASON_PAUSE,
	[ACTION_HIDE]: COVER_REASON_AWAY,
	[ACTION_SLEEP]: COVER_REASON_SLEEP,
};

const closeCovers = {
	[ACTION_VISIBLE]: COVER_REASON_AWAY,
	[ACTION_WAKE]: COVER_REASON_SLEEP,
};

const buildCrossedSignals = (
	{ answerLeftMs, signalsSent, signalSeconds, question },
	{ before, ticks, thresholds },
) => {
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
			events.push({ type: EVENT_SIGNAL, seconds });
		if (ticks.includes(seconds)) events.push({ type: EVENT_TICK, seconds });
		if (seconds === 0) events.push({ type: EVENT_LATE, id: question.id });
	}
	return { sent, events };
};

export const findCoverReason = (tablePosition) =>
	[COVER_REASON_SLEEP, COVER_REASON_AWAY, COVER_REASON_PAUSE].find((reason) =>
		tablePosition.covers.includes(reason),
	);

export const calculateAnswerSeconds = (milliseconds) =>
	milliseconds / MILLISECONDS_PER_SECOND;

export const buildInitialTime = (now, seats) => {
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
};

export const applyElapsedTime = (
	tablePosition,
	now,
	answerStartsAt = tablePosition.runningSince,
) => {
	if (tablePosition.runningSince === null) return [];
	const elapsed = now - tablePosition.runningSince;
	const answerStart = Math.max(tablePosition.runningSince, answerStartsAt);
	tablePosition.runningSince = now;
	if (Object.hasOwn(tablePosition.seatTimes, tablePosition.turnSeat)) {
		tablePosition.seatTimes[tablePosition.turnSeat] += elapsed;
		tablePosition.activeMs = Object.values(tablePosition.seatTimes).reduce(
			(total, milliseconds) => total + milliseconds,
			0,
		);
	} else tablePosition.activeMs += elapsed;
	const events = [];
	if (tablePosition.answerLeftMs > 0) {
		const before = tablePosition.answerLeftMs;
		// Keep one deadline per running interval so intermediate ticks cannot shift it.
		tablePosition.answerDeadline ??= answerStart + before;
		tablePosition.answerLeftMs = Math.min(
			before,
			Math.max(0, tablePosition.answerDeadline - now),
		);
		const ticks = tablePosition.rules.shared.timer.lastTicks;
		const thresholds = [
			...new Set([...tablePosition.signalSeconds, ...ticks, 0]),
		].sort((first, second) => second - first);
		const signals = buildCrossedSignals(tablePosition, {
			before,
			ticks,
			thresholds,
		});
		tablePosition.signalsSent.push(...signals.sent);
		events.push(...signals.events);
	}
	return events;
};

export const applyCoverChange = (tablePosition, type, now) => {
	const wasStopped = tablePosition.runningSince === null;
	if (Object.hasOwn(openCovers, type)) {
		const reason = openCovers[type];
		if (tablePosition.covers.includes(reason)) return false;
		tablePosition.covers.push(reason);
		if (type === ACTION_HIDE) tablePosition.visible = false;
		tablePosition.runningSince = null;
		// biome-ignore lint/performance/noDelete: the own property must be absent in the persisted and fingerprinted record; undefined leaves the key
		delete tablePosition.answerDeadline;
	} else if (Object.hasOwn(closeCovers, type)) {
		const reason = closeCovers[type];
		if (!tablePosition.covers.includes(reason)) return false;
		tablePosition.covers = tablePosition.covers.filter(
			(coverReason) => coverReason !== reason,
		);
		if (!tablePosition.covers.includes(COVER_REASON_PAUSE))
			tablePosition.covers.push(COVER_REASON_PAUSE);
		if (type === ACTION_VISIBLE) tablePosition.visible = true;
	} else if (type === ACTION_RESUME) {
		if (
			!tablePosition.visible ||
			tablePosition.covers.length !== 1 ||
			tablePosition.covers[0] !== COVER_REASON_PAUSE
		)
			return false;
		tablePosition.covers = [];
		tablePosition.runningSince = now;
	} else return false;
	if (wasStopped && tablePosition.runningSince !== null) {
		// biome-ignore lint/performance/noDelete: the own property must be absent in the persisted and fingerprinted record; undefined leaves the key
		delete tablePosition.answerDeadline;
	}
	return true;
};
