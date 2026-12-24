// Runs a sitting from its fixed draw and returns the ordered events for each player or clock input.
import { MILLISECONDS_PER_SECOND } from "../../../../shared/consts/time.mjs";
import { selectCorrectChoices } from "./answer-choices.mjs";
import {
	requireClockInstant,
	calculateDurationMilliseconds,
	applyClockInstant,
} from "./answer-clock.mjs";
import { buildSittingReport } from "./sitting-report.mjs";
import { applyRecordFreeze } from "./apply-record-freeze.mjs";

const questionInputs = ["pick", "confirm", "tick", "next"];

const selectCorrectChoiceIds = (question) =>
	selectCorrectChoices(question).map((choice) => choice.id);
const readCurrentQuestionId = (state) => state.order[state.index];
const findCurrentQuestion = (state) =>
	state.questions.find(
		(question) => question.id === readCurrentQuestionId(state),
	);

export function buildQuestionControls(state) {
	const question = findCurrentQuestion(state);
	const requiredPickCount = question
		? selectCorrectChoiceIds(question).length
		: 0;
	const isLast = state.index + 1 === state.order.length;
	const hasAllPicks =
		requiredPickCount > 1 && state.picks.length === requiredPickCount;
	return {
		question,
		required: requiredPickCount,
		picksLeft: requiredPickCount - state.picks.length,
		hasAllPicks,
		canConfirm: state.phase === "question" && hasAllPicks,
		position: state.index + 1,
		roundLength: state.order.length,
		endsRound: isLast,
		secondsLeft: Math.ceil(state.remainingMs / MILLISECONDS_PER_SECOND),
		signal:
			state.rules.signals.find(
				(item) =>
					state.signalsSent.includes(item.signal) &&
					state.remainingMs <= item.at * MILLISECONDS_PER_SECOND,
			)?.signal ?? "none",
	};
}

function buildQuestionOpenedEvent(state) {
	const id = readCurrentQuestionId(state);
	return {
		type: "questionOpened",
		id,
		position: state.index + 1,
		roundLength: state.order.length,
		choiceOrder: state.choiceOrders[id],
	};
}

function buildSittingRound({ base, order, choiceOrders, at }) {
	const byId = new Map(
		base.questions.map((question) => [question.id, question]),
	);
	const checked = order.map((id) => {
		const choices = byId.get(id).choices.map((choice) => choice.id);
		const supplied = choiceOrders?.[id];
		if (
			!Array.isArray(supplied) ||
			supplied.length !== choices.length ||
			new Set(supplied).size !== choices.length ||
			!choices.every((choice) => supplied.includes(choice))
		) {
			throw new Error(`Invalid choice order for ${id}`);
		}
		return [id, Object.freeze([...supplied])];
	});
	const duration = calculateDurationMilliseconds(base.seconds, base.rules);
	return {
		...base,
		order,
		choiceOrders: Object.fromEntries(checked),
		index: 0,
		phase: "question",
		picks: [],
		remainingMs: duration,
		lastAt: at,
		isRunning: base.visible,
		signalsSent: [],
	};
}

export const readSittingDuration = (state) =>
	calculateDurationMilliseconds(state.seconds, state.rules);

export function buildSittingOpening({
	sittingId,
	scope,
	questions,
	rules,
	signalAt,
	choiceOrders,
	at,
	seconds = rules.time.chosen,
	visible: isVisible = true,
}) {
	requireClockInstant(at);
	const order = questions.map((question) => question.id);
	if (!order.length || new Set(order).size !== order.length)
		throw new Error("A sitting needs distinct questions");
	const state = buildSittingRound({
		base: {
			sittingId,
			scope,
			questions: applyRecordFreeze(structuredClone(questions)),
			round: 1,
			height: rules.climb.floor,
			results: {},
			rules,
			signalAt,
			seconds,
			visible: isVisible,
		},
		order,
		choiceOrders,
		at,
	});
	return {
		state,
		events: [
			{
				type: "started",
				scope,
				n: order.length,
				ids: order,
				durationMs: readSittingDuration(state),
			},
			buildQuestionOpenedEvent(state),
		],
	};
}

function resolveAnswer({ state, picks, isLate, events }) {
	const question = findCurrentQuestion(state);
	const correctIds = selectCorrectChoiceIds(question);
	const isRight =
		!isLate &&
		picks.length === correctIds.length &&
		correctIds.every((id) => picks.includes(id));
	let outcome;
	if (isLate) {
		outcome = "late";
	} else {
		if (isRight) {
			outcome = "right";
		} else {
			outcome = "wrong";
		}
	}
	const climb = state.rules.climb;
	const height = Math.min(
		state.questions.length,
		Math.max(climb.floor, state.height + (isRight ? climb.right : climb.miss)),
	);
	const results = {
		...state.results,
		[question.id]: { outcome, pickedIds: picks },
	};
	events.push(
		isLate
			? { type: "timeUp", id: question.id }
			: {
					type: "answered",
					area: question.area,
					id: question.id,
					pickedIds: picks,
					right: isRight,
				},
	);
	events.push({
		type: "verdict",
		id: question.id,
		outcome,
		correctIds,
		pickedIds: picks,
		height,
	});
	return {
		state: {
			...state,
			height,
			phase: "verdict",
			isRunning: false,
			picks,
			results,
		},
		events,
	};
}

function pick(state, choice, events) {
	const question = findCurrentQuestion(state);
	if (!question.choices.some((candidate) => candidate.id === choice))
		return { state, events };
	const requiredPickCount = selectCorrectChoiceIds(question).length;
	if (requiredPickCount === 1)
		return resolveAnswer({ state, picks: [choice], isLate: false, events });
	let picks;
	if (state.picks.includes(choice))
		picks = state.picks.filter((id) => id !== choice);
	else if (state.picks.length < requiredPickCount)
		picks = [...state.picks, choice];
	else return { state, events };
	events.push({
		type: "picksChanged",
		id: question.id,
		orderedPicks: picks,
		required: requiredPickCount,
	});
	return { state: { ...state, picks }, events };
}

function advanceQuestion(state, events) {
	const index = state.index + 1;
	if (index === state.order.length) {
		const reportState = { ...state, phase: "report", index, picks: [] };
		events.push({ type: "ended", ...buildSittingReport(reportState) });
		return { state: reportState, events };
	}
	const duration = calculateDurationMilliseconds(state.seconds, state.rules);
	const question = {
		...state,
		phase: "question",
		index,
		picks: [],
		signalsSent: [],
		remainingMs: duration,
		isRunning: state.visible,
	};
	events.push(buildQuestionOpenedEvent(question));
	return { state: question, events };
}

function applyReportInput({ previous, state, input, type, at, events }) {
	if (type === "again")
		return {
			state,
			events: [
				...events,
				{
					type: "againAsked",
					scope: state.scope,
					n: state.questions.length,
				},
			],
		};
	if (type === "retry") {
		const ids = buildSittingReport(state).missed.map((miss) => miss.id);
		if (!ids.length) return { state: previous, events };
		const round = buildSittingRound({
			base: { ...state, round: state.round + 1 },
			order: ids,
			choiceOrders: input.choiceOrders,
			at,
		});
		return {
			state: round,
			events: [
				{
					type: "retryStarted",
					missedIds: ids,
					durationMs: readSittingDuration(round),
				},
				buildQuestionOpenedEvent(round),
			],
		};
	}
	return { state, events };
}

function isSittingInputCurrent(previous, input, type) {
	const id = readCurrentQuestionId(previous);
	return (
		input.sittingId === previous.sittingId &&
		input.round === previous.round &&
		(!(questionInputs.includes(type) || input.id !== undefined) ||
			input.id === id)
	);
}

export function applySittingInput(previous, input) {
	const { type } = input;
	if (!isSittingInputCurrent(previous, input, type)) {
		return { state: previous, events: [] };
	}
	const { state, events } = applyClockInstant(previous, input.at);
	const at = state.lastAt;
	if (state.phase === "question" && state.remainingMs === 0) {
		const expired =
			type === "visibility" ? { ...state, visible: input.visible } : state;
		const resolved = resolveAnswer({
			state: expired,
			picks: [],
			isLate: true,
			events,
		});
		if (type !== "leave") return resolved;
	}
	if (type === "visibility") {
		return {
			state: {
				...state,
				visible: input.visible,
				isRunning: input.visible && state.phase === "question",
			},
			events,
		};
	}
	if (type === "leave")
		return {
			state: null,
			events: [...events, { type: "left", destination: input.destination }],
		};
	if (state.phase === "question") {
		if (type === "pick") return pick(state, input.choice, events);
		if (type === "confirm" && buildQuestionControls(state).canConfirm)
			return resolveAnswer({
				state,
				picks: state.picks,
				isLate: false,
				events,
			});
	}
	if (state.phase === "verdict" && type === "next")
		return advanceQuestion(state, events);
	if (state.phase === "report")
		return applyReportInput({ previous, state, input, type, at, events });
	return { state, events };
}
