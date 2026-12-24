// Tables, plays and helpers that the tests of sitting share.
import { question, rules } from "./quiz-fixtures.mjs";
import { resolveCountdownSignal } from "../../../src/shared/controls/resolve-countdown-signal.mjs";
import {
	buildSittingOpening as buildOpening,
	applySittingInput as step,
} from "../../../src/cloudballoon/features/quiz/engine/sitting.mjs";

export const subject = () =>
	import("../../../src/cloudballoon/features/quiz/engine/sitting.mjs");

export const orders = (questions) =>
	Object.fromEntries(questions.map((q) => [q.id, q.choices.map((c) => c.id)]));

export const open = (createOpening, count, changes = {}) => {
	const questions = Array.from({ length: count }, (_, i) => question(`q${i}`));
	return createOpening({
		sittingId: "s",
		scope: "A",
		rules,
		signalAt: resolveCountdownSignal,
		questions,
		choiceOrders: orders(questions),
		at: 0,
		...changes,
	});
};

export const act = ({ currentStep, state, type, changes = {} }) => {
	return currentStep(state, {
		type,
		sittingId: state.sittingId,
		round: state.round,
		id: state.order[state.index],
		at: state.lastAt,
		...changes,
	});
};

export const types = (result) => result.events.map((e) => e.type);

export const pair = () => {
	const q = question("two");
	q.choices[0].is_right = true;
	return q;
};

export const pairedSitting = async () => {
	const currentQuestion = pair();
	const draw = {
		questions: [currentQuestion],
		choiceOrders: orders([currentQuestion]),
	};
	const begin = () => open(buildOpening, 1, draw).state;
	return { step, begin };
};
