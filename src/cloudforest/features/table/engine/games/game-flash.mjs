// A board keeps its physical slots until the last verdict on it is acknowledged.
import {
	ACTION_CHOOSE,
	ACTION_NEXT,
	ACTION_VERDICT,
	END_BOARD_EMPTY,
	EVENT_BOARD_LAID,
	EVENT_TURN_OPENED,
	GAME,
	PHASE_CHOOSE,
	PHASE_JUDGED,
	VERDICT_RIGHT,
	ZONE_LAID,
} from "../../../../consts/game-vocabulary.mjs";
import {
	findFlashQuestionForSlot,
	findSlotPass,
} from "../../../../engine/find-flash-question-for-slot.mjs";
import { findClockwiseSeat } from "../hands.mjs";
import { calculateFlashPoints } from "./flash-points.mjs";
import {
	buildFlashSupply,
	countFlashBoards,
	findFlashBoardSize,
	selectFlashBoardQuestions,
} from "./flash-supply.mjs";

const calculateFlashScoreAfter = (before, outcome, points) => {
	return outcome === VERDICT_RIGHT
		? before + points
		: Math.max(0, before - points);
};

const calculateFlashScore = (
	tablePosition,
	seat,
	results = tablePosition.results,
) => {
	return results
		.filter((row) => row.seat === seat)
		.reduce(
			(score, row) => score + row.delta,
			tablePosition.rules.game.initialScore,
		);
};

const buildFlashSlotId = (board, slot) => {
	return `flash-${board}-${slot}`;
};

const listUsedFlashQuestions = (tablePosition) => {
	const { results, pool } = tablePosition;
	return new Set(
		results
			.slice(results.length - (results.length % pool.length))
			.map((row) => row.id),
	);
};

const listFlashActions = (tablePosition, { card }) => {
	const seat = tablePosition.turnSeat;
	if (tablePosition.phase === PHASE_CHOOSE) {
		// A short batch can share a board with the following pass. Open the
		// following pass only after the last question in the current one clears.
		const available = tablePosition.zones[ZONE_LAID].filter(
			(id) => !tablePosition.asked.includes(id),
		);
		const { index: board, questions } = tablePosition.flash;
		const capacity = tablePosition.pool.length;
		const pass = findSlotPass({
			board,
			size: questions.length,
			slot: tablePosition.asked.length,
			capacity,
		});
		const used = listUsedFlashQuestions(tablePosition);
		return available
			.filter((id) => {
				const slot = tablePosition.zones[ZONE_LAID].indexOf(id);
				return (
					findSlotPass({ board, size: questions.length, slot, capacity }) ===
						pass &&
					findFlashQuestionForSlot({
						board,
						questions,
						capacity,
						slot,
						used,
						card,
					}) !== null
				);
			})
			.map((id) => ({ type: ACTION_CHOOSE, id, seat }));
	}
	return tablePosition.phase === PHASE_JUDGED
		? [{ type: ACTION_NEXT, seat }]
		: [];
};

const applyLaidBoard = ({ tablePosition, play, ordered, index }) => {
	const rule = tablePosition.rules.game;
	const seats = tablePosition.seats.length;
	const size = findFlashBoardSize(rule, seats);
	const total = countFlashBoards(rule, seats);
	const { questions, ordered: nextOrder } = selectFlashBoardQuestions({
		ordered,
		offset: index * size,
		size,
		hardPlaces: rule.hardPlacesPerBoard,
		laterBoards: total - index - 1,
		card: play.requireCard,
	});
	tablePosition.flash = {
		index,
		total,
		ordered: nextOrder,
		questions,
		slots: {},
	};
	tablePosition.asked = [];
	tablePosition.zones[ZONE_LAID] = questions.map((_value, slot) =>
		buildFlashSlotId(index, slot),
	);
	play.applyEvent(EVENT_BOARD_LAID, { ids: tablePosition.zones[ZONE_LAID] });
};

const buildFlashStandings = (tablePosition) => {
	return tablePosition.seats.map(({ id: seat }) => ({
		seat,
		keys: [
			calculateFlashScore(tablePosition, seat),
			tablePosition.answerCounts[seat].rightAnswers,
		],
	}));
};

const applyClosedFlashTurn = (tablePosition, play) => {
	tablePosition.question = null;
	if (tablePosition.asked.length === tablePosition.zones[ZONE_LAID].length) {
		const { index, total, ordered } = tablePosition.flash;
		if (index + 1 === total) return play.applyGameEnd(END_BOARD_EMPTY);
		applyLaidBoard({ tablePosition, play, ordered, index: index + 1 });
	}
	tablePosition.phase = PHASE_CHOOSE;
	tablePosition.turnSeat = findClockwiseSeat(
		tablePosition,
		tablePosition.turnSeat,
		tablePosition.rules.shared.turnStep,
	);
	play.applyEvent(EVENT_TURN_OPENED, { seat: tablePosition.turnSeat });
};

const applyFlashAction = (tablePosition, action, play) => {
	switch (action.type) {
		case ACTION_CHOOSE: {
			const { index, questions } = tablePosition.flash;
			const capacity = tablePosition.pool.length;
			const used = listUsedFlashQuestions(tablePosition);
			const slot = tablePosition.zones[ZONE_LAID].indexOf(action.id);
			const questionId = findFlashQuestionForSlot({
				board: index,
				questions,
				capacity,
				slot,
				used,
				card: play.requireCard,
			});
			return play.applyQuestionOpening(action.id, [action.seat], {
				questionId,
			});
		}
		case ACTION_VERDICT: {
			const [row] = action.rows;
			const rule = tablePosition.rules.game;
			const before = calculateFlashScore(
				tablePosition,
				row.seat,
				tablePosition.results.slice(0, -1),
			);
			row.delta =
				calculateFlashScoreAfter(
					before,
					row.outcome,
					calculateFlashPoints(play.requireCard(row.id), rule),
				) - before;
			tablePosition.phase = PHASE_JUDGED;
			return;
		}
		case ACTION_NEXT:
			return applyClosedFlashTurn(tablePosition, play);
		default:
			throw new Error(`Unknown Flash action ${action.type}`);
	}
};

export const buildFlashGame = () => {
	return Object.freeze({
		id: GAME.flash,
		prepare: buildFlashSupply,
		endReasons: [END_BOARD_EMPTY],
		deal(tablePosition, play, { ordered }) {
			tablePosition.phase = PHASE_CHOOSE;
			applyLaidBoard({ tablePosition, play, ordered, index: 0 });
			play.applyEvent(EVENT_TURN_OPENED, { seat: tablePosition.turnSeat });
		},
		listLegalActions: listFlashActions,
		applyTableAction: applyFlashAction,
		standings: buildFlashStandings,
	});
};
