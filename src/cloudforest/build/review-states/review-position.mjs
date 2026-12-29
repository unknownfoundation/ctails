// Legal moves on the generated deck keep gallery positions reachable in live play.

import { buildSeededRandom } from "../../../shared/adapters/build-seeded-random.mjs";
import { MILLISECONDS_PER_SECOND } from "../../../shared/consts/time.mjs";
import { CHECKPOINT_INTERVAL_MS } from "../../config/checkpoint.mjs";
import {
	ACTION_CLOCK,
	ACTION_CONFIRM,
	ACTION_HIDE,
	ACTION_MARK,
	ACTION_PAUSE,
	ACTION_PICK,
	ACTION_SHOW,
	ACTION_SLEEP,
	ACTION_VISIBLE,
	ACTION_WAKE,
	ANSWER_MODE_ALOUD,
	VERDICT_LATE,
	VERDICT_RIGHT,
} from "../../consts/game-vocabulary.mjs";
import {
	findDefaultOfferCount,
	resolveSelectedOffer,
} from "../../engine/offer.mjs";
import { buildSeatsForTable } from "../../engine/table-seats.mjs";
import { buildTableEngine } from "../../features/table/table.mjs";
import { configuredSeats, findSeatedPlayer } from "../content/content.mjs";
import { readForestParameterNames } from "../content/page-addresses.mjs";
import { forest, ruleBook } from "../content/page-data.mjs";

const coverMoves = {
	pressed: [ACTION_PAUSE],
	"tab-hidden": [ACTION_HIDE],
	"tab-returned": [ACTION_HIDE, ACTION_VISIBLE],
	"device-slept": [ACTION_SLEEP, ACTION_WAKE],
};

export const readReviewMoment = (parameters) => {
	return {
		state: parameters.get(readForestParameterNames().state),
		pause: parameters.get(readForestParameterNames().pause),
		secondsLeft: parameters.get(readForestParameterNames()["seconds-left"]),
	};
};

const pickReviewAnswer = ({ table, source, outcome, move }) => {
	if (outcome !== VERDICT_RIGHT)
		move(ACTION_PICK, {
			choice: table().question.choices.find(
				(choice) => !source.right.includes(choice),
			),
		});
	const question = table().question;
	for (const choice of source.right.slice(
		0,
		question.required - question.picks.length,
	))
		move(ACTION_PICK, { choice });
};

export const applyReviewTableAction = ({ engine, table, action, now }) => {
	return engine.applyTableAction(table, {
		...action,
		tableId: table.tableId,
		revision: table.revision,
		now,
	});
};

export const findReviewAction = (readLegalActions, type, fields) => {
	return readLegalActions.find(
		(action) =>
			action.type === type &&
			Object.entries(fields).every(([key, value]) => action[key] === value),
	);
};

export const buildReviewPosition = (game, parameters, options) => {
	const rule = ruleBook.games[game.id];
	const count = Number(
		options.seatCount ??
			parameters.get(readForestParameterNames().seats) ??
			configuredSeats.length,
	);
	const animals = Array.from(
		{ length: count },
		(_value, slot) => findSeatedPlayer(slot)?.animal,
	);
	const seats = buildSeatsForTable(count, animals);
	const engine = buildTableEngine({
		checkpointIntervalMs: CHECKPOINT_INTERVAL_MS,
		game,
		rule,
		shared: ruleBook.shared,
		seeded: buildSeededRandom,
		cards: options.cards ?? forest.cards,
		areaOrder: options.areas ?? forest.parts.map((part) => part.id),
		fingerprint: forest.fingerprint,
	});
	const offer = resolveSelectedOffer({
		rule,
		cards: options.cards ?? forest.cards,
		seats: count,
		game,
	});
	const draft = {
		game: game.id,
		seats,
		...(options.areas && { areas: options.areas }),
		way: parameters.get(readForestParameterNames().answers) ?? rule.ways[0],
		answerSeconds: ruleBook.shared.timer.chosen,
		...(rule.heights && {
			height: Number(
				parameters.get(readForestParameterNames().rungs) ??
					findDefaultOfferCount(rule, offer),
			),
		}),
		...(rule.listKits && {
			services: Number(
				parameters.get(readForestParameterNames().services) ??
					findDefaultOfferCount(rule, offer),
			),
		}),
	};
	let now = 0;
	const inputs = { seed: options.seed ?? 0, tableId: `review-${game.id}`, now };
	let table = options.selectOpening
		? options.selectOpening({ engine, draft, inputs })
		: engine.start(draft, inputs).table;
	if (!table) throw new Error(`Unavailable review ${game.id} ${parameters}`);
	const readLegalActions = (type) =>
		engine.listLegalActions(table).filter((action) => action.type === type);
	const applyReviewMove = (type, fields = {}, elapsed = 0) => {
		const action = findReviewAction(
			engine.listLegalActions(table),
			type,
			fields,
		);
		if (!action)
			throw new Error(
				"No " +
					type +
					" for " +
					game.id +
					" " +
					parameters +
					" in " +
					table.phase,
			);
		now += elapsed;
		const next = applyReviewTableAction({ engine, table, action, now });
		if (next.table === table) throw new Error(`Rejected review move ${type}`);
		table = next.table;
		return next.events;
	};
	const pick = (outcome) => {
		const source = (options.cards ?? forest.cards).find(
			(card) => card.id === table.question.id,
		);
		pickReviewAnswer({
			table: () => table,
			source,
			outcome,
			move: applyReviewMove,
		});
	};
	const answer = (outcome) => {
		if (outcome === VERDICT_LATE)
			return applyReviewMove(ACTION_CLOCK, {}, table.answerLeftMs);
		if (table.question.mode === ANSWER_MODE_ALOUD) {
			applyReviewMove(ACTION_SHOW);
			return applyReviewMove(ACTION_MARK, { outcome });
		}
		pick(outcome);
		return applyReviewMove(ACTION_CONFIRM);
	};
	const applyReviewCover = (pause) => {
		for (const type of coverMoves[pause]) applyReviewMove(type);
		return table;
	};
	const advanceToWarning = (secondsLeft) => {
		applyReviewMove(
			ACTION_CLOCK,
			{},
			table.answerLeftMs - Number(secondsLeft) * MILLISECONDS_PER_SECOND,
		);
		return table;
	};
	return {
		cover: applyReviewCover,
		warning: advanceToWarning,
		canRestore: () => engine.isCheckpointValid(table),
		get table() {
			return table;
		},
		actions: readLegalActions,
		move: applyReviewMove,
		answer,
		pick,
	};
};
