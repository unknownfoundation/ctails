// A board keeps its physical slots until the last verdict on it is acknowledged.
import { calculateFlashPoints } from "./flash-points.mjs";
import { isVerdictConsistentWithPicks } from "../questions/choice-sampling.mjs";
import {
	VERDICT_RIGHT,
	STATE_QUESTION,
	ANSWERS_PICK,
	PHASE_CHOOSE,
	PHASE_SHOWN,
	PHASE_JUDGED,
	ACTION_NEXT,
	ACTION_CHOOSE,
} from "../../../../consts/game-vocabulary.mjs";
import { countFlashBoards } from "./flash-supply.mjs";

const FLASH_BOARD_ZONE = "laid";

export function findFlashQuestionForSlot({
	board,
	questions,
	capacity,
	slot,
	used,
	card,
}) {
	const place = card(questions[slot]);
	const pass = findSlotPass({ board, size: questions.length, slot, capacity });
	return (
		questions.find((id, index) => {
			if (
				used.has(id) ||
				findSlotPass({
					board,
					size: questions.length,
					slot: index,
					capacity,
				}) !== pass
			)
				return false;
			const question = card(id);
			return (
				question.area === place.area &&
				question.band === place.band &&
				question.kind === place.kind
			);
		}) ?? null
	);
}

export function buildFlashGame({
	gameIds: game,
	findClockwiseSeat,
	selectFlashBoardQuestions,
	findFlashBoardSize,
	buildFlashSupply,
}) {
	function applyLaidBoard({ table, play, ordered, index }) {
		const rule = table.rules.game;
		const seats = table.seats.length;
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
		table.flash = { index, total, ordered: nextOrder, questions, slots: {} };
		table.asked = [];
		table.zones.laid = questions.map((_value, slot) =>
			buildFlashSlotId(index, slot),
		);
		play.applyEvent("boardLaid", { ids: table.zones.laid });
	}

	function applyClosedFlashTurn(table, play) {
		table.question = null;
		if (table.asked.length === table.zones.laid.length) {
			const { index, total, ordered } = table.flash;
			if (index + 1 === total) return play.applyGameEnd("board-empty");
			applyLaidBoard({ table, play, ordered, index: index + 1 });
		}
		table.phase = PHASE_CHOOSE;
		table.turnSeat = findClockwiseSeat(table, table.turnSeat, 1);
		play.applyEvent("turnOpened", { seat: table.turnSeat });
	}

	return Object.freeze({
		id: game.flash,
		prepare: buildFlashSupply,
		endReasons: ["board-empty"],
		phases: [PHASE_CHOOSE, STATE_QUESTION, PHASE_SHOWN, PHASE_JUDGED],
		deal(table, play, { ordered }) {
			table.phase = PHASE_CHOOSE;
			applyLaidBoard({ table, play, ordered, index: 0 });
			play.applyEvent("turnOpened", { seat: table.turnSeat });
		},
		isGamePositionValid: (table, services) =>
			isFlashCheckpointValid(table, services, {
				findFlashBoardSize,
				selectFlashBoardQuestions,
				findClockwiseSeat,
			}),
		listLegalActions: listFlashActions,
		applyTableAction: (table, action, play) =>
			applyFlashAction({ table, action, play, applyClosedFlashTurn }),
		standings: function buildFlashStandings(table) {
			return table.seats.map(({ id: seat }) => ({
				seat,
				keys: [
					calculateFlashScore(table, seat),
					table.answerCounts[seat].rightAnswers,
				],
			}));
		},
	});
}

function findSlotPass({ board, size, slot, capacity }) {
	return Math.floor((board * size + slot) / capacity);
}

function calculateFlashScoreAfter(before, outcome, points) {
	return outcome === VERDICT_RIGHT ? before + points : before;
}

function calculateFlashScore(table, seat, results = table.results) {
	return results
		.filter((row) => row.seat === seat)
		.reduce((score, row) => score + row.delta, table.rules.game.initialScore);
}

function buildFlashSlotId(board, slot) {
	return `flash-${board}-${slot}`;
}

function listUsedFlashQuestions(table) {
	const { results, pool } = table;
	return new Set(
		results
			.slice(results.length - (results.length % pool.length))
			.map((row) => row.id),
	);
}

function buildFlashBoardReplay({
	opened,
	flash,
	board,
	size,
	total,
	rule,
	card,
	selectFlashBoardQuestions,
}) {
	const layouts = [opened.flash.questions];
	let order = opened.flash.ordered;
	for (let index = 1; index <= board; index++) {
		const next = selectFlashBoardQuestions({
			ordered: order,
			offset: index * size,
			size,
			hardPlaces: rule.hardPlacesPerBoard,
			laterBoards: total - index - 1,
			card,
		});
		order = next.ordered;
		layouts.push(next.questions);
	}
	if (
		JSON.stringify(flash.questions) !== JSON.stringify(layouts.at(-1)) ||
		JSON.stringify(flash.ordered) !== JSON.stringify(order)
	)
		return null;
	return layouts;
}

function isFlashCheckpointValid(
	table,
	{ card, opening, replayChoices },
	{ findFlashBoardSize, selectFlashBoardQuestions, findClockwiseSeat },
) {
	const {
		seats,
		question,
		results,
		rules,
		completedTurns,
		zones,
		asked,
		starter,
		turnSeat,
		flash,
		stock,
		pool,
	} = table;
	const rule = rules.game;
	const size = findFlashBoardSize(rule, seats.length);
	const total = countFlashBoards(rule, seats.length);
	const board = Math.floor(completedTurns / size);
	if (
		!flash ||
		flash.index !== board ||
		flash.total !== total ||
		board >= total ||
		table.report !== null ||
		stock.length ||
		Object.keys(zones).length !== 1 ||
		!Array.isArray(zones.laid) ||
		zones.laid.length !== size ||
		!flash.slots ||
		Array.isArray(flash.slots) ||
		Object.keys(flash.slots).length !== asked.length ||
		zones.laid.some((id, slot) => id !== buildFlashSlotId(board, slot)) ||
		!Array.isArray(flash.questions) ||
		flash.questions.length !== size ||
		flash.questions.some((id) => !pool.includes(id)) ||
		!Array.isArray(flash.ordered) ||
		flash.ordered.length !== pool.length ||
		new Set(flash.ordered).size !== pool.length ||
		flash.ordered.some((id) => !pool.includes(id)) ||
		!asked.every((id) => zones.laid.includes(id)) ||
		turnSeat !== findClockwiseSeat(table, starter, completedTurns) ||
		asked.length !== (completedTurns % size) + Number(Boolean(question)) ||
		results.length !== completedTurns + Number(Boolean(question?.judged))
	)
		return false;
	const resolveQuestionPhase = () => {
		if (question.judged) {
			return PHASE_JUDGED;
		}
		if (question.revealed) {
			return PHASE_SHOWN;
		}
		return STATE_QUESTION;
	};
	if (
		question &&
		(question.owner !== FLASH_BOARD_ZONE ||
			asked.at(-1) !== question.slotId ||
			question.id !== flash.slots[question.slotId] ||
			question.seats.length !== 1 ||
			question.seats[0] !== turnSeat ||
			table.phase !== resolveQuestionPhase())
	)
		return false;
	if (!question && table.phase !== PHASE_CHOOSE) return false;

	const opened = opening();
	if (
		!opened ||
		opened.starter !== starter ||
		JSON.stringify(opened.pool) !== JSON.stringify(pool)
	)
		return false;
	const layouts = buildFlashBoardReplay({
		opened,
		flash,
		board,
		size,
		total,
		rule,
		card,
		selectFlashBoardQuestions,
	});
	if (!layouts) return false;
	return requireValidFlashReplay(
		table,
		{ opened, card, replayChoices, layouts, board, size, rule },
		findClockwiseSeat,
	);
}

function requireValidFlashReplay(
	table,
	{ opened, card, replayChoices, layouts, board, size, rule },
	findClockwiseSeat,
) {
	const { seats, question, results, starter, flash, pool, asked } = table;
	const scores = new Map(seats.map(({ id }) => [id, rule.initialScore]));
	const used = new Set();
	const usedSlots = new Set();
	const openings =
		question && !question.judged ? [...results, question] : results;
	const findReplayedChoices =
		table.way === ANSWERS_PICK ? replayChoices(opened) : () => [];
	for (const [index, row] of openings.entries()) {
		const boardIndex = Math.floor(index / size);
		const slot = Number(row.slotId?.split("-").at(-1));
		const pass = Math.floor(index / pool.length);
		if (
			!isFlashReplaySlotValid(
				{ row, slot, boardIndex, pass, used, usedSlots, index },
				{ layouts, size, board, card },
				{ pool, asked, flash },
			)
		)
			return false;
		used.add(row.id);
		usedSlots.add(row.slotId);
		if (used.size === pool.length) used.clear();
		const choices = findReplayedChoices(row.id);
		if (
			question?.slotId === row.slotId &&
			JSON.stringify(question.choices) !== JSON.stringify(choices)
		)
			return false;
		if (row.picks.some((pick) => !choices.includes(pick))) return false;
		if (index === results.length) continue;
		if (
			!isVerdictConsistentWithPicks({
				way: table.way,
				row,
				card,
				rightVerdict: VERDICT_RIGHT,
			})
		)
			return false;
		const before = scores.get(row.seat);
		const after = calculateFlashScoreAfter(
			before,
			row.outcome,
			calculateFlashPoints(card(row.id), rule),
		);
		if (
			row.seat !== findClockwiseSeat(table, starter, index) ||
			row.delta !== after - before
		)
			return false;
		scores.set(row.seat, after);
	}
	return opened.draws === table.draws;
}

function listFlashActions(table, { card }) {
	const seat = table.turnSeat;
	if (table.phase === PHASE_CHOOSE) {
		// A short batch can share a board with the following pass. Open the
		// following pass only after the last question in the current one clears.
		const available = table.zones.laid.filter(
			(id) => !table.asked.includes(id),
		);
		const { index: board, questions } = table.flash;
		const capacity = table.pool.length;
		const pass = findSlotPass({
			board,
			size: questions.length,
			slot: table.asked.length,
			capacity,
		});
		const used = listUsedFlashQuestions(table);
		return available
			.filter((id) => {
				const slot = table.zones.laid.indexOf(id);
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
	return table.phase === PHASE_JUDGED ? [{ type: ACTION_NEXT, seat }] : [];
}

function applyFlashAction({ table, action, play, applyClosedFlashTurn }) {
	switch (action.type) {
		case ACTION_CHOOSE: {
			const { index, questions } = table.flash;
			const capacity = table.pool.length;
			const used = listUsedFlashQuestions(table);
			const slot = table.zones.laid.indexOf(action.id);
			const questionId = findFlashQuestionForSlot({
				board: index,
				questions,
				capacity,
				slot,
				used,
				card: play.requireCard,
			});
			return play.applyQuestionOpening(action.id, [action.seat], {
				zone: FLASH_BOARD_ZONE,
				questionId,
			});
		}
		case "verdict": {
			const [row] = action.rows;
			const rule = table.rules.game;
			const before = calculateFlashScore(
				table,
				row.seat,
				table.results.slice(0, -1),
			);
			row.delta =
				calculateFlashScoreAfter(
					before,
					row.outcome,
					calculateFlashPoints(play.requireCard(row.id), rule),
				) - before;
			table.phase = PHASE_JUDGED;
			return;
		}
		case ACTION_NEXT:
			return applyClosedFlashTurn(table, play);
		default:
			throw new Error(`Unknown Flash action ${action.type}`);
	}
}

function isFlashReplaySlotValid(
	{ row, slot, boardIndex, pass, used, usedSlots, index },
	{ layouts, size, board, card },
	{ pool, asked, flash },
) {
	if (
		!Number.isSafeInteger(slot) ||
		slot < 0 ||
		slot >= size ||
		usedSlots.has(row.slotId) ||
		row.slotId !== buildFlashSlotId(boardIndex, slot) ||
		findSlotPass({ board: boardIndex, size, slot, capacity: pool.length }) !==
			pass ||
		row.id !==
			findFlashQuestionForSlot({
				board: boardIndex,
				questions: layouts[boardIndex],
				capacity: pool.length,
				slot,
				used,
				card,
			}) ||
		(boardIndex === board &&
			(row.slotId !== asked[index % size] ||
				flash.slots[row.slotId] !== row.id))
	)
		return false;
	return true;
}
