// Count decisions at turn entry and use accepted engine events to attribute their effects.
import {
	ACE_KIND,
	NUMBER_KIND,
} from "../../../src/cloudforest/consts/deck-vocabulary.mjs";
import {
	EVENT_DREW,
	EVENT_QUESTION_OPENED,
	EVENT_REBUILT,
	EVENT_VERDICT,
	ZONE_LAID,
} from "../../../src/cloudforest/consts/game-vocabulary.mjs";
import { calculateCollectProgress as collectProgress } from "../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { formatHandZone } from "../../../src/cloudforest/features/table/engine/hands.mjs";

const increment = (counts, key, amount = 1) => {
	counts[key] = (counts[key] ?? 0) + amount;
};

const matched = (table, seat, omitted) => {
	const places = table.zones[formatHandZone(seat)]
		.filter((id) => id !== omitted)
		.map((id) => table.cardPlaces[id]);
	return collectProgress(table.collect.aims[seat], places).filter(Boolean)
		.length;
};

export const createSeatActivity = (initial, cards) => {
	const counts = {
		questionReturns: 0,
		topUps: 0,
		hardPlaces: 0,
		hardQuestions: 0,
		hardFallbacks: 0,
	};
	const fitSearches = [];
	const turns = Object.fromEntries(initial.seats.map(({ id }) => [id, 0]));

	const entry = (table, _actions) => {
		if (!table.lastCard) return;
		recordHandSize(
			table.turnSeat,
			table.zones[formatHandZone(table.turnSeat)].length,
		);
	};

	const recordHandSize = (seat, count) => {
		const key = `largestHand/${seat}`;
		counts[key] = Math.max(count, counts[key] ?? 0);
	};

	const recordQuestionActivity = (table, event, returned) => {
		const card = cards.get(event.id);
		const slot =
			event.slotId === undefined
				? null
				: table.zones[ZONE_LAID].indexOf(event.slotId);
		const hard =
			slot === null
				? table.cardPlaces[event.placeId].type === "hard"
				: slot < table.rules.game.hardPlacesPerBoard || card.band === ACE_KIND;
		if (returned) counts.questionReturns++;
		if (hard) {
			counts.hardPlaces++;
			if (card.band === ACE_KIND) counts.hardQuestions++;
			else counts.hardFallbacks++;
		}
	};

	const recordVerdictActivity = (table, event) => {
		const [{ kind, outcome, seat }] = event.seatOutcomes;
		increment(counts, `answers/${seat}/${outcome}`);
		if (table.lastCard && kind !== NUMBER_KIND)
			increment(counts, `special/${kind}/${outcome}`);
	};

	const advance = (table, events, { actor, completed, returned }) => {
		if (completed) turns[actor]++;
		for (const event of events) {
			if (table.lastCard && event.type === EVENT_DREW)
				recordHandSize(event.seat, event.count);
			if (event.type === EVENT_REBUILT) counts.topUps++;
			if (event.type === EVENT_QUESTION_OPENED) {
				recordQuestionActivity(table, event, returned);
			}
			if (event.type === EVENT_VERDICT) recordVerdictActivity(table, event);
		}
	};

	const interrupted = (mode) => {
		increment(counts, `${mode}s`);
	};

	const finish = (table) => {
		const places = Object.fromEntries(
			(table.report?.places ?? []).map((row) => [row.seat, row.place]),
		);
		return {
			counts,
			turns,
			seatMs: table.seatTimes,
			fitSearches: fitSearches.map((search) => ({
				...search,
				place: places[search.seat] ?? null,
				finalHandSize: table.zones[formatHandZone(search.seat)]?.length ?? null,
			})),
			initialMatches: table.collect ? startingMatches : null,
			finalMatches: table.collect
				? table.seats.map(({ id }) => matched(table, id))
				: null,
		};
	};

	const startingMatches = initial.collect
		? initial.seats.map(({ id }) => matched(initial, id))
		: null;
	return { entry, advance, interrupted, finish };
};

export const summarizeSeatActivity = (trials) => {
	const out = {
		questionReturns: 0,
		topUps: 0,
		hardPlaces: 0,
		hardQuestions: 0,
		hardFallbacks: 0,
		turns: {},
		seatMs: {},
		initialMatches: null,
		finalMatches: null,
		fitSearches: [],
	};
	for (const { activity, gameIndex } of trials) {
		if (activity.initialMatches && !out.initialMatches) {
			out.initialMatches = activity.initialMatches.map(() => 0);
			out.finalMatches = activity.finalMatches.map(() => 0);
		}
		for (const [key, count] of Object.entries(activity.counts)) {
			if (key.startsWith("largestHand/"))
				out[key] = Math.max(out[key] ?? 0, count);
			else increment(out, key, count);
		}
		for (const [seat, turns] of Object.entries(activity.turns))
			increment(out.turns, seat, turns);
		for (const [seat, ms] of Object.entries(activity.seatMs))
			increment(out.seatMs, seat, ms);
		for (const [index, matches] of (activity.initialMatches ?? []).entries()) {
			out.initialMatches[index] += matches;
			out.finalMatches[index] += activity.finalMatches[index];
		}
		out.fitSearches.push(
			...activity.fitSearches.map((search) => ({ gameIndex, ...search })),
		);
	}
	out.spentStockSearches = out.fitSearches.filter(
		(search) => search.spentStock,
	).length;
	out.spentStockSearchShare = out.fitSearches.length
		? out.spentStockSearches / out.fitSearches.length
		: null;
	return out;
};
